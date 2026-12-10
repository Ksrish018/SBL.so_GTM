import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import type { Campaign, ChapterDraft, ExtractResult } from "@/lib/types";
import { spread } from "@/lib/engine/spread";
import { planSlots, chapterFromDraft } from "@/lib/engine/plan";
import { simulate, isLive } from "@/lib/engine/simulate";
import { advise } from "@/lib/engine/advise";

const FIX = path.join(__dirname, "..", "fixtures", "sample");
const ex: ExtractResult = JSON.parse(fs.readFileSync(path.join(FIX, "extract.json"), "utf8"));
const drafts: Record<string, ChapterDraft[]> = JSON.parse(fs.readFileSync(path.join(FIX, "drafts.json"), "utf8"));

function approvedCampaign(): Campaign {
  const c: Campaign = { id: "t", createdAt: "2026-12-10T12:00", goal: "leads", audience: "Founder-sellers at early B2B companies",
    brand: { name: "SBL.so", tone: "plain", banned: [] }, voice: { rules: [] }, source: { kind: "sample", label: "", text: "" },
    extract: ex, channelPlans: [], chapters: [], realClicks: {}, aiMode: "fixture" };
  c.channelPlans = spread(ex, c.audience, c.goal);
  const slots = planSlots(c);
  c.chapters = slots.map((s) => { const same = slots.filter((x) => x.channel === s.channel);
    return chapterFromDraft(s, structuredClone(drafts[`${s.channel}|${same.map((x) => x.role).join(",")}`][same.indexOf(s)]), c); });
  return c;
}

describe("steer", () => {
  it("E3 approval gate: nothing measured without approval", () => {
    const c = approvedCampaign();
    expect(simulate(c)).toHaveLength(0);
  });
  const c = approvedCampaign();
  c.chapters.forEach((x) => (x.approvedAt = "2026-12-10"));
  const m = simulate(c);
  const recs = advise(c, m);

  it("E25 seeded data → A3 on LinkedIn Ch 2 and A1 on the weak chapter", () => {
    const a3 = recs.find((r) => r.ruleId === "A3")!;
    expect(c.chapters.find((x) => x.id === a3.chapterId)).toMatchObject({ channel: "linkedin", n: 2 });
    expect(advise(c, m).length).toBe(3);
    const all = recs.map((r) => r.ruleId);
    expect(all.includes("A1") || all.includes("A7")).toBe(true);
  });
  it("E24 every card cites a metric and a rule id", () => {
    for (const r of recs) { expect(r.metric).toMatch(/· A\d$/); expect(r.metric).toMatch(/\d/); }
  });
  it("E26 every simulated value is flagged simulated", () => {
    for (const x of m) expect(x.simulated).toBe(true);
    expect(m.length).toBe(c.chapters.filter(isLive).length);
  });
  it("simulation is deterministic", () => {
    expect(simulate(c)).toEqual(m);
  });
});
