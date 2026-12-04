import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { z } from "zod";
import {
  callGeminiServerSide,
  getPublicAiConfig,
  updateAiConfig
} from "./ai/geminiGateway.ts";

export const app = new Hono();

app.get("/api/health", (c) =>
  c.json({ ok: true, service: "hanpath-local-server", timestamp: new Date().toISOString() })
);

app.get("/api/ai/config", (c) => c.json(getPublicAiConfig()));

const ConfigUpdateSchema = z.object({
  apiKey: z.string().optional(),
  clearApiKey: z.boolean().optional(),
  model: z.string().optional(),
  costConsent: z.boolean().optional(),
  dailyRequestLimit: z.number().int().positive().optional(),
  monthlyUsdCap: z.number().positive().optional()
});

app.post("/api/ai/config", async (c) => {
  const body = await c.req.json();
  const parsed = ConfigUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu cấu hình không hợp lệ." }, 400);
  }
  const updated = updateAiConfig(parsed.data);
  return c.json(updated);
});

const TutorRequestSchema = z.object({
  prompt: z.string().min(1).max(12000),
  systemInstruction: z.string().min(1).max(4000)
});

app.post("/api/ai/tutor", async (c) => {
  const body = await c.req.json();
  const parsed = TutorRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Yêu cầu AI Tutor không hợp lệ." }, 400);
  }
  try {
    const result = await callGeminiServerSide(parsed.data);
    return c.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi máy chủ AI.";
    return c.json({ error: message }, 400);
  }
});

const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith("server\\index.ts") || process.argv[1].endsWith("server/index.ts"));

if (isDirectRun) {
  const port = Number(process.env.HANPATH_PORT ?? 8787);
  serve({ fetch: app.fetch, port, hostname: "127.0.0.1" }, () => {
    console.log(`[hanpath-server] Đang chạy tại http://127.0.0.1:${port}`);
  });
}
