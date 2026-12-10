import type { Campaign, ChannelId, Metric } from "../types";
import { CHANNELS } from "./channels";
import { pastRating } from "./spread";

/**
 * Learning loop (PRD §7.10): no model retraining. Results become "past" ratings that feed the Past factor in
 * both the channel score (Spread) and the post score (Sharpen). Keys: "<channel>" and "<channel>|<angleType>".
 */
export type PastMap = Record<string, { n: number; observed: number }>;

/** Engagement vs benchmark → 1–5 rating. */
export function observedRating(ratio: number) {
  return ratio >= 1.5 ? 5 : ratio >= 1 ? 4 : ratio >= 0.6 ? 3 : ratio >= 0.4 ? 2 : 1;
}

export function computePast(c: Campaign, metrics: Metric[]): PastMap {
  const acc: Record<string, { n: number; sum: number }> = {};
  for (const m of metrics) {
    const ch = c.chapters.find((x) => x.id === m.chapterId);
    if (!ch) continue;
    const angle = c.extract.angles.find((a) => a.id === ch.angleId)?.type ?? "other";
    const r = observedRating(m.engagementRate / CHANNELS[ch.channel].benchmarkEngagementRate);
    for (const k of [ch.channel, `${ch.channel}|${angle}`]) { acc[k] ??= { n: 0, sum: 0 }; acc[k].n++; acc[k].sum += r; }
  }
  return Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, { n: v.n, observed: v.sum / v.n }]));
}

/** Past rating for a post: angle × channel history if any, else channel history, else cold start 3. */
export function pastForPost(past: PastMap | undefined, channel: ChannelId, angleType?: string) {
  const p = (angleType && past?.[`${channel}|${angleType}`]) || past?.[channel];
  return p ? Math.round(pastRating(p.n, p.observed) * 100) / 100 : 3;
}

/**
 * Apply learning to an in-flight campaign: refresh each channel's Past factor + score (cadence and lanes stay as
 * planned; the next plan uses the new ranking) and re-score chapters that haven't been approved yet.
 */
export function applyLearning(c: Campaign, metrics: Metric[], rescore: (ch: Campaign["chapters"][number]) => Campaign["chapters"][number]) {
  c.pastResults = computePast(c, metrics);
  for (const p of c.channelPlans) {
    const h = c.pastResults[p.channel];
    if (!h) continue;
    const f = p.factors.find((x) => x.key === "past");
    if (f) { f.rating = Math.round(pastRating(h.n, h.observed) * 100) / 100; f.reason = `${h.n} measured post${h.n > 1 ? "s" : ""}, avg ${h.observed.toFixed(1)}/5 (blended with prior 3)`; }
    p.score = Math.round((p.factors.reduce((s, x) => s + x.rating * x.weight, 0) / 100) * 100) / 100;
  }
  c.chapters = c.chapters.map((ch) => (ch.approvedAt ? ch : rescore(ch)));
}
