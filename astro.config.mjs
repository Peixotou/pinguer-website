import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://pinguer.com.br',
  output: 'static',
  integrations: [react()],
  build: { inlineStylesheets: 'auto' },
  vite: { build: { cssCodeSplit: true } }
});
