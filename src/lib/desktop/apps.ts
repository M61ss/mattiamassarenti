/**
 * The desktop's apps and windows. Shared by the pages (which render the
 * windows) and the window manager (which opens them), so a route and its
 * window can never disagree.
 */

export const appIds = ["about", "projects", "jarvis", "resume", "settings", "trash"] as const;
export type AppId = (typeof appIds)[number];

/** A window is an app, one project file, or the 404 dialog. */
export type WindowId = AppId | `project:${string}` | "notfound";

export interface Size {
  width: number;
  height: number;
}

interface AppSpec {
  /** Locale-neutral route, for apps that are also pages. */
  route?: string;
  size: Size;
  minSize: Size;
}

export const apps: Record<AppId, AppSpec> = {
  about: { route: "/about", size: { width: 920, height: 680 }, minSize: { width: 380, height: 300 } },
  projects: { route: "/projects", size: { width: 760, height: 540 }, minSize: { width: 360, height: 280 } },
  jarvis: { size: { width: 560, height: 460 }, minSize: { width: 340, height: 260 } },
  resume: { route: "/resume", size: { width: 800, height: 700 }, minSize: { width: 380, height: 300 } },
  settings: { size: { width: 540, height: 520 }, minSize: { width: 340, height: 280 } },
  trash: { size: { width: 600, height: 420 }, minSize: { width: 360, height: 260 } },
};

const projectSpec: AppSpec = { size: { width: 960, height: 700 }, minSize: { width: 380, height: 300 } };
const notFoundSpec: AppSpec = { size: { width: 520, height: 420 }, minSize: { width: 320, height: 260 } };

export const isAppId = (value: string): value is AppId => (appIds as readonly string[]).includes(value);

export function specFor(id: WindowId): AppSpec {
  if (id === "notfound") return notFoundSpec;
  if (id.startsWith("project:")) return projectSpec;
  return apps[id as AppId];
}

/** The project id of a project window, or null. */
export const projectOf = (id: WindowId): string | null => (id.startsWith("project:") ? id.slice(8) : null);

/** The window a locale-neutral path opens: "/about" -> "about", "/projects/x" -> "project:x", "/" -> null. */
export function windowForPath(path: string): WindowId | null {
  const parts = path.split("/").filter(Boolean);
  if (parts.length === 0) return null;
  if (parts[0] === "projects" && parts.length === 2 && parts[1]) return `project:${parts[1]}`;
  if (parts.length !== 1) return null;
  const app = appIds.find((id) => apps[id].route === `/${parts[0]}`);
  return app ?? null;
}

/** The locale-neutral route of a window, or null for apps that are not pages. */
export function pathForWindow(id: WindowId): string | null {
  const project = projectOf(id);
  if (project) return `/projects/${project}`;
  if (id === "notfound") return null;
  return apps[id as AppId].route ?? null;
}

/** The app a window belongs to, for the dock: project files belong to Projects. */
export const appOf = (id: WindowId): AppId | null => (isAppId(id) ? id : null);
