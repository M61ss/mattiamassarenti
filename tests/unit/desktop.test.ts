import { describe, expect, it } from "vitest";
import { apps, pathForWindow, specFor, windowForPath } from "../../src/lib/desktop/apps";
import {
  cascade,
  constrain,
  coverage,
  fitSize,
  grip,
  inside,
  maximized,
  pushAway,
  resize,
  type Rect,
  type WorkArea,
} from "../../src/lib/desktop/geometry";

const area: WorkArea = { top: 36, bottom: 820, width: 1440 };

describe("windows and routes", () => {
  it("maps pages to windows and back", () => {
    expect(windowForPath("/")).toBeNull();
    expect(windowForPath("/about")).toBe("about");
    expect(windowForPath("/about/")).toBe("about");
    expect(windowForPath("/projects")).toBe("projects");
    expect(windowForPath("/projects/gpu-correlation")).toBe("project:gpu-correlation");
    expect(windowForPath("/resume")).toBe("resume");
    expect(windowForPath("/nowhere")).toBeNull();
    expect(windowForPath("/projects/a/b")).toBeNull();
    expect(pathForWindow("project:online-rag")).toBe("/projects/online-rag");
    expect(pathForWindow("about")).toBe("/about");
    expect(pathForWindow("jarvis")).toBeNull();
    expect(pathForWindow("notfound")).toBeNull();
  });

  it("only gives routes to apps that are pages", () => {
    expect(windowForPath("/jarvis")).toBeNull();
    expect(windowForPath("/settings")).toBeNull();
    expect(specFor("project:x").size.width).toBeGreaterThan(apps.projects.size.width);
  });
});

describe("geometry", () => {
  it("fits a window inside a small work area", () => {
    expect(fitSize({ width: 2000, height: 2000 }, area)).toEqual({ width: 1408, height: 752 });
  });

  it("keeps the title bar reachable", () => {
    const off = constrain({ x: -5000, y: -40, width: 600, height: 400 }, area);
    expect(off.x).toBe(grip.horizontal - 600);
    expect(off.y).toBe(area.top);
    const low = constrain({ x: 5000, y: 5000, width: 600, height: 400 }, area);
    expect(low.x).toBe(area.width - grip.horizontal);
    expect(low.y).toBe(area.bottom - grip.vertical);
  });

  it("cascades new windows and keeps them inside", () => {
    const first = cascade({ width: 600, height: 400 }, area, 2);
    const second = cascade({ width: 600, height: 400 }, area, 3);
    expect(second.x - first.x).toBe(28);
    expect(second.y - first.y).toBe(28);
    for (let n = 0; n < 8; n++) {
      const rect = cascade({ width: 1300, height: 700 }, area, n);
      expect(rect).toEqual(inside(rect, area));
    }
  });

  it("resizes from any edge without going below the minimum", () => {
    const start = { x: 100, y: 100, width: 500, height: 400 };
    const min = { width: 300, height: 200 };
    expect(resize(start, "se", 50, 30, min, area)).toEqual({ x: 100, y: 100, width: 550, height: 430 });
    expect(resize(start, "w", 400, 0, min, area)).toEqual({ x: 300, y: 100, width: 300, height: 400 });
    expect(resize(start, "n", -200, -200, min, area)).toEqual({ x: 100, y: area.top, width: 500, height: 464 });
    expect(resize(start, "n", 0, 400, min, area)).toEqual({ x: 100, y: 300, width: 500, height: 200 });
  });

  it("maximizes to the whole work area", () => {
    expect(maximized(area)).toEqual({ x: 0, y: 36, width: 1440, height: 784 });
  });
});

describe("windows and the desktop icons", () => {
  const screen: Rect = { x: 0, y: 36, width: 1000, height: 600 };

  it("measures how much of the screen the windows cover, overlaps once", () => {
    expect(coverage([], screen)).toBe(0);
    expect(coverage([{ x: 0, y: 36, width: 500, height: 600 }], screen)).toBe(0.5);
    const overlapping = [
      { x: 0, y: 36, width: 500, height: 600 },
      { x: 250, y: 36, width: 500, height: 600 },
    ];
    expect(coverage(overlapping, screen)).toBe(0.75);
    // Hanging off the screen counts only the part on it.
    expect(coverage([{ x: -500, y: 36, width: 1000, height: 300 }], screen)).toBe(0.25);
    expect(coverage([{ x: 0, y: 0, width: 2000, height: 2000 }], screen)).toBe(1);
  });

  const icon: Rect = { x: 400, y: 300, width: 90, height: 90 };

  it("leaves icons no window touches where they are", () => {
    const [pushed] = pushAway([icon], [{ x: 600, y: 300, width: 200, height: 200 }], screen);
    expect(pushed).toEqual({ x: 0, y: 0, direction: null });
  });

  it("pushes an icon the shortest way out from under a window", () => {
    // The window covers the icon's right edge: the icon moves left, clear of it.
    const [pushed] = pushAway([icon], [{ x: 470, y: 200, width: 300, height: 300 }], screen, [], 12);
    expect(pushed!.direction).toBe("left");
    expect(icon.x + pushed!.x + icon.width).toBeLessThanOrEqual(470 - 12);
    expect(pushed!.y).toBe(0);
  });

  it("keeps pushing the same way as the window moves on", () => {
    // Past the icon's middle the shortest way out would flip to the other side.
    const window_ = { x: 200, y: 200, width: 300, height: 300 };
    const [fresh] = pushAway([icon], [window_], screen);
    const [carried] = pushAway([icon], [window_], screen, ["left"]);
    expect(fresh!.direction).toBe("right");
    expect(carried!.direction).toBe("left");
  });

  it("never pushes an icon off the screen", () => {
    const corner: Rect = { x: 0, y: 36, width: 90, height: 90 };
    const [pushed] = pushAway([corner], [{ x: 40, y: 36, width: 300, height: 300 }], screen, ["left"]);
    expect(pushed!.direction).not.toBe("left");
    expect(corner.x + pushed!.x).toBeGreaterThanOrEqual(0);
  });

  it("moves an icon on when a pushed one lands on it", () => {
    const neighbour: Rect = { x: 300, y: 300, width: 90, height: 90 };
    const [first, second] = pushAway([icon, neighbour], [{ x: 470, y: 200, width: 300, height: 300 }], screen, [], 12);
    expect(second!.direction).toBe("left");
    expect(neighbour.x + second!.x + neighbour.width).toBeLessThanOrEqual(icon.x + first!.x);
  });
});

describe("pushed icons and the text on the wallpaper", () => {
  it("lands a pushed icon off the text when there is another way out", () => {
    const screen: Rect = { x: 0, y: 36, width: 1000, height: 600 };
    const icon: Rect = { x: 400, y: 300, width: 90, height: 90 };
    const window_ = { x: 470, y: 200, width: 300, height: 300 };
    const text = { x: 100, y: 250, width: 290, height: 200 };
    const [free] = pushAway([icon], [window_], screen, [], 12);
    const [polite] = pushAway([icon], [window_], screen, [], 12, [text]);
    expect(free!.direction).toBe("left");
    expect(polite!.direction).not.toBe("left");
  });
});
