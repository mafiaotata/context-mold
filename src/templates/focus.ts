import type { InitConfig } from "../types.js";
import { today } from "./helpers.js";

/**
 * Render FOCUS.md — the "what we're working on right now" file.
 *
 * Intentionally short. The user is expected to edit this file constantly,
 * so we only seed it with the initial setup task and a few headers.
 */
export function renderFocus(config: InitConfig): string {
  return `# Current Focus

> Last updated: ${today()}

## Working on right now

- **${config.projectName} initial setup** — wiring up the ContextMold docs/ system.

## Up next

_(List the next 1-3 tasks here. Keep it short — if it's longer than 5 items, it's a backlog, not a focus.)_

## Do NOT touch

_(List areas of the codebase that are explicitly off-limits for the current focus. AI agents must respect this.)_

## Out of scope (for now)

_(Things that have been considered and intentionally deferred. Move them here so they don't get re-litigated mid-task.)_
`;
}
