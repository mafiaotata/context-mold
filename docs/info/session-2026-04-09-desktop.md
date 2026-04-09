# Session Context — 2026-04-09 (Claude Desktop → VSCode handoff)

## TL;DR

วันนี้ review Everything Claude Code (ECC), review Hopak Plus project, cleanup CLAUDE.md/docker-compose/FOCUS.md ของ Hopak Plus, วิเคราะห์ MemPalace, และเกิด idea ใหม่ **ContextMold** — CLI tool ที่ generate project-aware context system สำหรับ AI coding agents

---

## ContextMold คืออะไร

CLI tool (`npx context-mold init`) ที่ถาม 6 คำถามแล้ว generate `docs/` structure ที่ customize ตาม project:

- CONTEXT.md — project overview + current state
- RULES.md — process, roles, constraints
- FOCUS.md — current sprint + priorities
- DECISIONS.md — append-only decision log
- GLOSSARY.md — domain terms AI must not guess
- MAP.md — where things live
- catalog/ — entities, services, endpoints

+ CLAUDE.md (หรือ .cursor/rules/ หรือ AGENTS.md) ที่ pointer ไป docs/

## ทำไมต้องทำ

ค้นหาแล้ว **ไม่มีใครรวม 3 สิ่งนี้**:
1. **Process enforcement** (4-layer flow, STOP rules) — ป้องกัน AI scope drift
2. **Project-specific context** (ไม่ใช่ generic rules แบบ ECC)
3. **Zero infrastructure** (แค่ markdown, ไม่ต้องลง ChromaDB แบบ MemPalace)

## Origin

Pattern นี้มาจาก Hopak Plus (ระบบบริหารนิติบุคคล) ที่ Opus ออกนอกลู่ สร้าง module ที่ไม่ได้ขอ ไม่อ่าน code ก่อนแก้ สร้าง spec แทน ship — Context Layer แก้ปัญหาทั้งหมด (73% fewer tool calls, 81% fewer tokens, 3.7x faster)

## Tech decisions

- Node.js + TypeScript (strict)
- Commander.js สำหรับ CLI
- tsup สำหรับ build
- Vitest สำหรับ test
- Publish เป็น npm package (`npx context-mold`)
- **Zero runtime dependencies ที่ไม่จำเป็น** — lightweight คือ selling point

## CLI commands (planned)

```
npx context-mold init       # MVP — wizard generate docs/
npx context-mold doctor     # เช็ค stale files, missing sections
npx context-mold drift      # เทียบ code vs RULES.md
npx context-mold session    # generate session pack จาก chat export
npx context-mold status     # show current focus + decisions
```

## Priority

1. `init` command — MVP ทำอันนี้ก่อน
2. `doctor` command
3. `status` command
4. `drift` command
5. `session` command

## Wizard init flow

ถาม 6 ข้อ:
1. Project name (auto-detect จาก package.json)
2. Stack (auto-detect จาก dependencies)
3. Domain type (Financial / Medical / Legal / E-commerce / General)
4. Team size (Solo / 2-5 / 6+)
5. AI tools (Claude Code / Cursor / Codex / Mixed)
6. Custom compliance rules? (y/n)

จากคำตอบ → generate docs/ ที่ customize:
- Solo → ตัด role separation
- Financial → GLOSSARY + RULES มี accounting terms + zero tolerance section
- Team 6+ → DECISIONS.md มี approval flow
- Cursor → generate .cursor/rules/ แทน CLAUDE.md

## Security principle ที่ต้อง apply

Blast Radius Thinking — ทุกครั้งที่เขียน code ถามว่า:
1. ถ้าจุดนี้ถูก breach → เข้าถึงอะไรได้อีก?
2. ถ้าจุดนี้ล้ม → อะไรล้มตาม?
3. ถ้า credential หลุด → ขอบเขตเสียหายแค่ไหน?

Least Privilege — ขอสิทธิ์แค่ที่ต้องใช้

## STOP rules สำหรับ project นี้

1. ห้ามเพิ่ม runtime dependency โดยไม่ถาม
2. ห้ามใช้ database, vector store, external service ใดๆ
3. ห้ามสร้าง feature นอก 5 commands ที่กำหนด
4. ห้ามเปลี่ยน output structure (7 files + catalog/) โดยไม่ถาม
5. Code comments in English only

## Files ใน repo ตอนนี้

```
context-mold/
├── README.md              — project description + concept
├── CLAUDE.md              — dev guidelines + architecture + STOP rules
├── BOOTSTRAP-PROMPT.md    — prompt สำหรับ Claude Code เพื่อ scaffold project
├── .gitignore             — node_modules, dist, coverage
```

## Next step

เปิด Claude Code → copy ส่วน Prompt จาก BOOTSTRAP-PROMPT.md → วาง → Claude Code จะ scaffold project skeleton (TypeScript + Commander + Vitest + tsup + init command wizard skeleton)

หลังจาก scaffold เสร็จ → implement generators ที่ produce 7 docs/ files จาก wizard answers