import { describe, expect, it } from "vitest";
import { apps, pathForWindow, specFor, windowForPath } from "../../src/lib/desktop/apps";
import {
  cascade,
  constrain,
  fitSize,
  grip,
  inside,
  maximized,
  resize,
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
