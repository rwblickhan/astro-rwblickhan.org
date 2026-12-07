import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";

// Accepts YAML dates/timestamps or ISO strings. Values are treated as UTC.
const date = z.coerce.date();

const creativeWriting = defineCollection({
  loader: glob({
    pattern: "**/*.md",
    base: "./src/content/creativewriting",
  }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    type: z.enum(["fiction", "poetry"]).default("fiction"),
    lastUpdatedDate: date,
  }),
});

const logs = defineCollection({
  loader: glob({
    pattern: "**/*.md",
    base: "./src/content/logs",
  }),
  schema: z.object({
    title: z.string(),
    lastUpdatedDate: date,
  }),
});

const evergreen = defineCollection({
  loader: glob({
    pattern: "**/*.md",
    base: "./src/content/evergreen",
  }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    lastUpdatedDate: date,
    floatImages: z.boolean().optional(),
  }),
});

const newsletters = defineCollection({
  loader: glob({
    pattern: "**/*.md",
    base: "./src/content/newsletters",
  }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    lastUpdatedDate: date,
    publicationDate: date,
    season: z.number(),
    floatImages: z.boolean().optional(),
  }),
});

export const collections = {
  creativeWriting,
  logs,
  evergreen,
  newsletters,
};

export type Collection = keyof typeof collections;
