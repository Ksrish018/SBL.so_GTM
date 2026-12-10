import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Campaign } from "../types";

/** Supabase persistence, used only when env vars are present; otherwise the in-memory store runs alone. Server-only (service role key). */
export const hasSupabase = () => !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
let sb: SupabaseClient | null = null;
const client = () => (sb ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }));

const warn = (what: string, e: unknown) => console.warn(`[supabase] ${what} failed:`, (e as { message?: string })?.message ?? e);

export async function dbSave(c: Campaign) {
  if (!hasSupabase()) return;
  const s = client();
  const r = await s.from("campaign_docs").upsert({ id: c.id, doc: c, updated_at: new Date().toISOString() });
  if (r.error) return warn("save", r.error);
  // Normalized mirror (PRD §11) for reporting. Best effort; the snapshot above is the source of truth.
  await Promise.all([
    s.from("campaigns").upsert({ id: c.id, title: c.extract.title, goal: c.goal, audience: c.audience, brand: c.brand, voice: c.voice, created_at: c.createdAt }),
    c.chapters.length && s.from("chapters").upsert(c.chapters.map((ch) => ({ id: ch.id, campaign_id: c.id, channel: ch.channel, n: ch.n, role: ch.role, title: ch.title,
      angle_id: ch.angleId, scheduled_at: ch.scheduledAt, teases: ch.teases, hooks: ch.hooks, selected_hook: ch.selectedHook, variant_b: ch.variantB, body: ch.body,
      cta: ch.ctaOptions[ch.cta], cta_options: ch.ctaOptions, suggestions: ch.suggestions, checks: ch.checks, score: ch.score, score_breakdown: ch.scoreBreakdown,
      status: ch.status, origin_rule: ch.originRule ?? null, edit_distance: ch.editDistance ?? null, approved_at: ch.approvedAt ?? null }))),
    c.channelPlans.length && s.from("channel_plans").upsert(c.channelPlans.map((p) => ({ campaign_id: c.id, channel: p.channel, enabled: p.enabled, score: p.score,
      factors: p.factors, fit_label: p.fitLabel, cadence: p.cadence, reason: p.reason, rank: p.rank }))),
    c.extract.claims.length && s.from("claims").upsert(c.extract.claims.map((cl) => ({ id: cl.id, campaign_id: c.id, text: cl.text, quote: cl.quote, location: cl.location,
      citation: cl.citation ?? null, has_number: cl.hasNumber, fictional: cl.fictional }))),
    c.recommendations?.length && s.from("recommendations").upsert(c.recommendations.map((r) => ({ id: `${c.id}:${r.id}`, campaign_id: c.id, chapter_id: r.chapterId,
      rule_id: r.ruleId, card_type: r.cardType, title: r.title, reason: r.reason, metric: r.metric, status: r.status }))),
  ].filter(Boolean) as PromiseLike<{ error: unknown }>[]).then((rs) => rs.forEach((x) => x.error && warn("mirror", x.error)));
}

export async function dbLoad(id: string): Promise<Campaign | null> {
  if (!hasSupabase()) return null;
  const { data, error } = await client().from("campaign_docs").select("doc").eq("id", id).maybeSingle();
  if (error) { warn("load", error); return null; }
  return (data?.doc as Campaign) ?? null;
}

export async function dbSaveLinks(rows: { code: string; campaign_id: string; chapter_id: string; target_url: string }[]) {
  if (!hasSupabase() || !rows.length) return;
  const r = await client().from("links").upsert(rows); if (r.error) warn("links", r.error);
}
export async function dbLink(code: string) {
  if (!hasSupabase()) return null;
  const { data } = await client().from("links").select("*").eq("code", code).maybeSingle();
  return data as { code: string; campaign_id: string; chapter_id: string; target_url: string } | null;
}
export async function dbClick(campaignId: string, chapterId: string) {
  if (!hasSupabase()) return;
  const r = await client().from("events").insert({ campaign_id: campaignId, chapter_id: chapterId, type: "click", simulated: false }); if (r.error) warn("click", r.error);
}
