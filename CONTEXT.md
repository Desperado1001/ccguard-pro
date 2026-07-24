# ccguard — Domain Vocabulary

A single source of truth for terms. New terms: grilling surface them, then add here before code.

---

## Subscriptions / Plans

**plan** — A subscription tier. Represented as YAML under `~/.ccguard/plans/`. Note: "plan" also means "a step-by-step project plan" — in this repo, it always means subscription tier.

**code plan** — A subscription tier marketed as "coding" (e.g. GLM Code Plan, Kimi Coding Plan).

**source** — Where ccguard gets data for a plan. Three levels:
- `official_api` — Direct API from vendor (e.g. GLM monitor API)
- `user` — Manual input (e.g. OpenCode Go)
- `ccusage` — Derived from ccusage CLI JSON output

**source binding** — Maps which CLI sessions (ccusage label) consume which plan (ccguard YAML). Always user-configured. Does not affect shadow-price calculation; shadow track is independent of which plan a session is bound to.

**track** — One display channel in the dual-track model:
- Shadow track: token count × model price = USD + CNY conversion
- Subscription track: percentage remaining, reset time

## Models / Providers

**model** — A specific model (e.g. `claude-sonnet-4`, `deepseek-chat`). Always include vendor.

**model group** — A logical grouping (e.g. "deepseek", "zhipu").

**category** — Tool type: `host`, `remote`, `bridge`.

## Financials

**shadow price** — Theoretical USD value of a session based on token × model pricing. Not an actual charge.

**cny rate** — USD → CNY conversion rate. Auto-fetched daily, user-overridable.

**plan balance** — Percentage of quota remaining in a subscription window. Not derived from shadow pricing.

## Session Anatomy

**session** — One continuous conversation window with an AI agent.

**turn** — One message pair in a session (user → assistant, or tool result → assistant).

**anatomized** — A session with turn-level tool call breakdown.

## Output

**gradient** — The visual style of `ccguard status`. Meets user expectations of "dashboard-like".

**anatomy view** — Deep-dive into a single session. 

## Data Stores

**comprehensive ledger** — Full record of all historical sessions and cost events.

## Window Types

- **5h** — Rolling 5-hour window (Codex, GLM)
- **weekly** — Monday reset (GLM) or rolling 7 days
- **monthly** — Calendar month
- **credits** — Dollar-balance that depletes

---

*Version: 1.0. 2026-07-24.*
