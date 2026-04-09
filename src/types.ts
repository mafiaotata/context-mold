/**
 * Shared types used by the wizard, scanner, templates, and generators.
 *
 * Keep this file dependency-free so it can be imported from anywhere without
 * pulling in side effects.
 */

export type DomainType = "Financial" | "Medical" | "Legal" | "E-commerce" | "General";
export type TeamSize = "Solo" | "2-5" | "6+";

/** A single AI coding tool the project supports. */
export type AiTool = "Claude Code" | "Cursor" | "Codex";

/** The 9 curated stack presets shown in the init wizard. */
export const STACK_PRESETS = [
  "React / Next.js",
  "Vue / Nuxt",
  "Svelte / SvelteKit",
  "Node.js (Express / Fastify)",
  "Django",
  "Rails",
  "Laravel",
  "WordPress",
  "Spring Boot",
] as const;

export type StackPreset = (typeof STACK_PRESETS)[number];

/**
 * Maps each preset to a human-readable stack list used in CONTEXT.md.
 * The first entry is the primary language; the rest are frameworks/tools.
 */
export const PRESET_STACK_DETAILS: Record<StackPreset, string[]> = {
  "React / Next.js": ["TypeScript", "React", "Next.js"],
  "Vue / Nuxt": ["TypeScript", "Vue", "Nuxt"],
  "Svelte / SvelteKit": ["TypeScript", "Svelte", "SvelteKit"],
  "Node.js (Express / Fastify)": ["TypeScript", "Node.js"],
  "Django": ["Python", "Django"],
  "Rails": ["Ruby", "Rails"],
  "Laravel": ["PHP", "Laravel"],
  "WordPress": ["PHP", "WordPress"],
  "Spring Boot": ["Java", "Spring Boot"],
};

/**
 * The configuration object collected by the `init` wizard and persisted to
 * `.contextmold.json`. Future commands (doctor, drift, status) read this to
 * avoid re-prompting.
 */
export interface InitConfig {
  /** Display name shown in generated docs. */
  projectName: string;
  /** The preset stack chosen from the menu, or "Custom" for free-text. */
  stackPreset: StackPreset | "Custom";
  /** Resolved stack labels for display (e.g. ["TypeScript", "Next.js"]). */
  stack: string[];
  /** Domain — drives glossary pre-fill and rule emphasis. */
  domain: DomainType;
  /** Team size — drives DECISIONS approval flow and role separation in RULES. */
  teamSize: TeamSize;
  /** Primary AI tool — gets the full pointer file (CLAUDE.md / .cursor/rules / AGENTS.md). */
  primaryAiTool: AiTool;
  /** When true, also emit small pointer stubs for the other AI tools. */
  generatePointersForOthers: boolean;
  /** When true, RULES.md gets a "Custom compliance" placeholder section. */
  customCompliance: boolean;
  /** Infrastructure detected by the scanner + confirmed by the user. */
  infra: DetectedInfra;
}

/**
 * Infrastructure detected by scanning package.json deps, docker-compose
 * services, and .env files. Each field is a short label string when detected,
 * or null when absent.
 */
export interface DetectedInfra {
  /** Database(s): PostgreSQL, MySQL, MongoDB, SQLite, etc. */
  databases: string[];
  /** Cache layer: Redis, Memcached, etc. */
  cache: string[];
  /** Auth: JWT, Passport, Keycloak, NextAuth, etc. */
  auth: string[];
  /** Search engine: Meilisearch, Elasticsearch, Typesense, etc. */
  search: string[];
  /** Messaging / event bus: MQTT, RabbitMQ, Kafka, NATS, etc. */
  messaging: string[];
  /** Other infra from docker-compose or .env that doesn't fit the above. */
  other: string[];
}

/**
 * Files discovered by matching common naming patterns in the project tree.
 * Each array contains paths relative to the project root.
 * Used by the catalog generator to pre-populate entities.md, services.md,
 * and endpoints.md instead of emitting empty skeletons.
 */
export interface DiscoveredFiles {
  /** Files matching *.entity.ts / *.entity.js / *.model.ts / *.model.js */
  entities: string[];
  /** Files matching *.service.ts / *.service.js */
  services: string[];
  /** Files matching *.controller.ts / *.controller.js / *.resolver.ts */
  controllers: string[];
  /** Files matching *.module.ts / *.module.js (NestJS-style) */
  modules: string[];
  /** Files matching page.tsx, page.ts, +page.svelte (routing conventions) */
  pages: string[];
}

/**
 * Result of the lightweight project scan. We deliberately stay shallow
 * (depth 2, hard-coded ignore list) — the goal is "what does this project
 * look like at a glance", not a full file index.
 */
export interface ScanResult {
  /** Top-level directories the user would actually navigate (src/, apps/, ...). */
  topLevelDirs: ScannedDir[];
  /** Notable top-level files (README, package.json, docker-compose, ...). */
  notableFiles: string[];
  /** Whether a `package.json` was found at the project root. */
  hasPackageJson: boolean;
  /** Whether a monorepo layout was detected (apps/ or packages/ at root). */
  isMonorepo: boolean;
  /** Infrastructure detected from package.json, docker-compose, and .env files. */
  infra: DetectedInfra;
  /** Files matching common naming patterns (entities, services, controllers, pages). */
  discoveredFiles: DiscoveredFiles;
}

export interface ScannedDir {
  /** Directory name relative to the project root. */
  name: string;
  /** Heuristic guess at the directory's purpose (e.g. "source code", "tests"). */
  purpose: string;
  /** Up to N immediate children (files and subdirs) for a quick preview. */
  children: string[];
}
