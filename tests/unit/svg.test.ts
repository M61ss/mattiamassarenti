import { describe, expect, it } from "vitest";
import { arcLength, arcPath, orbitFrames, polar, radialTicks, seeded } from "../../src/lib/svg";

describe("svg helpers", () => {
  it("measures angles clockwise from twelve o'clock", () => {
    expect(polar(10, 0)).toEqual([0, -10]);
    expect(polar(10, 90)).toEqual([10, 0]);
    expect(polar(10, 180)).toEqual([0, 10]);
  });

  it("draws arcs and measures them", () => {
    expect(arcPath(10, 0, 90)).toBe("M 0 -10 A 10 10 0 0 1 10 0");
    expect(arcLength(10, 180)).toBeCloseTo(Math.PI * 10, 1);
  });

  it("spaces ticks evenly and marks the major ones", () => {
    const ticks = radialTicks(12, 50, 4, { majorEvery: 3 });
    expect(ticks).toHaveLength(12);
    expect(ticks.filter((t) => t.major)).toHaveLength(4);
  });

  it("produces repeatable pseudo-random numbers", () => {
    const a = seeded(42);
    const b = seeded(42);
    const values = Array.from({ length: 5 }, () => a());
    expect(values).toEqual(Array.from({ length: 5 }, () => b()));
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
  });

  it("hides an orbiting node behind the core, and only on the far side", () => {
    const frames = orbitFrames({ radius: 200, flatness: 0.34, rotate: 0, core: 110, samples: 4 });
    const points = frames.path.split(";");
    const opacity = frames.opacity.split(";").map(Number);
    // Right, bottom (near), left, top (far), and back to the start.
    expect(points).toEqual(["200,0", "0,68", "-200,0", "0,-68", "200,0"]);
    expect(opacity[1]).toBe(1);
    expect(opacity[3]).toBe(0);
    expect(opacity[0]).toBeCloseTo(0.8);
    expect(frames.scale.split(";").map(Number)).toEqual([1, 1.25, 1, 0.75, 1]);
  });

  it("goes the other way round when asked", () => {
    const frames = orbitFrames({ radius: 100, flatness: 0.5, rotate: 0, core: 10, samples: 4, reverse: true });
    expect(frames.path.split(";")[1]).toBe("0,-50");
  });
});
