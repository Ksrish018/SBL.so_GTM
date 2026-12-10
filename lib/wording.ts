import type { Campaign } from "./types";
import { callJSON, MODEL_FAST } from "./ai/gemini";
import { WordCardsSchema } from "./ai/schemas";
import { wordCardsPrompt, SYSTEM_GUARD } from "./ai/prompts";
import { numbersIn } from "./engine/text";
import { CHANNELS, ROLE_LABEL } from "./engine/channels";

/** Template summary from metrics (facts come from code). */
export function templateSummary(c: Campaign): string {
  const m = c.metrics ?? [];
  if (!m.length) return "";
  const rows = m.map((x) => ({ x, ch: c.chapters.find((y) => y.id === x.chapterId)! })).sort((a, b) => b.x.engagementRate - a.x.engagementRate);
  const best = rows[0]; const spec = CHANNELS[best.ch.channel];
  const leads = m.reduce((s, x) => s + x.leads, 0);
  const byCh = new Map<string, { leads: number; reach: number }>();
  rows.forEach(({ x, ch }) => { const v = byCh.get(ch.channel) ?? { leads: 0, reach: 0 }; v.leads += x.leads; v.reach += x.reach; byCh.set(ch.channel, v); });
  const top = [...byCh.entries()].sort((a, b) => b[1].leads - a[1].leads)[0];
  const zero = [...byCh.entries()].find(([, v]) => v.leads === 0 && v.reach > 2000);
  return `${spec.display} Ch ${best.ch.n} (${ROLE_LABEL[best.ch.role]}) is the standout at ${(best.x.engagementRate * 100).toFixed(1)}% engagement, ${(best.x.engagementRate / spec.benchmarkEngagementRate).toFixed(1)}× its benchmark. `
    + `${CHANNELS[top[0] as keyof typeof CHANNELS].display} brings the most leads (${top[1].leads} of ${leads}).`
    + (zero ? ` ${CHANNELS[zero[0] as keyof typeof CHANNELS].display} reached ${zero[1].reach.toLocaleString()} people but brought no leads, so keep it for awareness.` : "");
}

/** Gemini may only reword: any new number not present in the facts rejects the rewording (falls back to the template). */
export async function wordResults(c: Campaign): Promise<void> {
  const summary = templateSummary(c);
  c.plainWords = summary;
  const recs = c.recommendations ?? [];
  if (!recs.length) return;
  const facts = `SUMMARY FACTS: ${summary}\n\nCARDS:\n${recs.map((r) => `id=${r.id} | ${r.cardType} | title: ${r.title} | reason: ${r.reason} | metric: ${r.metric}`).join("\n")}`;
  const allowed = new Set(numbersIn(facts));
  const ok = (s: string) => numbersIn(s).every((n) => allowed.has(n));
  const out = await callJSON({ model: MODEL_FAST(), system: SYSTEM_GUARD, prompt: wordCardsPrompt(facts), schema: WordCardsSchema, label: "word_card", timeoutMs: 15000 });
  if (!out) return;
  if (ok(out.summary)) c.plainWords = out.summary;
  for (const card of out.cards) {
    const r = recs.find((x) => x.id === card.id);
    if (r && ok(card.title) && ok(card.reason)) { r.title = card.title; r.reason = card.reason; }
  }
}
