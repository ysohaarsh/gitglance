import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  formatChangelog,
  formatChangelogJson,
  formatChangelogSections,
  gatherChangelog,
  gatherChangelogByTag,
  githubRepoUrl,
  filterByScope,
  groupCommits,
  latestVersionTag,
  prependChangelog,
  resolveTag,
} from "../src/changelog.js";
import type { Commit } from "../src/git.js";

function commit(hash: string, subject: string, body = ""): Commit {
  return {
    hash,
    authorName: "Ada",
    authorEmail: "ada@example.com",
    date: "2026-01-01T00:00:00Z",
    subject,
    body,
  };
}

describe("groupCommits", () => {
  const groups = groupCommits([
    commit("a".repeat(40), "fix(cli): handle empty repo"),
    commit("b".repeat(40), "feat: add stats"),
    commit("c".repeat(40), "Merge branch 'x'"),
    commit("d".repeat(40), "feat(api)!: drop v1"),
    commit("e".repeat(40), "wip: experiment"),
  ]);

  it("orders groups by type with other last", () => {
    expect(groups.map((g) => g.title)).toEqual([
      "Features",
      "Bug Fixes",
      "Other Changes",
    ]);
  });

  it("keeps entry order and flags breaking changes", () => {
    const features = groups[0]?.entries ?? [];
    expect(features.map((e) => e.description)).toEqual([
      "add stats",
      "drop v1",
    ]);
    expect(features[1]).toMatchObject({ scope: "api", breaking: true });
  });

  it("puts non-conventional and unknown types under other", () => {
    expect(groups[2]?.entries.map((e) => e.description)).toEqual([
      "Merge branch 'x'",
      "experiment",
    ]);
  });

  it("detects breaking footers in the body", () => {
    const [g] = groupCommits([
      commit("f".repeat(40), "feat: x", "BREAKING CHANGE: gone"),
    ]);
    expect(g?.entries[0]?.breaking).toBe(true);
  });
});

describe("formatChangelog", () => {
  it("renders markdown", () => {
    const out = formatChangelog(
      groupCommits([
        commit("1234567890", "feat(cli): add flag"),
        commit("abcdefghij", "fix!: crash"),
      ]),
      "Unreleased",
    );
    expect(out).toBe(
      [
        "## Unreleased",
        "",
        "### Breaking changes",
        "",
        "- crash (abcdefg)",
        "",
        "### Features",
        "",
        "- **cli:** add flag (1234567)",
        "",
        "### Bug Fixes",
        "",
        "- **BREAKING** crash (abcdefg)",
      ].join("\n"),
    );
  });

  it("omits the breaking section when nothing is breaking", () => {
    const out = formatChangelog(
      groupCommits([commit("1234567890", "feat: add flag")]),
      "Unreleased",
    );
    expect(out).not.toContain("Breaking changes");
  });

  it("collects breaking footers from several types", () => {
    const out = formatChangelog(
      groupCommits([
        commit("a".repeat(40), "fix: x", "BREAKING CHANGE: y"),
        commit("b".repeat(40), "feat(api)!: z"),
      ]),
      "v1",
    );
    const section = out.split("### Features")[0] ?? "";
    expect(section).toContain("### Breaking changes");
    expect(section).toContain("**api:** z (bbbbbbb)");
    expect(section).toContain("x (aaaaaaa)");
  });

  it("links hashes and the compare range when links are given", () => {
    const out = formatChangelog(
      groupCommits([commit("1234567890", "feat: add flag")]),
      "v2",
      { repoUrl: "https://github.com/o/r", compare: "v1...v2" },
    );
    expect(out).toContain(
      "[Full diff](https://github.com/o/r/compare/v1...v2)",
    );
    expect(out).toContain(
      "- add flag ([1234567](https://github.com/o/r/commit/1234567890))",
    );
  });

  it("handles no changes", () => {
    expect(formatChangelog([], "v1")).toBe("## v1\n\nNo changes.");
  });
});

describe("gatherChangelog", () => {
  it("limits commits to the range between refs", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "gitglance-cl-"));
    const run = (...args: string[]): void => {
      execFileSync("git", args, {
        cwd,
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: "Ada",
          GIT_AUTHOR_EMAIL: "ada@example.com",
          GIT_COMMITTER_NAME: "Ada",
          GIT_COMMITTER_EMAIL: "ada@example.com",
        },
      });
    };
    run("init", "-q", "-b", "main");
    const add = (name: string, msg: string): void => {
      writeFileSync(join(cwd, name), name);
      run("add", name);
      run("commit", "-q", "-m", msg);
    };
    add("a", "feat: one");
    run("tag", "v1");
    add("b", "fix: two");
    add("c", "docs: three");

    const since = await gatherChangelog(cwd, "v1");
    expect(since.map((g) => g.type)).toEqual(["fix", "docs"]);

    const all = await gatherChangelog(cwd);
    expect(all.map((g) => g.type)).toEqual(["feat", "fix", "docs"]);

    const upTo = await gatherChangelog(cwd, undefined, "v1");
    expect(upTo.map((g) => g.type)).toEqual(["feat"]);
  });
});

