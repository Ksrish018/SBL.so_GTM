import type { Candidate, Chapter, ChannelId, Claim, CtaOption, Factor, Goal, Hook, VoiceProfile } from "../types";
import { BANNED_OPENERS, CHANNELS, CTA_LADDER, GOAL_RUNG } from "./channels";
import { platformRule, xPosts } from "./checks";
import { clamp, hasEmoji, numbersIn, numberTraced, round2, sentences } from "./text";

export function hookCodeRating(ch: ChannelId, hook: string, voice: VoiceProfile): number {
  const spec = CHANNELS[ch];
  if (BANNED_OPENERS.some((b) => hook.toLowerCase().startsWith(b))) return 1;
  let r = 3;
  r += hook.length <= spec.firstLookLimit ? 1 : -1;
  if (/\d/.test(hook) || /\b(but|not|vs|instead|actually|myth|wrong|nobody|stop)\b/i.test(hook)) r += 1;
  if (voice.rules.some((x) => /no emoji/i.test(x)) && hasEmoji(hook)) r -= 1;
  return clamp(r);
}

export function hookRating(ch: ChannelId, h: Hook, voice: VoiceProfile): { rating: number; reason: string } {
  const code = hookCodeRating(ch, h.text, voice);
  if (!h.ratings) return { rating: code, reason: `code features ${code}/5 (within first look, number or contrast)` };
  const rub = (h.ratings.specificity + h.ratings.curiosity + h.ratings.clarity) / 3;
  return { rating: clamp(Math.round(0.5 * code + 0.5 * rub)), reason: `code ${code} + rubric ${round2(rub)} (specificity, curiosity, clarity)` };
}

export function formatRating(c: Pick<Chapter, "channel" | "body" | "slides" | "subject">): { rating: number; reason: string } {
  const spec = CHANNELS[c.channel];
  if (c.channel === "x") {
    const p = xPosts(c.body); const over = p.some((x) => x.length > 280);
    if (over) return { rating: 2, reason: "a post is over 280 chars" };
    return p.length >= 3 ? { rating: 5, reason: `thread of ${p.length + 1} posts` } : { rating: 4, reason: "short thread" };
  }
  if (c.channel === "instagram") return (c.slides?.length ?? 0) >= 3 ? { rating: 5, reason: `${c.slides!.length}-slide carousel` } : { rating: 3, reason: "needs slide texts" };
  if (c.channel === "newsletter") return (c.subject?.length ?? 99) <= 60 ? { rating: 5, reason: "subject within 60 chars" } : { rating: 3, reason: "subject too long" };
  if (c.body.length > spec.limit) return { rating: 2, reason: "over length limit" };
  return { rating: 5, reason: `native ${spec.nativeFormat.toLowerCase()}, within limits` };
}

export function ctaRating(ch: ChannelId, cta: CtaOption, goal: Goal): { rating: number; reason: string } {
  if (!CHANNELS[ch].allowedCtas.includes(cta.rung)) return { rating: 1, reason: `${cta.rung} not allowed here` };
  const diff = Math.abs(CTA_LADDER[cta.rung] - GOAL_RUNG[goal]);
  return { rating: clamp(Math.round(5 - 0.5 * diff), 2, 5), reason: diff === 0 ? `right rung for ${goal}` : `${diff} rung(s) from the ${goal} target` };
}

export function proofRating(body: string, claimIdsUsed: string[], claims: Claim[]): { rating: number; reason: string } {
  const used = claims.filter((c) => claimIdsUsed.includes(c.id));
  const factual = sentences(body).filter((s) => numbersIn(s).length > 0);
  if (!factual.length) return { rating: used.length ? 4 : 3, reason: used.length ? "no numbers; claims referenced" : "no factual claims" };
  const ok = factual.filter((s) => numbersIn(s).every((n) => numberTraced(n, claims))).length;
  const share = ok / factual.length;
  return { rating: clamp(Math.round(1 + 4 * share)), reason: `${ok}/${factual.length} factual sentences traced` };
}

export type PostWeights = ChannelSpecWeights;
type ChannelSpecWeights = { hook: number; format: number; cta: number; proof: number; rules: number; past: number };
export function scoreCandidates(c: Chapter, claims: Claim[], goal: Goal, voice: VoiceProfile, pastRating = 3, weights?: ChannelSpecWeights): Candidate[] {
  const w = weights ?? CHANNELS[c.channel].postWeights;
  const fmt = formatRating(c);
  const proof = proofRating(c.body, c.claimIdsUsed, claims);
  const out: Candidate[] = [];
  c.hooks.forEach((h, hi) => {
    const hr = hookRating(c.channel, h, voice);
    c.ctaOptions.forEach((cta, ci) => {
      const ruleFail = platformRule(c.channel, h.text, c.body, cta) ?? undefined;
      const cr = ctaRating(c.channel, cta, goal);
      const factors: Factor[] = [
        { key: "hook", label: "Hook", rating: hr.rating, weight: w.hook, reason: hr.reason },
        { key: "format", label: "Format", rating: fmt.rating, weight: w.format, reason: fmt.reason },
        { key: "cta", label: "CTA", rating: cr.rating, weight: w.cta, reason: cr.reason },
        { key: "proof", label: "Proof", rating: proof.rating, weight: w.proof, reason: proof.reason },
        { key: "rules", label: "Rules", rating: ruleFail ? 2 : 5, weight: w.rules, reason: ruleFail ?? "platform rules pass" },
        { key: "past", label: "Past", rating: pastRating, weight: w.past, reason: pastRating === 3 ? "cold start" : `learned from measured results (${pastRating}/5)` },
      ];
      out.push({ hook: hi, cta: ci, factors, ruleFail, score: round2(factors.reduce((s, f) => s + f.rating * f.weight, 0) / 100) });
    });
  });
  return out;
}

/** Recommended = top non-failing score; Variant B = best candidate with a different hook approach. */
export function recommend(cands: Candidate[]): { rec: Candidate; variantB: Candidate } {
  const ok = cands.filter((c) => !c.ruleFail);
  const pool = ok.length ? ok : cands;
  const sorted = [...pool].sort((a, b) => b.score - a.score || a.hook - b.hook);
  const rec = sorted[0];
  const variantB = sorted.find((c) => c.hook !== rec.hook) ?? rec;
  return { rec, variantB };
}

/** Best score for a given hook (across its CTAs). */
export function bestForHook(cands: Candidate[], hook: number) {
  return [...cands].filter((c) => c.hook === hook && !c.ruleFail).sort((a, b) => b.score - a.score)[0]
    ?? cands.filter((c) => c.hook === hook)[0];
}

export function scoreWords(score: number) {
  return score >= 4.3 ? "Excellent" : score >= 3.8 ? "Strong" : score >= 3.2 ? "Good" : "Needs work";
}
