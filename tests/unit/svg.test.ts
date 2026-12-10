import { describe, expect, it } from "vitest";
import { arcLength, arcPath, polar, radialTicks, round, seeded } from "../../src/lib/svg";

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
});
