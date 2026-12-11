# Envify

`envify` creates or updates an environment file from a template.

[Documentation](https://b12k.github.io/envify/)

```sh
envify
envify -s .env.template -t .env.local
envify --error
```

By default, the command reads `.env.example` and writes `.env` in the current directory.
It uses the template's order and comments, carries over non-empty values for matching
keys from the existing target, and keeps template defaults for the remaining keys. Keys present
only in the old target are removed.

Envify prompts for empty values. Press Enter to leave a value empty. When
interactive input is unavailable and values are missing, the target is left as-is. Use
`-e, --error` to show the target path and missing keys and exit with status 1.

## Configuration

Place `envify.config.ts` in the directory where you run the command.

```ts
import { defineConfig } from '@b12k/envify';

export default defineConfig({ source: '.env.template', target: '.env.local' });
```

CLI flags override the corresponding config fields. Relative source and target paths are resolved
from the current directory.
