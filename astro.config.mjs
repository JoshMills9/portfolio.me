import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Set `site` to your domain before launch, e.g. site: 'https://example.com'
  integrations: [mdx()],
  vite: { plugins: [tailwindcss()] },
});
