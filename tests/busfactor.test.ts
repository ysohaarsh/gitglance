import { describe, expect, it } from "vitest";
import type { Commit } from "../src/git.js";
import { computeBusFactor, formatBusFactor } from "../src/busfactor.js";

const by = (name: string, n: number): Commit[] =>
  Array.from(
    { length: n },
    () =>
      ({
        hash: "h",
        authorName: name,
        authorEmail: `${name}@x.com`,
        date: "2026-11-01T00:00:00+00:00",
      }) as Commit,
  );

describe("computeBusFactor", () => {
  it("is 1 when one author has a majority", () => {
    const b = computeBusFactor([
      ...by("ann", 6),
      ...by("bob", 3),
      ...by("cy", 1),
    ]);
    expect(b.factor).toBe(1);
    expect(b.authors).toBe(3);
    expect(b.top.map((a) => a.name)).toEqual(["ann"]);
  });

  it("needs several authors when commits are spread out", () => {
    const b = computeBusFactor([
      ...by("ann", 3),
      ...by("bob", 3),
      ...by("cy", 3),
    ]);
    expect(b.factor).toBe(2);
  });

  it("requires strictly more than half", () => {
    expect(computeBusFactor([...by("ann", 5), ...by("bob", 5)]).factor).toBe(2);
  });

  it("handles empty input", () => {
    const b = computeBusFactor([]);
    expect(b.factor).toBe(0);
    expect(formatBusFactor(b)).toBe("Bus factor: n/a");
  });

  it("formats the result", () => {
    const out = formatBusFactor(
      computeBusFactor([...by("ann", 4), ...by("bob", 1)]),
    );
    expect(out).toContain("Bus factor: 1 of 2 contributors");
    expect(out).toContain("ann");
  });
});
