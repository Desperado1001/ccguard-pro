# ccguard-pro

> Track AI-coding subscription usage in CNY. Local-first, CLI-native.
>
> [🇨🇳 中文](README.md) | [🇺🇸 English](README.en.md)

AI coding 订阅用量追踪器。本地优先，CNY 原生，CLI-first。

一个命令看清楚：你的 Codex Plus / OpenCode Go / GLM Code Plan 到底用了多少、还剩多少。

## 为什么

独立开发者同时持有多个 AI coding 订阅，额度窗口不同（5h / 周 / 月 / credit），单位不同，没有统一视图。现有工具只算 API 等价 USD，不管订阅额度还剩多少、本币换算、每次会话钱烧在哪。

## 核心功能

| 模块 | 说明 |
|---|---|
| **订阅档案** | Codex / OpenCode / Claude Code（挂任意 Code Plan）额度窗 + 计划规则 |
| **用量仪表** | token / 影子 USD / CNY + 额度剩余%，双轨视觉隔离 |
| **汇率** | 自动日拉 USD→CNY，支持手动覆盖 |
| **会话解剖** | Codex turn 级 token + tool 名/次数；OpenCode/Claude session 汇总 |
| **告警** | stderr + exit 1，仅观察不拦截 |

## 双轨模型

```
═══ 影子价（非实扣，仅估算） ═══
  当日 token: 450,000  |  $12.50 USD  |  ¥87.50 CNY  (@7.00)

═══ 订阅额度 ═══
  Codex Plus     5h: 78% 剩余 (重置 3h22m)  周: 91%
  GLM Code Plan  5h: 42% 剩余 (重置 2h15m)  周: 68%
  OpenCode Go    手动: 60% (重置 7/25)
```

影子价 = token × 模型定价，仅估算。订阅额度 = 实际配额剩余。两条轨道不混合。

## 快速开始

```bash
npm install -g ccguard
ccguard init          # 引导创建 ~/.ccguard/ 配置
ccguard status        # 总览：所有订阅 + 双轨
```

## 命令

```bash
ccguard status                  # 总览
ccguard status --plan <name>    # 单订阅详情
ccguard session <id>            # 单次会话 turn 级解剖
ccguard sessions                # 列出最近会话
ccguard calibrate <plan>        # 手填剩余% / 重置时间
ccguard check                   # 检查告警条件
ccguard plans                   # 列出订阅档案
ccguard plan add / rm / bind    # 管理档案和绑定
ccguard rates / rates set       # 查看/覆盖汇率
ccguard export [--json]         # 导出 HTML 或 JSON
ccguard doctor                  # 诊断管道状态
```

## 数据源

| 订阅 | 数据来源 | 深度 |
|---|---|---|
| **Codex Plus** | `codex app-server --stdio` JSON-RPC → `official_api` | 5h% + 周% + credit 余额 |
|| **GLM Code Plan** | 官方 monitor API → `official_api` | 5h% + 周% + 套餐 |
|| **OpenCode Go** | 官网控制台 cookie scraping → `dashboard_scraping` | session 汇总 + 5h/周/月 额度% |
|| **Claude Code** | `ccusage` 聚合（source binding 到 GLM 或独立 plan）| session 级 |
|| **Kimi / DeepSeek** | 余额 API（用量窗口待确认）| 余额 |

## 配置

`~/.ccguard/config.yaml`:

```yaml
bindings:
  - source: "claude-code"
    plan: "glm-code-plan"
  - source: "codex"
    plan: "codex-plus"

rate_override: 7.25  # 可选，手动覆盖汇率
```

## 技术栈

- Node.js ≥ 22 / TypeScript
- sql.js (WASM SQLite，零原生依赖)
- ccusage 聚合管道
- commander (CLI)
- vitest (测试)
- Biome (lint/format)

## 路线图

- [ ] **Phase 1** — Core CLI（status / session / calibrate / check / export / doctor）
- [ ] **Phase 1.5** — OpenCode SQLite 直读、macOS 验证
- [ ] **Phase 2** — npm publish、CI、Hermes 管道
- [ ] **Phase 3** — Pro: 历史趋势 / 多机聚合 / CSV 导出

## 非目标

- 不做硬拦截 / API 熔断
- 不做团队 SaaS / 多机同步
- 不做 GUI 或 Electron 桌面壳
- 不重写 ccusage 聚合逻辑

## License

[MIT](LICENSE) · Paolo Zhao
