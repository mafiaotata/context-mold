import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import type { DetectedInfra, DiscoveredFiles, ScanResult, ScannedDir } from "../types.js";

/**
 * Directories we never want to descend into. Hard-coded by design — the goal
 * is "what does this project look like at a glance", so noise from build
 * artifacts and dependency caches must be filtered out.
 */
const IGNORED_DIRS = new Set([
  "node_modules",
  "dist",
  "build",
  "out",
  ".git",
  ".next",
  ".nuxt",
  ".svelte-kit",
  ".turbo",
  ".cache",
  "coverage",
  ".vscode",
  ".idea",
  "docker-data",
  "tmp",
  ".venv",
  "venv",
  "__pycache__",
]);

/**
 * Files at the project root that are interesting enough to surface in MAP.md.
 * The match is case-insensitive on the basename.
 */
const NOTABLE_ROOT_FILES = new Set([
  "readme.md",
  "package.json",
  "pnpm-workspace.yaml",
  "turbo.json",
  "nx.json",
  "tsconfig.json",
  "vite.config.ts",
  "next.config.js",
  "next.config.mjs",
  "docker-compose.yml",
  "docker-compose.yaml",
  "dockerfile",
  "makefile",
  ".env.example",
]);

/**
 * Heuristic mapping from directory name to a one-line "purpose" string used in
 * the generated MAP.md. Unknown directories fall back to a generic label.
 */
const DIR_PURPOSES: Record<string, string> = {
  src: "source code",
  app: "application code",
  apps: "monorepo applications",
  packages: "monorepo packages",
  lib: "shared libraries",
  libs: "shared libraries",
  components: "UI components",
  pages: "page routes",
  routes: "route handlers",
  api: "API endpoints",
  server: "server-side code",
  client: "client-side code",
  public: "static assets",
  assets: "static assets",
  styles: "stylesheets",
  tests: "test files",
  test: "test files",
  __tests__: "test files",
  e2e: "end-to-end tests",
  scripts: "build / dev scripts",
  config: "configuration files",
  docs: "project documentation",
  prisma: "Prisma schema and migrations",
  migrations: "database migrations",
  seeds: "database seed data",
};

/**
 * Run a shallow project scan rooted at `cwd`. We descend at most one level
 * past the project root (so depth 2 overall) and skip anything in IGNORED_DIRS.
 *
 * The scan never throws on permission errors — it simply omits the offending
 * entry. The result feeds the MAP.md and catalog/ generators.
 */
export function scanProject(cwd: string = process.cwd()): ScanResult {
  const topLevelDirs: ScannedDir[] = [];
  const notableFiles: string[] = [];
  let hasPackageJson = false;

  let rootEntries: string[];
  try {
    rootEntries = readdirSync(cwd);
  } catch {
    rootEntries = [];
  }

  for (const entry of rootEntries) {
    if (entry.startsWith(".") && entry !== ".env.example") continue;
    if (IGNORED_DIRS.has(entry)) continue;

    const full = resolve(cwd, entry);
    let isDir = false;
    try {
      isDir = statSync(full).isDirectory();
    } catch {
      continue;
    }

    if (isDir) {
      topLevelDirs.push({
        name: entry,
        purpose: DIR_PURPOSES[entry.toLowerCase()] ?? "(purpose unknown — describe here)",
        children: listChildren(full),
      });
    } else {
      if (entry.toLowerCase() === "package.json") hasPackageJson = true;
      if (NOTABLE_ROOT_FILES.has(entry.toLowerCase())) {
        notableFiles.push(entry);
      }
    }
  }

  const dirNames = new Set(topLevelDirs.map((d) => d.name.toLowerCase()));
  const isMonorepo = dirNames.has("apps") || dirNames.has("packages");

  // Always also peek inside src/ if it exists (the most common case), so the
  // MAP.md preview is useful even when src/ is the only top-level dir.
  const srcDir = topLevelDirs.find((d) => d.name === "src");
  if (srcDir && srcDir.children.length === 0 && existsSync(resolve(cwd, "src"))) {
    srcDir.children = listChildren(resolve(cwd, "src"));
  }

  const infra = detectInfra(cwd);
  const discoveredFiles = discoverFilePatterns(cwd);

  return {
    topLevelDirs: topLevelDirs.sort((a, b) => a.name.localeCompare(b.name)),
    notableFiles: notableFiles.sort(),
    hasPackageJson,
    isMonorepo,
    infra,
    discoveredFiles,
  };
}

