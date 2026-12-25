import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      order: z.number(),
      kind: z.enum(['Mobile app', 'Web app', 'Website', 'API', 'Tool']),
      headline: z.string(),
      summary: z.string(),
      features: z.array(z.string()),
      // Panel colour, and the text colour on top of it
      color: z.string().default('#1a1a1c'),
      ink: z.string().default('#ffffff'),
      icon: image().optional(),
      // The first screen sits in the middle. Projects without screens are listed as text.
      screens: z.array(z.object({ src: image(), alt: z.string() })).default([]),
      link: z.object({ store: z.string(), url: z.url() }).optional(),
    }),
});

export const collections = { projects };
