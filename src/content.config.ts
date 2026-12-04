import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const work = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/work' }),
  schema: z.object({
    title: z.string(),
    context: z.string(),
    summary: z.string(),
    order: z.number(),
    // the Work list's columns (v3, M4.4)
    year: z.string(),
    kind: z.enum(['Research', 'Thesis', 'Side project']),
    // every number shown in the copy, with where it comes from
    numbers: z.array(z.object({ value: z.string(), source: z.string() })),
    description: z.string(),
  }),
});

export const collections = { work };
