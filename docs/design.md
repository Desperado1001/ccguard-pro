# ccguard — Design Document v1.1

> 二轮 Grilling 后更新。
> AI coding subscription usage tracker, guard, and session anatomist.
> One CLI. Three subscriptions. Local-first. CNY-native. Cross-platform (Win→macOS→Linux).

Changelog v1 → v1.1:
- Codex Plus: 手填 → official API（`codex app-server --stdio` → `account/rateLimits/read`）
- SQLite: `better-sqlite3`（native）→ `sql.js`（WASM，零原生依赖）
- Guard: v1 只用户主动跑 `check`，不挂 hook/cron/watch
- 双轨输出: 视觉强隔离（分隔线 + 标签）
- Claude→GLM 绑定: `config.yaml` 手动绑，绑后隐藏 Claude 独立影子价行
- Codex turn reader: 抄开源参考（ccusage/codex-usage-tracker）
- Hermes: v1.1
- 跨平台: 用 `os.homedir()` + 各平台默认路径，不假定 OS

---

## 1. Overview

### 1.1 Problem

- 独立开发者同时持有多个 AI coding 订阅（Codex Plus, OpenCode Go, GLM Code Plan 等）
- 各订阅额度窗口不同（5h / 周 / 月 / credit 余额），单位不同，没有统一视图
- 现有工具（ccusage, Caliper, CodeLedger）只能算 API 等价 USD，**不管订阅额度还剩多少、本币换算、每次对话钱烧在哪**

### 1.2 Product

**ccguard** — Node/TS CLI，本地优先，薄封装 ccusage 做日志管道，自研：

| 模块 | 做什么 |
|---|---|
| 订阅档案 | Codex / OpenCode / Claude Code（挂任意 Code Plan）额度窗 + 计划规则 |
| 用量仪表 | 窗口内 token / 影子 USD / CNY + 额度剩余% 双轨（视觉强隔离） |
| 汇率 | 自动日拉 USD→CNY + 用户可覆盖 |
| 会话解剖 | Codex turn 级 token + tool 名/次数；OpenCode/Claude session 汇总 |
| 告警 | stderr + 非零退出码，仅观察不拦截 |
| 定价规则 | 本地 YAML，开源 PR |

### 1.3 Non-goals (v1)

- 不做硬拦截 / API 熔断
- 不做自动挂 hook / cron / watch（用户主动跑 `check`）
- 不做团队 SaaS / 多机同步
- 不做 GUI 或 Electron 桌面壳
- 不重写 ccusage 的聚合逻辑
- 不逆向 DeepSeek 浏览器 cookies 用量接口
- Hermes 管道 → v1.1
- Kimi Coding Plan API → 壳已建，v1 手填，v1.x 双轨自动

---

## 2. User Profile

- 操作系统：**Windows 10/11**（v1 首发），macOS（v1.1），Linux（v1.2）
- 当前订阅：**OpenAI Codex Plus** + **OpenCode Go** + **GLM Code Plan（跑 Claude Code）**
- 使用模式：Codex CLI / OpenCode / Claude Code 均本地运行
- 没有按量付费 API key；所有支出走订阅套餐
- 偏好 CLI，母币种 CNY

---

## 3. Architecture

```
   ccusage (JSON)        codex app-server --stdio      GLM monitor API
        │                        │                          │
        ▼                        ▼                          ▼
┌──────────────────────────────────────────────────────────────┐
│  ccguard CLI                                                 │
│                                                              │
│  ┌──────────┐  ┌──────────┐  ┌───────────┐                │
│  │ collectors│  │ plans   │  │ config   │                 │
│  │ Codex    │  │ (订阅档案)│  │ (source→  │                │
│  │ OpenCode │  │          │  │  plan绑)  │                │
│  │ Claude   │  │          │  │           │                │
│  │ GLM API  │  │          │  │           │                │
│  └────┬─────┘  └────┬─────┘  └─────┬─────┘                │
│       │              │               │                      │
│  ┌────▼──────────────▼───────────────▼──────┐              │
│  │              engine                      │              │
│  │  (双轨聚合 + 汇率 + 告警 + 绑定解析)       │              │
│  └──────────────┬───────────────────────────┘              │
│                 │                                           │
│  ┌──────────────▼───────────────────────────┐              │
│  │           commands                       │              │
│  │  status / session / calibrate /         │              │
│  │  plans / check / export / init / doctor │              │
│  └──────────────────────────────────────────┘              │
└──────────────────────────────────────────────────────────────┘
```

### 3.1 Data Sources

