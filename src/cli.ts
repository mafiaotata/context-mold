import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { Command } from "commander";
import { runInit } from "./commands/init.js";

/**
 * Read the CLI version from the bundled package.json.
 * Walks up from the current module file so it works in both src/ and dist/.
 */
function readVersion(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(here, "../package.json"),
    resolve(here, "../../package.json"),
  ];
  for (const candidate of candidates) {
    try {
      const raw = readFileSync(candidate, "utf8");
      const pkg = JSON.parse(raw) as { version?: string };
      if (pkg.version) return pkg.version;
    } catch {
      // try next candidate
    }
  }
  return "0.0.0";
}

/**
 * Build the root Commander program with all five ContextMold commands.
 * Only `init` is wired up; the others print a "Coming soon" notice.
 */
export function buildProgram(): Command {
  const program = new Command();

  program
    .name("context-mold")
    .description("Generate a project-aware context system for AI coding agents.")
    .version(readVersion(), "-v, --version", "Show CLI version");

  program
    .command("init")
    .description("Run the wizard and scaffold the docs/ context system in the current project.")
    .action(async () => {
      await runInit();
    });

  program
    .command("doctor")
    .description("Check docs/ for stale files, missing sections, and inconsistencies.")
    .action(() => {
      console.log("doctor: Coming soon.");
    });

  program
    .command("drift")
    .description("Compare the current code against RULES.md and report drift.")
    .action(() => {
      console.log("drift: Coming soon.");
    });

  program
    .command("session")
    .description("Generate a session pack from a chat export.")
    .action(() => {
      console.log("session: Coming soon.");
    });

  program
    .command("status")
    .description("Show current focus and the latest decisions.")
    .action(() => {
      console.log("status: Coming soon.");
    });

  return program;
}

/**
 * Detect whether this module was launched directly (e.g. via the `bin` entry)
 * versus imported by tests. We compare realpaths to avoid Windows/symlink quirks.
 */
function isMainModule(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    const entryUrl = new URL(`file://${entry.replace(/\\/g, "/")}`).href;
    return entryUrl === import.meta.url;
  } catch {
    return false;
  }
}

if (isMainModule()) {
  buildProgram()
    .parseAsync(process.argv)
    .catch((err) => {
      console.error(err instanceof Error ? err.message : String(err));
      process.exit(1);
    });
}
