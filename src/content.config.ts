import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const work = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/work' }),
  schema: z.object({
    title: z.string(),
    context: z.string(),
    opening: z.string(),                  // under the title, over the sky
    summary: z.string(),
    highlight: z.string().optional(),
    order: z.number(),
    // the Work list's columns (v3, M4.4)
    year: z.string(),
    kind: z.enum(['Research', 'Thesis', 'Side project', 'Production software', 'Hackathon', 'Course project']),
    // every number shown in the copy, with where it comes from
    numbers: z.array(z.object({ value: z.string(), source: z.string() })),
    description: z.string(),
    // v3, M7.1: the case study template's header and closing cards
    role: z.string(),
    result: z.string(),
    paper: z.object({
      title: z.string(), kind: z.string(), school: z.string(), year: z.string(), advisor: z.string().optional(),
      bibtex: z.string(), pdf: z.string().optional(), doi: z.string().optional(), code: z.string().optional(),
      missing: z.string().optional(),   // said plainly when a link isn't public yet
    }).optional(),                        // v4, M14.1: projects that are not papers have none
    credits: z.array(z.string()),
    // v5, M20.1: the home page's paragraphs for this entry (defaults to [summary])
    teaser: z.array(z.string()).optional(),
    // v5, M20.2: links in the closing card, for projects whose code isn't behind a paper
    links: z.array(z.object({ label: z.string(), href: z.string() })).optional(),
  }),
});

export const collections = { work };
