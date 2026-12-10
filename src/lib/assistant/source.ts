import { getCareer, getProfile, getProjects, getSkillGroups } from "../content";
import type { AssistantData } from "./data";

/** Collect the assistant's data from the content collections (build time only). */
export async function getAssistantData(site: URL | undefined): Promise<AssistantData> {
  const [profile, career, skills, projects] = await Promise.all([
    getProfile(),
    getCareer(),
    getSkillGroups(),
    getProjects(),
  ]);
  return {
    siteUrl: (site ?? new URL("https://mattiamassarenti.com")).href,
    profile: {
      name: profile.name,
      role: profile.role,
      tagline: profile.tagline,
      bio: profile.bio,
      city: profile.location.city,
      country: profile.location.country,
      timeZone: profile.location.timeZone,
      email: profile.email,
      socials: profile.socials.map(({ label, handle, href }) => ({
        label,
        handle,
        href,
      })),
    },
    career: career.map(({ data }) => ({
      period: data.period,
      title: data.title,
      institution: data.institution,
      place: data.place,
      description: data.description,
      grade: data.grade,
    })),
    skills: skills.map(({ data }) => ({
      title: data.title,
      items: data.items.map((item) => item.name),
    })),
    projects: projects.map(({ id, data }) => ({
      id,
      title: data.title,
      summary: data.summary,
      description: data.description,
      status: data.status,
      year: data.year,
      context: data.context,
      team: data.team,
      stack: data.stack,
      highlights: data.highlights,
      links: data.links.map(({ label, href }) => ({ label, href })),
    })),
  };
}
