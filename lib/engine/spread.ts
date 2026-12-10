import type { ChannelId, ChannelPlan, ExtractResult, Factor, FitLabel, Goal } from "../types";
import { CHANNELS, CHANNEL_IDS, SPREAD_WEIGHTS } from "./channels";
import { clamp, round2 } from "./text";

const B2B_PRESENCE: Record<ChannelId, number> = { linkedin: 5, newsletter: 5, x: 4, community: 4, video: 3, reddit: 3, instagram: 2 };
const B2C_PRESENCE: Record<ChannelId, number> = { linkedin: 2, newsletter: 4, x: 3, community: 3, video: 5, reddit: 4, instagram: 5 };
const CONTENT_BASE: Record<ChannelId, number> = { linkedin: 4, newsletter: 4, x: 3, reddit: 3, instagram: 2, video: 3, community: 3 };
const TIPS: Partial<Record<ChannelId, string>> = {
  instagram: "Add a chart or one big number per slide to make this visual.",
  reddit: "Lead with the how-to as an open question. No links, no pitch.",
  video: "Film 30 seconds to camera with one number on screen.",
  community: "Ask one sharp question and share the finding only if asked.",
  x: "Open with the boldest number; keep each post under 280 characters.",
};

export function isB2B(audience: string) {
  return !/(creator|consumer|course|cohort|student|parents|shoppers|b2c)/i.test(audience);
}

/** Cold start: past = (n × observed + 5 × 3) / (n + 5); no history → 3. */
export function pastRating(n = 0, observed = 3) {
  return (n * observed + 5 * 3) / (n + 5);
}

export function fitLabel(score: number): FitLabel {
  return score >= 4 ? "Strong fit" : score >= 3 ? "Worth testing" : "Light touch";
}
export const CADENCE: Record<FitLabel, number> = { "Strong fit": 3, "Worth testing": 2, "Light touch": 1 };

export function rateChannel(
  ch: ChannelId, ex: Pick<ExtractResult, "angles" | "claims" | "hasVisuals">, audience: string, goal: Goal,
  past?: { n: number; observed: number },
): Factor[] {
  const spec = CHANNELS[ch];
  const w = SPREAD_WEIGHTS[goal];
  const b2b = isB2B(audience);
  const presence = (b2b ? B2B_PRESENCE : B2C_PRESENCE)[ch];
  const numberClaims = ex.claims.filter((c) => c.hasNumber && !c.fictional).length;
  const types = new Set(ex.angles.map((a) => a.type));
  let content = CONTENT_BASE[ch];
  const why: string[] = [];
  if (ex.hasVisuals && (ch === "instagram" || ch === "video")) { content += 2; why.push("the source has visuals"); }
  if (numberClaims >= 3 && (ch === "linkedin" || ch === "x")) { content += 1; why.push("data-led angles suit it"); }
  if (types.has("howto") && ch === "reddit") { content += 1; why.push("a how-to angle works as a discussion"); }
  if (types.has("story") && ch === "video") { content += 1; why.push("a story angle works on camera"); }
  if (!ex.hasVisuals && (ch === "instagram")) why.push("text-heavy source, no visuals yet");
  content = clamp(content);
  const pastR = round2(pastRating(past?.n ?? 0, past?.observed ?? 3));

  return [
    { key: "audience", label: "Audience presence", rating: presence, weight: w.audience,
      reason: presence >= 4 ? `${b2b ? "B2B buyers" : "Your audience"} are active on ${spec.display}` : `fewer ${b2b ? "B2B buyers" : "of your audience"} on ${spec.display}` },
    { key: "content", label: "Content-type fit", rating: content, weight: w.content,
      reason: why.length ? why.join("; ") : content >= 4 ? `${spec.nativeFormat.toLowerCase()} fits this content` : `${spec.nativeFormat.toLowerCase()} needs reshaping` },
    { key: "goal", label: "Goal fit", rating: spec.base.goalFit[goal], weight: w.goal,
      reason: spec.base.goalFit[goal] >= 4 ? `strong for ${goal}` : `weaker for ${goal}` },
    { key: "measurability", label: "Measurability", rating: spec.base.measurability, weight: w.measurability,
      reason: spec.base.measurability >= 4 ? "clicks are easy to track" : "links are limited, so tracking is harder" },
    { key: "effort", label: "Effort", rating: spec.base.effort, weight: w.effort,
      reason: spec.base.effort >= 4 ? "quick to adapt" : "needs extra production" },
    { key: "safety", label: "Platform safety", rating: spec.base.safety, weight: w.safety,
      reason: spec.base.safety >= 4 ? "low rule risk" : "strict rules on self-promotion" },
    { key: "past", label: "Past results", rating: pastR, weight: w.past,
      reason: past?.n ? `${past.n} measured post${past.n > 1 ? "s" : ""}, avg ${past.observed.toFixed(1)}/5 (blended with prior 3)` : "no history yet (cold start = 3)" },
  ];
}

export const weighted = (fs: Factor[]) => round2(fs.reduce((s, f) => s + f.rating * f.weight, 0) / 100);

export function spread(
  ex: Pick<ExtractResult, "angles" | "claims" | "hasVisuals">, audience: string, goal: Goal,
  prev?: ChannelPlan[], past?: Record<string, { n: number; observed: number }>,
): ChannelPlan[] {
  const plans = CHANNEL_IDS.map((ch) => {
    const factors = rateChannel(ch, ex, audience, goal, past?.[ch]);
    const score = weighted(factors);
    const label = fitLabel(score);
    const top = [...factors].sort((a, b) => b.rating * b.weight - a.rating * a.weight).slice(0, 2);
    const reason = label === "Light touch"
      ? `One chapter: ${factors.filter((f) => f.rating < 3).map((f) => f.reason)[0] ?? top[0].reason}.`
      : `${cap(top[0].reason)}; ${top[1].reason}.`;
    const enabled = prev?.find((p) => p.channel === ch)?.enabled ?? true;
    return { channel: ch, enabled, score, factors, fitLabel: label, cadence: CADENCE[label], reason,
      rank: 0, tip: label === "Light touch" ? TIPS[ch] : undefined } as ChannelPlan;
  });
  plans.sort((a, b) => b.score - a.score);
  plans.forEach((p, i) => (p.rank = i + 1));
  return plans;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
