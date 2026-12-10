import { dictionaries, format, localizePath, switchLocalePath } from "../../i18n";
import { isLocale, localeTags, locales, type Locale } from "../../i18n/config";
import type { ShellData } from "./data";
import type { CommandArity } from "./parser";

export type Tone = "muted" | "accent" | "amber" | "alert";
/** A run of text; with `href` it renders as a link. */
export interface Segment {
  text: string;
  href?: string;
  tone?: Tone;
}
export type Line = Segment[];

export type Effect =
  | { type: "clear" }
  | { type: "navigate"; path: string }
  | { type: "locale"; locale: Locale; path: string }
  | { type: "glow"; value: "full" | "low" };

export interface CommandResult {
  lines: Line[];
  effect?: Effect;
}

export interface CommandContext {
  locale: Locale;
  data: ShellData;
  /** Lines typed so far this session, oldest first. */
  history: readonly string[];
  glow: "full" | "low";
  now: Date;
  /** Current pathname, used to keep the page when switching language. */
  pathname: string;
}

interface Command extends CommandArity {
  usage?: string;
  /** Hidden commands are easter eggs: they work but `help` does not list them. */
  hidden?: boolean;
  candidates?: (ctx: Pick<CommandContext, "data">) => string[];
  run: (args: string[], ctx: CommandContext) => CommandResult;
}

const pages = { home: "/", about: "/about", projects: "/projects", resume: "/resume" } as const;
type Page = keyof typeof pages;
const isPage = (value: string): value is Page => Object.hasOwn(pages, value);

const text = (value: string, tone?: Tone): Segment => (tone ? { text: value, tone } : { text: value });
const line = (...segments: (Segment | string)[]): Line =>
  segments.map((segment) => (typeof segment === "string" ? { text: segment } : segment));
const say = (value: string, tone?: Tone): CommandResult => ({
  lines: [[text(value, tone)]],
});

const strings = (ctx: CommandContext) => dictionaries[ctx.locale].shell;

function findProject(query: string, data: ShellData) {
  const q = query.toLowerCase();
  return (
    data.projects.find((p) => p.id === q) ??
    data.projects.find((p) => p.id.startsWith(q)) ??
    (q.length >= 3 ? data.projects.find((p) => locales.some((l) => p.title[l].toLowerCase().includes(q))) : undefined)
  );
}

function unknownArg(ctx: CommandContext, value: string, options: string[]): CommandResult {
  return say(format(strings(ctx).unknownArg, { value, options: options.join(", ") }), "alert");
}

function requireArg(ctx: CommandContext, args: string[], usage: string): string | CommandResult {
  const [value] = args;
  if (value) return value.toLowerCase();
  return say(format(strings(ctx).missingArg, { usage }), "alert");
}

