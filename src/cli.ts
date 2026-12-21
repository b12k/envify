#!/usr/bin/env node
import { createPrompt, isEnterKey, makeTheme, useKeypress, usePrefix, useState } from '@inquirer/core';
import { program } from 'commander';
import { cosmiconfig } from 'cosmiconfig';
import { parse } from 'dotenv';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { EnvifyConfig } from './index';

import { buildEnvText, formatEnvValue, getEnvLiterals } from './env';

const DEFAULT_CONFIG: Required<EnvifyConfig> = { error: false, file: '.env', skip: false, tmpl: '.env.example' };

const promptEnvValue = createPrompt<string, { name: string }>(({ name }, done) => {
  const [status, setStatus] = useState<'done' | 'idle'>('idle');
  const [answer, setAnswer] = useState('');
  const prefix = usePrefix({ status });
  const { style } = makeTheme();

  useKeypress((key, readline) => {
    if (isEnterKey(key)) {
      setStatus('done');
      done(answer);
    } else {
      setAnswer(readline.line);
    }
  });

  const label = style.message(`${name}=`, status);
  return `${prefix} ${label}${status === 'done' ? style.answer(answer) : answer}`;
});

function ignoreMissingFile(error: NodeJS.ErrnoException): undefined {
  if (error.code !== 'ENOENT') throw error;
}

async function resolveEnvConfig(options: EnvifyConfig) {
  const cwd = process.cwd();
  const found = await cosmiconfig('envify', { searchStrategy: 'none' }).search(cwd);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Cosmiconfig loads the user configuration.
  const config = found?.config as EnvifyConfig | undefined;
  const templatePath = path.resolve(cwd, options.tmpl ?? config?.tmpl ?? DEFAULT_CONFIG.tmpl);
  const filePath = path.resolve(cwd, options.file ?? config?.file ?? DEFAULT_CONFIG.file);
  const shouldFail = options.error ?? config?.error ?? DEFAULT_CONFIG.error;
  const shouldSkipPrompts = options.skip ?? config?.skip ?? DEFAULT_CONFIG.skip;

  if (!path.relative(templatePath, filePath)) throw new Error('Template and destination must be different files.');
  return { filePath, shouldFail, shouldSkipPrompts, templatePath };
}

async function updateEnv(options: EnvifyConfig) {
  const { filePath, shouldFail, shouldSkipPrompts, templatePath } = await resolveEnvConfig(options);
  const templateText = await readFile(templatePath, 'utf8').catch(ignoreMissingFile);
  if (templateText === undefined) {
    const message = `Template file not found: "${templatePath}"`;
    if (shouldFail) throw new Error(message);
    process.stdout.write(`envify: ${message}\n`);
    return;
  }

  const existingFileText = await readFile(filePath, 'utf8').catch(ignoreMissingFile);
  const fileText = existingFileText ?? '';
  const fileValuesByName = new Map(Object.entries(parse(fileText)));
  const pendingNames: Array<string> = [];
  const literalsByName = new Map<string, string>();
  const fileLiteralsByName = getEnvLiterals(fileText);

  for (const [name, templateValue] of Object.entries(parse(templateText))) {
    const fileValue = fileValuesByName.get(name);
    if (fileValue) literalsByName.set(name, fileLiteralsByName.get(name) ?? formatEnvValue(name, fileValue));
    else if (!templateValue) pendingNames.push(name);
  }

  const hasMissingValues = pendingNames.length > 0;
  if (hasMissingValues && !shouldSkipPrompts) {
    if (!(process.stdin.isTTY && process.stdout.isTTY)) {
      if (shouldFail) throw new Error(`Set these variables in "${filePath}": ${pendingNames.join(', ')}.`);
      return;
    }
    process.stdout.write('Enter missing environment variables\n');

    for (const name of pendingNames) {
      // oxlint-disable-next-line no-await-in-loop -- Keep one prompt active at a time.
      const answer = await promptEnvValue({ name });
      if (answer) literalsByName.set(name, formatEnvValue(name, answer));
    }
  }

  const nextFileText = buildEnvText(templateText, literalsByName);
  const isInSync = existingFileText === nextFileText;
  if (hasMissingValues || !isInSync) await writeFile(filePath, nextFileText, 'utf8');

  if (!hasMissingValues) {
    process.stdout.write(`✔ ${isInSync ? 'Already in sync' : 'Synchronized'}\n  ${filePath}\n`);
  } else if (shouldSkipPrompts) {
    const unfilledNamesText = pendingNames.map((name) => `  - ${name}`).join('\n');
    process.stdout.write(`✔ Synchronized\n  ${filePath}\n\nUnfilled variables\n${unfilledNamesText}\n`);
  }
}

try {
  program
    .name('envify')
    .description('Create or update an environment file from a template.')
    .option('-t, --tmpl <path>', `template file (default: ${DEFAULT_CONFIG.tmpl})`)
    .option('-f, --file <path>', `destination file (default: ${DEFAULT_CONFIG.file})`)
    .option('-s, --skip', 'synchronize without asking for missing values')
    .option('-e, --error', 'fail if the template is missing or values are needed without interactive input')
    .parse();

  await updateEnv(program.opts<EnvifyConfig>());
} catch (error) {
  if (error instanceof Error && error.name === 'ExitPromptError') {
    process.exitCode = 130;
  } else {
    process.stderr.write(`envify: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
