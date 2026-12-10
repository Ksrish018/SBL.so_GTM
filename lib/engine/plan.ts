import type { Angle, Campaign, Chapter, ChapterDraft, ChannelId, ChapterRole } from "../types";
import { CHANNELS, ROLE_LABEL } from "./channels";
import { angleFor, nextWorkingDay, ROLE_INFO, ROLE_ORDER, rolesFor, slotFor, weekStart } from "./arc";
import { runChecks, statusFrom } from "./checks";
import { recommend, scoreCandidates } from "./score";
import { buildSuggestions } from "./suggest";
import { isB2B } from "./spread";
import { uid } from "./text";
import { pastForPost } from "./learn";

export interface Slot { channel: ChannelId; n: number; role: ChapterRole; angle: Angle; scheduledAt: string; last: boolean }

export function planSlots(c: Pick<Campaign, "channelPlans" | "extract" | "createdAt" | "audience">): Slot[] {
  const start = nextWorkingDay(c.createdAt.slice(0, 10));
  const b2b = isB2B(c.audience);
  const slots: Slot[] = [];
  for (const p of c.channelPlans.filter((p) => p.enabled)) {
    const roles = rolesFor(p).sort((a, b) => ROLE_ORDER.indexOf(a) - ROLE_ORDER.indexOf(b));
    const used: string[] = []; const taken = new Set<string>(); let last = start;
    roles.forEach((role, i) => {
      const angle = angleFor(role, c.extract.angles, used); used.push(angle.id);
      const from = [weekStart(start, ROLE_INFO[role].week), last].sort().pop()!;
      const at = slotFor(p.channel, from, taken, b2b);
      taken.add(at.slice(0, 10)); last = at.slice(0, 10);
      slots.push({ channel: p.channel, n: i + 1, role, angle, scheduledAt: at, last: i === roles.length - 1 });
    });
  }
  return slots;
}

/** Score, pick, check and suggest. Pure code, runs anywhere (also client-side on hook change). */
export function finalize(ch: Chapter, camp: Pick<Campaign, "extract" | "goal" | "voice" | "brand" | "audience"> & { pastResults?: Campaign["pastResults"]; weightOverrides?: Campaign["weightOverrides"] }, keepSelection = false): Chapter {
  const claims = camp.extract.claims;
  const usesFictional = ch.claimIdsUsed.some((id) => claims.find((c) => c.id === id)?.fictional);
  const angleType = camp.extract.angles.find((a) => a.id === ch.angleId)?.type;
  const cands = scoreCandidates({ ...ch, usesFictional }, claims, camp.goal, camp.voice, pastForPost(camp.pastResults, ch.channel, angleType), camp.weightOverrides?.[ch.channel]);
  const { rec, variantB } = recommend(cands);
  const selectedHook = keepSelection ? ch.selectedHook : rec.hook;
  const pick = keepSelection
    ? [...cands].filter((x) => x.hook === selectedHook && !x.ruleFail).sort((a, b) => b.score - a.score)[0] ?? cands.find((x) => x.hook === selectedHook)!
    : rec;
  const out: Chapter = { ...ch, usesFictional, candidates: cands, selectedHook, cta: keepSelection ? ch.cta : pick.cta,
    variantB: variantB.hook === selectedHook ? rec.hook : variantB.hook, score: pick.score, scoreBreakdown: pick.factors };
  if (keepSelection) {
    const sel = cands.find((x) => x.hook === selectedHook && x.cta === out.cta) ?? pick;
    out.score = sel.score; out.scoreBreakdown = sel.factors;
  }
  out.checks = runChecks(out, claims, camp.brand, camp.voice, isB2B(camp.audience));
  out.suggestions = buildSuggestions(out, claims);
  if (out.status !== "approved") out.status = statusFrom(out.checks);
  return out;
}

export function chapterFromDraft(slot: Slot, d: ChapterDraft, camp: Campaign): Chapter {
  const spec = CHANNELS[slot.channel];
  const base: Chapter = {
    ...d, id: uid("ch_"), channel: slot.channel, n: slot.n, role: slot.role,
    title: d.title || `${ROLE_LABEL[slot.role]}: ${slot.angle.text.slice(0, 60)}`,
    angleId: slot.angle.id, scheduledAt: slot.scheduledAt, teases: slot.last ? null : d.teases,
    selectedHook: 0, variantB: 1, cta: 0, suggestions: [], checks: [], score: 0, scoreBreakdown: [], candidates: [],
    status: "draft", linkCode: spec.trackingDefault ? `${spec.short}-${slot.n}` : undefined,
  };
  // Add the "link in body" candidate on link-hostile channels so the rule fail is visible (greyed) — never selectable as Recommended.
  if (["linkedin", "instagram", "reddit"].includes(slot.channel) && !base.ctaOptions.some((o) => o.rung === "click"))
    base.ctaOptions = [...base.ctaOptions, { rung: "click", text: `Read the full report: https://${process.env.NEXT_PUBLIC_SHORTLINK_DOMAIN ?? "sbl.so/r"}/${base.linkCode ?? spec.short}` }];
  return finalize(base, camp);
}
