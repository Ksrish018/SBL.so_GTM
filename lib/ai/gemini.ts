import { GoogleGenAI } from "@google/genai";
import type { z } from "zod";
import { jsonSchema } from "./schemas";

export const hasKey = () => !!process.env.GEMINI_API_KEY;
export const MODEL_WRITE = () => process.env.GEMINI_MODEL_WRITE || "gemini-flash-latest";
export const MODEL_FAST = () => process.env.GEMINI_MODEL_FAST || "gemini-flash-lite-latest";

let client: GoogleGenAI | null = null;
const ai = () => (client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!, apiVersion: "v1beta" }));

export const usage = { calls: 0, inTokens: 0, outTokens: 0 };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`timeout ${ms}ms`)), ms))]);
}

/**
 * JSON-schema structured output + Zod validation. Retries 1-2-4 s (max 3). On validation failure, one repair retry.
 * Returns null on any failure so callers fall back to fixtures/templates.
 */
export async function callJSON<T>(opts: { model: string; system: string; prompt: string; schema: z.ZodType<T>; timeoutMs?: number; label: string }): Promise<T | null> {
  if (!hasKey()) return null;
  const delays = [1000, 2000, 4000];
  let repairNote = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await withTimeout(ai().models.generateContent({
        model: opts.model,
        contents: opts.prompt + repairNote,
        config: { systemInstruction: opts.system, responseMimeType: "application/json", responseJsonSchema: jsonSchema(opts.schema), temperature: 0.7,
          // Thinking budget 0 cuts latency ~3× (20 s → 7 s per call); raise GEMINI_THINKING_BUDGET for more careful drafts.
          // Lite models reject budget 0 and already think little, so they keep their default.
          ...(/lite/.test(opts.model) ? {} : { thinkingConfig: { thinkingBudget: Number(process.env.GEMINI_THINKING_BUDGET ?? 0) } }) },
      }), opts.timeoutMs ?? 30000);
      usage.calls++; usage.inTokens += res.usageMetadata?.promptTokenCount ?? 0; usage.outTokens += res.usageMetadata?.candidatesTokenCount ?? 0;
      console.log(`[gemini] ${opts.label} ok (${opts.model}) in=${res.usageMetadata?.promptTokenCount} out=${res.usageMetadata?.candidatesTokenCount}`);
      const parsed = opts.schema.safeParse(JSON.parse(res.text ?? "{}"));
      if (parsed.success) return parsed.data;
      if (repairNote) return null;
      repairNote = `\n\nYour previous answer failed validation: ${parsed.error.message.slice(0, 400)}. Return valid JSON matching the schema exactly.`;
    } catch (e) {
      console.warn(`[gemini] ${opts.label} attempt ${attempt + 1} failed:`, (e as Error).message?.slice(0, 200));
      if (/"code":\s*(400|401|403|404)/.test((e as Error).message ?? "")) return null;
      if (attempt < 2) await sleep(delays[attempt]);
    }
  }
  return null;
}