function makeRepo(): {
  cwd: string;
  add: (n: string, m: string) => void;
  run: (...a: string[]) => void;
} {
  const cwd = mkdtempSync(join(tmpdir(), "gitglance-cl-"));
  const run = (...args: string[]): void => {
    execFileSync("git", args, {
      cwd,
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: "Ada",
        GIT_AUTHOR_EMAIL: "ada@example.com",
        GIT_COMMITTER_NAME: "Ada",
        GIT_COMMITTER_EMAIL: "ada@example.com",
      },
    });
  };
  run("init", "-q", "-b", "main");
  const add = (name: string, msg: string): void => {
    writeFileSync(join(cwd, name), name);
    run("add", name);
    run("commit", "-q", "-m", msg);
  };
  return { cwd, add, run };
}

describe("gatherChangelogByTag", () => {
  it("splits history by version tag, newest first", async () => {
    const { cwd, add, run } = makeRepo();
    add("a", "feat: one");
    run("tag", "v0.9.0");
    add("b", "fix: two");
    run("tag", "v0.10.0");
    run("tag", "not-a-version");
    add("c", "docs: three");

    const sections = await gatherChangelogByTag(cwd);
    expect(sections.map((s) => s.heading)).toEqual([
      "Unreleased",
      "v0.10.0",
      "v0.9.0",
    ]);
    expect(sections.map((s) => s.groups.map((g) => g.type))).toEqual([
      ["docs"],
      ["fix"],
      ["feat"],
    ]);
    expect(formatChangelogSections(sections)).toContain("## v0.10.0");
  });

  it("omits Unreleased when HEAD is tagged", async () => {
    const { cwd, add, run } = makeRepo();
    add("a", "feat: one");
    run("tag", "v1.0.0");
    const sections = await gatherChangelogByTag(cwd);
    expect(sections.map((s) => s.heading)).toEqual(["v1.0.0"]);
  });

  it("falls back to one Unreleased section without tags", async () => {
    const { cwd, add } = makeRepo();
    add("a", "feat: one");
    const sections = await gatherChangelogByTag(cwd);
    expect(sections.map((s) => s.heading)).toEqual(["Unreleased"]);
    expect(sections[0]?.groups).toHaveLength(1);
  });
});