// ---------------------------------------------------------------------------
// Stack preset detection
// ---------------------------------------------------------------------------

import type { StackPreset } from "../types.js";

/**
 * Try to identify which of the 9 stack presets matches the project based on
 * package.json dependencies. Returns null for non-JS projects or when no
 * preset is a clear match.
 *
 * Order matters: more specific checks (Next.js) come before broad ones (React).
 * Future: detect requirements.txt, Gemfile, composer.json, pom.xml.
 */
export function detectStackPreset(cwd: string): StackPreset | null {
  const deps = readAllDeps(cwd);
  if (!deps) return null;

  if (deps.has("next")) return "React / Next.js";
  if (deps.has("nuxt") || deps.has("nuxt3")) return "Vue / Nuxt";
  if (deps.has("@sveltejs/kit") || deps.has("svelte")) return "Svelte / SvelteKit";
  if (deps.has("react")) return "React / Next.js";
  if (deps.has("vue")) return "Vue / Nuxt";
  if (deps.has("express") || deps.has("fastify") || deps.has("@nestjs/core") || deps.has("koa")) return "Node.js (Express / Fastify)";
  // Commander-only CLI projects fall into Node.js bucket
  if (deps.has("commander") || deps.has("yargs")) return "Node.js (Express / Fastify)";
  return null;
}

// ---------------------------------------------------------------------------
// Infrastructure detection
// ---------------------------------------------------------------------------

/**
 * Scan package.json deps, docker-compose services, and .env variable names to
 * detect infrastructure the project depends on: DB, cache, auth, search,
 * messaging, and other services.
 */
function detectInfra(cwd: string): DetectedInfra {
  const infra: DetectedInfra = {
    databases: [],
    cache: [],
    auth: [],
    search: [],
    messaging: [],
    other: [],
  };

  detectInfraFromDeps(cwd, infra);
  detectInfraFromDockerCompose(cwd, infra);
  detectInfraFromEnv(cwd, infra);

  // Deduplicate each category
  for (const key of Object.keys(infra) as Array<keyof DetectedInfra>) {
    infra[key] = [...new Set(infra[key])];
  }

  return infra;
}

/** Read and merge dependencies + devDependencies from package.json as a Set. */
function readAllDeps(cwd: string): Set<string> | null {
  const pkgPath = resolve(cwd, "package.json");
  if (!existsSync(pkgPath)) return null;
  try {
    const raw = JSON.parse(readFileSync(pkgPath, "utf8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    return new Set([
      ...Object.keys(raw.dependencies ?? {}),
      ...Object.keys(raw.devDependencies ?? {}),
    ]);
  } catch {
    return null;
  }
}

