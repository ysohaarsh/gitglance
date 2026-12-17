import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  formatLines,
  gatherLines,
  parseLines,
  topLines,
} from "../src/lines.js";

const R = "\x1e";
const F = "\x1f";

describe("parseLines", () => {
  it("sums per author case-insensitively and skips binary files", () => {
    const raw =
      `${R}Ada${F}ada@x.com\n\n3\t1\ta.ts\n-\t-\timg.png\n` +
      `${R}Bob${F}bob@x.com\n\n1\t0\tb.ts\n` +
      `${R}Ada L${F}ADA@x.com\n\n2\t4\ta.ts\n`;
    expect(parseLines(raw)).toEqual([
      { name: "Ada", email: "ada@x.com", added: 5, removed: 5 },
      { name: "Bob", email: "bob@x.com", added: 1, removed: 0 },
    ]);
  });
});

describe("topLines", () => {
  it("ranks by total changed and applies the limit", () => {
    const l = [
      { name: "a", email: "a", added: 1, removed: 1 },
      { name: "b", email: "b", added: 5, removed: 0 },
    ];
    expect(topLines(l, 1).map((c) => c.name)).toEqual(["b"]);
    expect(topLines(l, 0)).toEqual([]);
  });
});

describe("formatLines", () => {
  it("aligns columns and is empty for no data", () => {
    expect(formatLines([])).toBe("");
    expect(
      formatLines([
        { name: "Ada", email: "a", added: 100, removed: 2 },
        { name: "Bob", email: "b", added: 5, removed: 10 },
      ]),
    ).toBe("Lines changed by contributor:\n  +100  -2  Ada\n    +5 -10  Bob");
  });
});

describe("gatherLines", () => {
  it("counts lines in a real repository", async () => {
    const dir = mkdtempSync(join(tmpdir(), "gitglance-lines-"));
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
    writeFileSync(join(dir, "a.txt"), "1\n2\n3\n");
    git("add", ".");
    git("commit", "-q", "-m", "one");
    writeFileSync(join(dir, "a.txt"), "1\n2\nx\ny\n");
    git("add", ".");
    git("commit", "-q", "-m", "two");
    expect(await gatherLines(dir, 5)).toEqual([
      { name: "Ada", email: "ada@example.com", added: 5, removed: 1 },
    ]);
  });
});
