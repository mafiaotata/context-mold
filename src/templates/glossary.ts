import type { InitConfig } from "../types.js";
import { today } from "./helpers.js";

/**
 * Render GLOSSARY.md — terms the AI is **not** allowed to guess.
 *
 * Strategy:
 *  - Always include a "General" set of basic terms used in almost every
 *    project (tenant, role, migration, ...).
 *  - For Financial domain, append a curated list of accounting terms drawn
 *    from real Hopak Plus usage.
 *  - For Medical / Legal / E-commerce, emit a placeholder asking the user
 *    to fill in their own terms — we don't want to fabricate domain content.
 */
export function renderGlossary(config: InitConfig): string {
  const generalTerms = `### General terms

- **tenant** — a single isolated customer account in a multi-tenant system. Tenants do not share data with each other.
- **user** — an individual identity that authenticates into the system. A user belongs to exactly one tenant unless explicitly stated.
- **role** — a named set of permissions assigned to a user (e.g. \`admin\`, \`viewer\`).
- **permission** — the smallest unit of access control (e.g. \`invoice.create\`).
- **migration** — a versioned, ordered change to the database schema. Migrations run forward only.
- **seed** — a script that inserts baseline data into a fresh database (e.g. default roles).
- **fixture** — a fixed dataset used by tests so behavior is reproducible.
- **environment** — a deployment target (\`local\`, \`staging\`, \`production\`). Environments must never share databases.
`;

  const financialTerms = `### Financial terms

- **invoice** — a request for payment issued to a customer. Has a unique number, a date, line items, and a total.
- **receipt** — proof that a payment was received. Always issued **after** money has actually arrived, never before.
- **payment** — money moving from a customer to the business. A payment can settle one or more invoices.
- **refund** — money moving from the business back to a customer, always linked to a previous payment.
- **credit note** — a document that reduces what a customer owes (e.g. for a returned item). Does not move cash.
- **debit / credit** — the two sides of a double-entry ledger. Debits and credits must always balance.
- **ledger** — the book of accounts where every transaction is recorded.
- **journal entry** — a single line in the ledger; always belongs to an account and is either a debit or a credit.
- **reconciliation** — the process of matching internal records against an external source (e.g. bank statement) to confirm they agree.
- **fiscal year** — the 12-month accounting period. Not necessarily Jan-Dec.
- **AR (accounts receivable)** — money customers owe the business.
- **AP (accounts payable)** — money the business owes suppliers.
- **VAT / tax** — government tax on a transaction. Tax rules are jurisdiction-specific — never hard-code rates.
`;

  const placeholderForOtherDomains = `### ${config.domain} terms

> Domain-specific terms for **${config.domain}** are not pre-filled yet — that will come once we have feedback from real ${config.domain} projects.
>
> Add your own terms below. AI agents must use exactly these definitions and must never invent new ones.

- **<term>** — <definition>
- **<term>** — <definition>
`;

  const domainSection = (() => {
    if (config.domain === "Financial") return financialTerms;
    if (config.domain === "General") return "";
    return placeholderForOtherDomains;
  })();

  return `# Glossary

> Last updated: ${today()}

These are the terms used in ${config.projectName}. **AI agents must use exactly these definitions and must not invent new terms.** If a term you need is not here, stop and ask a human to add it.

${generalTerms}
${domainSection}`;
}
