import { describe, expect, it } from "vitest";
import { formatMarkdown, mdCell } from "../src/markdown.js";

describe("mdCell", () => {
  it("escapes pipes, backslashes and newlines", () => {
    expect(mdCell("a|b")).toBe("a\\|b");
    expect(mdCell("a\\b")).toBe("a\\\\b");
    expect(mdCell("a\nb")).toBe("a b");
    expect(mdCell(3)).toBe("3");
  });
});

describe("formatMarkdown", () => {
  it("renders contributor and hotspot tables", () => {
    const out = formatMarkdown(
      [{ name: "Jane | Doe", email: "j@x.io", commits: 4 }],
      [{ path: "src/a.ts", commits: 2 }],
    );
    expect(out.split("\n")).toEqual([
      "## Top contributors",
      "",
      "| Name | Email | Commits |",
      "| --- | --- | --- |",
      "| Jane \\| Doe | j@x.io | 4 |",
      "",
      "## Hotspots",
      "",
      "| File | Commits |",
      "| --- | --- |",
      "| src/a.ts | 2 |",
    ]);
  });

  it("keeps headers when empty", () => {
    const out = formatMarkdown([], []);
    expect(out).toContain("| Name | Email | Commits |");
    expect(out).toContain("| File | Commits |");
  });
});
