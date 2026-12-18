import { plain, type Painter } from "./color.js";
import {
  authorArgs,
  pathArgs,
  hasCommits,
  isGitRepo,
  type LogOptions,
  runGit,
} from "./git.js";

export interface ContributorLines {
  name: string;
  email: string;
  added: number;
  removed: number;
}

const RECORD_SEP = "\x1e";
const FIELD_SEP = "\x1f";

/** Sum added/removed lines per author (by lowercased email) from `git log --numstat`. */
export function parseLines(raw: string): ContributorLines[] {
  const byEmail = new Map<string, ContributorLines>();
  for (const record of raw.split(RECORD_SEP)) {
    const [header = "", ...rest] = record.split("\n");
    const [name, email] = header.split(FIELD_SEP);
    if (name === undefined || !email) continue;
    const key = email.toLowerCase();
    let entry = byEmail.get(key);
    if (!entry) {
      entry = { name, email: key, added: 0, removed: 0 };
      byEmail.set(key, entry);
    }
    for (const line of rest) {
      const [a, r] = line.split("\t");
      // Binary files report "-" for both counts; skip them.
      if (a === undefined || r === undefined || !/^\d+$/.test(a)) continue;
      if (!/^\d+$/.test(r)) continue;
      entry.added += Number(a);
      entry.removed += Number(r);
    }
  }
  return [...byEmail.values()];
}

/** Rank by total lines changed (ties by name), at most `limit`. */
export function topLines(
  list: ContributorLines[],
  limit: number,
): ContributorLines[] {
  return [...list]
    .sort(
      (a, b) =>
        b.added + b.removed - (a.added + a.removed) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, Math.max(0, limit));
}

export function formatLines(
  list: ContributorLines[],
  paint: Painter = plain,
): string {
  if (list.length === 0) return "";
  const aw = Math.max(...list.map((c) => String(c.added).length)) + 1;
  const rw = Math.max(...list.map((c) => String(c.removed).length)) + 1;
  return [
    paint.bold("Lines changed by contributor:"),
    ...list.map(
      (c) =>
        `  ${paint.green(`+${c.added}`.padStart(aw))} ${paint.red(`-${c.removed}`.padStart(rw))}  ${c.name}`,
    ),
  ].join("\n");
}

/** Lines added/removed per contributor for the repository at `cwd`. */
export async function gatherLines(
  cwd: string,
  limit: number,
  range: Pick<
    LogOptions,
    "since" | "until" | "author" | "range" | "noMerges" | "path"
  > = {},
): Promise<ContributorLines[]> {
  if (!(await isGitRepo(cwd))) {
    throw new Error(`${cwd} is not a git repository`);
  }
  if (!(await hasCommits(cwd))) return [];
  const args = [
    "log",
    "--numstat",
    "--no-renames",
    `--format=${RECORD_SEP}%aN${FIELD_SEP}%aE`,
  ];
  if (range.since) args.push(`--since=${range.since}`);
  if (range.until) args.push(`--until=${range.until}`);
  if (range.author) args.push(...authorArgs(range.author));
  if (range.noMerges) args.push("--no-merges");
  args.push(range.range ?? "HEAD", ...pathArgs(range.path));
  return topLines(parseLines(await runGit(cwd, args)), limit);
}
