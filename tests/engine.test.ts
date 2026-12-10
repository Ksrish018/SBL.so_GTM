import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import type { Campaign, ChapterDraft, ExtractResult } from "@/lib/types";
import { CHANNELS, CHANNEL_IDS, SPREAD_WEIGHTS } from "@/lib/engine/channels";
import { spread, pastRating } from "@/lib/engine/spread";
import { planSlots, chapterFromDraft } from "@/lib/engine/plan";
import { recommend } from "@/lib/engine/score";
import { numbersIn, numberTraced, trigramOverlap } from "@/lib/engine/text";
import { templateDraft, templateExtract } from "@/lib/ai/templates";
import { platformRule } from "@/lib/engine/checks";

const FIX = path.join(__dirname, "..", "fixtures", "sample");
const source = fs.readFileSync(path.join(FIX, "digest.txt"), "utf8");
const extract: ExtractResult = JSON.parse(fs.readFileSync(path.join(FIX, "extract.json"), "utf8"));
const DRAFT_FILE = process.env.DRAFTS ?? "drafts.json";
const drafts: Record<string, ChapterDraft[]> = JSON.parse(fs.readFileSync(path.join(FIX, DRAFT_FILE), "utf8"));

function campaign(ex = extract, useFixture = true): Campaign {
  const c: Campaign = {
    id: "cmp_test", createdAt: "2026-12-10T12:00", goal: "leads", audience: "Founder-sellers at early B2B companies",
    brand: { name: "SBL.so", tone: "plain", banned: ["synergy"] }, voice: { rules: ["Short sentences", "No emojis"] },
    source: { kind: "sample", label: "Sample", text: source }, extract: ex, channelPlans: [], chapters: [], realClicks: {}, aiMode: "fixture",
  };
  c.channelPlans = spread(ex, c.audience, c.goal);
  const slots = planSlots(c);
  c.chapters = slots.map((s) => {
    const key = `${s.channel}|${slots.filter((x) => x.channel === s.channel).map((x) => x.role).join(",")}`;
    const fx = useFixture ? drafts[key]?.[slots.filter((x) => x.channel === s.channel).indexOf(s)] : undefined;
    return chapterFromDraft(s, structuredClone(fx ?? templateDraft(s.channel, s.role, s.angle, ex.claims)), c);
  });
  return c;
}

describe("engine", () => {
  const c = campaign();

  it("E1 claims grounded: every claim quote is a substring of the source", () => {
    for (const cl of extract.claims) expect(source.includes(cl.quote), cl.id).toBe(true);
  });

  it("E2 no invented numbers reach Ready: any untraced number is flagged", () => {
    let flagged = 0;
    for (const ch of c.chapters) {
      const untraced = numbersIn(ch.hooks[ch.selectedHook].text + "\n" + ch.body).filter((n) => !numberTraced(n, extract.claims));
      if (untraced.length) {
        flagged++;
        expect(ch.status, `${ch.channel}#${ch.n}: ${untraced}`).toBe("needs_review");
        expect(ch.checks.find((k) => k.id === "claims")!.pass).toBe(false);
      }
    }
    // The sample fixture seeds exactly one unsourced number (LinkedIn Ch 3) for the demo's "fix a flagged claim" step.
    expect(flagged).toBe(1);
  });

  it("E7 channel limits pass on the sample plan", () => {
    for (const ch of c.chapters) expect(ch.checks.find((k) => k.id === "length")!.pass, `${ch.channel}#${ch.n}`).toBe(true);
  });

  it("E13 no near-duplicates within a channel", () => {
    for (const id of CHANNEL_IDS) {
      const chs = c.chapters.filter((x) => x.channel === id);
      for (let i = 0; i < chs.length; i++) for (let j = i + 1; j < chs.length; j++) {
        expect(trigramOverlap(chs[i].body, chs[j].body)).toBeLessThan(0.5);
        expect(chs[i].angleId === chs[j].angleId).toBe(false);
      }
    }
  });

  it("E19 every enabled channel has at least 1 chapter", () => {
    for (const p of c.channelPlans.filter((p) => p.enabled)) expect(c.chapters.some((x) => x.channel === p.channel), p.channel).toBe(true);
    expect(c.channelPlans).toHaveLength(7);
  });

  it("E20 every chapter is complete", () => {
    for (const ch of c.chapters) {
      expect(ch.hooks).toHaveLength(3);
      expect(ch.ctaOptions[ch.cta]).toBeTruthy();
      expect(ch.suggestions.length).toBeGreaterThanOrEqual(2);
      expect(ch.checks.length).toBeGreaterThanOrEqual(6);
      expect(ch.scoreBreakdown).toHaveLength(6);
    }
  });

  it("E21 selected CTA is allowed on its channel", () => {
    for (const ch of c.chapters) {
      expect(CHANNELS[ch.channel].allowedCtas).toContain(ch.ctaOptions[ch.cta].rung);
      expect(platformRule(ch.channel, ch.hooks[ch.selectedHook].text, ch.body, ch.ctaOptions[ch.cta])).toBeNull();
    }
  });

  it("E22 weights sum to 100", () => {
    for (const id of CHANNEL_IDS) expect(Object.values(CHANNELS[id].postWeights).reduce((a, b) => a + b, 0)).toBe(100);
    for (const g of Object.values(SPREAD_WEIGHTS)) expect(Object.values(g).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("E23 recommended is the best non-failing candidate", () => {
    for (const ch of c.chapters) {
      const { rec } = recommend(ch.candidates);
      const top = Math.max(...ch.candidates.filter((x) => !x.ruleFail).map((x) => x.score));
      expect(rec.score).toBe(top);
      expect(ch.selectedHook).toBe(rec.hook);
    }
  });

  it("rule-failing candidates exist on LinkedIn and are never recommended", () => {
    const li = c.chapters.find((x) => x.channel === "linkedin")!;
    expect(li.candidates.some((x) => x.ruleFail)).toBe(true);
    expect(recommend(li.candidates).rec.ruleFail).toBeUndefined();
  });

  it("spread: cold start past = 3, labels and cadence", () => {
    expect(pastRating()).toBe(3);
    const labels = c.channelPlans.map((p) => p.fitLabel);
    expect(labels).toContain("Strong fit");
    expect(labels).toContain("Light touch");
  });

  it("spread changes with content: visuals lift Instagram", () => {
    const a = spread(extract, "Founder-sellers", "leads").find((p) => p.channel === "instagram")!.score;
    const b = spread({ ...extract, hasVisuals: true }, "Founder-sellers", "leads").find((p) => p.channel === "instagram")!.score;
    expect(b).toBeGreaterThan(a);
  });

  it("E28 template fallback runs on fresh input with no AI", () => {
    const text = "Remote teams that hold a weekly 15-minute demo ship 23% more features. Most managers think more meetings slow teams down. In our survey of 400 teams, 61% said demos improved focus. Try a Friday demo for one month.";
    const ex = templateExtract(text);
    for (const cl of ex.claims) expect(text.includes(cl.quote)).toBe(true);
    const fresh = campaign(ex, false);
    expect(fresh.chapters.length).toBeGreaterThanOrEqual(7);
  });
});
