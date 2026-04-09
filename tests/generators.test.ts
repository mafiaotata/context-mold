import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateAll } from "../src/generators/index.js";
import { scanProject } from "../src/scanner/project.js";
import type { DetectedInfra, InitConfig } from "../src/types.js";

const emptyInfra: DetectedInfra = {
  databases: [], cache: [], auth: [], search: [], messaging: [], other: [],
};

const baseConfig: InitConfig = {
  projectName: "Acme",
  stackPreset: "React / Next.js",
  stack: ["TypeScript", "React", "Next.js"],
  domain: "Financial",
  teamSize: "2-5",
  primaryAiTool: "Claude Code",
  generatePointersForOthers: true,
  customCompliance: true,
  infra: { ...emptyInfra, databases: ["PostgreSQL"], cache: ["Redis"] },
};

describe("generateAll (integration)", () => {
  let tmp: string;

  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), "context-mold-"));
  });

  afterEach(() => {
    rmSync(tmp, { recursive: true, force: true });
  });

  it("writes the full set of docs/, catalog/, and pointer files", () => {
    const scan = scanProject(tmp);
    const result = generateAll(baseConfig, scan, tmp);

    const expected = [
      "docs/CONTEXT.md",
      "docs/RULES.md",
      "docs/FOCUS.md",
      "docs/DECISIONS.md",
      "docs/GLOSSARY.md",
      "docs/MAP.md",
      "docs/catalog/entities.md",
      "docs/catalog/services.md",
      "docs/catalog/endpoints.md",
      "CLAUDE.md",
      ".cursor/rules/contextmold.mdc",
      "AGENTS.md",
    ];

    for (const rel of expected) {
      expect(existsSync(join(tmp, rel)), `missing: ${rel}`).toBe(true);
    }
    expect(result.writtenFiles.length).toBe(expected.length);
  });

  it("CONTEXT.md reflects the configured domain, stack, and infra", () => {
    const scan = scanProject(tmp);
    generateAll(baseConfig, scan, tmp);
    const ctx = readFileSync(join(tmp, "docs/CONTEXT.md"), "utf8");
    expect(ctx).toContain("Acme");
    expect(ctx).toContain("Financial");
    expect(ctx).toContain("TypeScript, React, Next.js");
    expect(ctx).toContain("**Database**: PostgreSQL");
    expect(ctx).toContain("**Cache**: Redis");
  });

  it("RULES.md includes financial + compliance + roles + stack conventions", () => {
    const scan = scanProject(tmp);
    generateAll(baseConfig, scan, tmp);
    const rules = readFileSync(join(tmp, "docs/RULES.md"), "utf8");
    expect(rules).toContain("Zero tolerance");
    expect(rules).toContain("Custom compliance");
    expect(rules).toContain("## Roles");
    expect(rules).toContain("Conventions — React / Next.js");
  });

  it("catalog/entities.md lists discovered entity files", () => {
    // Create entity files for the scanner to find
    const srcDir = join(tmp, "src", "users");
    mkdirSync(srcDir, { recursive: true });
    writeFileSync(join(srcDir, "user.entity.ts"), "export class User {}");
    writeFileSync(join(srcDir, "user.service.ts"), "export class UserService {}");

    const scan = scanProject(tmp);
    generateAll(baseConfig, scan, tmp);

    const entities = readFileSync(join(tmp, "docs/catalog/entities.md"), "utf8");
    expect(entities).toContain("### User");
    expect(entities).toContain("`src/users/user.entity.ts`");

    const services = readFileSync(join(tmp, "docs/catalog/services.md"), "utf8");
    expect(services).toContain("### User");
    expect(services).toContain("`src/users/user.service.ts`");
  });

  it("MAP.md renders directory tree with counts", () => {
    // Create some structure for the scanner to find
    mkdirSync(join(tmp, "src", "commands"), { recursive: true });
    writeFileSync(join(tmp, "src", "cli.ts"), "");
    writeFileSync(join(tmp, "src", "types.ts"), "");

    const scan = scanProject(tmp);
    generateAll(baseConfig, scan, tmp);

    const map = readFileSync(join(tmp, "docs/MAP.md"), "utf8");
    expect(map).toContain("├──");
    expect(map).toContain("src/");
  });
});
