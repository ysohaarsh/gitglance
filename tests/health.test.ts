import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  checkBasics,
  checkOptional,
  findTests,
  findFormatterConfig,
  findLockfile,
  checkConflictMarkers,
  checkSecrets,
  findSecretFiles,
  checkLargeFiles,
  checkOldUnmergedBranches,
  checkStaleBranches,
  checkTodos,
  buildHealthReport,
  computeScore,
  ignoreChecks,
  formatHealth,
  parseLargeFiles,
  parseStaleBranches,
  parseTodoCounts,
} from "../src/health.js";

function tmp(): string {
  return mkdtempSync(join(tmpdir(), "gitglance-health-"));
}

describe("checkBasics", () => {
  it("fails everything in an empty directory", () => {
    const checks = checkBasics(tmp());
    expect(checks.map((c) => c.passed)).toEqual([false, false, false, false]);
  });

  it("detects README, LICENSE, .gitignore and GitHub Actions", () => {
    const root = tmp();
    writeFileSync(join(root, "README.md"), "x");
    writeFileSync(join(root, "LICENSE"), "x");
    writeFileSync(join(root, ".gitignore"), "x");
    mkdirSync(join(root, ".github/workflows"), { recursive: true });
    writeFileSync(join(root, ".github/workflows/ci.yml"), "x");
    const checks = checkBasics(root);
    expect(checks.every((c) => c.passed)).toBe(true);
    expect(checks[3]?.detail).toBe(".github/workflows");
  });

  it("does not count an empty workflows directory", () => {
    const root = tmp();
    mkdirSync(join(root, ".github/workflows"), { recursive: true });
    expect(checkBasics(root)[3]?.passed).toBe(false);
  });
});

describe("formatHealth", () => {
  it("prints a pass/fail table with a summary", () => {
    const out = formatHealth([
      { name: "README", passed: true, detail: "README.md" },
      { name: "LICENSE", passed: false, detail: "not found" },
    ]);
    expect(out).toContain("PASS  README   README.md");
    expect(out).toContain("FAIL  LICENSE  not found");
    expect(out).toContain("1/2 checks passed");
    expect(out).toContain("Score: 60/100");
    expect(out).toContain("-40  LICENSE: not found");
  });

  it("omits the deductions section when everything passes", () => {
    const out = formatHealth([{ name: "README", passed: true, detail: "ok" }]);
    expect(out).toContain("Score: 100/100");
    expect(out).not.toContain("Points lost");
  });
});

describe("computeScore", () => {
  it("is 100 when all checks pass and 0 when all fail", () => {
    const mk = (passed: boolean) =>
      ["README", "CI config"].map((name) => ({ name, passed, detail: "x" }));
    expect(computeScore(mk(true)).score).toBe(100);
    expect(computeScore(mk(false)).score).toBe(0);
  });

  it("weights checks and gives unknown checks a default weight", () => {
    const { score, deductions } = computeScore([
      { name: "CI config", passed: false, detail: "not found" },
      { name: "README", passed: true, detail: "README.md" },
      { name: "Custom", passed: true, detail: "ok" },
    ]);
    expect(score).toBe(56);
    expect(deductions).toEqual(["-44  CI config: not found"]);
  });

  it("scores an empty list as 100", () => {
    expect(computeScore([])).toEqual({ score: 100, deductions: [] });
  });
});

describe("parseLargeFiles", () => {
  const out = [
    "100644 blob aaa      10\tsmall.txt",
    "100644 blob bbb 2097152\tdir/big file.bin",
    "100644 blob ccc 1048576\tmid.dat",
    "160000 commit ddd       -\tsub",
  ].join("\n");

  it("returns files at or over the threshold, largest first", () => {
    expect(parseLargeFiles(out, 1048576)).toEqual([
      { path: "dir/big file.bin", bytes: 2097152 },
      { path: "mid.dat", bytes: 1048576 },
    ]);
  });

  it("returns nothing when all files are small", () => {
    expect(parseLargeFiles(out, 10 * 1024 * 1024)).toEqual([]);
  });
});

