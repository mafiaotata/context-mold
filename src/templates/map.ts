import type { DetectedInfra, ScannedDir, ScanResult } from "../types.js";
import { bulletList, today } from "./helpers.js";

/**
 * Render a single directory as a tree block with its children and a count
 * summary. Children that end with `/` are folders; the rest are files.
 *
 * Example output:
 * ```
 * ### `src/` — source code (4 folders, 2 files)
 *
 *   commands/
 *   generators/
 *   scanner/
 *   templates/
 *   cli.ts
 *   types.ts
 * ```
 */
function renderDirTree(dir: ScannedDir): string {
  const folders = dir.children.filter((c) => c.endsWith("/"));
  const files = dir.children.filter((c) => !c.endsWith("/"));

  const countParts: string[] = [];
  if (folders.length > 0) countParts.push(`${folders.length} folder${folders.length > 1 ? "s" : ""}`);
  if (files.length > 0) countParts.push(`${files.length} file${files.length > 1 ? "s" : ""}`);
  const countSuffix = countParts.length > 0 ? ` (${countParts.join(", ")})` : "";

  if (dir.children.length === 0) {
    return `### \`${dir.name}/\` — ${dir.purpose}\n\n  _(empty)_`;
  }

  // Render folders first, then files, using tree-drawing characters
  const all = [...folders, ...files];
  const lines = all.map((child, idx) => {
    const connector = idx === all.length - 1 ? "└── " : "├── ";
    return `  ${connector}${child}`;
  });

  return `### \`${dir.name}/\` — ${dir.purpose}${countSuffix}\n\n\`\`\`\n${lines.join("\n")}\n\`\`\``;
}

/**
 * Render a compact infra section for MAP.md showing what services the project
 * depends on. Returns empty string if nothing detected.
 */
function infraMapSection(infra: DetectedInfra): string {
  const all = [
    ...infra.databases.map((d) => `\`${d}\` (database)`),
    ...infra.cache.map((c) => `\`${c}\` (cache)`),
    ...infra.auth.map((a) => `\`${a}\` (auth)`),
    ...infra.search.map((s) => `\`${s}\` (search)`),
    ...infra.messaging.map((m) => `\`${m}\` (messaging)`),
    ...infra.other.map((o) => `\`${o}\``),
  ];
  if (all.length === 0) return "";
  return `\n## Infrastructure\n\n${bulletList(all)}\n`;
}

/**
 * Render MAP.md — a one-page map of where things live in the repo.
 *
 * Built entirely from the shallow scan result, so it stays accurate without
 * the user having to maintain it by hand. Re-running `init` (or, later,
 * `doctor --fix`) will refresh this file.
 */
export function renderMap(scan: ScanResult): string {
  const dirSections = scan.topLevelDirs
    .map((dir) => renderDirTree(dir))
    .join("\n\n");

  const monorepoNote = scan.isMonorepo
    ? "\n> **Layout**: monorepo — see `apps/` and `packages/` for individual workspaces.\n"
    : "";

  return `# Map

> Last updated: ${today()}
> Auto-generated from a shallow file scan. Re-run \`npx context-mold init\` to refresh.
${monorepoNote}
## Top-level directories

${dirSections || "_(no top-level directories detected)_"}

## Notable root files

${bulletList(scan.notableFiles.map((f) => `\`${f}\``))}
${infraMapSection(scan.infra)}`;
}
