import { defineConfig } from '@rspress/core';

export default defineConfig({
  base: '/',
  description: 'Environment variables CLI',
  llms: {
    // Rspress omits the home page from the default index.
    llmsTxt: ({ base, description = '', siteOrigin = '', title = 'Envify' }) =>
      `# ${title}\n\n> ${description}\n\n## Documentation\n\n- [Envify guide](${siteOrigin}${base}index.md)\n`,
  },
  root: 'docs',
  siteOrigin: 'https://envify.b12k.com',
  themeConfig: { socialLinks: [{ content: 'https://github.com/b12k/envify', icon: 'github', mode: 'link' }] },
  title: 'Envify',
});