describe("checkLargeFiles", () => {
  it("flags a tracked file over the threshold", async () => {
    const root = tmp();
    const git = (...a: string[]) => execFileSync("git", a, { cwd: root });
    git("init", "-q");
    git("config", "user.email", "t@example.com");
    git("config", "user.name", "T");
    writeFileSync(join(root, "big.bin"), Buffer.alloc(3 * 1024));
    writeFileSync(join(root, "a.txt"), "x");
    git("add", ".");
    git("commit", "-q", "-m", "init");
    const flagged = await checkLargeFiles(root, 2);
    expect(flagged.passed).toBe(false);
    expect(flagged.detail).toContain("big.bin (3.0 KB)");
    expect((await checkLargeFiles(root, 10)).passed).toBe(true);
  });

  it("passes gracefully outside a repository", async () => {
    expect((await checkLargeFiles(tmp(), 1)).passed).toBe(true);
  });
});

describe("parseStaleBranches", () => {
  const now = Date.UTC(2026, 0, 31);
  const ts = (daysAgo: number) => Math.floor(now / 1000) - daysAgo * 86400;

  it("keeps old branches oldest first and skips the current branch", () => {
    const refs = [
      ` \tfresh\t${ts(5)}`,
      ` \told\t${ts(100)}`,
      `*\tmain\t${ts(400)}`,
      ` \tolder\t${ts(200)}`,
    ].join("\n");
    expect(parseStaleBranches(refs, 90, now)).toEqual([
      { name: "older", days: 200 },
      { name: "old", days: 100 },
    ]);
  });
});

describe("checkStaleBranches", () => {
  function git(cwd: string, args: string[], date?: string): void {
    execFileSync("git", args, {
      cwd,
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: "T",
        GIT_AUTHOR_EMAIL: "t@example.com",
        GIT_COMMITTER_NAME: "T",
        GIT_COMMITTER_EMAIL: "t@example.com",
        ...(date ? { GIT_COMMITTER_DATE: date, GIT_AUTHOR_DATE: date } : {}),
      },
    });
  }

  it("flags an old branch but not the current one", async () => {
    const root = tmp();
    git(root, ["init", "-q", "-b", "main"]);
    git(
      root,
      ["commit", "-q", "--allow-empty", "-m", "a"],
      "2020-01-01T00:00:00Z",
    );
    git(root, ["branch", "old"]);
    const result = await checkStaleBranches(root, 90, Date.UTC(2020, 11, 31));
    expect(result.passed).toBe(false);
    expect(result.detail).toContain("old (");
    expect(result.detail).not.toContain("main");
  });

  it("passes when there are no commits", async () => {
    const root = tmp();
    git(root, ["init", "-q"]);
    expect((await checkStaleBranches(root, 90)).passed).toBe(true);
    expect((await checkOldUnmergedBranches(root, 90)).passed).toBe(true);
  });

  it("reports old unmerged branches apart from merged stale ones", async () => {
    const root = tmp();
    git(root, ["init", "-q", "-b", "main"]);
    git(
      root,
      ["commit", "-q", "--allow-empty", "-m", "a"],
      "2020-01-01T00:00:00Z",
    );
    git(root, ["branch", "merged"]);
    git(root, ["checkout", "-q", "-b", "wip"]);
    git(
      root,
      ["commit", "-q", "--allow-empty", "-m", "b"],
      "2020-01-02T00:00:00Z",
    );
    git(root, ["checkout", "-q", "main"]);
    const now = Date.UTC(2021, 11, 31);

    const stale = await checkStaleBranches(root, 90, now);
    expect(stale.detail).toContain("merged (");
    expect(stale.detail).not.toContain("wip");

    const old = await checkOldUnmergedBranches(root, 90, now);
    expect(old.passed).toBe(false);
    expect(old.detail).toContain("wip (");
    expect(old.detail).not.toContain("merged (");
  });

  it("treats unmerged branches below twice the threshold as merely stale", async () => {
    const root = tmp();
    git(root, ["init", "-q", "-b", "main"]);
    git(
      root,
      ["commit", "-q", "--allow-empty", "-m", "a"],
      "2020-01-01T00:00:00Z",
    );
    git(root, ["checkout", "-q", "-b", "wip"]);
    git(
      root,
      ["commit", "-q", "--allow-empty", "-m", "b"],
      "2020-01-02T00:00:00Z",
    );
    git(root, ["checkout", "-q", "main"]);
    const now = Date.UTC(2020, 5, 1); // ~150 days: stale at 90, not very old at 180
    expect((await checkStaleBranches(root, 90, now)).detail).toContain("wip (");
    expect((await checkOldUnmergedBranches(root, 90, now)).passed).toBe(true);
  });
});

