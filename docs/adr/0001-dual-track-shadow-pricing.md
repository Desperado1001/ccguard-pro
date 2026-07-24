# ADR 0001 — Dual-track shadow pricing

**Date:** 2026-07-24  
**Status:** Accepted  

## Context

We need to display AI coding subscription costs. Two kinds of data exist:
1. **Shadow pricing:** token count × model price = theoretical USD (from ccusage)
2. **Subscription track:** percentage remaining, reset time (from plan API or manual input)

We must never mix the two into a single derived number.

## Decision

Display both tracks side by side, visually separated:
```
═══ 影子价（非实扣，仅估算） ═══
  当日 token: 450,000  |  $12.50 USD  |  ¥87.50 CNY  (@7.00)

═══ 订阅额度 ═══
  Codex Plus     5h: 78% 剩余 (重置 3h22m)  周: 91%
  GLM Code Plan  5h: 42% 剩余 (重置 2h15m)  周: 68%
```

- **Shadow track:** `token × official model price` (API, homepage, OpenRouter) → USD; multiplied by CNY rate → CNY
- **Subscription track:** percentage remaining, reset time — read from plan API or user input
- **No derived link** between the two (no "this session cost X% of your subscription")

## Why not combine?

- Subscription price ≠ model API price (Codex Plus = flat $20/mo; shadow pricing uses per-token API rates)
- Different windows (5h vs daily vs monthly)
- Combining creates false precision ("you used 12% of your subscription") that erodes trust

## Consequences

- Two sections in `ccguard status` output, clearly labeled
- `ccguard export --html` mirrors the same split
- Alerts only fire on subscription track (not shadow pricing)
