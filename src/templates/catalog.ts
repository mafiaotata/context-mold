import type { DiscoveredFiles, InitConfig } from "../types.js";
import { today } from "./helpers.js";

/**
 * Render the three files inside `docs/catalog/`. When the scanner discovered
 * files matching common naming patterns, those paths are listed under the
 * appropriate heading. When no files match, the original placeholder is kept
 * so the user can add entries manually.
 */
export interface CatalogFiles {
  entities: string;
  services: string;
  endpoints: string;
}

export function renderCatalog(config: InitConfig, discovered: DiscoveredFiles): CatalogFiles {
  const stamp = `> Last updated: ${today()}`;

  const entities = renderEntities(config, stamp, discovered);
  const services = renderServices(config, stamp, discovered);
  const endpoints = renderEndpoints(config, stamp, discovered);

  return { entities, services, endpoints };
}

function renderEntities(config: InitConfig, stamp: string, discovered: DiscoveredFiles): string {
  const header = `# Entities

${stamp}

Domain entities used in ${config.projectName}. Each entry should describe **what** the entity represents and **which fields** are essential. AI agents must read this before touching code that mentions any of these entities.

## Format

\`\`\`markdown
### EntityName

**Represents**: One sentence describing the real-world thing.

**Key fields**:
- \`id\` — primary identifier
- \`createdAt\` — ISO timestamp
- ...

**Invariants**: Things that must always be true (e.g. "an order with status=PAID must have a payment_id").
\`\`\`

---
`;

  if (discovered.entities.length === 0) {
    return `${header}\n_(No entity files discovered. Add your entities below.)_\n`;
  }

  const list = discovered.entities
    .map((path) => {
      const name = extractNameFromPath(path, [".entity", ".model"]);
      return `### ${name}\n\n**File**: \`${path}\`\n\n**Represents**: _(describe what this entity is)_\n\n**Key fields**: _(list the important fields)_\n\n**Invariants**: _(what must always be true?)_`;
    })
    .join("\n\n---\n\n");

  return `${header}\n${list}\n`;
}

function renderServices(config: InitConfig, stamp: string, discovered: DiscoveredFiles): string {
  const header = `# Services

${stamp}

Application services / use cases in ${config.projectName}. A service is a unit of business logic that orchestrates one or more entities to do something useful.

## Format

\`\`\`markdown
### ServiceName

**Purpose**: One sentence describing what this service does.

**Inputs**: What it takes in.

**Outputs**: What it produces (and any side effects).

**Touches entities**: Which entities from \`entities.md\` are involved.
\`\`\`

---
`;

  if (discovered.services.length === 0) {
    return `${header}\n_(No service files discovered. Add your services below.)_\n`;
  }

  const list = discovered.services
    .map((path) => {
      const name = extractNameFromPath(path, [".service"]);
      return `### ${name}\n\n**File**: \`${path}\`\n\n**Purpose**: _(describe what this service does)_\n\n**Touches entities**: _(which entities?)_`;
    })
    .join("\n\n---\n\n");

  return `${header}\n${list}\n`;
}

function renderEndpoints(config: InitConfig, stamp: string, discovered: DiscoveredFiles): string {
  const header = `# Endpoints

${stamp}

HTTP / RPC endpoints exposed by ${config.projectName}. AI agents working on the API must check this file before adding new routes — duplicate or shadow routes are a common drift symptom.

## Format

\`\`\`markdown
### \`METHOD /path/to/resource\`

**Purpose**: One sentence.

**Auth**: required role(s) or "public".

**Request body**: shape (or "none").

**Response**: shape and status codes.

**Calls service(s)**: which service(s) from \`services.md\` it invokes.
\`\`\`

---
`;

  // Controllers, resolvers, and pages all hint at endpoints / routes
  const routeFiles = [...discovered.controllers, ...discovered.pages];

  if (routeFiles.length === 0) {
    return `${header}\n_(No controller, resolver, or page files discovered. Add your endpoints below.)_\n`;
  }

  const controllerList = discovered.controllers.length > 0
    ? `## Discovered controllers / resolvers\n\n${discovered.controllers.map((p) => {
        const name = extractNameFromPath(p, [".controller", ".resolver"]);
        return `### ${name}\n\n**File**: \`${p}\`\n\n**Endpoints**: _(list the routes this controller handles)_`;
      }).join("\n\n---\n\n")}`
    : "";

  const pageList = discovered.pages.length > 0
    ? `## Discovered pages (routes)\n\n${discovered.pages.map((p) => `- \`${p}\``).join("\n")}`
    : "";

  const sections = [controllerList, pageList].filter(Boolean).join("\n\n");

  return `${header}\n${sections}\n`;
}

/**
 * Extract a PascalCase name from a file path like "src/users/user.entity.ts"
 * by taking the basename, stripping the known suffix and extension, and
 * capitalizing the first letter.
 */
function extractNameFromPath(filePath: string, suffixes: string[]): string {
  const basename = filePath.split("/").pop() ?? filePath;
  let name = basename;
  // Strip extension
  const dotIdx = name.indexOf(".");
  if (dotIdx > 0) name = name.slice(0, dotIdx);
  // Capitalize first letter
  return name.charAt(0).toUpperCase() + name.slice(1);
}
