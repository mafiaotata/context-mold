import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scanProject } from "../src/scanner/project.js";
import { detectStackPreset } from "../src/scanner/project.js";

describe("scanProject — infra detection", () => {
  let tmp: string;

  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), "cm-scan-"));
  });

  afterEach(() => {
    rmSync(tmp, { recursive: true, force: true });
  });

  it("detects infra from package.json deps", () => {
    writeFileSync(join(tmp, "package.json"), JSON.stringify({
      dependencies: { pg: "^8.0.0", ioredis: "^5.0.0", kafkajs: "^2.0.0" },
    }));
    const scan = scanProject(tmp);
    expect(scan.infra.databases).toContain("PostgreSQL");
    expect(scan.infra.cache).toContain("Redis (ioredis)");
    expect(scan.infra.messaging).toContain("Kafka");
  });

  it("detects infra from docker-compose images", () => {
    writeFileSync(join(tmp, "docker-compose.yml"), `
services:
  postgres:
    image: postgres:15
  redis:
    image: redis:7
  rabbit:
    image: rabbitmq:3-management
`);
    const scan = scanProject(tmp);
    expect(scan.infra.databases).toContain("PostgreSQL");
    expect(scan.infra.cache).toContain("Redis");
    expect(scan.infra.messaging).toContain("RabbitMQ");
  });

  it("detects infra from docker-compose service names as fallback", () => {
    writeFileSync(join(tmp, "docker-compose.yml"), `
services:
  mongodb:
    build: ./docker/mongo
  elasticsearch:
    build: ./docker/es
`);
    const scan = scanProject(tmp);
    expect(scan.infra.databases).toContain("MongoDB");
    expect(scan.infra.search).toContain("Elasticsearch");
  });

  it("detects infra from .env variable names", () => {
    writeFileSync(join(tmp, ".env.example"), `
DATABASE_URL=postgres://...
REDIS_HOST=localhost
JWT_SECRET=changeme
MQTT_BROKER_URL=mqtt://...
STRIPE_SECRET_KEY=sk_test_...
`);
    const scan = scanProject(tmp);
    expect(scan.infra.databases).toContain("PostgreSQL");
    expect(scan.infra.cache).toContain("Redis");
    expect(scan.infra.auth).toContain("JWT");
    expect(scan.infra.messaging).toContain("MQTT");
    expect(scan.infra.other).toContain("Stripe");
  });

  it("deduplicates across sources", () => {
    writeFileSync(join(tmp, "package.json"), JSON.stringify({
      dependencies: { pg: "^8.0.0" },
    }));
    writeFileSync(join(tmp, "docker-compose.yml"), `
services:
  postgres:
    image: postgres:15
`);
    writeFileSync(join(tmp, ".env.example"), "DATABASE_URL=postgres://...\n");
    const scan = scanProject(tmp);
    // "PostgreSQL" from all 3 sources should be deduplicated
    const pgCount = scan.infra.databases.filter((d) => d === "PostgreSQL").length;
    expect(pgCount).toBe(1);
  });

  it("returns empty infra when no sources exist", () => {
    const scan = scanProject(tmp);
    expect(scan.infra.databases).toEqual([]);
    expect(scan.infra.cache).toEqual([]);
    expect(scan.infra.auth).toEqual([]);
    expect(scan.infra.search).toEqual([]);
    expect(scan.infra.messaging).toEqual([]);
    expect(scan.infra.other).toEqual([]);
  });
});

