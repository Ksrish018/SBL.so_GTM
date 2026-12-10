import fs from "fs";
import path from "path";
import type { Brand, Campaign, ChapterDraft, ChannelId, ExtractResult, Goal, Hook, VoiceProfile } from "./types";
import { hasLLM, llmJSON, modelFor, modelLabel, resolveProvider, type Provider } from "./ai/llm";
import { ChannelDraftsSchema, ExtractSchema, HookRatingsSchema, VoiceSchema } from "./ai/schemas";
import { extractPrompt, generatePrompt, rateHooksPrompt, SYSTEM_GUARD, voicePrompt } from "./ai/prompts";
import { templateDraft, templateExtract } from "./ai/templates";
import { spread } from "./engine/spread";
import { chapterFromDraft, planSlots, type Slot } from "./engine/plan";
import { uid } from "./engine/text";

const FIX = path.join(process.cwd(), "fixtures", "sample");
export const SAMPLE_TEXT = () => fs.readFileSync(path.join(FIX, "digest.txt"), "utf8");
const readJSON = <T,>(f: string): T | null => { try { return JSON.parse(fs.readFileSync(path.join(FIX, f), "utf8")); } catch { return null; } };
export const demoMode = () => (process.env.DEMO_MODE ?? "true") !== "false";

export const DEFAULT_BRAND: Brand = { name: "SBL.so", tone: "Plain, direct, a little dry", banned: ["synergy", "game-changer", "revolutionize"] };
export const DEFAULT_VOICE: VoiceProfile = { rules: ["Short sentences", "No emojis", "First person", "Ends with a question or a clear ask"] };

/** E1: keep only claims whose quote is a verbatim substring of the source. */
export function groundClaims(ex: ExtractResult, source: string): ExtractResult {
  const norm = (s: string) => s.replace(/\s+/g, " ").replace(/[’‘]/g, "'").replace(/[“”]/g, '"').trim();
  const src = norm(source);
  const claims = ex.claims.filter((c) => src.includes(norm(c.quote)));
  return { ...ex, claims: claims.length ? claims : ex.claims.slice(0, 0) };
}

export async function extract(text: string, sample: boolean, provider?: Provider): Promise<{ ex: ExtractResult; mode: Campaign["aiMode"] }> {
  // The sample digest uses a hand-checked extract (every claim cited), whatever the provider.
  if (sample && (demoMode() || !hasLLM(provider))) return { ex: readJSON<ExtractResult>("extract.json")!, mode: "fixture" };
  const live = await llmJSON({ provider, role: "fast", system: SYSTEM_GUARD, prompt: extractPrompt(text), schema: ExtractSchema, label: "extract" });
  if (live) {
    const g = groundClaims(live as ExtractResult, text);
    if (g.claims.length >= 2) return { ex: g, mode: "live" };
  }
  if (sample) return { ex: readJSON<ExtractResult>("extract.json")!, mode: "fixture" };
  return { ex: groundClaims(templateExtract(text), text), mode: "template" };
}

export async function voiceFrom(posts: string, provider?: Provider): Promise<VoiceProfile> {
  if (!posts.trim()) return DEFAULT_VOICE;
  return (await llmJSON({ provider, role: "fast", system: SYSTEM_GUARD, prompt: voicePrompt(posts), schema: VoiceSchema, label: "voice" })) ?? DEFAULT_VOICE;
}

async function generateChannel(slots: Slot[], c: Campaign): Promise<ChapterDraft[] | null> {
  const r = await llmJSON({ provider: c.provider, role: "write", system: SYSTEM_GUARD, schema: ChannelDraftsSchema, label: `generate:${slots[0].channel}`, timeoutMs: 90000,
    prompt: generatePrompt({ slots, claims: c.extract.claims, voice: c.voice, brand: c.brand, goal: c.goal, audience: c.audience, storyLines: c.storyLines }) });
  if (!r || r.chapters.length < slots.length) return null;
  return r.chapters.slice(0, slots.length) as ChapterDraft[];
}

async function rateHooks(drafts: { key: string; channel: ChannelId; hooks: Hook[] }[], provider?: Provider) {
  const items = drafts.flatMap((d) => d.hooks.map((h, i) => ({ key: `${d.key}#${i}`, channel: d.channel, text: h.text })));
  const r = await llmJSON({ provider, role: "fast", system: SYSTEM_GUARD, prompt: rateHooksPrompt(items), schema: HookRatingsSchema, label: "rate_hooks" });
  return new Map((r?.ratings ?? []).map((x) => [x.key, x]));
}