describe("parseTodoCounts", () => {
  it("sorts files by count then path and ignores junk", () => {
    expect(parseTodoCounts("b.ts:1\na.ts:1\nsrc/c.ts:4\n\nnoise")).toEqual([
      { path: "src/c.ts", count: 4 },
      { path: "a.ts", count: 1 },
      { path: "b.ts", count: 1 },
    ]);
  });
});

describe("checkTodos", () => {
  function repo(files: Record<string, string>): string {
    const root = tmp();
    const git = (...a: string[]) => execFileSync("git", a, { cwd: root });
    git("init", "-q");
    for (const [name, text] of Object.entries(files)) {
      writeFileSync(join(root, name), text);
    }
    git("add", ".");
    return root;
  }

  it("passes when no markers exist", async () => {
    const check = await checkTodos(repo({ "a.ts": "const x = 1;\n" }));
    expect(check).toMatchObject({ passed: true, detail: "none found" });
  });

  it("counts markers per file", async () => {
    const root = repo({
      "a.ts": "// TODO: one\n// FIXME: two\n",
      "b.ts": "// TODO: three\n",
      "c.ts": "todoist is not a marker\n",
    });
    const check = await checkTodos(root);
    expect(check.passed).toBe(false);
    expect(check.detail).toBe("3 in 2 files: a.ts (2), b.ts (1)");
  });
});

describe("optional checks", () => {
  it("finds CONTRIBUTING and SECURITY in root, .github or docs", () => {
    const root = tmp();
    writeFileSync(join(root, "CONTRIBUTING.md"), "x");
    mkdirSync(join(root, ".github"), { recursive: true });
    writeFileSync(join(root, ".github/SECURITY.md"), "x");
    expect(
      checkOptional(root)
        .slice(0, 2)
        .map((c) => c.detail),
    ).toEqual(["CONTRIBUTING.md", ".github/SECURITY.md"]);
  });

  it("checks for a lockfile only when package.json exists", () => {
    const none = tmp();
    expect(checkOptional(none).map((c) => c.name)).not.toContain("Lockfile");

    const missing = tmp();
    writeFileSync(join(missing, "package.json"), "{}");
    const check = checkOptional(missing).find((c) => c.name === "Lockfile");
    expect(check).toMatchObject({ passed: false, optional: true });

    writeFileSync(join(missing, "pnpm-lock.yaml"), "");
    expect(findLockfile(missing)).toBe("pnpm-lock.yaml");
    expect(
      checkOptional(missing).find((c) => c.name === "Lockfile")?.passed,
    ).toBe(true);
  });

  it("detects an editorconfig or formatter config", () => {
    const root = tmp();
    expect(findFormatterConfig(root)).toBeUndefined();
    expect(
      checkOptional(root).find((c) => c.name === "Formatter"),
    ).toMatchObject({ passed: false, optional: true });

    writeFileSync(join(root, ".prettierrc.json"), "{}");
    expect(findFormatterConfig(root)).toBe(".prettierrc.json");
    const other = tmp();
    writeFileSync(join(other, ".editorconfig"), "root = true");
    expect(
      checkOptional(other).find((c) => c.name === "Formatter")?.detail,
    ).toBe(".editorconfig");
  });

  it("detects a test directory or a real npm test script", () => {
    const withDir = tmp();
    mkdirSync(join(withDir, "tests"));
    expect(findTests(withDir)).toBe("tests/");

    const withScript = tmp();
    writeFileSync(
      join(withScript, "package.json"),
      JSON.stringify({ scripts: { test: "vitest run" } }),
    );
    expect(findTests(withScript)).toBe("npm test (vitest run)");

    const placeholder = tmp();
    writeFileSync(
      join(placeholder, "package.json"),
      JSON.stringify({
        scripts: { test: 'echo "Error: no test specified" && exit 1' },
      }),
    );
    expect(findTests(placeholder)).toBeUndefined();
    expect(findTests(tmp())).toBeUndefined();
  });

  it("reports missing files as WARN without affecting the score", () => {
    const checks = [
      { name: "README", passed: true, detail: "README.md" },
      ...checkOptional(tmp()),
    ];
    const out = formatHealth(checks);
    expect(out).toContain("WARN  CONTRIBUTING");
    expect(out).toContain("1/1 checks passed");
    expect(out).toContain("Score: 100/100");
    expect(computeScore(checks).deductions).toEqual([]);
  });
});

