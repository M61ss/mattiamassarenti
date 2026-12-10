import { describe, expect, it } from "vitest";
import { hiddenBottom } from "../../src/lib/assistant/viewport";

describe("hiddenBottom", () => {
  it("is zero when the whole layout viewport is visible", () => {
    expect(hiddenBottom(844, { height: 844, offsetTop: 0 })).toBe(0);
  });

  it("measures a keyboard that only shrinks the visual viewport", () => {
    expect(hiddenBottom(844, { height: 520, offsetTop: 0 })).toBe(324);
  });

  it("accounts for a visual viewport the browser has scrolled down", () => {
    // iOS Safari pans the visual viewport to keep the focused field in view.
    expect(hiddenBottom(844, { height: 470, offsetTop: 200 })).toBe(174);
  });

  it("never goes negative and rounds subpixel values", () => {
    expect(hiddenBottom(800, { height: 812.4, offsetTop: 0 })).toBe(0);
    expect(hiddenBottom(800, { height: 499.6, offsetTop: 0 })).toBe(300);
  });
});
