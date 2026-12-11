import { defineConfig } from '@rspress/core';

export default defineConfig({
  base: '/envify/',
  description: 'Environment variables CLI',
  siteOrigin: 'https://b12k.github.io',
  themeConfig: { socialLinks: [{ content: 'https://github.com/b12k/envify', icon: 'github', mode: 'link' }] },
  title: 'Envify',
});
