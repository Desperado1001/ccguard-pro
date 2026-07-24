# PRD — ccguard Phase 1: Core CLI

## Problem Statement

Independent developers in China hold multiple AI-coding subscriptions (Codex Plus, OpenCode Go, GLM Code Plan) with incompatible quota windows (5h / weekly / monthly / credits). No existing tool gives a unified, local-first, CNY-native view of "how much is left" versus "how much this session cost in theory". Existing tools only estimate API-equivalent USD and do not track subscription quota remaining, local-currency conversion, or per-session cost anatomy.

## Solution

**ccguard** — a Node.js/TypeScript CLI that runs entirely locally, aggregates subscription data from multiple sources, and presents two independent tracks:

1. **Subscription track:** actual quota remaining % and reset times, read from official APIs where available or user input where not.
2. **Shadow-price track:** theoretical session cost in USD and CNY, derived from token count × model pricing. Never mixed with the subscription track.

## User Stories

1. As a developer with multiple AI subscriptions, I want to see all remaining quotas in one command, so that I know which plan is about to run out.
2. As a developer billed in CNY, I want subscription costs shown in CNY with an auto-updated exchange rate, so that I don't mentally convert USD every time.
3. As a Codex Plus subscriber, I want real-time 5h and weekly quota percentages, so that I know when my next rate-limit window resets.
4. As a GLM Code Plan subscriber, I want automatic quota reads from the GLM monitor API, so that I don't have to check the web dashboard.
5. As an OpenCode Go subscriber, I want my rolling/weekly/monthly usage pulled from the OpenCode dashboard via cookie scraping, so that I don't have to type remaining percentages by hand.
5b. As an OpenCode Go subscriber whose dashboard cookie has expired, I want a clear error message telling me to re-copy the `auth` cookie, so that I know how to restore the connection.
6. As a developer using Claude Code through GLM, I want to bind Claude sessions to my GLM plan, so that I don't see a misleading standalone shadow-price line for Claude.
7. As a developer who just finished a Codex session, I want turn-level token and tool-call breakdown, so that I can see exactly which turns consumed the most tokens.
8. As a developer concerned about overspending, I want `ccguard check` to warn me when any subscription drops below a threshold, so that I can switch plans before hitting the limit.
9. As a developer without internet access, I want the last cached exchange rate to still work, so that `ccguard status` never fails offline.
10. As a developer setting up a new machine, I want `ccguard init` to guide me through plan configuration, so that I don't have to hand-write YAML from scratch.
11. As a developer debugging data pipeline issues, I want `ccguard doctor` to tell me which collector is failing and why, so that I can fix paths or API keys.
12. As a developer who wants a record of usage, I want `ccguard export` to produce HTML or JSON, so that I can archive or share my usage summary.
13. As a developer who uses multiple AI agents (Codex, Claude, OpenCode), I want each session tagged by source, so that `ccguard sessions` lists them separately.
14. As a developer who changes subscription plans, I want `ccguard plan add/rm/bind` to manage my registry without editing YAML by hand, so that reconfiguration is quick.
15. As a developer who distrusts automatic rates, I want `ccguard rates set` to manually override the USD→CNY rate, so that my shadow-price calculations match my bank's rate.

## Implementation Decisions

