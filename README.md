# Envify

`envify` creates or updates an environment file from a template.

[Documentation](https://b12k.github.io/envify/)

```sh
envify
envify -t .env.template -f .env.local
envify --skip
envify --error
```

By default, the command reads `.env.example` and writes `.env` in the current directory.
If the template is missing, Envify reports its path and exits with status 0. Use `--error` to exit
with status 1 in this case.

It uses the template's order and comments, carries over non-empty values for matching
keys from the existing target, and keeps template defaults for the remaining keys. Keys present
only in the old target are removed.

When all values are present, Envify reports whether it synchronized the file or it was already
in sync.

Envify prompts for empty values. Press Enter to leave a value empty. When
interactive input is unavailable and values are missing, the target is left as-is. Use
`-e, --error` to show the target path and missing keys and exit with status 1.
Use `-s, --skip` to write the file without asking for values. Envify lists any keys left empty
after synchronization and exits with status 0.

## Configuration

Place `envify.config.ts` in the directory where you run the command.

```ts
import { defineConfig } from '@b12k/envify';

export default defineConfig({ error: true, file: '.env.local', skip: true, tmpl: '.env.template' });
```

CLI flags override the corresponding config fields. Both `error` and `skip` default to `false`.
Relative template and destination paths are resolved from the current directory.