| Source | Pipeline | Depth | Source Tag |
|---|---|---|---|
| **Codex Plus** | `codex app-server --stdio` → `account/rateLimits/read`（自动） | 5h% + 周% + credit 余额 | `official_api` |
| **Codex 会话** | ccusage `codex` 汇总 + 自写 JSONL turn reader（抄开源参考） | turn 级 token+tools | |
|| **OpenCode** | 官网控制台 cookie scraping → `dashboard_scraping` | session 汇总 + 5h/周/月 额度% |
| **Claude Code** | ccusage `claude` → session 汇总 | session 级 | n/a（绑定 GLM）|
| **GLM Code Plan** | `GET open.bigmodel.cn/api/monitor/usage/quota/limit`（自动） | 5h% + 周% + 套餐 | `official_api` |
| **Kimi** | API 已确认；v1 手填壳，v1.x 接自动 | 余额+limit | `user` → `official_api` |
| **DeepSeek** | `/user/balance` 有；分模型用量无 Bearer | 余额 | `official_api`（余额） |
| **其他中转** | 手填 | 剩余% + 重置 | `user` |

### 3.2 Dual-track model

```
═══ 影子价（非实扣，仅估算） ═══
  当日 token: 450,000  |  $12.50 USD  |  ¥87.50 CNY  (@7.00)

═══ 订阅额度 ═══
  Codex Plus     5h: 78% 剩余 (重置 3h22m)  周: 91%
  GLM Code Plan  5h: 42% 剩余 (重置 2h15m)  周: 68%
  OpenCode Go    手动: 60% (重置 7/25)
```

视觉强隔离，中间加分隔线 + 大字标签。

### 3.3 Source→Plan binding

`~/.ccguard/config.yaml`:

```yaml
bindings:
  - source: "claude-code"
    plan: "glm-code-plan"
    note: "Claude Code via GLM Code Plan"

  - source: "codex"
    plan: "codex-plus"
```

绑定后：Claude 轨只显示会话统计（次数/token），无声影价行。GLM 轨在 API 自动读取之外无额外计入。

### 3.4 Cross-platform paths

```typescript
const DEFAULTS: Record<string, string[]> = {
  codex:    [path.join(os.homedir(), '.codex')],
  opencode: [path.join(os.homedir(), '.local', 'share', 'opencode')],
  claude:   [path.join(os.homedir(), '.config', 'claude', 'projects'),
             path.join(os.homedir(), '.claude')],
  // Windows 兼容层自动通过 os.homedir() 处理
};
```

用户可在 `~/.ccguard/config.yaml` 覆写。

---

## 4. Commands

```
ccguard init                 # 引导创建 ~/.ccguard/ 配置
ccguard status               # 总览：所有订阅 + 双轨（强隔离）
ccguard status --plan <name> # 单订阅详情
ccguard calibrate <plan>     # 手填剩余% / 重置时间 *
ccguard session <id>         # 单次会话 turn 级解剖（Codex）
ccguard sessions             # 列出最近会话
ccguard check                # 检查告警条件，超标→stderr+exit 1 **
ccguard plans                # 列出所有订阅档案
ccguard plan add ...         # 添加订阅档案
ccguard plan rm <name>       # 删除
ccguard plan bind ...        # 绑定 source → plan
ccguard rates                # 查看当前汇率
ccguard rates set <num>      # 手动覆盖汇率
ccguard export               # 输出 HTML（status + session 解剖）
ccguard export --json        # 输出 JSON
ccguard doctor               # 诊断：管道状态、路径、API 连通
```

\* 仅 OpenCode Go / 中转等无 API 的 plan 需手填；Codex/GLM 自动读
\** v1 仅用户主动跑；不挂 hook/cron/watch

---

## 5. Plan Schema (YAML)

用户档案 `~/.ccguard/plans/` + 默认规则表 `data/providers.yaml`

```yaml
# plans/codex-plus.yaml
name: "Codex Plus"
provider: "openai"
plan_type: "subscription"
plan_tier: "plus"
source: "official_api"          # ← 已改：不再手填
api:
  method: "codex-app-server"
  rpc: "account/rateLimits/read"
pricing:
  currency: "USD"
  monthly_fee: 20
  local_currency: "CNY"
last_updated: "2026-07-24"
```

```yaml
# plans/glm-code-plan.yaml
name: "GLM Code Plan"
provider: "zhipu"
plan_type: "code_plan"
plan_tier: "pro"
source: "official_api"
api:
  endpoint: "https://open.bigmodel.cn/api/monitor/usage/quota/limit"
  auth: "header Authorization: ***"
pricing:
  currency: "CNY"
  monthly_fee: 29
  local_currency: "CNY"
last_updated: "2026-07-24"
```

