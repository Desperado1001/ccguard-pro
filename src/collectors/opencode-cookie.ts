import type { Collector, PlanStatus } from "./types.js";

// ponytail: dashboard scraping until OpenCode ships an official Go usage API.
// See docs/adr/0002-opencode-go-scraping.md for rationale and failure modes.

export interface OpenCodeCookieConfig {
  workspaceId: string;
  authCookie: string;
  locale?: string;
}

interface OpenCodeWindow {
  type: "rolling" | "weekly" | "monthly";
  usagePercent: number;
  resetInSec?: number;
  status?: string;
  resetText?: string;
}

export const opencodeCookieCollector: Collector = {
  name: "opencode-cookie",
  async fetchStatus(plan): Promise<PlanStatus | null> {
    const cfg = plan.api as OpenCodeCookieConfig | undefined;
    if (!cfg?.workspaceId || !cfg?.authCookie) {
      return null;
    }

    const url = `https://opencode.ai/workspace/${encodeURIComponent(cfg.workspaceId)}`;
    const headers = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      Accept: "text/html",
    };
    const cookie = `auth=${encodeURIComponent(cfg.authCookie)}; oc_locale=${encodeURIComponent(cfg.locale ?? "zh")}`;

    try {
      const res = await fetch(url, { headers, credentials: "omit" });
      if (!res.ok) {
        return null;
      }
      const html = await res.text();
      if (isLoginPage(html, res)) {
        throw new Error("OpenCode auth cookie expired");
      }
      if (isNoSubscriptionPage(html)) {
        return null;
      }
      const windows = parseUsage(html);
      if (windows.length === 0) {
        return null;
      }
      return {
        planId: plan.id as string ?? "opencode-go",
        windows: windows.map((w) => ({
          type: w.type,
          remainingPercent: 100 - w.usagePercent,
          resetTime: w.resetInSec ? new Date(Date.now() + w.resetInSec * 1000) : undefined,
          limit: undefined,
        })),
      };
    } catch {
      return null;
    }
  },
};

function isLoginPage(html: string, res: Response): boolean {
  const url = res.url;
  if (url.includes("auth.opencode.ai")) return true;
  if (url.includes("opencode.ai/auth")) return true;
  return html.includes("OpenAuth");
}

function isNoSubscriptionPage(html: string): boolean {
  return html.includes('data-slot="subscribe-button"') && /lite\s*:\s*null/.test(html);
}

const USAGE_KEYS: Record<string, "rolling" | "weekly" | "monthly"> = {
  rollingUsage: "rolling",
  weeklyUsage: "weekly",
  monthlyUsage: "monthly",
};

// Matches `: {` or `:$R[31] = {` — the inline hydration prefix used by OpenCode.
const USAGE_VALUE_RE = /\s*:\s*(?:\$R\[\d+\]\s*=\s*)?\{/;

function parseUsage(html: string): OpenCodeWindow[] {
  const byInline = parseInline(html);
  if (byInline.length === 3) return byInline;
  const byDom = parseDom(html);
  const merged = new Map<string, OpenCodeWindow>();
  for (const w of byDom) merged.set(w.type, w);
  for (const w of byInline) merged.set(w.type, w);
  return Array.from(merged.values());
}

function parseInline(html: string): OpenCodeWindow[] {
  const result: OpenCodeWindow[] = [];
  for (const [key, type] of Object.entries(USAGE_KEYS)) {
    const block = extractBlock(html, key);
    if (!block) continue;
    const usagePercent = parseIntField(block, "usagePercent");
    if (usagePercent === null) continue;
    result.push({
      type,
      usagePercent,
      resetInSec: parseIntField(block, "resetInSec") ?? undefined,
      status: parseStringField(block, "status") ?? undefined,
    });
  }
  return result;
}

function extractBlock(html: string, key: string): string | null {
  const re = new RegExp(`${escapeRegex(key)}${USAGE_VALUE_RE.source}`);
  const m = re.exec(html);
  if (!m) return null;
  let depth = 0;
  const start = m.index + m[0].length - 1;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (c === "{") depth++;
    else if (c === "}") depth--;
    if (depth === 0) return html.slice(start, i + 1);
  }
  return null;
}

function parseIntField(block: string, field: string): number | null {
  const m = new RegExp(`${escapeRegex(field)}\\s*:\\s*(-?\\d+)`).exec(block);
  return m ? Number(m[1]) : null;
}

function parseStringField(block: string, field: string): string | null {
  const m = new RegExp(`${escapeRegex(field)}\\s*:\\s*"([^"]*)"`).exec(block);
  return m ? m[1] : null;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const DOM_LABELS: Record<string, "rolling" | "weekly" | "monthly"> = {
  "\u6eda\u52a8\u7528\u91cf": "rolling",
  "\u6bcf\u5468\u7528\u91cf": "weekly",
  "\u6bcf\u6708\u7528\u91cf": "monthly",
};

function parseDom(html: string): OpenCodeWindow[] {
  const result: OpenCodeWindow[] = [];
  for (const [label, type] of Object.entries(DOM_LABELS)) {
    const idx = html.indexOf(label);
    if (idx === -1) continue;
    const segment = html.slice(idx, idx + 400);
    const m = /data-slot="usage-value">\s*(?:<!--[^>]*-->)?\s*(\d+)/.exec(segment);
    if (!m) continue;
    const rt = /data-slot="reset-time">\s*(.*?)\s*<\/span>/.exec(segment);
    result.push({
      type,
      usagePercent: Number(m[1]),
      resetText: rt ? cleanResetText(rt[1]) : undefined,
    });
  }
  return result;
}

function cleanResetText(raw: string): string {
  return raw.replace(/<!--[^>]*-->/g, "").replace(/\s+/g, " ").trim();
}
