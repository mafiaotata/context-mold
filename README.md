# ContextMold

> Mold the context. Pour the code.

ContextMold generates a project-aware context system that keeps AI coding agents focused, consistent, and on track — across sessions, across tools, across teams.

Not another skills pack. Not another memory system. A formwork that shapes how AI understands and works on YOUR project.

## The problem

AI coding agents (Claude Code, Cursor, Codex) are powerful but directionless. Without explicit project context, they:

- **Drift** — create modules nobody asked for, refactor code outside scope
- **Forget** — lose decisions, repeat mistakes, re-explore the codebase every session
- **Guess** — assume architecture, skip validation, invent requirements

Existing solutions give you generic rules (ECC) or AI-curated memory (MemPalace). Neither gives you a **project-specific operating system** that enforces process and prevents drift.

## The solution

```bash
npx context-mold init
```

Answer 6 questions. Get a complete `docs/` structure customized for your project:

```
docs/
├── CONTEXT.md      — what this project is, current state
├── RULES.md        — how we work (process, roles, constraints)
├── FOCUS.md        — what to work on NOW (and what NOT to touch)
├── DECISIONS.md    — append-only decision log
├── GLOSSARY.md     — domain terms AI must not guess
├── MAP.md          — where things live in the codebase
└── catalog/        — entities, services, endpoints, pages
```

Plus a `CLAUDE.md` (or `.cursor/rules/` or `AGENTS.md`) that points to `docs/` as the single source of truth.

## Key concepts

### The formwork metaphor

In construction, formwork is the mold you build before pouring concrete. It shapes the structure. Once the concrete sets, you remove it.

ContextMold works the same way:
1. **Init** — build the formwork (docs/ structure + rules)
2. **Pour** — AI writes code within the mold's constraints
3. **Set** — project solidifies with correct architecture
4. **Strip** — formwork becomes lightweight maintenance, not active scaffolding

### 4-layer flow

Every feature follows this path. No skipping layers.

```
Use Case → Spec → Task → Code
(why)      (what)  (how)  (build)
```

### STOP rules

Hard constraints that prevent AI from going off-track:
- No new modules without approved Use Case
- No new specs while tasks are pending
- No file changes outside task scope
- No architecture changes without asking

### Context Layer

7 markdown files that form a shared contract between human and AI:

| File | Purpose | Update frequency |
|------|---------|-----------------|
| CONTEXT.md | Project overview + current state | When structure changes |
| RULES.md | Process, roles, constraints | When process changes |
| FOCUS.md | Current sprint + priorities | Every session |
| DECISIONS.md | Append-only decision log | Every structural decision |
| GLOSSARY.md | Domain terms + definitions | When new terms appear |
| MAP.md | Where things live | When file structure changes |
| catalog/ | Entities, services, endpoints | When code changes |

## CLI commands (planned)

```bash
npx context-mold init          # Wizard: generate docs/ for your project
npx context-mold doctor        # Check: is FOCUS.md stale? RULES.md violated?
npx context-mold drift         # Compare code against RULES.md, find violations
npx context-mold session       # Generate session pack from chat export
npx context-mold status        # Show current focus + recent decisions
```

## What makes this different

| | ECC | MemPalace | ContextMold |
|---|---|---|---|
| **Focus** | Generic skills + hooks | Memory storage + retrieval | Project-specific process |
| **Solves** | "AI needs better prompts" | "AI forgets past conversations" | "AI goes off track" |
| **Approach** | 181 skills, pick what you want | Store everything, search later | Init once, enforce always |
| **Infra needed** | npm install + plugin | ChromaDB + Python | Zero — just markdown |
| **Customization** | Copy and edit rules | Configure mining modes | Wizard asks, generates tailored output |

## Supported AI tools

- **Claude Code** — CLAUDE.md + docs/
- **Cursor** — .cursor/rules/ + docs/
- **Codex** — AGENTS.md + docs/
- **OpenCode** — .opencode/instructions/ + docs/
- **Any tool that reads markdown** — docs/ works everywhere

## Status

🚧 **Early development** — concept proven on a real production project (22 modules, 60 entities, Thai legal compliance). Extracting the pattern into a reusable tool.

## Origin

ContextMold was born from a real problem: a solo developer building a complex Thai property management system with AI agents that kept drifting off course, creating modules nobody asked for, and ignoring legal compliance rules. The Context Layer pattern reduced AI tool calls by 73%, tokens by 81%, and made sessions 3.7x faster. This tool packages that pattern for anyone to use.

## License

MIT
