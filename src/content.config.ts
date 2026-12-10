import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";

/** A string in every supported language. Missing translations fail the build. */
export const localized = z.object({ en: z.string().min(1), it: z.string().min(1) });

const link = z.object({
  label: localized,
  href: z.string().min(1),
  kind: z.enum(["repo", "pdf", "site", "mail"]).default("site"),
});

const profile = defineCollection({
  loader: file("src/content/profile.yaml"),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      role: localized,
      tagline: localized,
      bio: localized,
      location: z.object({
        city: z.string(),
        country: localized,
        latitude: z.number(),
        longitude: z.number(),
        timeZone: z.string(),
      }),
      email: z.email(),
      portrait: z.object({ src: image(), alt: localized, show: z.boolean() }),
      socials: z.array(z.object({ id: z.string(), label: z.string(), handle: z.string(), href: z.url() })),
    }),
});

const career = defineCollection({
  loader: glob({ pattern: "*.yaml", base: "src/content/career" }),
  schema: z.object({
    order: z.number().int(),
    period: localized,
    title: localized,
    institution: localized,
    institutionUrl: z.url().optional(),
    place: z.string(),
    description: localized,
    grade: z.string().optional(),
    links: z.array(link).default([]),
  }),
});

const skills = defineCollection({
  loader: file("src/content/skills.yaml"),
  schema: z.object({
    order: z.number().int(),
    title: localized,
    items: z.array(
      z.object({
        name: z.string(),
        /** Cluster used by the network diagram. */
        area: z.enum(["systems", "gpu", "ai", "data", "web", "jvm", "tooling", "os", "embedded"]),
      }),
    ),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: "*.yaml", base: "src/content/projects" }),
  schema: z.object({
    order: z.number().int(),
    title: localized,
    /** One line, shown on the card. */
    summary: localized,
    /** Paragraphs separated by a blank line. */
    description: localized,
    status: z.enum(["completed", "in-progress"]),
    year: z.number().int(),
    context: localized,
    team: z.array(z.string()).default([]),
    stack: z.array(z.string()).min(1),
    highlights: z
      .array(z.object({ value: z.string(), label: localized }))
      .max(4)
      .default([]),
    links: z.array(link).default([]),
    /** Original schematic illustration drawn for the project. */
    schematic: z.enum(["rag-pipeline", "gpu-grid", "eye-scan"]),
  }),
});

export const collections = { profile, career, skills, projects };
