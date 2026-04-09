import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { InitConfig, ScanResult } from "../types.js";
import { renderContext } from "../templates/context.js";
import { renderRules } from "../templates/rules.js";
import { renderFocus } from "../templates/focus.js";
import { renderDecisions } from "../templates/decisions.js";
import { renderGlossary } from "../templates/glossary.js";
import { renderMap } from "../templates/map.js";
import { renderCatalog } from "../templates/catalog.js";
import { renderPointerFiles } from "../templates/claude-md.js";

/**
 * Result of a generator run — the absolute paths of every file that was
 * written. Returned so the wizard can print a confirmation list and so tests
 * can assert against the actual filesystem state.
 */
export interface GenerateResult {
  writtenFiles: string[];
}

/**
 * Generate the full ContextMold output: 6 docs/ files, 3 catalog/ files, and
 * the AI-tool pointer file(s).
 *
 * Existing files are overwritten — re-running `init` is the supported way to
 * refresh the scan-driven files (MAP.md). Future work: an interactive
 * "overwrite y/n" prompt before clobbering hand-edited files.
 */
export function generateAll(config: InitConfig, scan: ScanResult, cwd: string): GenerateResult {
  const docsDir = resolve(cwd, "docs");
  const catalogDir = resolve(docsDir, "catalog");
  ensureDir(catalogDir);

  const written: string[] = [];

  written.push(writeFile(resolve(docsDir, "CONTEXT.md"), renderContext(config, scan)));
  written.push(writeFile(resolve(docsDir, "RULES.md"), renderRules(config)));
  written.push(writeFile(resolve(docsDir, "FOCUS.md"), renderFocus(config)));
  written.push(writeFile(resolve(docsDir, "DECISIONS.md"), renderDecisions(config)));
  written.push(writeFile(resolve(docsDir, "GLOSSARY.md"), renderGlossary(config)));
  written.push(writeFile(resolve(docsDir, "MAP.md"), renderMap(scan)));

  const catalog = renderCatalog(config, scan.discoveredFiles);
  written.push(writeFile(resolve(catalogDir, "entities.md"), catalog.entities));
  written.push(writeFile(resolve(catalogDir, "services.md"), catalog.services));
  written.push(writeFile(resolve(catalogDir, "endpoints.md"), catalog.endpoints));

  const pointers = renderPointerFiles(config);
  for (const pointer of pointers) {
    written.push(writeFile(resolve(cwd, pointer.path), pointer.contents));
  }

  return { writtenFiles: written };
}

/**
 * Write `content` to `path`, creating parent directories as needed. Returns
 * the resolved path so callers can collect a list of every written file.
 */
function writeFile(path: string, content: string): string {
  ensureDir(dirname(path));
  const normalized = content.endsWith("\n") ? content : `${content}\n`;
  writeFileSync(path, normalized, "utf8");
  return path;
}

/** Recursively create a directory if it doesn't already exist. */
function ensureDir(dir: string): void {
  mkdirSync(dir, { recursive: true });
}
