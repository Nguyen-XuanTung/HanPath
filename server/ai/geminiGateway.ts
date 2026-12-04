import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DATA_ROOT = path.join(process.cwd(), ".data");
const SECRETS_FILE = path.join(DATA_ROOT, "ai-secrets.json");
const USAGE_FILE = path.join(DATA_ROOT, "ai-usage.json");
const CACHE_DIR = path.join(DATA_ROOT, "ai-cache");

export interface ServerAiConfigState {
  configured: boolean;
  model: string;
  costConsent: boolean;
  dailyRequestLimit: number;
  monthlyUsdCap: number;
  usedToday: number;
  estimatedUsdThisMonth: number;
}

interface StoredSecret {
  apiKey: string;
  model: string;
  costConsent: boolean;
  dailyRequestLimit: number;
  monthlyUsdCap: number;
}

interface UsageState {
  dateKey: string;
  monthKey: string;
  requestsToday: number;
  estimatedUsdThisMonth: number;
}

function ensureDataDirs(): void {
  fs.mkdirSync(DATA_ROOT, { recursive: true });
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

function readSecret(): StoredSecret {
  if (!fs.existsSync(SECRETS_FILE)) {
    return {
      apiKey: "",
      model: "gemini-2.5-flash",
      costConsent: false,
      dailyRequestLimit: 60,
      monthlyUsdCap: 5
    };
  }
  return JSON.parse(fs.readFileSync(SECRETS_FILE, "utf8")) as StoredSecret;
}

function writeSecret(next: StoredSecret): void {
  ensureDataDirs();
  fs.writeFileSync(SECRETS_FILE, JSON.stringify(next, null, 2), {
    encoding: "utf8",
    mode: 0o600
  });
}

function readUsage(): UsageState {
  const now = new Date();
  const dateKey = now.toISOString().slice(0, 10);
  const monthKey = now.toISOString().slice(0, 7);
  if (!fs.existsSync(USAGE_FILE)) {
    return { dateKey, monthKey, requestsToday: 0, estimatedUsdThisMonth: 0 };
  }
  const u = JSON.parse(fs.readFileSync(USAGE_FILE, "utf8")) as UsageState;
  return {
    dateKey,
    monthKey,
    requestsToday: u.dateKey === dateKey ? u.requestsToday : 0,
    estimatedUsdThisMonth: u.monthKey === monthKey ? u.estimatedUsdThisMonth : 0
  };
}

function writeUsage(u: UsageState): void {
  ensureDataDirs();
  fs.writeFileSync(USAGE_FILE, JSON.stringify(u, null, 2), "utf8");
}

export function getPublicAiConfig(): ServerAiConfigState {
  const sec = readSecret();
  const usage = readUsage();
  return {
    configured: Boolean(sec.apiKey && sec.apiKey.trim().length > 10),
    model: sec.model,
    costConsent: sec.costConsent,
    dailyRequestLimit: sec.dailyRequestLimit,
    monthlyUsdCap: sec.monthlyUsdCap,
    usedToday: usage.requestsToday,
    estimatedUsdThisMonth: Number(usage.estimatedUsdThisMonth.toFixed(4))
  };
}

export function updateAiConfig(input: {
  apiKey?: string;
  clearApiKey?: boolean;
  model?: string;
  costConsent?: boolean;
  dailyRequestLimit?: number;
  monthlyUsdCap?: number;
}): ServerAiConfigState {
  const current = readSecret();
  const next: StoredSecret = {
    apiKey: input.clearApiKey
      ? ""
      : input.apiKey && input.apiKey.trim().length > 0
      ? input.apiKey.trim()
      : current.apiKey,
    model: input.model?.trim() || current.model,
    costConsent: input.costConsent ?? current.costConsent,
    dailyRequestLimit: Math.max(1, Math.min(500, input.dailyRequestLimit ?? current.dailyRequestLimit)),
    monthlyUsdCap: Math.max(0.5, Math.min(100, input.monthlyUsdCap ?? current.monthlyUsdCap))
  };
  writeSecret(next);
  return getPublicAiConfig();
}

const requestTimestamps: number[] = [];

export function checkRateLimit(limitPerMin = 15): boolean {
  const now = Date.now();
  while (requestTimestamps.length > 0 && (requestTimestamps[0] ?? 0) < now - 60_000) {
    requestTimestamps.shift();
  }
  if (requestTimestamps.length >= limitPerMin) {
    return false;
  }
  requestTimestamps.push(now);
  return true;
}

export async function callGeminiServerSide(params: {
  prompt: string;
  systemInstruction: string;
}): Promise<{ text: string; cached: boolean; estimatedCostUsd: number }> {
  const sec = readSecret();
  if (!sec.apiKey) {
    throw new Error("Chưa cấu hình Gemini API key trên máy chủ cục bộ.");
  }
  if (!sec.costConsent) {
    throw new Error("Chưa xác nhận đồng ý chi phí gọi Gemini API trong Cài đặt.");
  }

  ensureDataDirs();
  const cacheKey = crypto
    .createHash("sha256")
    .update(`${sec.model}::${params.systemInstruction}::${params.prompt}`)
    .digest("hex");
  const cachePath = path.join(CACHE_DIR, `${cacheKey}.json`);
  if (fs.existsSync(cachePath)) {
    const cached = JSON.parse(fs.readFileSync(cachePath, "utf8")) as { text: string };
    return { text: cached.text, cached: true, estimatedCostUsd: 0 };
  }

  if (!checkRateLimit(15)) {
    throw new Error("Vượt giới hạn tần suất (tối đa 15 lượt/phút). Vui lòng đợi vài giây.");
  }

  const usage = readUsage();
  if (usage.requestsToday >= sec.dailyRequestLimit) {
    throw new Error(`Đã chạm trần ${sec.dailyRequestLimit} lượt gọi API trong ngày.`);
  }
  if (usage.estimatedUsdThisMonth >= sec.monthlyUsdCap) {
    throw new Error(`Đã chạm trần chi phí tháng ($${sec.monthlyUsdCap}).`);
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    sec.model
  )}:generateContent`;

  let lastErr: Error | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25_000);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": sec.apiKey
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: params.systemInstruction }] },
          contents: [{ role: "user", parts: [{ text: params.prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 1200
          }
        })
      });
      clearTimeout(timer);

      if (!res.ok) {
        const bodyTxt = await res.text();
        if (res.status >= 500 && attempt === 0) {
          lastErr = new Error(`Gemini HTTP ${res.status}`);
          continue;
        }
        throw new Error(`Gemini API lỗi (${res.status}): ${bodyTxt.slice(0, 180)}`);
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
      };
      const text =
        data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      if (!text.trim()) {
        throw new Error("Gemini API trả về nội dung trống.");
      }

      const inTokens = data.usageMetadata?.promptTokenCount ?? 500;
      const outTokens = data.usageMetadata?.candidatesTokenCount ?? 400;
      const estCost = (inTokens * 0.15 + outTokens * 0.6) / 1_000_000;

      usage.requestsToday += 1;
      usage.estimatedUsdThisMonth += estCost;
      writeUsage(usage);
      fs.writeFileSync(cachePath, JSON.stringify({ text, createdAt: new Date().toISOString() }), "utf8");

      return { text, cached: false, estimatedCostUsd: estCost };
    } catch (err) {
      clearTimeout(timer);
      lastErr = err instanceof Error ? err : new Error(String(err));
      if (attempt === 1) throw lastErr;
    }
  }

  throw lastErr ?? new Error("Không gọi được Gemini API.");
}
