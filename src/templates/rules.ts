import type { InitConfig, StackPreset } from "../types.js";
import { section, today, when } from "./helpers.js";

/**
 * Stack-specific conventions keyed by preset. Each entry becomes a "## Conventions"
 * section in RULES.md. "Custom" presets produce no section.
 */
const STACK_CONVENTIONS: Record<StackPreset, string> = {
  "React / Next.js": `- Prefer Server Components by default; only add \`"use client"\` when state or effects are needed.
- Use the App Router (\`app/\`) conventions. Co-locate components with their styles and tests.
- Never mutate state directly — use \`useState\` / \`useReducer\`.
- Fetch data at the layout/page level, not inside leaf components.
- Use Next.js \`<Image>\` and \`<Link>\` instead of native HTML tags.
- CSS modules or Tailwind preferred — avoid global CSS unless scoped.`,

  "Vue / Nuxt": `- Use Composition API (\`<script setup>\`) for all new components.
- Keep business logic in composables (\`composables/\`), not in components.
- Use Nuxt auto-imports — do not manually import \`ref\`, \`computed\`, \`useState\`.
- Follow Nuxt directory conventions: \`pages/\`, \`server/\`, \`middleware/\`, \`layouts/\`.
- Use \`useFetch\` / \`useAsyncData\` instead of raw \`fetch\` in pages and layouts.`,

  "Svelte / SvelteKit": `- Use runes (\`$state\`, \`$derived\`, \`$effect\`) in Svelte 5 components.
- Keep load functions in \`+page.server.ts\` / \`+layout.server.ts\`.
- Never access browser APIs (\`window\`, \`document\`) outside \`onMount\` or a client-only block.
- Co-locate components with their module context scripts.
- Use SvelteKit form actions for mutations — avoid client-side POST where possible.`,

  "Node.js (Express / Fastify)": `- Validate all request input at the boundary (controller / route handler) before passing to services.
- Never throw raw \`Error\` — use typed application errors with HTTP status codes.
- Keep route handlers thin — delegate business logic to service functions.
- All async route handlers must have error handling (middleware or try/catch).
- Environment config must be read once at startup, not scattered through the code.`,

  "Django": `- Follow the Django project layout: apps are self-contained directories with \`models.py\`, \`views.py\`, \`urls.py\`, \`tests.py\`.
- Use class-based views for CRUD; function-based views for one-off endpoints.
- Never write raw SQL when the ORM can do it — use \`QuerySet\` methods.
- Run \`makemigrations\` and \`migrate\` after every model change.
- Keep business logic in service modules, not in views or models.
- Use \`settings.py\` for config — never hard-code secrets or URLs.`,

  "Rails": `- Follow Rails conventions: fat models, skinny controllers.
- Use Active Record callbacks sparingly — prefer service objects for complex workflows.
- Always write database migrations; never edit \`schema.rb\` by hand.
- Keep concerns small and single-purpose.
- Run \`rails db:migrate\` after adding migrations.
- Use strong parameters — never trust raw \`params\`.`,

  "Laravel": `- Follow Laravel conventions: controllers in \`app/Http/Controllers\`, models in \`app/Models\`.
- Use Eloquent relationships instead of raw queries.
- Business logic belongs in service classes or actions, not in controllers.
- Use Form Requests for input validation — never validate in the controller body.
- Run \`php artisan migrate\` after adding migrations.
- Use config files and \`.env\` for settings — never hard-code credentials.`,

  "WordPress": `- Follow WordPress coding standards for PHP.
- Use hooks (\`add_action\`, \`add_filter\`) — never modify core files.
- Prefix all custom functions, classes, and database tables with the plugin/theme slug to avoid collisions.
- Escape all output: \`esc_html()\`, \`esc_attr()\`, \`esc_url()\`.
- Use \`$wpdb->prepare()\` for all database queries — never interpolate user input.
- Enqueue scripts and styles via \`wp_enqueue_script\` / \`wp_enqueue_style\` — never add raw \`<script>\` tags.
- Nonce-verify every form submission and AJAX request.`,

  "Spring Boot": `- Follow layered architecture: Controllers → Services → Repositories.
- Use constructor injection (not field injection with \`@Autowired\`).
- Keep \`@RestController\` methods thin — delegate logic to \`@Service\` classes.
- Use DTOs for API boundaries; never expose JPA entities directly.
- Always write database migrations (Flyway or Liquibase) — never rely on \`ddl-auto\`.
- Use \`@Valid\` / \`@Validated\` for input validation at the controller level.`,
};

/**
 * Render RULES.md — the process, roles, and constraints document.
 *
 * Customization branches:
 *  - Solo team → role separation section is dropped.
 *  - Financial domain → "Zero tolerance" section about money handling.
 *  - customCompliance flag → empty placeholder section.
 *  - stackPreset → stack-specific conventions section.
 */
export function renderRules(config: InitConfig): string {
  const isSolo = config.teamSize === "Solo";
  const isFinancial = config.domain === "Financial";
  const preset = config.stackPreset;

  const roleSeparation = when(
    !isSolo,
    section(
      "Roles",
      `- **Author** writes the code.
- **Reviewer** reads the diff and signs off.
- **Owner** approves architectural changes and merges.

The same person should not be both Author and Reviewer on the same change. AI agents are always Authors — never Reviewers.`,
    ),
  );

  const stackBlock = when(
    preset !== "Custom" && preset !== undefined,
    (() => {
      if (!preset || preset === "Custom") return "";
      const body = STACK_CONVENTIONS[preset];
      return body ? section(`Conventions — ${preset}`, body) : "";
    })(),
  );

  const financialBlock = when(
    isFinancial,
    section(
      "Zero tolerance — money handling",
      `- Never round currency values for display before they have been stored. Round at the boundary, not in the middle.
- Never let an AI invent an account, ledger entry, or transaction type that isn't already in [GLOSSARY.md](./GLOSSARY.md).
- Every change to billing, invoicing, or payment code must be reviewed by a human — no exceptions.
- Tests that touch money must use real fixtures, not mocks.`,
    ),
  );

  const compliancePlaceholder = when(
    config.customCompliance,
    section(
      "Custom compliance",
      `_(List your project's specific compliance requirements here — PDPA, HIPAA, PCI-DSS, SOC 2, internal audit policies, etc. Be specific about what AI is allowed and not allowed to do.)_`,
    ),
  );

  return `# Rules

> Last updated: ${today()}

These rules govern how humans **and** AI agents work in this repo. AI agents must read this file before making any change.

## STOP rules

1. Do not add a new runtime dependency without asking.
2. Do not invent terms that are not in [GLOSSARY.md](./GLOSSARY.md). If you don't know what something means, ask.
3. Do not refactor code outside the scope of the current task in [FOCUS.md](./FOCUS.md).
4. Do not delete files you have not read in full.
5. Do not commit secrets, credentials, or \`.env\` files.

## Workflow

1. Read [FOCUS.md](./FOCUS.md) to understand what's in scope.
2. Read the relevant section of [MAP.md](./MAP.md) to find the files involved.
3. Make the smallest change that solves the problem.
4. Run tests locally before reporting "done".
5. Record any non-obvious decision in [DECISIONS.md](./DECISIONS.md).

${roleSeparation}${stackBlock}${financialBlock}${compliancePlaceholder}## Definition of Done

- The change is the minimum needed to satisfy the requirement.
- No new dependencies were added without approval.
- Tests pass locally.
- The diff has no commented-out code, no debug logs, no \`TODO\` left behind without a tracking entry.
`;
}
