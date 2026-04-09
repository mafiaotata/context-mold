import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, relative, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import type { AiTool, DetectedInfra, DomainType, InitConfig, StackPreset, TeamSize } from "../types.js";
import { PRESET_STACK_DETAILS, STACK_PRESETS } from "../types.js";
import { scanProject } from "../scanner/project.js";
import { detectStackPreset } from "../scanner/project.js";
import { generateAll } from "../generators/index.js";

const DOMAIN_CHOICES: DomainType[] = ["Financial", "Medical", "Legal", "E-commerce", "General"];
const TEAM_CHOICES: TeamSize[] = ["Solo", "2-5", "6+"];
const PRIMARY_AI_CHOICES: AiTool[] = ["Claude Code", "Cursor", "Codex"];

/** The wizard-facing AI tool list — "Mixed" triggers a follow-up. */
const AI_TOOL_WIZARD_CHOICES = ["Claude Code", "Cursor", "Codex", "Mixed"] as const;
type AiToolWizardChoice = (typeof AI_TOOL_WIZARD_CHOICES)[number];

/** The wizard-facing stack list — "Custom" triggers a free-text follow-up. */
const STACK_WIZARD_CHOICES = [...STACK_PRESETS, "Custom"] as const;
type StackWizardChoice = (typeof STACK_WIZARD_CHOICES)[number];

/**
 * Try to read the host project's package.json. Returns null when none exists.
 */
