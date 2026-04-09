import { describe, expect, it } from "vitest";
import type { DetectedInfra, DiscoveredFiles, InitConfig, ScanResult } from "../src/types.js";
import { renderContext } from "../src/templates/context.js";
import { renderRules } from "../src/templates/rules.js";
import { renderGlossary } from "../src/templates/glossary.js";
import { renderDecisions } from "../src/templates/decisions.js";
import { renderPointerFiles } from "../src/templates/claude-md.js";
import { renderMap } from "../src/templates/map.js";
import { renderCatalog } from "../src/templates/catalog.js";

const emptyInfra: DetectedInfra = {
  databases: [], cache: [], auth: [], search: [], messaging: [], other: [],
};

const emptyDiscovered: DiscoveredFiles = {
  entities: [], services: [], controllers: [], modules: [], pages: [],
};

const baseConfig: InitConfig = {
  projectName: "Acme",
  stackPreset: "React / Next.js",
  stack: ["TypeScript", "Next.js"],
  domain: "General",
  teamSize: "Solo",
  primaryAiTool: "Claude Code",
  generatePointersForOthers: false,
  customCompliance: false,
  infra: emptyInfra,
};

const baseScan: ScanResult = {
  topLevelDirs: [
    { name: "src", purpose: "source code", children: ["commands/", "templates/", "cli.ts", "types.ts"] },
  ],
  notableFiles: ["package.json", "README.md"],
  hasPackageJson: true,
  isMonorepo: false,
  infra: emptyInfra,
  discoveredFiles: emptyDiscovered,
};

describe("renderContext", () => {
  it("includes the project name and stack", () => {
    const out = renderContext(baseConfig, baseScan);
    expect(out).toContain("Acme — Project Context");
    expect(out).toContain("TypeScript, Next.js");
    expect(out).toContain("package.json");
  });

  it("includes detected infra when present", () => {
    const cfg: InitConfig = {
      ...baseConfig,
      infra: { ...emptyInfra, databases: ["PostgreSQL"], cache: ["Redis"] },
    };
    const out = renderContext(cfg, baseScan);
    expect(out).toContain("**Database**: PostgreSQL");
    expect(out).toContain("**Cache**: Redis");
  });

  it("omits infra section when nothing detected", () => {
    const out = renderContext(baseConfig, baseScan);
    expect(out).not.toContain("**Database**");
  });
});

describe("renderRules", () => {
  it("omits role separation for solo teams", () => {
    expect(renderRules(baseConfig)).not.toContain("## Roles");
  });

  it("includes role separation for non-solo teams", () => {
    const out = renderRules({ ...baseConfig, teamSize: "2-5" });
    expect(out).toContain("## Roles");
    expect(out).toContain("Reviewer");
  });

  it("adds the financial zero-tolerance section only for Financial domain", () => {
    expect(renderRules(baseConfig)).not.toContain("Zero tolerance");
    expect(renderRules({ ...baseConfig, domain: "Financial" })).toContain("Zero tolerance");
  });

  it("adds a custom compliance placeholder when requested", () => {
    expect(renderRules(baseConfig)).not.toContain("Custom compliance");
    expect(renderRules({ ...baseConfig, customCompliance: true })).toContain("Custom compliance");
  });

  it("adds React / Next.js conventions for that preset", () => {
    const out = renderRules(baseConfig);
    expect(out).toContain("Conventions — React / Next.js");
    expect(out).toContain("Server Components");
  });

  it("adds WordPress conventions for WordPress preset", () => {
    const out = renderRules({ ...baseConfig, stackPreset: "WordPress", stack: ["PHP", "WordPress"] });
    expect(out).toContain("Conventions — WordPress");
    expect(out).toContain("esc_html()");
    expect(out).toContain("$wpdb->prepare()");
  });

  it("adds Django conventions for Django preset", () => {
    const out = renderRules({ ...baseConfig, stackPreset: "Django", stack: ["Python", "Django"] });
    expect(out).toContain("Conventions — Django");
    expect(out).toContain("makemigrations");
  });

  it("adds Spring Boot conventions for Spring Boot preset", () => {
    const out = renderRules({ ...baseConfig, stackPreset: "Spring Boot", stack: ["Java", "Spring Boot"] });
    expect(out).toContain("Conventions — Spring Boot");
    expect(out).toContain("constructor injection");
  });

  it("omits conventions section for Custom preset", () => {
    const out = renderRules({ ...baseConfig, stackPreset: "Custom", stack: ["Go", "Fiber"] });
    expect(out).not.toContain("Conventions —");
  });
});

describe("renderGlossary", () => {
  it("includes financial terms only for Financial domain", () => {
    expect(renderGlossary(baseConfig)).not.toContain("Financial terms");
    expect(renderGlossary(baseConfig)).not.toContain("reconciliation");
    const fin = renderGlossary({ ...baseConfig, domain: "Financial" });
    expect(fin).toContain("Financial terms");
    expect(fin).toContain("reconciliation");
    expect(fin).toContain("double-entry");
  });

  it("emits a placeholder for Medical/Legal/E-commerce", () => {
    for (const domain of ["Medical", "Legal", "E-commerce"] as const) {
      const out = renderGlossary({ ...baseConfig, domain });
      expect(out).toContain("not pre-filled yet");
    }
  });
});