type DraftFixture = Record<string, ChapterDraft[]>;

export async function buildPlan(c: Campaign, opts: { forceLive?: boolean; saveFixture?: boolean } = {}): Promise<Campaign> {
  c.channelPlans = spread(c.extract, c.audience, c.goal, c.channelPlans, c.pastResults);
  const slots = planSlots(c);
  const byChannel = new Map<ChannelId, Slot[]>();
  for (const s of slots) byChannel.set(s.channel, [...(byChannel.get(s.channel) ?? []), s]);

  c.provider = resolveProvider(c.provider);
  const isSample = c.source.kind === "sample";
  // Cached sample drafts exist per provider (drafts.json = Gemini, drafts.claude.json = Claude).
  const fixFile = c.provider === "claude" ? "drafts.claude.json" : "drafts.json";
  const fixture = isSample ? (readJSON<DraftFixture>(fixFile) ?? readJSON<DraftFixture>("drafts.json")) : null;
  const useFixture = isSample && fixture && !opts.forceLive && (demoMode() || !hasLLM(c.provider));
  let mode: Campaign["aiMode"] = useFixture ? "fixture" : "live";

  const draftsBy = new Map<ChannelId, ChapterDraft[]>();
  await Promise.all([...byChannel.entries()].map(async ([ch, ss]) => {
    const key = ss.map((s) => s.role).join(",");
    let d: ChapterDraft[] | null = null;
    const fx = fixture?.[`${ch}|${key}`];
    if (useFixture && fx) d = fx;
    if (!d && !useFixture) d = await generateChannel(ss, c);
    if (!d && fx) { d = fx; mode = "fixture"; }
    if (!d) { d = ss.map((s) => templateDraft(ch, s.role, s.angle, c.extract.claims, c.storyLines)); if (mode === "live") mode = "template"; }
    draftsBy.set(ch, d);
  }));

  // Rubric ratings (fast model) for every hook; fixtures carry their own ratings.
  if (!useFixture) {
    const ratings = await rateHooks([...draftsBy.entries()].flatMap(([ch, ds]) => ds.map((d, i) => ({ key: `${ch}${i}`, channel: ch, hooks: d.hooks }))), c.provider);
    for (const [ch, ds] of draftsBy) ds.forEach((d, i) => d.hooks.forEach((h, j) => { const r = ratings.get(`${ch}${i}#${j}`); if (r) h.ratings = { specificity: r.specificity, curiosity: r.curiosity, clarity: r.clarity }; }));
  }

  if (opts.saveFixture && isSample) {
    const out: DraftFixture = {};
    for (const [ch, ss] of byChannel) out[`${ch}|${ss.map((s) => s.role).join(",")}`] = draftsBy.get(ch)!;
    const prev = readJSON<DraftFixture>(fixFile) ?? {};
    fs.writeFileSync(path.join(FIX, fixFile), JSON.stringify({ ...prev, ...out }, null, 2));
  }

  c.chapters = slots.map((s) => {
    const idx = byChannel.get(s.channel)!.indexOf(s);
    return chapterFromDraft(s, structuredClone(draftsBy.get(s.channel)![idx]), c);
  });
  c.aiMode = mode;
  c.aiModel = modelLabel(modelFor("write", c.provider));
  return c;
}

export function newCampaign(o: { text: string; kind: Campaign["source"]["kind"]; label: string; pages?: number; filename?: string; goal: Goal; audience?: string; brand?: Brand; voice?: VoiceProfile; storyLines?: string; provider?: Provider }): Campaign {
  return {
    id: uid("cmp_"), createdAt: new Date().toISOString().slice(0, 16), goal: o.goal, audience: o.audience || "", brand: o.brand ?? DEFAULT_BRAND,
    voice: o.voice ?? DEFAULT_VOICE, source: { kind: o.kind, label: o.label, text: o.text, pages: o.pages, filename: o.filename },
    extract: { title: "", summary: "", angles: [], claims: [], hasVisuals: false, guessedAudience: "" }, storyLines: o.storyLines,
    channelPlans: [], chapters: [], realClicks: {}, aiMode: "fixture", provider: resolveProvider(o.provider),
  };
}

/** Sharpen a single new chapter (used by "Add to plan"): live generation if possible, else template. */
export async function sharpenOne(c: Campaign, slot: Slot): Promise<ChapterDraft> {
  const live = hasLLM(c.provider) ? await generateChannel([slot], c) : null;
  return live?.[0] ?? templateDraft(slot.channel, slot.role, slot.angle, c.extract.claims, c.storyLines);
}