describe("prependChangelog", () => {
  const section = (heading: string, desc: string) => ({
    heading,
    groups: groupCommits([commit("a".repeat(40), `feat: ${desc}`)]),
  });

  it("creates a titled changelog from nothing", () => {
    const out = prependChangelog("", [section("v1.0.0", "one")]);
    expect(out.startsWith("# Changelog\n\n## v1.0.0")).toBe(true);
    expect(out.endsWith("\n")).toBe(true);
  });

  it("prepends new sections above old ones and skips duplicates", () => {
    const first = prependChangelog("", [section("v1.0.0", "one")]);
    const out = prependChangelog(first, [
      section("v1.1.0", "two"),
      section("v1.0.0", "one"),
    ]);
    expect(out.indexOf("## v1.1.0")).toBeLessThan(out.indexOf("## v1.0.0"));
    expect(out.match(/## v1\.0\.0/g)).toHaveLength(1);
  });

  it("replaces a stale Unreleased section", () => {
    const first = prependChangelog("", [section("Unreleased", "old")]);
    const out = prependChangelog(first, [section("Unreleased", "new")]);
    expect(out).toContain("new");
    expect(out).not.toContain("old");
    expect(out.match(/## Unreleased/g)).toHaveLength(1);
  });
});

describe("resolveTag", () => {
  it("returns an existing tag", async () => {
    const { cwd, add, run } = makeRepo();
    add("a", "feat: one");
    run("tag", "v1.0.0");
    expect(await resolveTag(cwd, "v1.0.0")).toBe("v1.0.0");
  });

  it("lists available tags for an unknown tag", async () => {
    const { cwd, add, run } = makeRepo();
    add("a", "feat: one");
    run("tag", "v1.0.0");
    run("tag", "v1.1.0");
    await expect(resolveTag(cwd, "v9")).rejects.toThrow(
      'Unknown tag "v9". Available tags: v1.1.0, v1.0.0',
    );
  });

  it("says so when there are no tags", async () => {
    const { cwd, add } = makeRepo();
    add("a", "feat: one");
    await expect(resolveTag(cwd, "v1")).rejects.toThrow("no tags");
  });
});

describe("githubRepoUrl", () => {
  it.each([
    "https://github.com/o/r",
    "https://github.com/o/r.git",
    "https://user@github.com/o/r.git",
    "git@github.com:o/r.git",
    "ssh://git@github.com/o/r.git",
  ])("parses %s", (remote) => {
    expect(githubRepoUrl(remote)).toBe("https://github.com/o/r");
  });

  it("rejects non-GitHub remotes", () => {
    expect(githubRepoUrl("https://gitlab.com/o/r.git")).toBeNull();
    expect(githubRepoUrl("/some/local/path")).toBeNull();
  });
});

describe("gatherChangelogByTag links", () => {
  it("adds compare links when origin is a GitHub remote", async () => {
    const { cwd, add, run } = makeRepo();
    run("remote", "add", "origin", "git@github.com:o/r.git");
    add("a", "feat: one");
    run("tag", "v1.0.0");
    add("b", "fix: two");
    run("tag", "v1.1.0");
    const out = formatChangelogSections(await gatherChangelogByTag(cwd));
    expect(out).toContain("https://github.com/o/r/compare/v1.0.0...v1.1.0");
    expect(out).toContain("https://github.com/o/r/commit/");
  });

  it("stays plain without a GitHub origin", async () => {
    const { cwd, add } = makeRepo();
    add("a", "feat: one");
    const out = formatChangelogSections(await gatherChangelogByTag(cwd));
    expect(out).not.toContain("](");
  });
});

describe("formatChangelogJson", () => {
  it("groups by version and type with links", async () => {
    const { cwd, add, run } = makeRepo();
    run("remote", "add", "origin", "git@github.com:o/r.git");
    add("a", "feat(x)!: one");
    run("tag", "v1.0.0");
    add("b", "fix: two");
    const data = JSON.parse(
      formatChangelogJson(await gatherChangelogByTag(cwd)),
    );
    expect(data.map((s: { version: string }) => s.version)).toEqual([
      "Unreleased",
      "v1.0.0",
    ]);
    expect(data[0].compareUrl).toBe(
      "https://github.com/o/r/compare/v1.0.0...HEAD",
    );
    expect(data[0].groups[0].type).toBe("fix");
    const entry = data[1].groups[0].entries[0];
    expect(entry).toMatchObject({
      scope: "x",
      description: "one",
      breaking: true,
    });
    expect(entry.url).toContain("https://github.com/o/r/commit/");
    expect(data[1].breakingChanges).toHaveLength(1);
    expect(data[1].breakingChanges[0].description).toBe("one");
  });

  it("uses null links without a GitHub origin", () => {
    const out = JSON.parse(
      formatChangelogJson([{ heading: "Unreleased", groups: [] }]),
    );
    expect(out).toEqual([
      {
        version: "Unreleased",
        compareUrl: null,
        breakingChanges: [],
        groups: [],
      },
    ]);
  });
});

describe("latestVersionTag", () => {
  it("returns the newest version tag, ignoring non-version tags", async () => {
    const { cwd, add, run } = makeRepo();
    add("a", "feat: one");
    run("tag", "v0.9.0");
    add("b", "fix: two");
    run("tag", "v0.10.0");
    run("tag", "release-candidate");
    add("c", "docs: three");
    expect(await latestVersionTag(cwd)).toBe("v0.10.0");
    const groups = await gatherChangelog(cwd, await latestVersionTag(cwd));
    expect(groups.map((g) => g.type)).toEqual(["docs"]);
  });

  it("returns undefined without tags", async () => {
    const { cwd, add } = makeRepo();
    add("a", "feat: one");
    expect(await latestVersionTag(cwd)).toBeUndefined();
  });
});

describe("filterByScope", () => {
  const commit = (hash: string, subject: string): Commit =>
    ({ hash, subject, body: "" }) as Commit;
  const groups = groupCommits([
    commit("a1", "feat(api): add endpoint"),
    commit("b2", "fix(UI): button"),
    commit("c3", "fix(api): crash"),
    commit("d4", "chore: bump"),
  ]);

  it("keeps only matching scopes, case-insensitively, dropping empty groups", () => {
    const out = filterByScope(groups, "API");
    expect(out.map((g) => g.type)).toEqual(["feat", "fix"]);
    expect(out.flatMap((g) => g.entries.map((e) => e.hash))).toEqual([
      "a1",
      "c3",
    ]);
  });

  it("returns nothing for an unknown scope", () => {
    expect(filterByScope(groups, "nope")).toEqual([]);
  });
});
