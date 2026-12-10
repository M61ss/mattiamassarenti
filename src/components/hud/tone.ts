export type Tone = "cyan" | "dim" | "ice" | "core" | "amber" | "alert" | "grid";

export const toneColor: Record<Tone, string> = {
  cyan: "var(--cyan)",
  dim: "var(--cyan-dim)",
  ice: "var(--ice)",
  core: "var(--core)",
  amber: "var(--amber)",
  alert: "var(--alert)",
  grid: "var(--grid)",
};
