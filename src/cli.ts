#!/usr/bin/env node
import { input } from '@inquirer/prompts';
import { program } from 'commander';
import { cosmiconfig } from 'cosmiconfig';
import { parse } from 'dotenv';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { EnvifyConfig } from './index';

import { buildEnvText, formatEnvValue, getEnvLiterals } from './env';

interface CliOptions extends EnvifyConfig {
  error?: boolean;
}

function ignoreMissingFile(error: NodeJS.ErrnoException): undefined {
  if (error.code !== 'ENOENT') throw error;
}

async function updateEnv(options: CliOptions) {
  const cwd = process.cwd();
  const found = await cosmiconfig('envify', { searchStrategy: 'none' }).search(cwd);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Cosmiconfig loads the user configuration.
  const config = found?.config as EnvifyConfig | undefined;
  const sourcePath = path.resolve(cwd, options.source ?? config?.source ?? '.env.example');
  const targetPath = path.resolve(cwd, options.target ?? config?.target ?? '.env');

  if (!path.relative(sourcePath, targetPath)) throw new Error('Source and target must be different files.');

  const sourceText = await readFile(sourcePath, 'utf8');
  const targetText = (await readFile(targetPath, 'utf8').catch(ignoreMissingFile)) ?? '';
  const targetValuesByName = new Map(Object.entries(parse(targetText)));
  const pendingNames: Array<string> = [];
  const literalsByName = new Map<string, string>();
  const targetLiteralsByName = getEnvLiterals(targetText);

  for (const [name, sourceValue] of Object.entries(parse(sourceText))) {
    const targetValue = targetValuesByName.get(name);
    if (targetValue) literalsByName.set(name, targetLiteralsByName.get(name) ?? formatEnvValue(name, targetValue));
    else if (!sourceValue) pendingNames.push(name);
  }

  if (pendingNames.length > 0 && !(process.stdin.isTTY && process.stdout.isTTY)) {
    if (options.error) throw new Error(`Set these variables in "${targetPath}": ${pendingNames.join(', ')}.`);
    return;
  }

  for (const name of pendingNames) {
    // oxlint-disable-next-line no-await-in-loop -- Keep one prompt active at a time.
    const answer = await input({ message: name });
    if (answer) literalsByName.set(name, formatEnvValue(name, answer));
  }

  await writeFile(targetPath, buildEnvText(sourceText, literalsByName), 'utf8');
}

try {
  program
    .name('envify')
    .description('Create or update an environment file from a template.')
    .option('-s, --source <path>', 'template file (default: .env.example)')
    .option('-t, --target <path>', 'destination file (default: .env)')
    .option('-e, --error', 'fail if values are missing and interactive input is unavailable')
    .parse();

  await updateEnv(program.opts<CliOptions>());
} catch (error) {
  if (error instanceof Error && error.name === 'ExitPromptError') {
    process.exitCode = 130;
  } else {
    process.stderr.write(`envify: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
