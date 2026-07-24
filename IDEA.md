# ccguard — Idea

## Core Assumption

Independent developers in China hold multiple AI-coding subscriptions (Codex Plus, OpenCode Go, GLM Code Plan) with incompatible quota windows (5h / weekly / monthly / credits). No existing tool gives a unified, local-first, CNY-native view of "how much is left" vs "how much this session cost in theory".

## Validation Target

Ship the smallest CLI that answers two questions after every session:
1. What % of each subscription quota remains?
2. What was the shadow price (token × model rate) of that session in CNY?

If both answers are visible in <2s, the idea holds.

## Learning Goals

- sql.js WASM for zero-dependency local SQLite
- JSON-RPC over stdio (Codex app-server --stdio)
- Dual-track UI: subscription % and shadow price never mixed

## Key Risks

- OpenCode Go has no confirmed API; fallback is manual ccusage + hand-fill
- Kimi / DeepSeek API surface undocumented for usage windows
- Rate drift: shadow price is theoretical by design, users may confuse it with real charge

## Non-Goals (see README)

Hard interception, team SaaS, GUI shell, rewriting ccusage.

---

*Version: 1.0. 2026-07-24.*
