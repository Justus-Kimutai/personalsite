import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date().optional(),
    category: z.enum(['Esther', 'Nehemiah', 'Proverbs', 'Psalms']),
    signoff: z.string().optional(),
  }),
});

export const collections = { blog };