/** Detect infra from package.json dependency names. */
function detectInfraFromDeps(cwd: string, infra: DetectedInfra): void {
  const deps = readAllDeps(cwd);
  if (!deps) return;

  // Databases
  const dbMatchers: Array<[string, string]> = [
    ["pg", "PostgreSQL"], ["postgres", "PostgreSQL"], ["@prisma/client", "PostgreSQL (Prisma)"],
    ["prisma", "Prisma ORM"], ["typeorm", "TypeORM"],
    ["mysql2", "MySQL"], ["mysql", "MySQL"],
    ["mongoose", "MongoDB"], ["mongodb", "MongoDB"],
    ["better-sqlite3", "SQLite"], ["sqlite3", "SQLite"],
    ["@neondatabase/serverless", "Neon (PostgreSQL)"],
    ["drizzle-orm", "Drizzle ORM"],
    ["knex", "Knex.js"],
    ["sequelize", "Sequelize"],
  ];
  for (const [dep, label] of dbMatchers) {
    if (deps.has(dep)) infra.databases.push(label);
  }

  // Cache
  const cacheMatchers: Array<[string, string]> = [
    ["redis", "Redis"], ["ioredis", "Redis (ioredis)"],
    ["memcached", "Memcached"], ["memjs", "Memcached"],
  ];
  for (const [dep, label] of cacheMatchers) {
    if (deps.has(dep)) infra.cache.push(label);
  }

  // Auth
  const authMatchers: Array<[string, string]> = [
    ["jsonwebtoken", "JWT"], ["jose", "JWT (jose)"],
    ["passport", "Passport.js"], ["@auth/core", "Auth.js"],
    ["next-auth", "NextAuth"], ["@clerk/nextjs", "Clerk"],
    ["@supabase/supabase-js", "Supabase Auth"],
    ["keycloak-connect", "Keycloak"], ["openid-client", "OpenID Connect"],
    ["bcrypt", "bcrypt (password hashing)"], ["bcryptjs", "bcrypt (password hashing)"],
    ["argon2", "Argon2 (password hashing)"],
  ];
  for (const [dep, label] of authMatchers) {
    if (deps.has(dep)) infra.auth.push(label);
  }

  // Search
  const searchMatchers: Array<[string, string]> = [
    ["meilisearch", "Meilisearch"], ["@elastic/elasticsearch", "Elasticsearch"],
    ["typesense", "Typesense"], ["algoliasearch", "Algolia"],
  ];
  for (const [dep, label] of searchMatchers) {
    if (deps.has(dep)) infra.search.push(label);
  }

  // Messaging
  const msgMatchers: Array<[string, string]> = [
    ["mqtt", "MQTT"], ["async-mqtt", "MQTT"],
    ["amqplib", "RabbitMQ"], ["amqp-connection-manager", "RabbitMQ"],
    ["kafkajs", "Kafka"], ["@confluentinc/kafka-javascript", "Kafka"],
    ["nats", "NATS"], ["bullmq", "BullMQ (Redis queue)"], ["bull", "Bull (Redis queue)"],
  ];
  for (const [dep, label] of msgMatchers) {
    if (deps.has(dep)) infra.messaging.push(label);
  }

  // Other notable infra deps
  const otherMatchers: Array<[string, string]> = [
    ["@aws-sdk/client-s3", "AWS S3"], ["@google-cloud/storage", "GCS"],
    ["nodemailer", "Email (Nodemailer)"], ["@sendgrid/mail", "SendGrid"],
    ["stripe", "Stripe"], ["@sentry/node", "Sentry"],
    ["socket.io", "Socket.IO"], ["ws", "WebSocket (ws)"],
    ["graphql", "GraphQL"], ["@apollo/server", "Apollo GraphQL"],
  ];
  for (const [dep, label] of otherMatchers) {
    if (deps.has(dep)) infra.other.push(label);
  }
}

/**
 * Parse docker-compose.yml / docker-compose.yaml for service images.
 * Uses simple regex on the raw YAML — avoids adding a YAML parser dep.
 */
