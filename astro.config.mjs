import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';

// Vercel provides the live address, including a custom domain once one is connected.
const live = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export default defineConfig({
  site: live ? `https://${live}` : 'http://localhost:4391',
  integrations: [mdx()],
  vite: { plugins: [tailwindcss()] },
});
