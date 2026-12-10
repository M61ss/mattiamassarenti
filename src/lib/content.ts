import { getCollection, getEntry } from "astro:content";

export async function getProfile() {
  const entry = await getEntry("profile", "me");
  if (!entry) throw new Error("Missing profile entry 'me' in src/content/profile.yaml");
  return entry.data;
}

export const getCareer = async () => (await getCollection("career")).sort((a, b) => a.data.order - b.data.order);
export const getSkillGroups = async () => (await getCollection("skills")).sort((a, b) => a.data.order - b.data.order);
export const getProjects = async () => (await getCollection("projects")).sort((a, b) => a.data.order - b.data.order);

/** Split a localized multi-paragraph field into paragraphs. */
export const paragraphs = (text: string): string[] =>
  text
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
