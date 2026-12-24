import { defineConfig } from '@rspress/core';

export default defineConfig({
  base: '/envify/',
  description: 'Environment variables CLI',
  llms: {
    // Rspress omits the home page from the default index.
    llmsTxt: ({ base, description = '', siteOrigin = '', title = 'Envify' }) =>
      `# ${title}\n\n> ${description}\n\n## Documentation\n\n- [Envify guide](${siteOrigin}${base}index.md)\n`,
  },
  root: 'docs',
  siteOrigin: 'https://b12k.github.io',
  themeConfig: { socialLinks: [{ content: 'https://github.com/b12k/envify', icon: 'github', mode: 'link' }] },
  title: 'Envify',
});
