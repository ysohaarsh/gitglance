import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { gatherChurn } from "../src/churn.js";
import { getCommits, pathArgs } from "../src/git.js";
import { gatherLines } from "../src/lines.js";

describe("pathArgs", () => {
  it("is empty when unset and separates the path otherwise", () => {
    expect(pathArgs(undefined)).toEqual([]);
    expect(pathArgs("src")).toEqual(["--", "src"]);
  });
});

describe("path filtering in a real repository", () => {
  const dir = mkdtempSync(join(tmpdir(), "gitglance-path-"));
  const git = (...args: string[]): void => {
    execFileSync("git", args, {
      cwd: dir,
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: "Ada",
        GIT_AUTHOR_EMAIL: "ada@example.com",
        GIT_COMMITTER_NAME: "Ada",
        GIT_COMMITTER_EMAIL: "ada@example.com",
      },
    });
  };
  git("init", "-q", "-b", "main");
  git("config", "commit.gpgsign", "false");
  mkdirSync(join(dir, "src"));
  writeFileSync(join(dir, "src", "a.ts"), "1\n2\n");
  git("add", ".");
  git("commit", "-q", "-m", "add src");
  writeFileSync(join(dir, "root.txt"), "x\n");
  git("add", ".");
  git("commit", "-q", "-m", "add root");

  it("limits commits to those touching the path", async () => {
    expect(await getCommits(dir)).toHaveLength(2);
    const commits = await getCommits(dir, { path: "src" });
    expect(commits.map((c) => c.subject)).toEqual(["add src"]);
  });

  it("limits lines and churn to the path", async () => {
    const lines = await gatherLines(dir, 5, { path: "src" });
    expect(lines[0]).toMatchObject({ added: 2, removed: 0 });
    const churn = await gatherChurn(dir, 5, { path: "src" });
    expect(churn.map((c) => c.path)).toEqual(["src/a.ts"]);
  });
});
