# Rules

> Last updated: 2026-04-09

These rules govern how humans **and** AI agents work in this repo. AI agents must read this file before making any change.

## STOP rules

1. Do not add a new runtime dependency without asking.
2. Do not invent terms that are not in [GLOSSARY.md](./GLOSSARY.md). If you don't know what something means, ask.
3. Do not refactor code outside the scope of the current task in [FOCUS.md](./FOCUS.md).
4. Do not delete files you have not read in full.
5. Do not commit secrets, credentials, or `.env` files.

## Workflow

1. Read [FOCUS.md](./FOCUS.md) to understand what's in scope.
2. Read the relevant section of [MAP.md](./MAP.md) to find the files involved.
3. Make the smallest change that solves the problem.
4. Run tests locally before reporting "done".
5. Record any non-obvious decision in [DECISIONS.md](./DECISIONS.md).

## Zero tolerance — money handling

- Never round currency values for display before they have been stored. Round at the boundary, not in the middle.
- Never let an AI invent an account, ledger entry, or transaction type that isn't already in [GLOSSARY.md](./GLOSSARY.md).
- Every change to billing, invoicing, or payment code must be reviewed by a human — no exceptions.
- Tests that touch money must use real fixtures, not mocks.
## Definition of Done

- The change is the minimum needed to satisfy the requirement.
- No new dependencies were added without approval.
- Tests pass locally.
- The diff has no commented-out code, no debug logs, no `TODO` left behind without a tracking entry.
