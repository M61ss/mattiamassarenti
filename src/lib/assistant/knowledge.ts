import type { AssistantData } from "./data";

const paragraphs = (value: string) =>
  value
    .split(/\n\s*\n/)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter(Boolean);

const url = (siteUrl: string, path: string) => new URL(path, siteUrl).href;

/**
 * Turn the site's content into the fact sheet the model answers from. It is
 * plain text in English (the model translates when answering in Italian) and
 * it is deterministic: the same content always yields the same pack, which
 * keeps the prompt cacheable.
 */
export function buildKnowledgePack(data: AssistantData): string {
  const { profile, siteUrl } = data;
  const out: string[] = [];

  out.push("# Profile");
  out.push(`Name: ${profile.name}`);
  out.push(`Role: ${profile.role.en}`);
  out.push(`Based in: ${profile.city}, ${profile.country.en} (time zone ${profile.timeZone})`);
  out.push(`Tagline: ${profile.tagline.en}`);
  out.push(...paragraphs(profile.bio.en));
  out.push(`Email: ${profile.email}`);
  for (const social of profile.socials) out.push(`${social.label}: ${social.href}`);

  out.push("", "# Education and career (most recent first)");
  for (const entry of data.career) {
    out.push(`## ${entry.period.en}: ${entry.title.en}`);
    out.push(`Institution: ${entry.institution.en}, ${entry.place}`);
    if (entry.grade) out.push(`Final grade: ${entry.grade}`);
    out.push(...paragraphs(entry.description.en));
  }

  out.push("", "# Skills");
  for (const group of data.skills) out.push(`${group.title.en}: ${group.items.join(", ")}`);

  out.push("", "# Projects");
  for (const project of data.projects) {
    out.push(`## ${project.title.en} (id: ${project.id})`);
    out.push(`Status: ${project.status === "completed" ? "completed" : "in progress"}; year: ${project.year}`);
    out.push(`Context: ${project.context.en}`);
    if (project.team.length > 0) out.push(`Team: Mattia with ${project.team.join(", ")}`);
    out.push(`Stack: ${project.stack.join(", ")}`);
    out.push(`Summary: ${project.summary.en}`);
    out.push(...paragraphs(project.description.en));
    for (const highlight of project.highlights) out.push(`Key figure: ${highlight.value} (${highlight.label.en})`);
    out.push(`Page: ${url(siteUrl, `/projects/${project.id}`)}`);
    for (const link of project.links) out.push(`${link.label.en}: ${url(siteUrl, link.href)}`);
  }

  out.push("", "# Site pages");
  out.push(`Home: ${url(siteUrl, "/")}`);
  out.push(`About (career, skills, contacts): ${url(siteUrl, "/about")}`);
  out.push(`Projects: ${url(siteUrl, "/projects")}`);
  out.push(`Italian version: ${url(siteUrl, "/it/")}`);

  return out.join("\n");
}
