interface EnvifyConfig {
  source?: string;
  target?: string;
}

function defineConfig(config: EnvifyConfig) {
  return config;
}

export type { EnvifyConfig };
export { defineConfig };
