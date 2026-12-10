/** How many arguments a command accepts. */
export interface CommandArity {
  /** Fewest arguments; fewer is a usage error. */
  min: number;
  /** Most arguments; more means the input is a sentence, not a command. */
  max: number;
}

export type ParsedInput =
  { kind: "empty" } | { kind: "command"; name: string; args: string[] } | { kind: "question"; text: string };

/**
 * Decide whether a line is a scripted command or a free-form question.
 *
 * A line is a command when its first word names a known command and it does
 * not carry more arguments than that command takes. So `project gpu` is a
 * command, while `about your thesis?` is a question for the model.
 */
export function parseInput(raw: string, arity: Readonly<Record<string, CommandArity>>): ParsedInput {
  const text = raw.trim();
  if (!text) return { kind: "empty" };
  const [first = "", ...args] = text.split(/\s+/);
  const name = first.toLowerCase();
  const spec = Object.hasOwn(arity, name) ? arity[name] : undefined;
  if (spec && args.length <= spec.max) return { kind: "command", name, args };
  return { kind: "question", text };
}

export interface Completion {
  /** The new input value; unchanged when nothing matches. */
  value: string;
  /** Every candidate that matched, for display when there are several. */
  options: string[];
}

/** Longest common prefix of a list of words. */
export function commonPrefix(words: string[]): string {
  if (words.length === 0) return "";
  let prefix = words[0];
  for (const word of words.slice(1)) {
    while (!word.startsWith(prefix)) prefix = prefix.slice(0, -1);
  }
  return prefix;
}

/**
 * Tab completion. The first word completes against command names, the second
 * against that command's own candidates (project ids, page names, locales).
 */
export function complete(
  input: string,
  commandNames: string[],
  argumentsFor: (command: string) => string[],
): Completion {
  const endsWithSpace = /\s$/.test(input);
  const words = input.trimStart().split(/\s+/).filter(Boolean);

  let pool: string[];
  let partial: string;
  let head: string;
  if (words.length === 0 || (words.length === 1 && !endsWithSpace)) {
    pool = commandNames;
    partial = (words[0] ?? "").toLowerCase();
    head = "";
  } else if (words.length === 1 || (words.length === 2 && !endsWithSpace)) {
    const command = words[0].toLowerCase();
    pool = argumentsFor(command);
    partial = (endsWithSpace ? "" : words[1]).toLowerCase();
    head = `${command} `;
  } else {
    return { value: input, options: [] };
  }

  const options = pool.filter((candidate) => candidate.toLowerCase().startsWith(partial));
  if (options.length === 0) return { value: input, options };
  if (options.length === 1) return { value: `${head}${options[0]} `, options };
  const shared = commonPrefix(options);
  return {
    value: `${head}${shared.length > partial.length ? shared : partial}`,
    options,
  };
}
