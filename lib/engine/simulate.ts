import type { Campaign, Chapter, CommentSample, Engager, Metric } from "../types";
import { CHANNELS } from "./channels";
import { hashStr, rng } from "./text";

const BASE_REACH: Record<string, number> = { linkedin: 2400, newsletter: 1200, x: 1800, reddit: 3200, instagram: 650, video: 1500, community: 320 };
const CLICK_RATE: Record<string, number> = { linkedin: 0.12, newsletter: 0.3, x: 0.08, reddit: 0, instagram: 0.04, video: 0.05, community: 0 };
const ROLE_MULT: Record<string, number> = { hook: 1.0, reveal: 1.25, twist: 1.1, test: 1.0, your_turn: 1.15, payoff: 1.05 };

/** Chapters that have "gone out" in the demo: approved, weeks 1–2. Payoff (week 3) stays upcoming. E3: only approved chapters. */
export const isLive = (ch: Chapter) => !!ch.approvedAt && ch.role !== "payoff";

/**
 * Deterministic sample metrics from SIM_SEED + chapter attributes. Seeded so the story reads clearly:
 * LinkedIn Ch 2 (Reveal) wins (≥ 1.5× benchmark → A3), Reddit brings readers but no leads, X Ch 1 underperforms (→ A1).
 */
export function simulate(c: Campaign, seed = Number(process.env.SIM_SEED ?? 42)): Metric[] {
  return c.chapters.filter(isLive).map((ch) => {
    const r = rng(seed + hashStr(`${ch.channel}|${ch.n}|${ch.role}`));
    const spec = CHANNELS[ch.channel];
    const reach = Math.round(BASE_REACH[ch.channel] * (0.8 + 0.4 * r()));
    let mult = (ch.score / 4) * ROLE_MULT[ch.role] * (0.85 + 0.25 * r());
    if (ch.channel === "linkedin" && ch.n === 2) mult = 2.1;
    if (ch.channel === "x" && ch.n === 1) mult = 0.45;
    if (ch.channel === "reddit") mult = Math.max(mult, 1.3);
    if (ch.originRule) mult = 1.2;
    const er = spec.benchmarkEngagementRate * mult;
    const engagements = Math.round(reach * er);
    const clicks = Math.round(engagements * CLICK_RATE[ch.channel] * (0.8 + 0.4 * r()));
    const responses = Math.round(engagements * (ch.channel === "linkedin" && ch.n === 2 ? 0.2 : 0.12));
    const leads = ch.channel === "reddit" ? 0 : Math.round(clicks * 0.08 + responses * 0.06);
    return { chapterId: ch.id, reach, engagements, engagementRate: engagements / reach, clicks, responses, leads, comments: Math.round(responses * 0.7), simulated: true };
  });
}

/** Lead score: comment +3, DM keyword +5, click +2, repeat visit +2, ICP fit ×1.5. (−1/week decay not applied in the instant demo.) */
export function leadScore(a: { comment?: boolean; dm?: boolean; click?: boolean; repeat?: boolean; icp?: boolean }) {
  const s = (a.comment ? 3 : 0) + (a.dm ? 5 : 0) + (a.click ? 2 : 0) + (a.repeat ? 2 : 0);
  return a.icp ? s * 1.5 : s;
}

const PEOPLE = [
  { role: "Founder", companyType: "Seed-stage B2B SaaS", action: "Commented REPORT + clicked", a: { comment: true, click: true, repeat: true, icp: true } },
  { role: "Head of Sales", companyType: "Series A dev-tools", action: "DM'd keyword", a: { dm: true, click: true, icp: true } },
  { role: "Co-founder", companyType: "Agency (10 people)", action: "Commented REPORT", a: { comment: true, click: true } },
  { role: "SDR lead", companyType: "Mid-market fintech", action: "Clicked twice", a: { click: true, repeat: true, icp: true } },
  { role: "Founder", companyType: "Bootstrapped HR tech", action: "Replied to newsletter", a: { comment: true, click: true, repeat: true, icp: true } },
  { role: "Marketing manager", companyType: "Enterprise (10k+)", action: "Clicked", a: { click: true } },
];

export function simulateEngagers(c: Campaign, metrics: Metric[]): Engager[] {
  const leadChapters = metrics.filter((m) => m.leads > 0).sort((a, b) => b.leads - a.leads);
  if (!leadChapters.length) return [];
  return PEOPLE.map((p, i) => ({
    id: `eng_${i}`, chapterId: leadChapters[i % leadChapters.length].chapterId, role: p.role, companyType: p.companyType,
    action: p.action, icpFit: !!p.a.icp, score: leadScore(p.a), status: "new" as const, simulated: true as const,
  }));
}

export function simulateComments(c: Campaign, metrics: Metric[]): CommentSample[] {
  return metrics.filter((m) => m.comments >= 5).sort((a, b) => b.comments - a.comments).slice(0, 2).map((m) => {
    const ch = c.chapters.find((x) => x.id === m.chapterId)!;
    return {
      chapterId: m.chapterId, count: m.comments, keywords: Math.round(m.comments * 0.6),
      sample: ch.channel === "linkedin" ? "Interesting. Does the 'first email' effect hold for follow-ups sent to a new contact at the same company?" : "What do you count as a reply, auto-replies too?",
      reply: "Good question. The reports count replies per email sent, so a new contact starts a new step one. I'll cover this in the next chapter.",
    };
  });
}
