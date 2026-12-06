import { plain, type Painter } from "./color.js";
import type { Commit } from "./git.js";

export interface BusFactor {
  /** Smallest number of authors whose commits make up more than half of all commits. */
  factor: number;
  /** Total number of distinct authors (by lowercased email). */
  authors: number;
  /** Names of the authors counted in the factor, most commits first. */
  top: { name: string; commits: number }[];
  totalCommits: number;
}

/** Estimate the bus factor: how few people own a majority of the commits. */
export function computeBusFactor(commits: Commit[]): BusFactor {
  const byAuthor = new Map<string, { name: string; commits: number }>();
  for (const c of commits) {
    const key = c.authorEmail.toLowerCase();
    const entry = byAuthor.get(key);
    if (entry) entry.commits++;
    else byAuthor.set(key, { name: c.authorName, commits: 1 });
  }
  const sorted = [...byAuthor.values()].sort(
    (a, b) => b.commits - a.commits || a.name.localeCompare(b.name),
  );
  const total = commits.length;
  const top: BusFactor["top"] = [];
  let covered = 0;
  for (const a of sorted) {
    if (covered * 2 > total) break;
    top.push(a);
    covered += a.commits;
  }
  return {
    factor: top.length,
    authors: sorted.length,
    top,
    totalCommits: total,
  };
}

export function formatBusFactor(b: BusFactor, paint: Painter = plain): string {
  if (b.factor === 0) return `${paint.dim("Bus factor:")} n/a`;
  const names = b.top.map((a) => a.name).join(", ");
  return [
    `${paint.dim("Bus factor:")} ${b.factor} of ${b.authors} ${b.authors === 1 ? "contributor" : "contributors"}`,
    `${paint.dim("Own >50% of commits:")} ${names}`,
  ].join("\n");
}
