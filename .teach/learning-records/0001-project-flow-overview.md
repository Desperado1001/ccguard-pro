# Learning Record 0001: Project Flow Overview

**Date:** 2026-07-24

**Lesson:** `lessons/0001-understanding-the-project-flow.html`

**Key insight:**
A beginner understanding of ccguard is not about memorizing files. It is about tracing one command (`ccguard status`) from input to output:

- CLI entry (`src/index.ts`) →
- Command (`src/commands/status.ts`) →
- Config loader (`src/config/loader.ts`) →
- Collectors (`src/collectors/`) →
- Engine aggregator (`src/engine/aggregator.ts`) →
- Printed output

**Gaps to revisit:**
- How `sql.js` actually persists data in Phase 1.5
- How the JSON-RPC stdio process lifecycle works
- How source binding affects (or does not affect) shadow-price calculation

**Next lesson:** Read one real file line-by-line, likely `src/engine/aggregator.ts` after it is implemented.
