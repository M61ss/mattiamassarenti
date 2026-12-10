import type { Locale } from "../../i18n/config";

/** A string in every supported language. */
export type Localized = Record<Locale, string>;

/**
 * Everything the assistant knows, as plain serialisable data. It is built once
 * from the content collections (see `source.ts`) and feeds both the scripted
 * shell commands in the browser and the knowledge pack sent to the model.
 */
export interface AssistantData {
  siteUrl: string;
  profile: {
    name: string;
    role: Localized;
    tagline: Localized;
    bio: Localized;
    city: string;
    country: Localized;
    timeZone: string;
    email: string;
    socials: { label: string; handle: string; href: string }[];
  };
  career: {
    period: Localized;
    title: Localized;
    institution: Localized;
    place: string;
    description: Localized;
    grade?: string;
  }[];
  skills: { title: Localized; items: string[] }[];
  projects: {
    id: string;
    title: Localized;
    summary: Localized;
    description: Localized;
    status: "completed" | "in-progress";
    year: number;
    context: Localized;
    team: string[];
    stack: string[];
    highlights: { value: string; label: Localized }[];
    links: { label: Localized; href: string }[];
  }[];
}

/** The subset the browser shell needs: long descriptions stay on the server. */
export type ShellData = Omit<AssistantData, "career" | "projects" | "profile"> & {
  profile: Omit<AssistantData["profile"], "bio">;
  projects: Omit<AssistantData["projects"][number], "description" | "context" | "team" | "highlights" | "links">[];
};

export function toShellData(data: AssistantData): ShellData {
  const { bio: _bio, ...profile } = data.profile;
  return {
    siteUrl: data.siteUrl,
    profile,
    skills: data.skills,
    projects: data.projects.map(({ id, title, summary, status, year, stack }) => ({
      id,
      title,
      summary,
      status,
      year,
      stack,
    })),
  };
}
