import type { DetectedInfra, InitConfig, ScanResult } from "../types.js";
import { bulletList, today } from "./helpers.js";

/**
 * Render a compact list of detected infra for the CONTEXT.md stack section.
 * Returns an empty string when nothing was detected.
 */
function infraLines(infra: DetectedInfra): string {
  const parts: string[] = [];
  if (infra.databases.length > 0) parts.push(`**Database**: ${infra.databases.join(", ")}`);
  if (infra.cache.length > 0) parts.push(`**Cache**: ${infra.cache.join(", ")}`);
  if (infra.auth.length > 0) parts.push(`**Auth**: ${infra.auth.join(", ")}`);
  if (infra.search.length > 0) parts.push(`**Search**: ${infra.search.join(", ")}`);
  if (infra.messaging.length > 0) parts.push(`**Messaging**: ${infra.messaging.join(", ")}`);
  if (infra.other.length > 0) parts.push(`**Other infra**: ${infra.other.join(", ")}`);
  if (parts.length === 0) return "";
  return parts.map((p) => `- ${p}`).join("\n");
}

/**
 * Render CONTEXT.md — the project overview that AI agents read first.
 *
 * The goal is to answer "what is this project, what stack does it use, and
 * what state is it currently in" in under one screen of text.
 */
export function renderContext(config: InitConfig, scan: ScanResult): string {
  const stackLine = config.stack.length > 0 ? config.stack.join(", ") : "_(not detected — fill in here)_";
  const layout = scan.isMonorepo ? "monorepo (apps/ + packages/)" : "single package";
  const infraBlock = infraLines(config.infra);
  const infraSection = infraBlock ? `\n${infraBlock}` : "";

  return `# ${config.projectName} — Project Context

> Last updated: ${today()}
> Maintained by: ContextMold (\`npx context-mold init\`)

## What this project is

_(One paragraph: what does this project do, who is it for, and why does it exist? Replace this placeholder with a real description.)_

## Stack

- **Languages / frameworks**: ${stackLine}
- **Layout**: ${layout}
- **Domain**: ${config.domain}
- **Team size**: ${config.teamSize}${infraSection}

## Current state

_(Snapshot of where the project is right now: in active development, in maintenance, in beta, etc. Update this when the situation changes — \`npx context-mold doctor\` will warn if it goes stale.)_

## How to read the docs/ folder

- [RULES.md](./RULES.md) — process, roles, what AI is allowed to touch
- [FOCUS.md](./FOCUS.md) — what we're working on right now
- [DECISIONS.md](./DECISIONS.md) — append-only decision log
- [GLOSSARY.md](./GLOSSARY.md) — domain terms — do not guess these
- [MAP.md](./MAP.md) — where things live in the repo
- [catalog/](./catalog/) — entities, services, endpoints

## Notable files at the project root

${bulletList(scan.notableFiles)}
`;
}
