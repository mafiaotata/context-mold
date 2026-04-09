# Entities

> Last updated: 2026-04-09

Domain entities used in Prmox. Each entry should describe **what** the entity represents and **which fields** are essential. AI agents must read this before touching code that mentions any of these entities.

## Format

```markdown
### EntityName

**Represents**: One sentence describing the real-world thing.

**Key fields**:
- `id` — primary identifier
- `createdAt` — ISO timestamp
- ...

**Invariants**: Things that must always be true (e.g. "an order with status=PAID must have a payment_id").
```

---

_(Add your entities below.)_
