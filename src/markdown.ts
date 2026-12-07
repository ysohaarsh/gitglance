import type { FileChurn } from "./churn.js";
import type { Contributor } from "./stats.js";

/** Escape characters that would break a Markdown table cell. */
export function mdCell(value: string | number): string {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, " ");
}

function table(headers: string[], rows: (string | number)[][]): string {
  const line = (cells: (string | number)[]): string =>
    `| ${cells.map(mdCell).join(" | ")} |`;
  return [
    line(headers),
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map(line),
  ].join("\n");
}

/** Render contributors and hotspots as two Markdown tables. */
export function formatMarkdown(
  contributors: Contributor[],
  hotspots: FileChurn[],
): string {
  return [
    "## Top contributors",
    "",
    table(
      ["Name", "Email", "Commits"],
      contributors.map((c) => [c.name, c.email, c.commits]),
    ),
    "",
    "## Hotspots",
    "",
    table(
      ["File", "Commits"],
      hotspots.map((h) => [h.path, h.commits]),
    ),
  ].join("\n");
}
