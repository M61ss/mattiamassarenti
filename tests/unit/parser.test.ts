import { describe, expect, it } from "vitest";
import { commandArity, visibleCommandNames } from "../../src/lib/assistant/commands";
import { commonPrefix, complete, parseInput } from "../../src/lib/assistant/parser";

describe("parseInput", () => {
  it("treats blank input as empty", () => {
    expect(parseInput("   ", commandArity)).toEqual({ kind: "empty" });
  });

  it("recognises commands case-insensitively, with arguments", () => {
    expect(parseInput("HELP", commandArity)).toEqual({
      kind: "command",
      name: "help",
      args: [],
    });
    expect(parseInput("  project   gpu ", commandArity)).toEqual({
      kind: "command",
      name: "project",
      args: ["gpu"],
    });
  });

  it("keeps a missing argument as a command so it can explain its usage", () => {
    expect(parseInput("goto", commandArity)).toEqual({
      kind: "command",
      name: "goto",
      args: [],
    });
  });

  it("turns sentences that start with a command word into questions", () => {
    expect(parseInput("about your thesis?", commandArity)).toEqual({
      kind: "question",
      text: "about your thesis?",
    });
    expect(parseInput("project for the HPC course please", commandArity).kind).toBe("question");
  });

  it("lets sudo swallow any arguments", () => {
    expect(parseInput("sudo make me a sandwich", commandArity)).toMatchObject({
      kind: "command",
      name: "sudo",
    });
  });

  it("does not match inherited object keys", () => {
    expect(parseInput("constructor", commandArity).kind).toBe("question");
    expect(parseInput("toString", commandArity).kind).toBe("question");
  });

  it("sends anything else to the model", () => {
    expect(parseInput("What does Mattia study?", commandArity)).toEqual({
      kind: "question",
      text: "What does Mattia study?",
    });
  });
});

describe("complete", () => {
  const args = (command: string) => (command === "lang" ? ["en", "it"] : command === "goto" ? ["home", "about"] : []);

  it("completes a unique command name and adds a space", () => {
    expect(complete("whoa", visibleCommandNames, args)).toEqual({
      value: "whoami ",
      options: ["whoami"],
    });
  });

  it("extends to the common prefix when several commands match", () => {
    const result = complete("pro", visibleCommandNames, args);
    expect(result.value).toBe("project");
    expect(result.options).toEqual(["projects", "project"]);
  });

  it("completes arguments", () => {
    expect(complete("lang i", visibleCommandNames, args).value).toBe("lang it ");
    expect(complete("goto ", visibleCommandNames, args).options).toEqual(["home", "about"]);
  });

  it("never offers hidden commands", () => {
    expect(complete("cof", visibleCommandNames, args).options).toEqual([]);
  });

  it("leaves input alone when nothing matches", () => {
    expect(complete("zzz", visibleCommandNames, args)).toEqual({
      value: "zzz",
      options: [],
    });
    expect(complete("goto home extra", visibleCommandNames, args)).toEqual({
      value: "goto home extra",
      options: [],
    });
  });

  it("computes common prefixes", () => {
    expect(commonPrefix(["project", "projects"])).toBe("project");
    expect(commonPrefix([])).toBe("");
  });
});
