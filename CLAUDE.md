# ContextMold — Development Guidelines

> **Read this before any work.**

## What is this project

ContextMold is a CLI tool (`npx context-mold init`) that generates a project-aware context system (docs/ structure) for AI coding agents. It keeps AI focused, prevents scope drift, and enforces process through markdown files — zero infrastructure, just markdown.

## Tech Stack

- **Runtime**: Node.js 18+
- **Language**: TypeScript (strict mode)
- **Package manager**: npm
- **CLI framework**: TBD (consider Commander.js or minimal custom)
- **Template engine**: TBD (consider Handlebars or plain string templates)
- **Testing**: Vitest
- **Build**: tsup
- **Distribution**: npx (published to npm as `context-mold`)

## 🚫 STOP rules

1. **ห้ามเพิ่ม runtime dependency โดยไม่ถาม** — tool นี้ต้อง lightweight (zero infra = selling point)
2. **ห้ามใช้ database, vector store, หรือ external service ใดๆ** — output เป็น markdown files เท่านั้น
3. **ห้ามสร้าง feature ที่ไม่อยู่ใน CLI commands ที่กำหนด** (init, doctor, drift, session, status)
4. **ห้ามเปลี่ยน output structure** (7 files + catalog/) โดยไม่ถามก่อน
5. **Code comments in English only**

## Architecture

```
context-mold/
├── src/
│   ├── cli.ts              — entry point, command routing
│   ├── commands/
│   │   ├── init.ts         — wizard: ask questions, generate docs/
│   │   ├── doctor.ts       — check: stale files, missing sections
│   │   ├── drift.ts        — compare code vs RULES.md
│   │   ├── session.ts      — generate session pack from chat export
│   │   └── status.ts       — show current focus + decisions
│   ├── generators/
│   │   ├── context.ts      — generate CONTEXT.md from answers
│   │   ├── rules.ts        — generate RULES.md from answers
│   │   ├── focus.ts        — generate FOCUS.md from answers
│   │   ├── decisions.ts    — generate DECISIONS.md (empty template)
│   │   ├── glossary.ts     — generate GLOSSARY.md from domain type
│   │   ├── map.ts          — generate MAP.md from file scan
│   │   ├── catalog.ts      — generate catalog/ from file scan
│   │   └── claude-md.ts    — generate CLAUDE.md / .cursor/rules / AGENTS.md
│   ├── scanner/
│   │   └── project.ts      — detect stack, entities, services, pages
│   └── templates/
│       └── *.hbs           — template files for each doc
├── tests/
├── package.json
├── tsconfig.json
└── README.md
```

## Priority order

1. `init` command — this is the MVP, everything else comes after
2. `doctor` command — second most useful
3. `status` command — quick view
4. `drift` command — advanced
5. `session` command — requires chat export parsing

## Code conventions

- English in all code (variables, comments, logs)
- Every function must have JSDoc comment
- Use async/await, no callbacks
- Error messages must be user-friendly (not stack traces)
- CLI output should be minimal and clear — no emoji spam, no banner art
