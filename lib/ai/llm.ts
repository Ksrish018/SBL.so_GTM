import type { z } from "zod";
import { callJSON as geminiJSON, hasKey as hasGemini, MODEL_FAST as GEMINI_FAST, MODEL_WRITE as GEMINI_WRITE } from "./gemini";
import { claudeJSON, CLAUDE_FAST, CLAUDE_WRITE, hasClaude } from "./claude";

/**
 * Provider switch. Every AI call goes through here: role "write" (chapters, quick edits) or "fast"
 * (extraction, hook rubric, card wording). A plan remembers the provider it was built with.
 * If the chosen provider has no key, the other one is used; with neither, callers fall back to fixtures/templates.
 */
export type Provider = "claude" | "gemini";
export type Role = "write" | "fast";

export const providers = () => ({ claude: hasClaude(), gemini: hasGemini() });
export function defaultProvider(): Provider {
  const want = (process.env.LLM_PROVIDER as Provider) || "claude";
  const p = providers();
  return p[want] ? want : p.claude ? "claude" : "gemini";
}
export function resolveProvider(p?: string | null): Provider {
  const avail = providers();
  if ((p === "claude" || p === "gemini") && avail[p]) return p;
  return defaultProvider();
}
export const hasLLM = (p?: Provider) => (p ? providers()[p] : hasClaude() || hasGemini());

export function modelFor(role: Role, p: Provider) {
  if (p === "claude") return role === "write" ? CLAUDE_WRITE() : CLAUDE_FAST();
  return role === "write" ? GEMINI_WRITE() : GEMINI_FAST();
}

const LABELS: Record<string, string> = {
  "claude-opus-5-5": "Claude Opus 5.5", "claude-haiku-5-5": "Claude Haiku 5.5", "claude-sonnet-5-5": "Claude Sonnet 5.5",
  "gemini-flash-latest": "Gemini Flash", "gemini-flash-lite-latest": "Gemini Flash-Lite",
};
export const modelLabel = (m: string) => LABELS[m] ?? m;

export async function llmJSON<T>(opts: {
  provider?: Provider; role: Role; system: string; prompt: string; schema: z.ZodType<T>; label: string; timeoutMs?: number;
}): Promise<T | null> {
  const p = resolveProvider(opts.provider);
  if (!hasLLM(p)) return null;
  const model = modelFor(opts.role, p);
  if (p === "claude")
    return claudeJSON({ model, system: opts.system, prompt: opts.prompt, schema: opts.schema, label: opts.label, timeoutMs: opts.timeoutMs,
      effort: opts.role === "write" ? ((process.env.CLAUDE_EFFORT_WRITE as "low" | "medium" | "high") || "low") : "low" });
  return geminiJSON({ model, system: opts.system, prompt: opts.prompt, schema: opts.schema, label: opts.label, timeoutMs: opts.timeoutMs });
}
