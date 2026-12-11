# Envify

`envify` creates or updates an environment file from a template.

## Quick start

Create `.env.example` in your working directory.

```dotenv
PORT=3000
API_KEY=
```

Run `envify`. It keeps the template default for `PORT`, prompts for `API_KEY`, and writes `.env`.

```sh
envify
```

## Merge behavior

Envify uses the template's key order and comments. For each key in the template, it keeps a
non-empty value from the existing target when available, then falls back to the template value.
Keys present only in the existing target are removed.

The prompt displays your input as text. Press Enter to leave a value empty. If input is
unavailable and keys still need values, the target stays as-is. Use `--error` to report the target
path and missing keys and exit with status 1.

## Options

| Option                | Description                                                |
| --------------------- | ---------------------------------------------------------- |
| `-s, --source <path>` | Template path. Defaults to `.env.example`.                 |
| `-t, --target <path>` | Destination path. Defaults to `.env`.                      |
| `-e, --error`         | Report missing keys when interactive input is unavailable. |

Relative paths are resolved from the directory where you run `envify`.

```sh
envify --source .env.template --target .env.local
```

## Configuration

Use `envify.config.ts` in the working directory to set defaults. CLI flags override the
corresponding config fields.

```ts
import { defineConfig } from '@b12k/envify';

export default defineConfig({ source: '.env.template', target: '.env.local' });
```

## Run from source

From the repository root, install dependencies and build the CLI.

```sh
pnpm install --frozen-lockfile
pnpm build
node dist/cli.js --help
```