function detectInfraFromDockerCompose(cwd: string, infra: DetectedInfra): void {
  const candidates = ["docker-compose.yml", "docker-compose.yaml", "compose.yml", "compose.yaml"];
  let content: string | null = null;
  for (const name of candidates) {
    const p = resolve(cwd, name);
    if (existsSync(p)) {
      try {
        content = readFileSync(p, "utf8");
      } catch {
        // ignore read errors
      }
      break;
    }
  }
  if (!content) return;

  // Match "image: <image-name>" lines
  const imagePattern = /^\s*image:\s*["']?([^\s"'#]+)/gm;
  let match: RegExpExecArray | null;
  while ((match = imagePattern.exec(content)) !== null) {
    const image = (match[1] ?? "").toLowerCase();
    classifyDockerImage(image, infra);
  }

  // Also detect well-known service names (services: → postgres: / redis: / etc.)
  const serviceNamePattern = /^\s{2}(\w[\w-]*):\s*$/gm;
  while ((match = serviceNamePattern.exec(content)) !== null) {
    const svc = (match[1] ?? "").toLowerCase();
    classifyDockerServiceName(svc, infra);
  }
}

/** Map a docker image name to an infra category. */
function classifyDockerImage(image: string, infra: DetectedInfra): void {
  // Databases
  if (image.startsWith("postgres")) infra.databases.push("PostgreSQL");
  else if (image.startsWith("mysql") || image.startsWith("mariadb")) infra.databases.push("MySQL / MariaDB");
  else if (image.startsWith("mongo")) infra.databases.push("MongoDB");
  else if (image.startsWith("mssql") || image.includes("sqlserver")) infra.databases.push("SQL Server");
  // Cache
  else if (image.startsWith("redis")) infra.cache.push("Redis");
  else if (image.startsWith("memcached")) infra.cache.push("Memcached");
  // Search
  else if (image.includes("elasticsearch") || image.includes("opensearch")) infra.search.push("Elasticsearch");
  else if (image.includes("meilisearch")) infra.search.push("Meilisearch");
  else if (image.includes("typesense")) infra.search.push("Typesense");
  // Messaging
  else if (image.includes("rabbitmq")) infra.messaging.push("RabbitMQ");
  else if (image.includes("kafka") || image.includes("confluentinc")) infra.messaging.push("Kafka");
  else if (image.includes("mosquitto") || image.includes("emqx") || image.includes("hivemq")) infra.messaging.push("MQTT Broker");
  else if (image.includes("nats")) infra.messaging.push("NATS");
  // Auth
  else if (image.includes("keycloak")) infra.auth.push("Keycloak");
  // Other
  else if (image.includes("nginx")) infra.other.push("Nginx");
  else if (image.includes("traefik")) infra.other.push("Traefik");
  else if (image.includes("minio")) infra.other.push("MinIO (S3-compatible)");
  else if (image.includes("mailhog") || image.includes("mailpit")) infra.other.push("Mail server (dev)");
  else if (image.includes("grafana")) infra.other.push("Grafana");
  else if (image.includes("prometheus")) infra.other.push("Prometheus");
}

/** Fallback: map well-known docker-compose service names to infra. */
function classifyDockerServiceName(name: string, infra: DetectedInfra): void {
  if (name === "db" || name === "database" || name === "postgres" || name === "postgresql") infra.databases.push("PostgreSQL");
  else if (name === "mysql" || name === "mariadb") infra.databases.push("MySQL / MariaDB");
  else if (name === "mongo" || name === "mongodb") infra.databases.push("MongoDB");
  else if (name === "redis" || name === "cache") infra.cache.push("Redis");
  else if (name === "elasticsearch" || name === "opensearch") infra.search.push("Elasticsearch");
  else if (name === "meilisearch") infra.search.push("Meilisearch");
  else if (name === "rabbitmq") infra.messaging.push("RabbitMQ");
  else if (name === "kafka" || name === "zookeeper") infra.messaging.push("Kafka");
  else if (name === "mosquitto" || name === "mqtt") infra.messaging.push("MQTT Broker");
  else if (name === "keycloak") infra.auth.push("Keycloak");
}

/**
 * Scan .env and .env.example for variable names that hint at infrastructure.
 * Only reads names (before the `=`), never values — we intentionally avoid
 * reading secrets.
 */
function detectInfraFromEnv(cwd: string, infra: DetectedInfra): void {
  const candidates = [".env.example", ".env.local.example", ".env.development", ".env"];
  let content: string | null = null;
  for (const name of candidates) {
    const p = resolve(cwd, name);
    if (existsSync(p)) {
      try {
        content = readFileSync(p, "utf8");
      } catch {
        // ignore
      }
      break;
    }
  }
  if (!content) return;

  // Extract only the variable names (left side of `=`)
  const varNames: string[] = [];
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx > 0) varNames.push(trimmed.slice(0, eqIdx).trim().toUpperCase());
  }

  const joined = varNames.join(" ");

  if (/DATABASE_URL|DB_HOST|DB_PORT|POSTGRES|PG_/.test(joined)) infra.databases.push("PostgreSQL");
  if (/MYSQL/.test(joined)) infra.databases.push("MySQL");
  if (/MONGO/.test(joined)) infra.databases.push("MongoDB");
  if (/REDIS_URL|REDIS_HOST/.test(joined)) infra.cache.push("Redis");
  if (/JWT_SECRET|JWT_/.test(joined)) infra.auth.push("JWT");
  if (/KEYCLOAK/.test(joined)) infra.auth.push("Keycloak");
  if (/NEXTAUTH|AUTH_SECRET/.test(joined)) infra.auth.push("NextAuth");
  if (/MEILI/.test(joined)) infra.search.push("Meilisearch");
  if (/ELASTIC/.test(joined)) infra.search.push("Elasticsearch");
  if (/RABBIT|AMQP/.test(joined)) infra.messaging.push("RabbitMQ");
  if (/KAFKA/.test(joined)) infra.messaging.push("Kafka");
  if (/MQTT/.test(joined)) infra.messaging.push("MQTT");
  if (/NATS/.test(joined)) infra.messaging.push("NATS");
  if (/SMTP|SENDGRID|MAILGUN/.test(joined)) infra.other.push("Email service");
  if (/STRIPE/.test(joined)) infra.other.push("Stripe");
  if (/SENTRY/.test(joined)) infra.other.push("Sentry");
  if (/S3_|AWS_S3/.test(joined)) infra.other.push("AWS S3");
}