describe("findSecretFiles", () => {
  it("flags env files, keys and certs but not examples", () => {
    expect(
      findSecretFiles([
        "src/a.ts",
        ".env",
        "config/.env.production",
        ".env.example",
        "certs/server.pem",
        "deploy/id_rsa",
        "id_rsa.pub",
        "keys/app.KEY",
        "tls.key.sample",
      ]),
    ).toEqual([
      ".env",
      "certs/server.pem",
      "config/.env.production",
      "deploy/id_rsa",
      "keys/app.KEY",
    ]);
  });
});

describe("checkSecrets", () => {
  function repo(files: string[]): string {
    const root = tmp();
    const git = (...a: string[]) => execFileSync("git", a, { cwd: root });
    git("init", "-q");
    for (const name of files) writeFileSync(join(root, name), "x\n");
    git("add", ".");
    return root;
  }

  it("passes on a clean repo", async () => {
    const check = await checkSecrets(repo(["a.ts"]));
    expect(check).toMatchObject({ name: "Secrets", passed: true });
  });

  it("fails when a secrets-like file is tracked", async () => {
    const check = await checkSecrets(repo(["a.ts", ".env", "x.pem"]));
    expect(check.passed).toBe(false);
    expect(check.detail).toBe("2 tracked: .env, x.pem");
  });
});

describe("checkConflictMarkers", () => {
  function repo(files: Record<string, string>): string {
    const root = tmp();
    const git = (...a: string[]) => execFileSync("git", a, { cwd: root });
    git("init", "-q");
    for (const [name, text] of Object.entries(files)) {
      writeFileSync(join(root, name), text);
    }
    git("add", ".");
    return root;
  }

  it("passes when no markers are committed", async () => {
    const check = await checkConflictMarkers(
      repo({ "a.ts": "const s = '<<<<<<< not at line start';\n" }),
    );
    expect(check).toMatchObject({ name: "Conflict markers", passed: true });
  });

  it("fails and lists files with markers", async () => {
    const check = await checkConflictMarkers(
      repo({
        "a.ts": "x\n<<<<<<< HEAD\na\n=======\nb\n>>>>>>> topic\n",
        "b.ts": "ok\n",
      }),
    );
    expect(check.passed).toBe(false);
    expect(check.detail).toBe("1 file: a.ts");
  });
});

describe("parseFailUnder", () => {
  it("accepts numbers between 0 and 100", async () => {
    const { parseFailUnder } = await import("../src/health.js");
    expect(parseFailUnder("0")).toBe(0);
    expect(parseFailUnder("80")).toBe(80);
    expect(parseFailUnder("99.5")).toBe(99.5);
  });

  it("rejects invalid values", async () => {
    const { parseFailUnder } = await import("../src/health.js");
    for (const bad of ["", "abc", "-1", "101"]) {
      expect(() => parseFailUnder(bad)).toThrow(/between 0 and 100/);
    }
  });
});

describe("buildHealthReport", () => {
  it("lists every check and scores only the non-optional ones", () => {
    const report = buildHealthReport([
      { name: "README", passed: true, detail: "README.md" },
      { name: "LICENSE", passed: false, detail: "not found" },
      { name: "SECURITY", passed: false, detail: "not found", optional: true },
    ]);
    expect(report.total).toBe(2);
    expect(report.passed).toBe(1);
    expect(report.score).toBe(
      computeScore([
        { name: "README", passed: true, detail: "" },
        { name: "LICENSE", passed: false, detail: "" },
      ]).score,
    );
    expect(report.checks.map((c) => c.optional)).toEqual([false, false, true]);
    expect(report.deductions).toHaveLength(1);
    expect(JSON.parse(JSON.stringify(report))).toEqual(report);
  });
});

describe("ignoreChecks", () => {
  const checks = [
    { name: "README", passed: true, detail: "ok" },
    { name: "TODO/FIXME", passed: false, detail: "many" },
    { name: "LICENSE", passed: false, detail: "missing" },
  ];

  it("removes named checks case-insensitively, including comma lists", () => {
    const out = ignoreChecks(checks, ["todo/fixme,license"]);
    expect(out.map((c) => c.name)).toEqual(["README"]);
    expect(computeScore(out).score).toBe(100);
  });

  it("returns all checks when nothing is ignored", () => {
    expect(ignoreChecks(checks, [])).toHaveLength(3);
  });

  it("rejects unknown names and lists the available ones", () => {
    expect(() => ignoreChecks(checks, ["nope"])).toThrow(/nope.*README/);
  });
});
