import { plain, type Painter } from "./color.js";
import type { RepoStats } from "./stats.js";

export interface StatsComparison {
  base: string;
  other: string;
  commits: { base: number; other: number; delta: number };
  contributors: { base: number; other: number; delta: number };
}

/** Compare stats for the analyzed ref (`base`) against `other`. */
export function compareStats(
  base: { label: string; stats: RepoStats },
  other: { label: string; stats: RepoStats },
): StatsComparison {
  const pair = (a: number, b: number) => ({ base: a, other: b, delta: a - b });
  return {
    base: base.label,
    other: other.label,
    commits: pair(base.stats.totalCommits, other.stats.totalCommits),
    contributors: pair(base.stats.contributors, other.stats.contributors),
  };
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

export function formatComparison(
  cmp: StatsComparison,
  paint: Painter = plain,
): string {
  const line = (
    label: string,
    v: { base: number; other: number; delta: number },
  ): string =>
    `  ${label.padEnd(13)} ${v.base} vs ${v.other}  (${signed(v.delta)})`;
  return [
    paint.bold(`Compared with ${cmp.other}:`),
    line("Commits:", cmp.commits),
    line("Contributors:", cmp.contributors),
  ].join("\n");
}