function readHostPackageJson(cwd: string): { name?: string; dependencies?: Record<string, string>; devDependencies?: Record<string, string> } | null {
  const pkgPath = resolve(cwd, "package.json");
  if (!existsSync(pkgPath)) return null;
  try {
    return JSON.parse(readFileSync(pkgPath, "utf8")) as {
      name?: string;
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
  } catch {
    return null;
  }
}

/** Prompt the user once and return the trimmed answer (or fallback on Enter). */
async function askText(rl: ReturnType<typeof createInterface>, question: string, fallback?: string): Promise<string> {
  const suffix = fallback ? ` [${fallback}]` : "";
  const answer = (await rl.question(`${question}${suffix}: `)).trim();
  if (!answer && fallback !== undefined) return fallback;
  return answer;
}

/**
 * Prompt the user to pick one option from a numbered list. Re-asks on invalid
 * input until a valid index is given.
 */
async function askChoice<T extends string>(
  rl: ReturnType<typeof createInterface>,
  question: string,
  choices: readonly T[],
  defaultIndex = 0,
): Promise<T> {
  console.log(question);
  choices.forEach((choice, idx) => {
    const marker = idx === defaultIndex ? "*" : " ";
    console.log(`  ${marker} ${idx + 1}) ${choice}`);
  });
  while (true) {
    const raw = (await rl.question(`Choose 1-${choices.length} [${defaultIndex + 1}]: `)).trim();
    if (!raw) return choices[defaultIndex] as T;
    const n = Number.parseInt(raw, 10);
    if (Number.isInteger(n) && n >= 1 && n <= choices.length) {
      return choices[n - 1] as T;
    }
    console.log(`  Invalid choice. Please enter a number between 1 and ${choices.length}.`);
  }
}

/** Prompt for a yes/no answer. Defaults to `defaultValue` on Enter. */
async function askYesNo(rl: ReturnType<typeof createInterface>, question: string, defaultValue = false): Promise<boolean> {
  const suffix = defaultValue ? "[Y/n]" : "[y/N]";
  const raw = (await rl.question(`${question} ${suffix}: `)).trim().toLowerCase();
  if (!raw) return defaultValue;
  return raw === "y" || raw === "yes";
}

/**
 * Run the `init` wizard end-to-end: collect answers, scan the project, render
 * every doc, and write the result to `docs/` plus the AI-tool pointer file(s).
 */
export async function runInit(cwd: string = process.cwd()): Promise<InitConfig> {
  const pkg = readHostPackageJson(cwd);
  const defaultName = pkg?.name ?? basename(cwd);
  const detectedPreset = detectStackPreset(cwd);

  console.log("ContextMold init — let's set up your context system.\n");

  // Scan early so we can show detected infra during the wizard
  console.log("Scanning project...");
  const scan = scanProject(cwd);

  const rl = createInterface({ input, output });
  let config: InitConfig;
  try {
    // 1. Project name
    const projectName = await askText(rl, "Project name", defaultName);

    // 2. Stack (numbered menu, auto-detect pre-selects)
    const { stackPreset, stack } = await resolveStack(rl, detectedPreset);

    // 3. Domain
    const domain = await askChoice(rl, "Domain type:", DOMAIN_CHOICES, DOMAIN_CHOICES.indexOf("General"));

    // 4. Team size
    const teamSize = await askChoice(rl, "Team size:", TEAM_CHOICES, 0);

    // 5. AI tool
    const wizardAiChoice = await askChoice<AiToolWizardChoice>(rl, "AI tool:", AI_TOOL_WIZARD_CHOICES, 0);
    const { primaryAiTool, generatePointersForOthers } = await resolveAiTool(rl, wizardAiChoice);

    // 6. Custom compliance
    const customCompliance = await askYesNo(rl, "Custom compliance rules?", false);

    // 7. Detected infrastructure — show and confirm
    const infra = await confirmInfra(rl, scan.infra);

    config = {
      projectName,
      stackPreset,
      stack,
      domain,
      teamSize,
      primaryAiTool,
      generatePointersForOthers,
      customCompliance,
      infra,
    };
  } finally {
    rl.close();
  }

  console.log("\nGenerating docs/...");
  const result = generateAll(config, scan, cwd);

  const configPath = resolve(cwd, ".contextmold.json");
  writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");

  console.log("\nWrote:");
  for (const file of result.writtenFiles) {
    console.log(`  - ${relative(cwd, file).replace(/\\/g, "/")}`);
  }
  console.log(`  - ${relative(cwd, configPath).replace(/\\/g, "/")} (config — gitignored)`);

  console.log("\nNext steps:");
  console.log("  1. Open docs/CONTEXT.md and fill in the placeholders.");
  console.log("  2. Open docs/FOCUS.md and write down what you're working on right now.");
  console.log("  3. Commit docs/ so your AI agent picks it up.");

  return config;
}

/**
 * Resolve the stack choice: show numbered menu with 9 presets + Custom.
 * If auto-detect found a preset, pre-select it. If "Custom", ask free-text.
 */
async function resolveStack(
  rl: ReturnType<typeof createInterface>,
  detectedPreset: StackPreset | null,
): Promise<{ stackPreset: StackPreset | "Custom"; stack: string[] }> {
  const defaultIdx = detectedPreset
    ? STACK_WIZARD_CHOICES.indexOf(detectedPreset)
    : STACK_WIZARD_CHOICES.length - 1; // default to "Custom" when no detection

  const autoNote = detectedPreset ? ` (auto-detected: ${detectedPreset})` : "";
  const choice = await askChoice<StackWizardChoice>(
    rl,
    `Stack:${autoNote}`,
    STACK_WIZARD_CHOICES,
    defaultIdx >= 0 ? defaultIdx : STACK_WIZARD_CHOICES.length - 1,
  );

  if (choice === "Custom") {
    const stackInput = await askText(rl, "Stack (comma-separated)");
    const stack = stackInput
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    return { stackPreset: "Custom", stack };
  }

  return {
    stackPreset: choice,
    stack: [...PRESET_STACK_DETAILS[choice]],
  };
}

/**
 * Translate the wizard's "AI tool" answer into the persisted shape.
 * "Mixed" triggers a follow-up question about which tool is primary.
 */
async function resolveAiTool(
  rl: ReturnType<typeof createInterface>,
  choice: AiToolWizardChoice,
): Promise<{ primaryAiTool: AiTool; generatePointersForOthers: boolean }> {
  if (choice === "Mixed") {
    const primary = await askChoice(rl, "Which AI tool is primary? (others get small pointer stubs)", PRIMARY_AI_CHOICES, 0);
    return { primaryAiTool: primary, generatePointersForOthers: true };
  }
  return { primaryAiTool: choice, generatePointersForOthers: false };
}

/**
 * Show detected infrastructure and ask the user to confirm with Y/n.
 * If confirmed, return as-is. If rejected, return empty infra (the user can
 * edit the generated docs manually later).
 */
async function confirmInfra(
  rl: ReturnType<typeof createInterface>,
  detected: DetectedInfra,
): Promise<DetectedInfra> {
  const lines = formatInfraForDisplay(detected);

  if (lines.length === 0) {
    console.log("\nNo infrastructure detected (no docker-compose, .env, or infra deps found).");
    return detected;
  }

  console.log("\nDetected infrastructure:");
  for (const line of lines) {
    console.log(`  ${line}`);
  }

  const confirmed = await askYesNo(rl, "Use this detected infrastructure?", true);
  if (confirmed) return detected;

  return { databases: [], cache: [], auth: [], search: [], messaging: [], other: [] };
}

/**
 * Format the detected infra into display lines like "Database: PostgreSQL, Redis".
 * Only includes categories that have at least one entry.
 */
export function formatInfraForDisplay(infra: DetectedInfra): string[] {
  const lines: string[] = [];
  const categories: Array<[keyof DetectedInfra, string]> = [
    ["databases", "Database"],
    ["cache", "Cache"],
    ["auth", "Auth"],
    ["search", "Search"],
    ["messaging", "Messaging"],
    ["other", "Other"],
  ];
  for (const [key, label] of categories) {
    if (infra[key].length > 0) {
      lines.push(`${label}: ${infra[key].join(", ")}`);
    }
  }
  return lines;
}
