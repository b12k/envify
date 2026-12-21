interface EnvifyConfig {
  error?: boolean;
  file?: string;
  skip?: boolean;
  tmpl?: string;
}

function defineConfig(config: EnvifyConfig) {
  return config;
}

export type { EnvifyConfig };
export { defineConfig };
