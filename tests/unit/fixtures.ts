import type { AssistantData } from "../../src/lib/assistant/data";
import { toShellData } from "../../src/lib/assistant/data";
import type { CommandContext } from "../../src/lib/assistant/commands";

const both = (en: string, it = `${en} (it)`) => ({ en, it });

export const data: AssistantData = {
  siteUrl: "https://example.test/",
  profile: {
    name: "Ada Tester",
    role: both("AI student", "Studentessa di IA"),
    tagline: both("Makes models fast."),
    bio: both("First paragraph.\n\nSecond   paragraph\nwrapped."),
    city: "Modena",
    country: both("Italy", "Italia"),
    timeZone: "Europe/Rome",
    email: "ada@example.test",
    socials: [{ label: "GitHub", handle: "ada", href: "https://github.com/ada" }],
  },
  career: [
    {
      period: both("2025"),
      title: both("BSc"),
      institution: both("University"),
      place: "Modena",
      description: both("Thesis on RAG."),
      grade: "96/110",
    },
  ],
  skills: [{ title: both("Coding"), items: ["C", "CUDA", "Python"] }],
  projects: [
    {
      id: "gpu-correlation",
      title: both("GPU correlation", "Correlazione su GPU"),
      summary: both("A CUDA port."),
      description: both("Para one.\n\nPara two."),
      status: "completed",
      year: 2026,
      context: both("HPC course"),
      team: ["Bob"],
      stack: ["C", "CUDA"],
      highlights: [{ value: "49.8×", label: both("speed-up") }],
      links: [{ label: both("Repository"), href: "https://github.com/ada/hpc" }],
    },
    {
      id: "eye-tracking",
      title: both("Eye tracking", "Tracciamento oculare"),
      summary: both("Gaze models."),
      description: both("Para."),
      status: "in-progress",
      year: 2026,
      context: both("CV course"),
      team: [],
      stack: ["PyTorch"],
      highlights: [],
      links: [{ label: both("Thesis"), href: "/thesis.pdf" }],
    },
  ],
};

export const shellData = toShellData(data);

export const context = (overrides: Partial<CommandContext> = {}): CommandContext => ({
  locale: "en",
  data: shellData,
  history: [],
  glow: "full",
  now: new Date("2026-12-10T09:30:00Z"),
  pathname: "/projects",
  ...overrides,
});