// ---------------------------------------------------------------------------
// File pattern discovery for catalog
// ---------------------------------------------------------------------------

/**
 * File-naming patterns used to auto-populate the catalog.
 * Each pattern is a regex tested against the filename (basename, not full path).
 */
const FILE_PATTERNS: Array<{ category: keyof DiscoveredFiles; test: (name: string) => boolean }> = [
  { category: "entities", test: (n) => /\.(entity|model)\.(ts|js)$/.test(n) },
  { category: "services", test: (n) => /\.service\.(ts|js)$/.test(n) },
  { category: "controllers", test: (n) => /\.(controller|resolver)\.(ts|js)$/.test(n) },
  { category: "modules", test: (n) => /\.module\.(ts|js)$/.test(n) },
  { category: "pages", test: (n) => n === "page.tsx" || n === "page.ts" || n === "+page.svelte" || n === "+page.ts" },
];

/** Maximum depth for the pattern walk (relative to project root). */
const PATTERN_MAX_DEPTH = 5;

/**
 * Walk the project tree (up to `PATTERN_MAX_DEPTH`) looking for files whose
 * names match common framework patterns. Reuses the same IGNORED_DIRS list.
 * Returns paths relative to `cwd`.
 */
function discoverFilePatterns(cwd: string): DiscoveredFiles {
  const result: DiscoveredFiles = {
    entities: [],
    services: [],
    controllers: [],
    modules: [],
    pages: [],
  };
  walkForPatterns(cwd, cwd, 0, result);
  for (const key of Object.keys(result) as Array<keyof DiscoveredFiles>) {
    result[key].sort();
  }
  return result;
}

/** Recursive walker that collects pattern matches into `out`. */
function walkForPatterns(root: string, dir: string, depth: number, out: DiscoveredFiles): void {
  if (depth > PATTERN_MAX_DEPTH) return;
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.startsWith(".")) continue;
    if (IGNORED_DIRS.has(entry)) continue;
    const full = resolve(dir, entry);
    let isDir = false;
    try {
      isDir = statSync(full).isDirectory();
    } catch {
      continue;
    }
    if (isDir) {
      walkForPatterns(root, full, depth + 1, out);
    } else {
      for (const pattern of FILE_PATTERNS) {
        if (pattern.test(entry)) {
          // Store path relative to project root, forward slashes
          const rel = full.slice(root.length + 1).replace(/\\/g, "/");
          out[pattern.category].push(rel);
          break; // one file matches at most one category
        }
      }
    }
  }
}

/**
 * Return up to 12 immediate children of a directory, with subdirectories
 * suffixed by `/` so callers can tell them apart from files. IGNORED_DIRS are
 * filtered out at this level too.
 */
function listChildren(dir: string): string[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }
  const out: string[] = [];
  for (const entry of entries) {
    if (entry.startsWith(".")) continue;
    if (IGNORED_DIRS.has(entry)) continue;
    let isDir = false;
    try {
      isDir = statSync(resolve(dir, entry)).isDirectory();
    } catch {
      continue;
    }
    out.push(isDir ? `${entry}/` : entry);
    if (out.length >= 12) break;
  }
  return out.sort();
}
