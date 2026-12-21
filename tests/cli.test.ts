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
  await writeFile(path.join(root, '.envifyrc.json'), '{"tmpl":".env.other"}');

  const missing = runEnvify(app);
  expect(missing).toMatchObject({ status: 0, stderr: '' });
  expect(missing.stdout.trim()).toMatch(/^envify: Template file not found: ".*[\\/]\.env\.example"$/u);
  expect(runEnvify(app, '--error')).toMatchObject({ status: 1, stderr: missing.stdout, stdout: '' });
  expect(runEnvify(app, '--skip', '--error')).toMatchObject({ status: 1, stderr: missing.stdout, stdout: '' });

  await writeFile(
    path.join(app, '.env.example'),
    '\uFEFFPORT=3000 # default port\r\n\r\n# Local settings\r\nHOST=localhost\r\nTOKEN= # access token\r\nKEY=""\r\n',
  );
  await writeFile(target, 'PORT=8080\nTOKEN="a#b"\nKEY="first\nsecond"\nOLD=unused\n');

  const result = runEnvify(app);
  expect(result.status).toBe(0);
  expect(result.stderr).toBe('');
  expect(result.stdout).toMatch(/^✔ Synchronized\n {2}.*[\\/]\.env\n$/u);
  expect(await readFile(target, 'utf8')).toBe(
    '\uFEFFPORT=8080 # default port\r\n\r\n# Local settings\r\nHOST=localhost\r\nTOKEN="a#b" # access token\r\nKEY="first\nsecond"\r\n',
  );

  const repeated = runEnvify(app);
  expect(repeated).toMatchObject({ status: 0, stderr: '' });
  expect(repeated.stdout).toMatch(/^✔ Already in sync\n {2}.*[\\/]\.env\n$/u);
});

test('resolves config paths and CLI overrides from the current directory', async () => {
  const templates = path.join(root, 'templates');
  await mkdir(templates);
  await writeFile(path.join(root, 'package.json'), '{"type":"module"}');
  await writeFile(
    path.join(root, 'envify.config.ts'),
    'export default { file: ".env.local", tmpl: "templates/.env.template" };',
  );
  await writeFile(path.join(templates, '.env.template'), 'MODE=config\n');
  await writeFile(path.join(templates, '.env.other'), 'MODE=flag\n');

  expect(runEnvify(root)).toMatchObject({ status: 0, stderr: '' });
  expect(await readFile(path.join(root, '.env.local'), 'utf8')).toBe('MODE=config\n');
  expect(runEnvify(root, '-t', 'templates/.env.other', '-f', '.env.override')).toMatchObject({ status: 0, stderr: '' });
  expect(await readFile(path.join(root, '.env.override'), 'utf8')).toBe('MODE=flag\n');
});

test('reads error and skip from the config', async () => {
  await writeFile(path.join(root, '.envifyrc.json'), '{"error":true,"skip":true}');

  const missing = runEnvify(root);
  expect(missing).toMatchObject({ status: 1, stdout: '' });
  expect(missing.stderr).toContain('Template file not found');

  await writeFile(path.join(root, '.env.example'), 'TOKEN=\n');
  const skipped = runEnvify(root);
  expect(skipped).toMatchObject({ status: 0, stderr: '' });
  expect(skipped.stdout).toContain('Unfilled variables\n  - TOKEN\n');
  expect(await readFile(path.join(root, '.env'), 'utf8')).toBe('TOKEN=\n');
});

test('leaves the target alone when input is unavailable and reports missing keys on request', async () => {
  const target = path.join(root, '.env.local');
  await writeFile(path.join(root, '.env.example'), 'TOKEN= \nAPI_KEY=""\nHOST=localhost\n');
  await writeFile(target, 'OLD=keep\n');

  const silentResult = runEnvify(root, '-f', target);
  expect(silentResult.status).toBe(0);
  expect(silentResult.stdout).toBe('');
  expect(silentResult.stderr).toBe('');

  const errorResult = runEnvify(root, '-e', '-f', target);
  expect(errorResult.status).toBe(1);
  expect(errorResult.stderr.trim()).toBe(`envify: Set these variables in "${target}": TOKEN, API_KEY.`);
  expect(await readFile(target, 'utf8')).toBe('OLD=keep\n');
});

test('synchronizes without prompts and reports unfilled variables with --skip', async () => {
  const target = path.join(root, '.env.local');
  await writeFile(path.join(root, '.env.example'), 'PORT=3000\nTOKEN=\nAPI_KEY=""\nHOST=localhost\n');
  await writeFile(target, 'PORT=8080\nOLD=unused\n');

  const result = runEnvify(root, '-s', '--error', '--file', target);
  expect(result).toMatchObject({ status: 0, stderr: '' });
  expect(result.stdout).toBe(`✔ Synchronized\n  ${target}\n\nUnfilled variables\n  - TOKEN\n  - API_KEY\n`);
  expect(await readFile(target, 'utf8')).toBe('PORT=8080\nTOKEN=\nAPI_KEY=""\nHOST=localhost\n');
});

test('rejects identical template and destination paths', async () => {
  const templatePath = path.join(root, '.env.example');
  await writeFile(templatePath, 'PORT=3000\n');

  const result = runEnvify(root, '--file', './.env.example');
  expect(result.status).toBe(1);
  expect(result.stderr.trim()).toBe('envify: Template and destination must be different files.');
  expect(await readFile(templatePath, 'utf8')).toBe('PORT=3000\n');
});