export const commands: Record<string, Command> = {
  help: {
    min: 0,
    max: 0,
    run: (_args, ctx) => {
      const s = strings(ctx);
      const visible = Object.entries(commands).filter(([, command]) => !command.hidden);
      const width = Math.max(...visible.map(([name, command]) => (command.usage ?? name).length));
      return {
        lines: [
          line(text(s.helpTitle, "accent")),
          ...visible.map(([name, command]) =>
            line(
              text(`  ${(command.usage ?? name).padEnd(width)}  `),
              text(s.commands[name as keyof typeof s.commands] ?? "", "muted"),
            ),
          ),
          line(text(s.helpFooter, "muted")),
        ],
      };
    },
  },

  whoami: { min: 0, max: 0, run: (_args, ctx) => say(strings(ctx).whoami) },

  about: {
    min: 0,
    max: 0,
    run: (_args, ctx) => {
      const s = strings(ctx);
      const { profile } = ctx.data;
      return {
        lines: [
          line(text(profile.name, "accent"), text(` · ${profile.role[ctx.locale]}`)),
          line(profile.tagline[ctx.locale]),
          line(
            text(
              format(s.aboutBased, {
                city: profile.city,
                country: profile.country[ctx.locale],
              }),
              "muted",
            ),
          ),
          line(`${s.aboutMore} `, {
            text: localizePath(pages.about, ctx.locale),
            href: localizePath(pages.about, ctx.locale),
          }),
        ],
      };
    },
  },

  skills: {
    min: 0,
    max: 0,
    run: (_args, ctx) => {
      const groups = ctx.data.skills;
      const count = groups.reduce((total, group) => total + group.items.length, 0);
      return {
        lines: [
          line(
            text(
              format(strings(ctx).skillsTitle, {
                count,
                groups: groups.length,
              }),
              "accent",
            ),
          ),
          ...groups.map((group) => line(text(`${group.title[ctx.locale]}: `, "amber"), group.items.join(", "))),
        ],
      };
    },
  },

  projects: {
    min: 0,
    max: 0,
    run: (_args, ctx) => {
      const s = strings(ctx);
      return {
        lines: [
          line(text(s.projectsTitle, "accent")),
          ...ctx.data.projects.map((project) =>
            line(
              text(`  ${project.id}`, "accent"),
              ` · ${project.title[ctx.locale]} · ${project.year} · `,
              project.status === "completed"
                ? text(s.projectStatus.completed, "muted")
                : text(s.projectStatus.inProgress, "amber"),
            ),
          ),
          line(text(s.projectsHint, "muted")),
        ],
      };
    },
  },

  project: {
    min: 1,
    max: 1,
    usage: "project <id>",
    candidates: ({ data }) => data.projects.map((p) => p.id),
    run: (args, ctx) => {
      const query = requireArg(ctx, args, "project <id>");
      if (typeof query !== "string") return query;
      const s = strings(ctx);
      const project = findProject(query, ctx.data);
      if (!project) {
        return say(
          format(s.projectNotFound, {
            query,
            ids: ctx.data.projects.map((p) => p.id).join(", "),
          }),
          "alert",
        );
      }
      const href = localizePath(`/projects/${project.id}`, ctx.locale);
      const status = project.status === "completed" ? s.projectStatus.completed : s.projectStatus.inProgress;
      return {
        lines: [
          line(text(project.title[ctx.locale], "accent")),
          line(project.summary[ctx.locale]),
          line(text(`${status} · ${project.year}`, project.status === "completed" ? "muted" : "amber")),
          line(text(`${s.projectStack}: `, "muted"), project.stack.join(", ")),
          line({ text: `${s.projectOpen} →`, href }),
        ],
      };
    },
  },

  contact: {
    min: 0,
    max: 0,
    run: (_args, ctx) => {
      const { profile } = ctx.data;
      return {
        lines: [
          line(strings(ctx).contactIntro),
          line(text("  email     ", "muted"), {
            text: profile.email,
            href: `mailto:${profile.email}`,
          }),
          ...profile.socials.map((social) =>
            line(text(`  ${social.label.toLowerCase().padEnd(10)}`, "muted"), {
              text: social.handle,
              href: social.href,
            }),
          ),
        ],
      };
    },
  },

  goto: {
    min: 1,
    max: 1,
    usage: "goto <home|about|projects|resume>",
    candidates: () => Object.keys(pages),
    run: (args, ctx) => {
      const page = requireArg(ctx, args, "goto <home|about|projects|resume>");
      if (typeof page !== "string") return page;
      if (!isPage(page)) return unknownArg(ctx, page, Object.keys(pages));
      return {
        lines: [line(text(format(strings(ctx).gotoDone, { page: strings(ctx).pages[page] }), "muted"))],
        effect: {
          type: "navigate",
          path: localizePath(pages[page], ctx.locale),
        },
      };
    },
  },

  lang: {
    min: 1,
    max: 1,
    usage: "lang <en|it>",
    candidates: () => [...locales],
    run: (args, ctx) => {
      const target = requireArg(ctx, args, "lang <en|it>");
      if (typeof target !== "string") return target;
      if (!isLocale(target)) return unknownArg(ctx, target, [...locales]);
      const s = strings(ctx);
      if (target === ctx.locale) return say(format(s.langAlready, { name: s.langNames[target] }), "muted");
      return {
        lines: [line(text(format(s.langSwitching, { name: s.langNames[target] }), "muted"))],
        effect: {
          type: "locale",
          locale: target,
          path: switchLocalePath(ctx.pathname, target),
        },
      };
    },
  },

  clear: {
    min: 0,
    max: 0,
    run: () => ({ lines: [], effect: { type: "clear" } }),
  },

  history: {
    min: 0,
    max: 0,
    run: (_args, ctx) => {
      if (ctx.history.length === 0) return say(strings(ctx).historyEmpty, "muted");
      const width = String(ctx.history.length).length;
      return {
        lines: ctx.history.map((entry, index) => line(text(`${String(index + 1).padStart(width)}  `, "muted"), entry)),
      };
    },
  },

  date: {
    min: 0,
    max: 0,
    run: (_args, ctx) => {
      const tag = localeTags[ctx.locale].intl;
      const timeZone = ctx.data.profile.timeZone;
      const time = new Intl.DateTimeFormat(tag, {
        timeZone,
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(ctx.now);
      const date = new Intl.DateTimeFormat(tag, {
        timeZone,
        weekday: "long",
        day: "numeric",
        month: "long",
      }).format(ctx.now);
      return say(format(strings(ctx).date, { time, date }));
    },
  },

  theme: {
    min: 0,
    max: 0,
    run: (_args, ctx) => {
      const value = ctx.glow === "low" ? "full" : "low";
      const s = strings(ctx);
      return {
        lines: [line(text(value === "low" ? s.themeLow : s.themeFull, "muted"))],
        effect: { type: "glow", value },
      };
    },
  },

  sudo: {
    min: 0,
    max: Number.POSITIVE_INFINITY,
    run: (_args, ctx) => say(strings(ctx).sudo, "alert"),
  },

  coffee: {
    min: 0,
    max: 0,
    hidden: true,
    run: (_args, ctx) => say(strings(ctx).coffee, "amber"),
  },

  "self-destruct": {
    min: 0,
    max: 0,
    hidden: true,
    run: (_args, ctx) => ({
      lines: [line(text(strings(ctx).selfDestructCount, "alert")), line(text(strings(ctx).selfDestructAbort, "muted"))],
    }),
  },

  xyzzy: {
    min: 0,
    max: 0,
    hidden: true,
    run: (_args, ctx) => say(strings(ctx).xyzzy, "muted"),
  },
};

/** Arity table for the parser. */
export const commandArity: Record<string, CommandArity> = Object.fromEntries(
  Object.entries(commands).map(([name, { min, max }]) => [name, { min, max }]),
);

/** Names offered by Tab completion: hidden commands stay hidden. */
export const visibleCommandNames = Object.entries(commands)
  .filter(([, command]) => !command.hidden)
  .map(([name]) => name);

export const argumentCandidates = (command: string, data: ShellData): string[] =>
  (Object.hasOwn(commands, command) && commands[command].candidates?.({ data })) || [];

export function runCommand(name: string, args: string[], ctx: CommandContext): CommandResult {
  const command = Object.hasOwn(commands, name) ? commands[name] : undefined;
  if (!command) return say(dictionaries[ctx.locale].shell.refused, "alert");
  return command.run(args, ctx);
}

/** Plain-text rendering of a result, for the live region and for tests. */
export const toPlainText = (lines: Line[]): string =>
  lines
    .map((segments) =>
      segments
        .map((segment) => segment.text)
        .join("")
        .trimEnd(),
    )
    .join("\n");
