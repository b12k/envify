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

When all values are present, Envify reports whether it synchronized the file or it was already
in sync.

The prompt displays your input as text. Press Enter to leave a value empty. If input is
unavailable and keys still need values, the target stays as-is. Use `--error` to report the target
path and missing keys and exit with status 1.

Use `--skip` to synchronize the target without prompts. Envify leaves missing values empty and
reports them after writing the file. With `--skip`, missing values are allowed even if you also
pass `--error`.

## Options

| Option              | Description                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------- |
| `-t, --tmpl <path>` | Template path. Defaults to `.env.example`.                                                    |
| `-f, --file <path>` | Destination path. Defaults to `.env`.                                                         |
| `-e, --error`       | Exit with status 1 if the template is missing or values are needed without interactive input. |
| `-s, --skip`        | Synchronize without asking for missing values.                                                |

Relative paths are resolved from the directory where you run `envify`.
If the template is missing, Envify reports its path. The exit status is 0 unless you pass `--error`.

```sh
envify --tmpl .env.template --file .env.local
```

## Configuration

Use `envify.config.ts` in the working directory to set defaults. CLI flags override the
corresponding config fields. Both `error` and `skip` default to `false`.

```ts
import { defineConfig } from '@b12k/envify';

export default defineConfig({ error: true, file: '.env.local', skip: true, tmpl: '.env.template' });
```

## Run from source

From the repository root, install dependencies and build the CLI.

```sh
pnpm install --frozen-lockfile
pnpm build
node dist/cli.js --help
```