describe("detectStackPreset", () => {
  let tmp: string;

  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), "cm-stack-"));
  });

  afterEach(() => {
    rmSync(tmp, { recursive: true, force: true });
  });

  it("detects React / Next.js from next dep", () => {
    writeFileSync(join(tmp, "package.json"), JSON.stringify({
      dependencies: { next: "14.0.0", react: "18.0.0" },
    }));
    expect(detectStackPreset(tmp)).toBe("React / Next.js");
  });

  it("detects Vue / Nuxt from nuxt dep", () => {
    writeFileSync(join(tmp, "package.json"), JSON.stringify({
      dependencies: { nuxt: "3.0.0", vue: "3.0.0" },
    }));
    expect(detectStackPreset(tmp)).toBe("Vue / Nuxt");
  });

  it("detects Svelte / SvelteKit from svelte dep", () => {
    writeFileSync(join(tmp, "package.json"), JSON.stringify({
      dependencies: { svelte: "5.0.0" },
    }));
    expect(detectStackPreset(tmp)).toBe("Svelte / SvelteKit");
  });

  it("detects Node.js (Express / Fastify) from express dep", () => {
    writeFileSync(join(tmp, "package.json"), JSON.stringify({
      dependencies: { express: "4.0.0" },
    }));
    expect(detectStackPreset(tmp)).toBe("Node.js (Express / Fastify)");
  });

  it("returns null when no package.json exists", () => {
    expect(detectStackPreset(tmp)).toBeNull();
  });

  it("returns null when deps don't match any preset", () => {
    writeFileSync(join(tmp, "package.json"), JSON.stringify({
      dependencies: { "left-pad": "1.0.0" },
    }));
    expect(detectStackPreset(tmp)).toBeNull();
  });
});

describe("scanProject — file pattern discovery", () => {
  let tmp: string;

  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), "cm-discover-"));
  });

  afterEach(() => {
    rmSync(tmp, { recursive: true, force: true });
  });

  it("discovers entity, service, and controller files", () => {
    const usersDir = join(tmp, "src", "users");
    mkdirSync(usersDir, { recursive: true });
    writeFileSync(join(usersDir, "user.entity.ts"), "");
    writeFileSync(join(usersDir, "user.service.ts"), "");
    writeFileSync(join(usersDir, "users.controller.ts"), "");
    writeFileSync(join(usersDir, "users.module.ts"), "");

    const scan = scanProject(tmp);
    expect(scan.discoveredFiles.entities).toContain("src/users/user.entity.ts");
    expect(scan.discoveredFiles.services).toContain("src/users/user.service.ts");
    expect(scan.discoveredFiles.controllers).toContain("src/users/users.controller.ts");
    expect(scan.discoveredFiles.modules).toContain("src/users/users.module.ts");
  });

  it("discovers model files as entities", () => {
    const dir = join(tmp, "src", "models");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "order.model.ts"), "");
    const scan = scanProject(tmp);
    expect(scan.discoveredFiles.entities).toContain("src/models/order.model.ts");
  });

  it("discovers Next.js page files", () => {
    const pageDir = join(tmp, "app", "dashboard");
    mkdirSync(pageDir, { recursive: true });
    writeFileSync(join(pageDir, "page.tsx"), "");
    const scan = scanProject(tmp);
    expect(scan.discoveredFiles.pages).toContain("app/dashboard/page.tsx");
  });

  it("discovers SvelteKit page files", () => {
    const routeDir = join(tmp, "src", "routes", "about");
    mkdirSync(routeDir, { recursive: true });
    writeFileSync(join(routeDir, "+page.svelte"), "");
    const scan = scanProject(tmp);
    expect(scan.discoveredFiles.pages).toContain("src/routes/about/+page.svelte");
  });

  it("discovers resolver files as controllers", () => {
    const dir = join(tmp, "src", "graphql");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "user.resolver.ts"), "");
    const scan = scanProject(tmp);
    expect(scan.discoveredFiles.controllers).toContain("src/graphql/user.resolver.ts");
  });

  it("returns empty arrays when no patterns match", () => {
    mkdirSync(join(tmp, "src"), { recursive: true });
    writeFileSync(join(tmp, "src", "index.ts"), "");
    const scan = scanProject(tmp);
    expect(scan.discoveredFiles.entities).toEqual([]);
    expect(scan.discoveredFiles.services).toEqual([]);
    expect(scan.discoveredFiles.controllers).toEqual([]);
    expect(scan.discoveredFiles.modules).toEqual([]);
    expect(scan.discoveredFiles.pages).toEqual([]);
  });

  it("skips ignored directories", () => {
    const nmDir = join(tmp, "node_modules", "some-pkg");
    mkdirSync(nmDir, { recursive: true });
    writeFileSync(join(nmDir, "user.entity.ts"), "");
    const scan = scanProject(tmp);
    expect(scan.discoveredFiles.entities).toEqual([]);
  });
});
