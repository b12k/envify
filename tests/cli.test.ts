import { afterEach, beforeEach, expect, test } from '@rstest/core';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

let root: string;

function runEnvify(cwd: string, ...args: Array<string>) {
  const cliPath = path.resolve('src/cli.ts');
  const loader = import.meta.resolve('tsx');
  // oxlint-disable-next-line node/no-sync -- Capture the CLI output and exit code together.
  return spawnSync(process.execPath, ['--import', loader, cliPath, ...args], { cwd, encoding: 'utf8' });
}

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'envify-'));
});

afterEach(async () => {
  await rm(root, { force: true, recursive: true });
});

test('uses the current directory and retains the template layout and overlapping values', async () => {
  const app = path.join(root, 'app');
  const target = path.join(app, '.env');
  await mkdir(app);
  await writeFile(path.join(root, '.env.example'), 'OUTER=example\n');
  await writeFile(path.join(root, '.envifyrc.json'), '{"source":".env.other"}');

  const missing = runEnvify(app);
  expect(missing.status).toBe(1);
  expect(missing.stderr).toContain('ENOENT');

  await writeFile(
    path.join(app, '.env.example'),
    '\uFEFFPORT=3000 # default port\r\n\r\n# Local settings\r\nHOST=localhost\r\nTOKEN= # access token\r\nKEY=""\r\n',
  );
  await writeFile(target, 'PORT=8080\nTOKEN="a#b"\nKEY="first\nsecond"\nOLD=unused\n');

  const result = runEnvify(app);
  expect(result.status).toBe(0);
  expect(result.stderr).toBe('');
  expect(await readFile(target, 'utf8')).toBe(
    '\uFEFFPORT=8080 # default port\r\n\r\n# Local settings\r\nHOST=localhost\r\nTOKEN="a#b" # access token\r\nKEY="first\nsecond"\r\n',
  );
});

test('resolves config paths and CLI overrides from the current directory', async () => {
  const templates = path.join(root, 'templates');
  await mkdir(templates);
  await writeFile(path.join(root, 'package.json'), '{"type":"module"}');
  await writeFile(
    path.join(root, 'envify.config.ts'),
    'export default { source: "templates/.env.template", target: ".env.local" };',
  );
  await writeFile(path.join(templates, '.env.template'), 'MODE=config\n');
  await writeFile(path.join(templates, '.env.other'), 'MODE=flag\n');

  expect(runEnvify(root)).toMatchObject({ status: 0, stderr: '' });
  expect(await readFile(path.join(root, '.env.local'), 'utf8')).toBe('MODE=config\n');
  expect(runEnvify(root, '-s', 'templates/.env.other', '-t', '.env.override')).toMatchObject({ status: 0, stderr: '' });
  expect(await readFile(path.join(root, '.env.override'), 'utf8')).toBe('MODE=flag\n');
});

test('leaves the target alone when input is unavailable and reports missing keys on request', async () => {
  const target = path.join(root, '.env.local');
  await writeFile(path.join(root, '.env.example'), 'TOKEN= \nAPI_KEY=""\nHOST=localhost\n');
  await writeFile(target, 'OLD=keep\n');

  const silentResult = runEnvify(root, '-t', target);
  expect(silentResult.status).toBe(0);
  expect(silentResult.stdout).toBe('');
  expect(silentResult.stderr).toBe('');

  const errorResult = runEnvify(root, '-e', '-t', target);
  expect(errorResult.status).toBe(1);
  expect(errorResult.stderr.trim()).toBe(`envify: Set these variables in "${target}": TOKEN, API_KEY.`);
  expect(await readFile(target, 'utf8')).toBe('OLD=keep\n');
});

test('rejects identical source and target paths', async () => {
  const sourcePath = path.join(root, '.env.example');
  await writeFile(sourcePath, 'PORT=3000\n');

  const result = runEnvify(root, '--target', './.env.example');
  expect(result.status).toBe(1);
  expect(result.stderr.trim()).toBe('envify: Source and target must be different files.');
  expect(await readFile(sourcePath, 'utf8')).toBe('PORT=3000\n');
});
