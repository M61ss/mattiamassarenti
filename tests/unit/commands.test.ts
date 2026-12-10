import { describe, expect, it } from "vitest";
import { argumentCandidates, runCommand, toPlainText } from "../../src/lib/assistant/commands";
import { context, shellData } from "./fixtures";

const run = (input: string, overrides = {}) => {
  const [name, ...args] = input.split(" ");
  return runCommand(name, args, context(overrides));
};
const textOf = (input: string, overrides = {}) => toPlainText(run(input, overrides).lines);

describe("commands", () => {
  it("help lists visible commands but not the easter eggs", () => {
    const help = textOf("help");
    for (const name of ["whoami", "project <id>", "goto <home|about|projects|resume>", "lang <en|it>", "sudo"]) {
      expect(help).toContain(name);
    }
    expect(help).not.toContain("coffee");
    expect(help).not.toContain("xyzzy");
  });

  it("localises output", () => {
    expect(textOf("projects")).toContain("Files currently on record");
    expect(textOf("projects", { locale: "it" })).toContain("Fascicoli attualmente in archivio");
    expect(textOf("projects", { locale: "it" })).toContain("Correlazione su GPU");
  });

  it("about links to the localised about page", () => {
    const links = run("about", { locale: "it" })
      .lines.flat()
      .filter((s) => s.href);
    expect(links.map((s) => s.href)).toEqual(["/it/about"]);
  });

  it("project finds files by id, id prefix or title", () => {
    expect(textOf("project gpu-correlation")).toContain("GPU correlation");
    expect(textOf("project eye")).toContain("Eye tracking");
    expect(textOf("project tracciamento", { locale: "it" })).toContain("Tracciamento oculare");
    const link = run("project gpu", { locale: "it" })
      .lines.flat()
      .find((s) => s.href);
    expect(link?.href).toBe("/it/projects/gpu-correlation");
  });

  it("project explains what exists when nothing matches, or the argument is missing", () => {
    expect(textOf("project nope")).toContain("gpu-correlation, eye-tracking");
    expect(textOf("project x")).toContain("gpu-correlation, eye-tracking");
    expect(textOf("project")).toContain("project <id>");
  });

  it("contact lists email and socials as links", () => {
    const hrefs = run("contact")
      .lines.flat()
      .filter((s) => s.href)
      .map((s) => s.href);
    expect(hrefs).toEqual(["mailto:ada@example.test", "https://github.com/ada"]);
  });

  it("goto navigates inside the current language", () => {
    expect(run("goto projects", { locale: "it" }).effect).toEqual({
      type: "navigate",
      path: "/it/projects",
    });
    expect(run("goto home").effect).toEqual({ type: "navigate", path: "/" });
    expect(run("goto mars").effect).toBeUndefined();
    expect(textOf("goto mars")).toContain("home, about, projects, resume");
  });

  it("lang keeps the current page and refuses unknown languages", () => {
    expect(run("lang it", { pathname: "/projects/eye-tracking" }).effect).toEqual({
      type: "locale",
      locale: "it",
      path: "/it/projects/eye-tracking",
    });
    expect(run("lang en", { locale: "it", pathname: "/it/" }).effect).toEqual({
      type: "locale",
      locale: "en",
      path: "/",
    });
    expect(run("lang en").effect).toBeUndefined();
    expect(textOf("lang fr")).toContain("en, it");
  });

  it("clear, theme and history report their effects", () => {
    expect(run("clear")).toEqual({ lines: [], effect: { type: "clear" } });
    expect(run("theme").effect).toEqual({ type: "glow", value: "low" });
    expect(run("theme", { glow: "low" }).effect).toEqual({
      type: "glow",
      value: "full",
    });
    expect(textOf("history", { history: ["help", "about"] })).toBe("1  help\n2  about");
    expect(textOf("history")).toContain("The log is empty");
  });

  it("date shows the time in Modena", () => {
    expect(textOf("date")).toContain("10:30");
    expect(textOf("date", { locale: "it" })).toContain("dicembre");
  });

  it("refuses sudo and unknown names in character", () => {
    expect(textOf("sudo rm -rf /")).toContain("Administrative privileges");
    expect(run("not-a-command").lines[0][0].tone).toBe("alert");
  });

  it("offers argument candidates for completion", () => {
    expect(argumentCandidates("project", shellData)).toEqual(["gpu-correlation", "eye-tracking"]);
    expect(argumentCandidates("lang", shellData)).toEqual(["en", "it"]);
    expect(argumentCandidates("help", shellData)).toEqual([]);
    expect(argumentCandidates("constructor", shellData)).toEqual([]);
  });
});
