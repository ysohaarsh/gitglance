import { parseConventionalCommit } from "./conventional.js";
import { getCommits, runGit, type Commit } from "./git.js";

export interface ChangelogEntry {
  hash: string;
  scope: string | null;
  description: string;
  breaking: boolean;
}

export interface ChangelogGroup {
  type: string;
  title: string;
  entries: ChangelogEntry[];
}

const TYPE_TITLES: [string, string][] = [
  ["feat", "Features"],
  ["fix", "Bug Fixes"],
  ["perf", "Performance"],
  ["refactor", "Refactoring"],
  ["docs", "Documentation"],
  ["test", "Tests"],
  ["build", "Build"],
  ["ci", "CI"],
  ["chore", "Chores"],
  ["style", "Style"],
  ["revert", "Reverts"],
];
const OTHER_TITLE = "Other Changes";

function titleFor(type: string): string {
  return TYPE_TITLES.find(([t]) => t === type)?.[1] ?? OTHER_TITLE;
}

/**
 * Group commits by Conventional Commit type, in a fixed display order.
 * Commits that are not conventional, or have an unknown type, go under
 * "Other Changes". Entries keep the input (newest first) order.
 */
export function groupCommits(commits: Commit[]): ChangelogGroup[] {
  const groups = new Map<string, ChangelogGroup>();
  for (const commit of commits) {
    const parsed = parseConventionalCommit(
      commit.body ? `${commit.subject}\n\n${commit.body}` : commit.subject,
    );
    const title = parsed ? titleFor(parsed.type) : OTHER_TITLE;
    const key = TYPE_TITLES.find(([, t]) => t === title)?.[0] ?? "other";
    let group = groups.get(key);
    if (!group) {
      group = { type: key, title, entries: [] };
      groups.set(key, group);
    }
    group.entries.push({
      hash: commit.hash,
      scope: parsed?.scope ?? null,
      description: parsed?.description ?? commit.subject,
      breaking: parsed?.breaking ?? false,
    });
  }
  const order = [...TYPE_TITLES.map(([t]) => t), "other"];
  return order.flatMap((t) => groups.get(t) ?? []);
}

/**
 * Keep only entries whose Conventional Commit scope equals `scope`
 * (case-insensitive); groups left empty are dropped.
 */
export function filterByScope(
  groups: ChangelogGroup[],
  scope: string,
): ChangelogGroup[] {
  const wanted = scope.trim().toLowerCase();
  return groups
    .map((g) => ({
      ...g,
      entries: g.entries.filter((e) => e.scope?.toLowerCase() === wanted),
    }))
    .filter((g) => g.entries.length > 0);
}

export interface ChangelogLinks {
  /** Web URL of the repository, e.g. https://github.com/owner/repo */
  repoUrl: string;
  /** Compare range for the section's "Full diff" link, e.g. `v1.0.0...v1.1.0`. */
  compare?: string;
}

/**
 * Turn a GitHub remote URL (https, ssh or scp-like) into the repository web
 * URL, or null when the remote is not on github.com.
 */
export function githubRepoUrl(remote: string): string | null {
  const m =
    /^(?:https?:\/\/(?:[^@/]+@)?|ssh:\/\/git@|git@)github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(
      remote.trim(),
    );
  return m ? `https://github.com/${m[1]}/${m[2]}` : null;
}

/** Web URL of the `origin` remote when it points at GitHub, else null. */
export async function originRepoUrl(cwd: string): Promise<string | null> {
  try {
    return githubRepoUrl(await runGit(cwd, ["remote", "get-url", "origin"]));
  } catch {
    return null;
  }
}

const BREAKING_TITLE = "Breaking changes";

/** All breaking entries across groups, in group display order. */
export function breakingEntries(groups: ChangelogGroup[]): ChangelogEntry[] {
  return groups.flatMap((g) => g.entries.filter((e) => e.breaking));
}

/** Render grouped commits as Markdown, linking hashes when `links` is given. */
export function formatChangelog(
  groups: ChangelogGroup[],
  heading: string,
  links?: ChangelogLinks,
): string {
  const lines = [`## ${heading}`];
  if (links?.compare) {
    lines.push("", `[Full diff](${links.repoUrl}/compare/${links.compare})`);
  }
  if (groups.length === 0) {
    lines.push("", "No changes.");
    return lines.join("\n");
  }
  const line = (e: ChangelogEntry, marker: boolean): string => {
    const scope = e.scope ? `**${e.scope}:** ` : "";
    const breaking = marker && e.breaking ? "**BREAKING** " : "";
    const short = e.hash.slice(0, 7);
    const ref = links ? `[${short}](${links.repoUrl}/commit/${e.hash})` : short;
    return `- ${breaking}${scope}${e.description} (${ref})`;
  };
  const breaking = breakingEntries(groups);
  if (breaking.length > 0) {
    lines.push("", `### ${BREAKING_TITLE}`, "");
    for (const e of breaking) lines.push(line(e, false));
  }
  for (const group of groups) {
    lines.push("", `### ${group.title}`, "");
    for (const e of group.entries) lines.push(line(e, true));
  }
  return lines.join("\n");
}

/** Commits between two refs (`from` exclusive, `to` inclusive; `to` defaults to HEAD). */
export async function gatherChangelog(
  cwd: string,
  from?: string,
  to = "HEAD",
): Promise<ChangelogGroup[]> {
  const range = from ? `${from}..${to}` : to;
  return groupCommits(await getCommits(cwd, { range }));
}