- **Dual-track display (ADR-0001):** Two visually separated sections in `ccguard status` output. Shadow track = token × model price. Subscription track = % remaining from API or user input. No derived link between them. Alerts fire only on subscription track.
- **Local storage via sql.js (WASM SQLite):** Zero native dependencies. All session history, rates cache, and plan state stored locally in `~/.ccguard/`.
- **Collector architecture:** Each data source (Codex JSON-RPC, GLM HTTP API, ccusage CLI) wrapped in a thin collector. Collectors return a normalized `PlanStatus` or `SessionSummary` type. The engine aggregates, never the collector.
- **Source→plan binding via config.yaml:** User-configured mapping (e.g. `claude-code` → `glm-code-plan`). Binding only affects which plan a session is counted against; shadow-price calculation remains independent.
- **Codex real-time quota via stdio JSON-RPC:** Spawns `codex app-server --stdio`, sends `account/rateLimits/read`, parses response. Process lifecycle managed with timeout and cleanup.
- **Codex turn reader:** Parses `~/.codex/sessions/*.jsonl` into `TurnEntry[]` with token breakdown (input, output, cache_read, cache_write, reasoning) and tool-call counts. Schema validated at read time.
- **ccusage pipeline wrapper:** Runs `npx ccusage --json` for Codex and Claude Code session summaries. Thin wrapper; no reimplementation of ccusage logic.
- **OpenCode Go dashboard scraping:** Fetches `https://opencode.ai/workspace/{workspaceId}` with the user's `auth` cookie, parses inline `rollingUsage/weeklyUsage/monthlyUsage` JSON, falls back to DOM parsing, and converts `usagePercent` to remaining %. Cookie expiry is detected by redirects to `auth.opencode.ai` or login-page markers.
- **Exchange rate:** Daily fetch from free API (`exchangerate-api`), cached in SQLite. Offline fallback to last cached rate. Manual override via `ccguard rates set`.
- Plan schema (YAML): Each plan stored as `~/.ccguard/plans/<name>.yaml` with provider, source tag (`official_api` / `user` / `ccusage` / `dashboard_scraping`), pricing metadata, and API config. Default provider rules shipped in `data/providers.yaml`.
- **Alert system:** Threshold configurable per plan (default 20%). `ccguard check` evaluates all plans; any below threshold → stderr message + exit code 1. No automatic hooks, cron, or intercepts in Phase 1.
- **Cross-platform paths:** `os.homedir()` for base directory. Platform-specific defaults (`.codex`, `.local/share/opencode`, `.config/claude`) with user override in `config.yaml`.

## Testing Decisions

- **Single seam: Engine aggregator.**
  - Input: mock collector outputs + mock `config.yaml` (including source→plan bindings + rate override).
  - Output: dual-track view model (subscription track + shadow-price track).
  - Assert: tracks never mix; binding resolves correctly; CNY conversion applies rate; alert threshold triggers correctly.
- **Collector tests:** One integration test per external protocol (Codex stdio JSON-RPC, GLM HTTP, OpenCode dashboard scraping). Asserts normalize to correct `PlanStatus` shape. No deep mocking of protocol internals.
- **CLI output tests:** Run `ccguard status` and `ccguard session` against a temporary `~/.ccguard/` directory. Assert stdout contains expected section headers and plan names. Snapshot tests acceptable for formatted output.
- **Schema validation tests:** Assert `TurnEntry`, `PlanStatus`, and view-model types reject malformed inputs at compile time (TypeScript) and runtime (Zod or manual validation).

## Out of Scope

- Hard interception or API circuit-breaking (ccguard observes, never blocks).
- Team SaaS, multi-device sync, or cloud storage.
- GUI, Electron desktop shell, or web dashboard.
- Rewriting ccusage aggregation logic (wrap only).
- Automatic hooks, cron jobs, or filesystem watchers for `ccguard check`.
- Kimi / DeepSeek full usage-window APIs (balance only in Phase 1; usage breakdown deferred).
- OpenCode SQLite direct read (ccusage wrapper only in Phase 1; deferred to Phase 1.5).
- Historical trend analysis, multi-device aggregation, or CSV export (deferred to Phase 3).

## Further Notes

- **Known unknowns:** OpenCode Go uses dashboard cookie scraping (no official public API) and will break if OpenCode changes page structure or the user cookie expires; GLM monitor API format may drift; Codex `app-server --stdio` availability depends on local Codex CLI installation; DeepSeek usage breakdown requires undocumented endpoints.
- **Risk:** sql.js WASM has a memory ceiling for very large session histories. Phase 1 scope (daily/weekly data) is well below it. Can migrate to `better-sqlite3` later if needed.
- **Hermes pipeline:** Deferred to Phase 2. No `state.db` integration in Phase 1.
- **License:** MIT. Open to community PRs for new provider rules.

---

*PRD for ccguard Phase 1 — Core CLI. Synthesized from design doc v1.1, CONTEXT.md, ADR-0001, and grilling sessions.*