describe("renderDecisions", () => {
  it("seeds the project-initialized entry", () => {
    const out = renderDecisions(baseConfig);
    expect(out).toContain("Project initialized with ContextMold");
    expect(out).toContain("Acme");
  });

  it("adds approval flow only for 6+ teams", () => {
    expect(renderDecisions(baseConfig)).not.toContain("Approval flow");
    expect(renderDecisions({ ...baseConfig, teamSize: "6+" })).toContain("Approval flow");
  });
});

describe("renderPointerFiles", () => {
  it("emits one file by default", () => {
    const files = renderPointerFiles(baseConfig);
    expect(files).toHaveLength(1);
    expect(files[0]?.path).toBe("CLAUDE.md");
  });

  it("emits stubs for other tools when requested", () => {
    const files = renderPointerFiles({ ...baseConfig, generatePointersForOthers: true });
    const paths = files.map((f) => f.path).sort();
    expect(paths).toEqual([".cursor/rules/contextmold.mdc", "AGENTS.md", "CLAUDE.md"]);
    const stubs = files.filter((f) => f.path !== "CLAUDE.md");
    for (const stub of stubs) {
      expect(stub.contents).toContain("stub pointer");
    }
  });

  it("respects Cursor as primary", () => {
    const files = renderPointerFiles({ ...baseConfig, primaryAiTool: "Cursor" });
    expect(files[0]?.path).toBe(".cursor/rules/contextmold.mdc");
  });
});

describe("renderMap", () => {
  it("renders directories as tree with file/folder counts", () => {
    const out = renderMap(baseScan);
    // Should show folder count and file count
    expect(out).toContain("2 folders, 2 files");
    // Should use tree characters
    expect(out).toContain("├──");
    expect(out).toContain("└──");
    // Folders first, then files
    expect(out).toContain("commands/");
    expect(out).toContain("cli.ts");
  });

  it("notes monorepo layout when detected", () => {
    const monorepoScan: ScanResult = {
      ...baseScan,
      isMonorepo: true,
      topLevelDirs: [
        { name: "apps", purpose: "monorepo applications", children: ["web/", "api/"] },
        { name: "packages", purpose: "monorepo packages", children: ["ui/"] },
      ],
    };
    const out = renderMap(monorepoScan);
    expect(out).toContain("monorepo");
    expect(out).toContain("apps/");
    expect(out).toContain("packages/");
  });

  it("handles empty directories gracefully", () => {
    const scan: ScanResult = {
      ...baseScan,
      topLevelDirs: [{ name: "lib", purpose: "shared libraries", children: [] }],
    };
    const out = renderMap(scan);
    expect(out).toContain("_(empty)_");
  });

  it("includes infrastructure section when infra detected", () => {
    const scanWithInfra: ScanResult = {
      ...baseScan,
      infra: { ...emptyInfra, databases: ["PostgreSQL"], messaging: ["Kafka"] },
    };
    const out = renderMap(scanWithInfra);
    expect(out).toContain("## Infrastructure");
    expect(out).toContain("`PostgreSQL` (database)");
    expect(out).toContain("`Kafka` (messaging)");
  });

  it("omits infrastructure section when nothing detected", () => {
    const out = renderMap(baseScan);
    expect(out).not.toContain("## Infrastructure");
  });
});

describe("renderCatalog", () => {
  it("shows placeholder when no files discovered", () => {
    const { entities, services, endpoints } = renderCatalog(baseConfig, emptyDiscovered);
    expect(entities).toContain("No entity files discovered");
    expect(services).toContain("No service files discovered");
    expect(endpoints).toContain("No controller, resolver, or page files discovered");
  });

  it("lists discovered entity files with names", () => {
    const discovered: DiscoveredFiles = {
      ...emptyDiscovered,
      entities: ["src/users/user.entity.ts", "src/orders/order.entity.ts"],
    };
    const { entities } = renderCatalog(baseConfig, discovered);
    expect(entities).toContain("### User");
    expect(entities).toContain("`src/users/user.entity.ts`");
    expect(entities).toContain("### Order");
    expect(entities).toContain("`src/orders/order.entity.ts`");
    expect(entities).not.toContain("No entity files discovered");
  });

  it("lists discovered service files with names", () => {
    const discovered: DiscoveredFiles = {
      ...emptyDiscovered,
      services: ["src/auth/auth.service.ts"],
    };
    const { services } = renderCatalog(baseConfig, discovered);
    expect(services).toContain("### Auth");
    expect(services).toContain("`src/auth/auth.service.ts`");
  });

  it("lists discovered controllers and pages in endpoints", () => {
    const discovered: DiscoveredFiles = {
      ...emptyDiscovered,
      controllers: ["src/users/users.controller.ts"],
      pages: ["app/dashboard/page.tsx", "app/settings/page.tsx"],
    };
    const { endpoints } = renderCatalog(baseConfig, discovered);
    expect(endpoints).toContain("### Users");
    expect(endpoints).toContain("`src/users/users.controller.ts`");
    expect(endpoints).toContain("Discovered pages");
    expect(endpoints).toContain("`app/dashboard/page.tsx`");
    expect(endpoints).toContain("`app/settings/page.tsx`");
  });
});
