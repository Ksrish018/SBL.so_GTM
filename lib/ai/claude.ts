import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

/**
 * Claude provider. Structured outputs via messages.parse + Zod (validated by the SDK); the SDK handles retries
 * (maxRetries 2) and timeouts. Opus calls opt into server-side refusal fallbacks ("default" routing).
 */
export const hasClaude = () => !!process.env.ANTHROPIC_API_KEY;
export const CLAUDE_WRITE = () => process.env.CLAUDE_MODEL_WRITE || "claude-opus-5-5";
export const CLAUDE_FAST = () => process.env.CLAUDE_MODEL_FAST || "claude-haiku-5-5";

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 2 }));

/** Models that accept server-side `fallbacks` (Haiku has no server-side fallback). */
const supportsFallbacks = (model: string) => /^claude-(opus-5|fable-5|sonnet-5-5)/.test(model);

export async function claudeJSON<T>(opts: {
  model: string; system: string; prompt: string; schema: z.ZodType<T>; label: string; timeoutMs?: number;
  effort?: "low" | "medium" | "high";
}): Promise<T | null> {
  if (!hasClaude()) return null;
  const t0 = Date.now();
  let repair = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const common = {
        model: opts.model,
        max_tokens: 16000,
        system: opts.system,
        messages: [{ role: "user" as const, content: opts.prompt + repair }],
      };
      const reqOpts = { timeout: opts.timeoutMs ?? 60000 };
      let parsed: T | null = null;
      let stop: string | null = null;
      let usage: { input_tokens: number; output_tokens: number } | undefined;
      if (supportsFallbacks(opts.model)) {
        const r = await anthropic().beta.messages.parse({
          ...common,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          output_config: { format: betaZodOutputFormat(opts.schema as z.ZodType), effort: opts.effort ?? "medium" },
        } as never, reqOpts) as unknown as { parsed_output: T | null; stop_reason: string | null; usage: { input_tokens: number; output_tokens: number } };
        parsed = r.parsed_output; stop = r.stop_reason; usage = r.usage;
      } else {
        const r = await anthropic().messages.parse({
          ...common,
          output_config: { format: zodOutputFormat(opts.schema as z.ZodType), effort: opts.effort ?? "low" },
        } as never, reqOpts) as unknown as { parsed_output: T | null; stop_reason: string | null; usage: { input_tokens: number; output_tokens: number } };
        parsed = r.parsed_output; stop = r.stop_reason; usage = r.usage;
      }
      console.log(`[claude] ${opts.label} ${stop} (${opts.model}) ${Date.now() - t0}ms in=${usage?.input_tokens} out=${usage?.output_tokens}`);
      if (stop === "refusal") return null; // whole fallback chain declined
      if (parsed) return parsed;
      repair = "\n\nYour previous answer did not match the required JSON schema. Return valid JSON only.";
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) { console.warn(`[claude] ${opts.label}: invalid API key`); return null; }
      if (e instanceof Anthropic.BadRequestError) { console.warn(`[claude] ${opts.label}: bad request`, e.message.slice(0, 300)); return null; }
      if (e instanceof Anthropic.RateLimitError) { console.warn(`[claude] ${opts.label}: rate limited`); return null; }
      if (e instanceof Anthropic.APIError) { console.warn(`[claude] ${opts.label}: API error ${e.status}`, e.message.slice(0, 200)); return null; }
      console.warn(`[claude] ${opts.label} failed:`, (e as Error).message?.slice(0, 200));
      return null;
    }
  }
  return null;
}
