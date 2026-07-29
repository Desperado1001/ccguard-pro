# ccguard Phase 1 Scope Alignment

> Status: proposed implementation baseline
>
> This document resolves the current scope and data-source inconsistencies before code implementation begins.

## 1. Phase 1 objective

Phase 1 must deliver one complete, testable vertical slice rather than implementing every planned provider and command at once.

The first usable version answers two questions for Codex users:

1. How much of the current Codex subscription quota remains?
2. What was the API-equivalent shadow price of the latest session in USD and CNY?

The subscription quota and shadow price are separate tracks and must never be added together or presented as the same type of cost.

## 2. Phase 1 command surface

The required commands are limited to:

```bash
ccguard doctor
ccguard status
ccguard sessions
ccguard session <id>
```

### `ccguard doctor`

Checks:

- Node.js version
- Codex CLI availability
- Codex app-server availability
- Codex session path
- pricing rules availability
- exchange-rate cache state

### `ccguard status`

Displays:

- Codex 5-hour quota remaining and reset time
- Codex weekly quota remaining and reset time
- credit balance when the source provides it
- latest session token summary
- latest session shadow price in USD and CNY
- freshness and source metadata

### `ccguard sessions`

Lists recent Codex sessions with:

- session ID
- start time
- model
- total tokens
- shadow USD
- shadow CNY

### `ccguard session <id>`

Displays turn-level token and tool-call anatomy for one Codex session.

## 3. Deferred from the initial vertical slice

The following features remain part of the product roadmap but are not required before the Codex vertical slice works end to end:

- GLM Code Plan collector
- Claude Code to GLM source binding
- OpenCode dashboard scraping
- manual calibration workflow
- alert checks
- HTML export
- plan add/remove/bind commands
- SQLite persistence
- historical trends
- npm publishing and cross-platform CI

After the Codex slice is stable, GLM plus Claude binding is the next provider milestone.

## 4. OpenCode Go source decision

The canonical automated source for OpenCode Go is:

```yaml
source: dashboard_scraping
```

The collector reads the authenticated OpenCode dashboard using a user-provided workspace ID and session credential.

However, dashboard scraping is experimental and must not block Phase 1. It is scheduled for Phase 1.5 and must provide a manual calibration fallback.

Canonical plan example:

```yaml
name: "OpenCode Go"
provider: "opencode"
plan_type: "subscription"
source: "dashboard_scraping"
collector:
  experimental: true
  workspace_id_env: "CCGUARD_OPENCODE_WORKSPACE_ID"
  credential_env: "CCGUARD_OPENCODE_COOKIE"
fallback:
  source: "user"
  supports_manual_calibration: true
pricing:
  currency: "USD"
  monthly_fee: 10
  local_currency: "CNY"
```

Security requirements:

- Never commit or store dashboard credentials in repository YAML.
- Prefer environment variables for the first implementation.
- A later implementation may use the operating system credential store.
- `doctor` must redact all secrets.
- Authentication redirects or 401/403 responses must produce an actionable re-authentication message.

## 5. Storage decision

SQLite is not required for the first vertical slice.

The initial implementation may use:

- YAML for configuration and pricing rules
- source session files for session history
- a small JSON cache for exchange-rate and quota snapshots

`sql.js` should be introduced when ccguard needs durable normalized history, deduplication, migrations, or trend queries. Collector and engine interfaces must remain storage-agnostic so that this change does not affect command behaviour.

## 6. Collector contract

Every quota collector returns a normalized result:

```typescript
interface QuotaSnapshot {
  provider: string;
  planId: string;
  source: "official_api" | "dashboard_scraping" | "user";
  collectedAt: string;
  stale: boolean;
  windows: Array<{
    kind: "five_hour" | "weekly" | "monthly" | "credits";
    remainingPercent?: number;
    remainingValue?: number;
    unit?: string;
    resetsAt?: string;
  }>;
  warnings: string[];
}
```

Collectors must not format terminal output. They only normalize source data and warnings.

A provider failure must not crash the entire status command. The renderer displays available tracks and clearly marks failed or stale sources.

## 7. Pricing snapshot rule

Shadow price is an estimate based on model pricing, not an actual subscription charge.

Each calculated session cost must retain the pricing inputs used at calculation time:

```typescript
interface PricingSnapshot {
  provider: string;
  model: string;
  version: string;
  effectiveAt: string;
  inputPerMillion: number;
  outputPerMillion: number;
  cacheReadPerMillion?: number;
  cacheWritePerMillion?: number;
  reasoningPerMillion?: number;
  sourceUrl?: string;
}
```

Historical session costs must not silently change when current provider prices are updated. Recalculation must be explicit.

## 8. Implementation order

### Milestone 0 — fixture and contract baseline

- define collector, session and pricing types
- add sanitized Codex quota fixtures
- add sanitized Codex JSONL session fixtures
- define dual-track view model

### Milestone 1 — Codex quota

- spawn `codex app-server --stdio`
- call `account/rateLimits/read`
- normalize five-hour, weekly and credit data
- implement timeout and actionable errors

### Milestone 2 — Codex session reader

- discover cross-platform Codex session paths
- parse JSONL incrementally
- aggregate tokens and tool calls
- tolerate malformed lines with warnings

### Milestone 3 — pricing and rendering

- calculate shadow USD using a versioned pricing snapshot
- convert to CNY with manual override or cached rate
- render quota and shadow-price tracks with strong visual separation

### Milestone 4 — commands and tests

- implement `doctor`, `status`, `sessions` and `session`
- add fixture-based unit tests
- add subprocess and timeout tests
- verify on Windows first

### Milestone 5 — provider expansion

- GLM official quota collector
- Claude Code session aggregation
- Claude to GLM binding
- OpenCode experimental dashboard collector

## 9. Phase 1 acceptance criteria

Phase 1 is complete when:

- a Windows user can install dependencies and run the four required commands
- `status` returns useful partial output when quota, rate or session sources fail independently
- quota and shadow-price tracks are visually and semantically separate
- all token calculations are covered by sanitized fixtures
- secrets are never printed by `doctor` or error messages
- the repository contains no real account credentials or raw private sessions

## 10. Documentation precedence

Until the older design and implementation-plan sections are updated, this document is the implementation baseline for Phase 1 scope and sequencing.

Where another document conflicts with this one:

- Phase 1 begins with the Codex-only vertical slice.
- OpenCode automated quota uses experimental `dashboard_scraping` with manual fallback.
- SQLite is deferred until durable normalized history is necessary.
- pricing inputs are versioned per calculated session.
