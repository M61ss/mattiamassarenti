import { describe, expect, it } from "vitest";
import { dictionaries, format, localeFromPath, localizePath, stripLocale, switchLocalePath } from "../../src/i18n";
import { locales } from "../../src/i18n/config";

type Tree = { readonly [key: string]: string | Tree };

function leaves(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else for (const [k, v] of leaves(value, path)) out.set(k, v);
  }
  return out;
}
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("dictionaries", () => {
  const reference = leaves(dictionaries.en as unknown as Tree);

  for (const locale of locales) {
    it(`${locale} has exactly the English keys, all non-empty`, () => {
      const current = leaves(dictionaries[locale] as unknown as Tree);
      expect([...current.keys()].sort()).toEqual([...reference.keys()].sort());
      for (const [key, value] of current) expect(value.trim(), key).not.toBe("");
    });

    it(`${locale} uses the same placeholders as English`, () => {
      const current = leaves(dictionaries[locale] as unknown as Tree);
      for (const [key, value] of reference)
        expect(placeholders(current.get(key) ?? ""), key).toEqual(placeholders(value));
    });
  }
});

describe("i18n helpers", () => {
  it("formats placeholders and leaves unknown ones", () => {
    expect(format("{a} and {b}", { a: 1 })).toBe("1 and {b}");
  });

  it("maps paths between languages", () => {
    expect(localeFromPath("/it/about")).toBe("it");
    expect(localeFromPath("/about")).toBe("en");
    expect(stripLocale("/it/projects/x")).toBe("/projects/x");
    expect(localizePath("/", "it")).toBe("/it/");
    expect(localizePath("/it/about", "en")).toBe("/about");
    expect(switchLocalePath("/projects/x", "it")).toBe("/it/projects/x");
    expect(switchLocalePath("/it/", "en")).toBe("/");
  });
});