/**
 * Check that `tag` exists, returning it unchanged. Throws a friendly error
 * listing the available tags otherwise.
 */
export async function resolveTag(cwd: string, tag: string): Promise<string> {
  const out = await runGit(cwd, ["tag", "--list", "--sort=-v:refname"]);
  const tags = out
    .split("\n")
    .map((t) => t.trim())
    .filter((t) => t !== "");
  if (tags.includes(tag)) return tag;
  const available =
    tags.length > 0
      ? `Available tags: ${tags.slice(0, 10).join(", ")}${tags.length > 10 ? ", ..." : ""}`
      : "This repository has no tags.";
  throw new Error(`Unknown tag "${tag}". ${available}`);
}

export interface ChangelogSection {
  heading: string;
  groups: ChangelogGroup[];
  links?: ChangelogLinks;
}

/** Version-like tags (optional leading "v"), newest version first. */
export async function listVersionTags(cwd: string): Promise<string[]> {
  const out = await runGit(cwd, [
    "tag",
    "--list",
    "--sort=-v:refname",
    "--merged",
    "HEAD",
  ]);
  return out
    .split("\n")
    .map((t) => t.trim())
    .filter((t) => /^v?\d/.test(t));
}

/** The newest version tag reachable from HEAD, or undefined when there is none. */
export async function latestVersionTag(
  cwd: string,
): Promise<string | undefined> {
  return (await listVersionTags(cwd))[0];
}

/**
 * One section per version tag (each covering the commits since the previous
 * tag), preceded by "Unreleased" when HEAD has commits after the newest tag.
 * Without tags the whole history is a single "Unreleased" section.
 */
export async function gatherChangelogByTag(
  cwd: string,
): Promise<ChangelogSection[]> {
  const tags = await listVersionTags(cwd);
  const repoUrl = await originRepoUrl(cwd);
  const links = (from: string | undefined, to: string) =>
    repoUrl
      ? { repoUrl, compare: from ? `${from}...${to}` : undefined }
      : undefined;
  const sections: ChangelogSection[] = [];
  const unreleased = await gatherChangelog(cwd, tags[0]);
  if (unreleased.length > 0 || tags.length === 0) {
    sections.push({
      heading: "Unreleased",
      groups: unreleased,
      links: links(tags[0], "HEAD"),
    });
  }
  for (const [i, tag] of tags.entries()) {
    sections.push({
      heading: tag,
      groups: await gatherChangelog(cwd, tags[i + 1], tag),
      links: links(tags[i + 1], tag),
    });
  }
  return sections;
}

/** Render several sections as one Markdown document. */
export function formatChangelogSections(sections: ChangelogSection[]): string {
  return sections
    .map((s) => formatChangelog(s.groups, s.heading, s.links))
    .join("\n\n");
}

/** Structured changelog section, as printed by `changelog --format json`. */
export interface ChangelogJsonSection {
  version: string;
  compareUrl: string | null;
  breakingChanges: (ChangelogEntry & { url: string | null })[];
  groups: {
    type: string;
    title: string;
    entries: (ChangelogEntry & { url: string | null })[];
  }[];
}

/** Render sections as pretty JSON grouped by version and then commit type. */
export function formatChangelogJson(sections: ChangelogSection[]): string {
  const out: ChangelogJsonSection[] = sections.map((s) => ({
    version: s.heading,
    breakingChanges: breakingEntries(s.groups).map((e) => ({
      ...e,
      url: s.links ? `${s.links.repoUrl}/commit/${e.hash}` : null,
    })),
    compareUrl:
      s.links?.compare !== undefined
        ? `${s.links.repoUrl}/compare/${s.links.compare}`
        : null,
    groups: s.groups.map((g) => ({
      type: g.type,
      title: g.title,
      entries: g.entries.map((e) => ({
        ...e,
        url: s.links ? `${s.links.repoUrl}/commit/${e.hash}` : null,
      })),
    })),
  }));
  return JSON.stringify(out, null, 2);
}

const CHANGELOG_TITLE = "# Changelog";

/** Split an existing changelog into its title-less body sections keyed by `## ` heading. */
function splitSections(text: string): { heading: string; text: string }[] {
  const body = text.startsWith(CHANGELOG_TITLE)
    ? text.slice(CHANGELOG_TITLE.length)
    : text;
  const parts = body.split(/^(?=## )/m).filter((p) => p.trim() !== "");
  return parts.map((p) => ({
    heading: /^## (.*)$/m.exec(p)?.[1]?.trim() ?? "",
    text: p.trim(),
  }));
}

/**
 * Prepend new sections to existing CHANGELOG.md text. A stale "Unreleased"
 * section is replaced; sections whose heading already exists are not repeated.
 */
export function prependChangelog(
  existing: string,
  sections: ChangelogSection[],
): string {
  const old = splitSections(existing).filter((s) => s.heading !== "Unreleased");
  const known = new Set(old.map((s) => s.heading));
  const fresh = sections
    .filter((s) => s.heading === "Unreleased" || !known.has(s.heading))
    .map((s) => formatChangelog(s.groups, s.heading, s.links));
  return `${[CHANGELOG_TITLE, ...fresh, ...old.map((s) => s.text)].join("\n\n")}\n`;
}
