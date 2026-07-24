# ccguard-pro

Track AI-coding subscription usage in CNY. Local-first, CLI-native, dual-track: real quota % vs shadow price per session.

One command to see exactly how much your Codex Plus / OpenCode Go / GLM Code Plan has consumed and what remains.

## Why

Independent developers in China hold multiple AI-coding subscriptions with incompatible quota windows (5h / weekly / monthly / credits). Existing tools only estimate API-equivalent USD; they do not show remaining subscription quotas, local-currency conversion, or per-session cost breakdowns.

## Core Features

| Module | Description |
|---|---|
| **Subscription Registry** | Codex / OpenCode / Claude Code quota windows + plan rules |
| **Usage Dashboard** | Token / shadow USD / CNY + remaining %, dual-track visual separation |
| **Exchange Rate** | Auto daily USD→CNY fetch, optional manual override |
| **Session Anatomy** | Codex turn-level token + tool name/count; OpenCode/Claude session summary |
| **Alerts** | stderr + exit 1, observe-only, no interception |

## Dual-Track Model

```
═══ Shadow Price (estimated, not actual charge) ═══
  Today token: 450,000  |  $12.50 USD  |  ¥87.50 CNY  (@7.00)

═══ Subscription Quotas ═══
  Codex Plus     5h: 78% left (resets 3h22m)  weekly: 91%
  GLM Code Plan  5h: 42% left (resets 2h15m)  weekly: 68%
  OpenCode Go    manual: 60% (resets 7/25)
```

Shadow price = token × model rate, purely theoretical. Subscription quota = actual remaining allowance. Two tracks never mix.

## Quick Start

```bash
npm install -g ccguard
ccguard init          # guided setup under ~/.ccguard/
ccguard status        # overview: all subscriptions + dual-track
```

## Commands

```bash
ccguard status                  # overview
ccguard status --plan <name>    # single plan detail
ccguard session <id>            # per-session turn-level anatomy
ccguard sessions                # list recent sessions
ccguard calibrate <plan>        # hand-fill remaining % / reset time
ccguard check                   # evaluate alert conditions
ccguard plans                   # list subscription registry
ccguard plan add / rm / bind    # manage registry and bindings
ccguard rates / rates set       # view / override exchange rate
ccguard export [--json]         # export HTML or JSON
ccguard doctor                  # diagnose pipeline state
```

## Data Sources

| Subscription | Data Source | Depth |
|---|---|---|
| **Codex Plus** | `codex app-server --stdio` JSON-RPC → `official_api` | 5h% + weekly% + credit balance |
| **GLM Code Plan** | Official monitor API → `official_api` | 5h% + weekly% + tier |
|| **OpenCode Go** | Official dashboard cookie scraping → `dashboard_scraping` | session summary + 5h/weekly/monthly quota % |
| **Claude Code** | `ccusage` aggregation (source binding to GLM or standalone plan) | session-level |
| **Kimi / DeepSeek** | Balance API (usage window TBD) | balance only |

## Configuration

`~/.ccguard/config.yaml`:

```yaml
bindings:
  - source: "claude-code"
    plan: "glm-code-plan"
  - source: "codex"
    plan: "codex-plus"

rate_override: 7.25  # optional manual USD→CNY override
```

## Tech Stack

- Node.js ≥ 22 / TypeScript
- sql.js (WASM SQLite, zero native dependencies)
- ccusage aggregation pipeline
- commander (CLI)
- vitest (testing)
- Biome (lint/format)

## Roadmap

- [ ] **Phase 1** — Core CLI (status / session / calibrate / check / export / doctor)
- [ ] **Phase 1.5** — OpenCode SQLite direct read, macOS validation
- [ ] **Phase 2** — npm publish, CI, Hermes pipeline
- [ ] **Phase 3** — Pro: historical trends / multi-device aggregation / CSV export

## Non-Goals

- No hard interception / API circuit-breaking
- No team SaaS / multi-device sync
- No GUI or Electron desktop shell
- No rewriting ccusage aggregation logic

## License

[MIT](LICENSE) · Paolo Zhao
