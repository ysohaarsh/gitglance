import { describe, expect, it } from "vitest";
import { compareStats, formatComparison } from "../src/compare.js";
import type { RepoStats } from "../src/stats.js";

const stats = (totalCommits: number, contributors: number): RepoStats => ({
  totalCommits,
  contributors,
  firstCommitDate: null,
  lastCommitDate: null,
});

describe("compareStats", () => {
  it("computes deltas of base minus other", () => {
    const cmp = compareStats(
      { label: "HEAD", stats: stats(10, 3) },
      { label: "v1", stats: stats(4, 3) },
    );
    expect(cmp.commits).toEqual({ base: 10, other: 4, delta: 6 });
    expect(cmp.contributors.delta).toBe(0);
  });

  it("formats signed deltas", () => {
    const text = formatComparison(
      compareStats(
        { label: "HEAD", stats: stats(2, 1) },
        { label: "main", stats: stats(5, 2) },
      ),
    );
    expect(text).toContain("Compared with main:");
    expect(text).toContain("2 vs 5  (-3)");
    expect(text).toContain("1 vs 2  (-1)");
  });
});