```yaml
# plans/opencode-go.yaml
name: "OpenCode Go"
provider: "opencode"
plan_type: "subscription"
source: "user"                  # 无公开 API
pricing:
  currency: "USD"
  monthly_fee: 10               # 用户填
  local_currency: "CNY"
notes: "额度无 API；手动输入剩余% + 重置时间"
last_updated: "2026-07-24"
```

---

## 6. Session Anatomy (turn-level)

### Data source

Codex `~/.codex/sessions/*.jsonl`。Turn reader 参考 [ccusage codex data-loader](https://github.com/ryoppippi/ccusage) 和 [codex-usage-tracker](https://github.com/SuvenSeo/codex-usage-tracker)。

### Schema

```typescript
interface TurnEntry {
  timestamp: Date;
  role: "user" | "assistant" | "tool";
  model?: string;
  tokens: {
    input: number;
    output: number;
    cache_read?: number;
    cache_write?: number;
    reasoning?: number;
  };
  tool_calls?: Array<{ name: string; count: number }>;  // 名字+次数
  cost_usd?: number;
  cost_cny?: number;
}
```

### v1 覆盖

- Codex: turn 级完整解剖  
- OpenCode: session 汇总（ccusage 聚合）  
- Claude Code: session 汇总（ccusage 聚合），绑定 GLM 后无独立影子价

---

## 7. Alert System

- **触发**: 订阅剩余% < 阈值（默认 20%）或日 token 超基线
- **输出**: stderr + 退出码 1
- **触发方式**: v1 仅 `ccguard check`（手动跑）
- **配置**: 阈值可配

---

## 8. Exchange Rate

- 每日自动拉取免费汇率 API
- 缓存本地，离线用上次
- 用户可覆盖：`ccguard rates set 7.25`
- 无缓存时默认显示 USD + 提示无汇率

---

## 9. Pricing Rules (data/providers.yaml)

```yaml
providers:
  openai:
    codex_plus:
      name: "Codex Plus"
      monthly_fee_usd: 20
      quota_api: "codex app-server --stdio → account/rateLimits/read"
      windows:
        - { type: "5h", limit_unit: "percent" }
        - { type: "weekly", limit_unit: "percent" }
        - { type: "credits", limit_unit: "USD_balance" }
      source: "official_api"
      verified: true

  zhipu:
    glm_coding_plan:
      name: "GLM Coding Plan"
      tiers: { lite: 9, pro: 29, max: 99 }
      quota_api: "https://open.bigmodel.cn/api/monitor/usage/quota/limit"
      windows:
        - { type: "5h_token", limit_unit: "percent", reset: "rolling_5h" }
        - { type: "weekly", limit_unit: "percent", reset: "monday_cn" }
      source: "official_api"
      verified: true

  moonshot:
    kimi_api:
      name: "Kimi API"
      balance_api: "https://api.moonshot.cn/v1/users/me/balance"
      source: "official_api"
      verified: true
      usage_breakdown_available: false

  deepseek:
    api:
      name: "DeepSeek API"
      balance_api: "https://api.deepseek.com/user/balance"
      source: "official_api"
      verified: true
      usage_breakdown_available: false    # bearer 被拒

  opencode:
    go:
      name: "OpenCode Go"
      source: "dashboard_scraping"
      verified: true
      notes: "控制台 workspace 页面 cookie scraping；需 auth cookie + workspaceId；页面结构变更可能失效"
```

---

## 10. Known Unknowns (updated)

| # | 项目 | 状态 |
|---|---|---|
| 1 | OpenCode Go 额度端点 | 采用控制台 cookie scraping；需 workspaceId + auth cookie；页面变更会失效 |
| 10 | OpenCode Go cookie 过期 | 被重定向到 `auth.opencode.ai` 时提示用户重新复制 cookie |
| 3 | Kimi Coding Plan API | 端点已确认，v1 手填壳，v1.x 接自动 |
| 4 | GLM monitor API 稳定性 | 已验证（多项目），格式可能变 |
| 5 | OpenCode v1.14+ SQLite 格式 | ccusage 未适配；v1.5 自读或等上游 |
| ~~6~~ | 已解：Codex 实时额度 | `codex app-server --stdio` → `account/rateLimits/read` |
| 7 | 国产 Code Plan 窗口变更无通知渠道 | 靠社区 PR |
| 8 | Claude Code 走中转（GLM）与 GLM 额度去重 | 由 `config.yaml` 绑定解决 |
| 9 | Hermes 会话管道 | v1.1 |

---

## 11. Roadmap

### Phase 1: Core CLI (4 weeks)

- [ ] `ccguard init` + 配置
- [ ] Plans: Codex / OpenCode / Claude Code 三家档案
- [ ] Collector: Codex（`app-server --stdio` → `account/rateLimits/read`）
- [ ] Collector: GLM monitor API
- [ ] Collector: ccusage JSON 管道（Codex + OpenCode + Claude 聚合）
- [ ] Turn reader: Codex JSONL（抄开源参考）
- [ ] `ccguard status` — 双轨强隔离视图
- [ ] `ccguard calibrate` — OpenCode Go / 中转 fallback 手填（cookie 失效时）
- [ ] `ccguard plan bind` — Claude→GLM 绑定
- [ ] Exchange rate: auto-fetch + cache + manual
- [ ] `ccguard session <id>` — turn 级解剖
- [ ] `ccguard check` — 告警
- [ ] `ccguard export` — HTML（status + session）
- [ ] `ccguard doctor`

### Phase 1.5: Hardening (2 weeks)

- [ ] OpenCode v1.14+ SQLite 直读
- [ ] Kimi Coding Plan API collector
- [ ] Anomaly detection（同文件死循环）
- [ ] macOS 路径兼容验证

### Phase 2: Distribution (TBD)

- [ ] npm publish
- [ ] CI: Windows + macOS + Linux
- [ ] Hermes 管道 (state.db)
- [ ] 文档 / landing page

### Phase 3: Monetization (TBD)

- [ ] Pro: 历史趋势 / 多机聚合 / CSV 导出
- [ ] 定价: $9/mo 或 $49 一次性

---

## 12. Tech Stack

| 层 | 选择 |
|---|---|
| Runtime | Node.js ≥ 22 |
| Language | TypeScript |
| Package | npm (`ccguard`) |
| 聚合管道 | ccusage (npx ccusage --json) |
| Codex 额度 | `codex app-server --stdio` 子进程 JSON-RPC |
| GLM API | `GET open.bigmodel.cn/api/monitor/usage/quota/limit` |
| 汇率 | `exchangerate-api` free tier |
| 本地存储 | **`sql.js`**（WASM SQLite，零原生依赖） |
| CLI 框架 | `commander` |
| Tests | `vitest` |
| Lint/Format | Biome |

---

## 13. Project Structure

```
ccguard/
├── bin/
│   └── ccguard
├── src/
│   ├── index.ts              # CLI 入口
│   ├── commands/
│   │   ├── status.ts         # 总览 + 双轨视图
│   │   ├── session.ts        # turn 级解剖
│   │   ├── calibrate.ts      # 手填校准
│   │   ├── check.ts          # 告警
│   │   ├── init.ts
│   │   ├── plans.ts          # plans + bind + rates 合并
│   │   ├── export.ts
│   │   └── doctor.ts
│   ├── collectors/
│   │   ├── ccusage.ts        # npx ccusage --json 包装
│   │   ├── codex-rpc.ts      # codex app-server --stdio JSON-RPC
│   │   ├── codex-turns.ts    # JSONL turn reader
│   │   ├── glm-api.ts        # GLM monitor API
│   │   └── index.ts
│   ├── engine/
│   │   ├── aggregator.ts     # 双轨 + 绑定
│   │   ├── rates.ts          # 汇率
│   │   └── alerts.ts
│   ├── store/
│   │   ├── db.ts             # sql.js 操作
│   │   └── schema.ts
│   ├── config/
│   │   ├── loader.ts         # config.yaml + plans/*.yaml
│   │   └── bindings.ts       # source→plan 绑定
│   └── utils/
│       ├── format.ts
│       └── path.ts           # 跨平台路径
├── data/
│   └── providers.yaml        # 官方定价表
├── templates/
│   └── plan.example.yaml
├── tests/
├── package.json
├── tsconfig.json
├── README.md
└── LICENSE (MIT)
```

---

## 14. Risk Register

| Risk | Impact | Mitigation |
|---|---|---|
| ccusage 格式漂移 | 管道断裂 | 锁 JSON 输出；doctor 检测 |
| GLM monitor API 变更 | 自动额度断 | 回退手填；status 标「API 不可用」 |
| OpenCode SQLite 格式 | 无数据 | v1 用 ccusage 聚合；v1.5 直读 |
| `codex app-server` 不可用 | 无 Codex 额度 | 兜底 doc 已说明 |
| 密码/API key 泄露 | 事故 | 全存本地；支持 env var |
| 竞品新增同样能力 | 差异丢失 | 国产计划+CNY+turn 解剖组合护城河 |
| sql.js WASM 内存限制 | 本地大数据量性能 | 日/周级数据，不超；可后切 better-sqlite3 |

---

*Document v1.1 — 2026-07-24. ccguard grilling sessions 1 & 2.*
*Next: `/plan` mode to break into implementation tasks.*
