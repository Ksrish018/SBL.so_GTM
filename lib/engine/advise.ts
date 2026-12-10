import type { Campaign, ChannelId, Metric, Recommendation } from "../types";
import { CHANNELS, ROLE_LABEL } from "./channels";

const x = (v: number) => `${(Math.round(v * 10) / 10).toFixed(1)}×`;
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

/** Advisor rules A1–A4, A7 as next-move cards. A5 → comments panel, A6 → leads table (see simulate.ts). Pure code; Gemini may only reword. */
export function advise(c: Campaign, metrics: Metric[]): Recommendation[] {
  const recs: Recommendation[] = [];
  const byId = new Map(c.chapters.map((ch) => [ch.id, ch]));
  const totalLeads = metrics.reduce((s, m) => s + m.leads, 0);
  const avgLeadRate = totalLeads / Math.max(1, metrics.reduce((s, m) => s + m.reach, 0));

  for (const m of metrics) {
    const ch = byId.get(m.chapterId)!; const spec = CHANNELS[ch.channel];
    const ratio = m.engagementRate / spec.benchmarkEngagementRate;
    const tag = `${spec.display} Ch ${ch.n}`;
    if (ratio >= 1.5) {
      const usedAngles = c.chapters.filter((y) => y.channel === ch.channel).map((y) => y.angleId);
      const nextAngle = c.extract.angles.find((a) => !usedAngles.includes(a.id) && a.type !== "story") ?? c.extract.angles[0];
      recs.push({ id: `r_A3_${ch.id}`, ruleId: "A3", cardType: "Sequel", chapterId: ch.id, impact: 3 + ratio,
        title: `Write a sequel to ${tag} (${ROLE_LABEL[ch.role]})`,
        reason: `This chapter beat the ${spec.display} benchmark, so carry the story on with the next-best finding: “${nextAngle.text.slice(0, 80)}”.`,
        metric: `${tag} engagement ${x(ratio)} ${spec.display} benchmark (${pct(m.engagementRate)} vs ${pct(spec.benchmarkEngagementRate)}) · A3`,
        action: { channel: ch.channel, role: "reveal", angleId: nextAngle.id, change: "topic" }, status: "open" });
    } else if (ratio < 0.6) {
      recs.push({ id: `r_A1_${ch.id}`, ruleId: "A1", cardType: "Change", chapterId: ch.id, impact: 2 + (0.6 - ratio),
        title: `Re-hook ${tag} with Variant B`,
        reason: `Engagement is well under benchmark. Repost the same idea with the ${ch.hooks[ch.variantB]?.approach} hook at a better time; change only the hook.`,
        metric: `${tag} engagement ${x(ratio)} ${spec.display} benchmark (${pct(m.engagementRate)} vs ${pct(spec.benchmarkEngagementRate)}) · A1`,
        action: { channel: ch.channel, role: ch.role, angleId: ch.angleId, change: "hook" }, status: "open" });
    } else if (ratio >= 1 && m.responses / m.reach < 0.01 && spec.medium !== "community") {
      recs.push({ id: `r_A2_${ch.id}`, ruleId: "A2", cardType: "Change", chapterId: ch.id, impact: 1.5,
        title: `Lower the ask on ${tag}`,
        reason: "People engage but few respond. Keep the idea and move the CTA one rung lower on the ladder.",
        metric: `${tag} engagement ${x(ratio)} benchmark, response ${pct(m.responses / m.reach)} (< 1%) · A2`,
        action: { channel: ch.channel, role: ch.role, angleId: ch.angleId, change: "cta" }, status: "open" });
    }
  }

  // A4: angle with lead rate ≥ 1.5× source average → same angle, new format on another channel.
  const angleStats = new Map<string, { leads: number; reach: number; channels: ChannelId[] }>();
  for (const m of metrics) {
    const ch = byId.get(m.chapterId)!; const s = angleStats.get(ch.angleId) ?? { leads: 0, reach: 0, channels: [] };
    s.leads += m.leads; s.reach += m.reach; s.channels.push(ch.channel); angleStats.set(ch.angleId, s);
  }
  const best = [...angleStats.entries()].map(([a, s]) => ({ a, s, rate: s.leads / Math.max(1, s.reach) })).sort((p, q) => q.rate - p.rate)[0];
  if (best && avgLeadRate > 0 && best.rate >= 1.5 * avgLeadRate) {
    const target = c.channelPlans.find((p) => p.enabled && !c.chapters.some((y) => y.channel === p.channel && y.angleId === best.a));
    const angle = c.extract.angles.find((a) => a.id === best.a)!;
    if (target) recs.push({ id: `r_A4_${best.a}`, ruleId: "A4", cardType: "New format", chapterId: c.chapters.find((y) => y.angleId === best.a)!.id, impact: 3,
      title: `Turn “${angle.type}” into a ${CHANNELS[target.channel].nativeFormat.split(" (")[0].toLowerCase()}`,
      reason: `This angle brings leads at ${x(best.rate / avgLeadRate)} your average. Try the same angle in a new format on ${CHANNELS[target.channel].display}.`,
      metric: `Angle lead rate ${x(best.rate / avgLeadRate)} source average (${best.s.leads} leads) · A4`,
      action: { channel: target.channel, role: "test", angleId: best.a, change: "format" }, status: "open" });
  }

  // A7: Reddit-style channel with readers but zero leads → keep for awareness, shift next chapter.
  const noLead = metrics.find((m) => m.leads === 0 && m.reach > 2000);
  if (noLead) {
    const ch = byId.get(noLead.chapterId)!; const top = c.channelPlans[0];
    recs.push({ id: `r_A7_${ch.id}`, ruleId: "A7", cardType: "Change", chapterId: ch.id, impact: 1.2,
      title: `Keep ${CHANNELS[ch.channel].display} for awareness only`,
      reason: `It brings readers (${noLead.reach.toLocaleString()} reached) but no leads. Move the next lead-focused chapter to ${CHANNELS[top.channel].display}.`,
      metric: `${CHANNELS[ch.channel].display} Ch ${ch.n}: ${noLead.reach.toLocaleString()} reached, 0 leads · A7`,
      action: { channel: top.channel, role: "test", angleId: ch.angleId, change: "channel" }, status: "open" });
  }

  const order = (r: Recommendation) => (r.ruleId === "A3" || r.ruleId === "A4" ? 10 : 0) + r.impact;
  const seen = new Set<string>();
  return recs.sort((a, b) => order(b) - order(a)).filter((r) => (seen.has(r.ruleId) ? false : (seen.add(r.ruleId), true))).slice(0, 3);
}
