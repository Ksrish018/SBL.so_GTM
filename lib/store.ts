import type { Campaign } from "./types";
import { dbClick, dbLink, dbLoad, dbSave, dbSaveLinks } from "./integrations/supabase";

/**
 * Store: in-memory first (fast, survives hot reload via globalThis), with write-through to Supabase when its env vars
 * are present. On a memory miss (server restart, another serverless instance) we load from Supabase. Clients also keep a
 * localStorage copy and re-seed with PUT /api/campaign/:id as a last resort.
 */
type Link = { campaignId: string; chapterId: string; target: string };
const g = globalThis as unknown as { __storyline?: Map<string, Campaign>; __links?: Map<string, Link> };
const db: Map<string, Campaign> = (g.__storyline ??= new Map());
export const links: Map<string, Link> = (g.__links ??= new Map());

export const getCampaign = (id: string) => db.get(id) ?? null;

export async function loadCampaign(id: string): Promise<Campaign | null> {
  const mem = db.get(id);
  if (mem) return mem;
  const remote = await dbLoad(id);
  if (remote) { db.set(id, remote); registerLinks(remote); }
  return remote;
}

function registerLinks(c: Campaign) {
  const rows: { code: string; campaign_id: string; chapter_id: string; target_url: string }[] = [];
  for (const ch of c.chapters) if (ch.linkCode) {
    const l = { campaignId: c.id, chapterId: ch.id, target: targetUrl(c, ch.id, ch.linkCode, ch.channel) };
    // Bare code (li-2) points at the latest campaign for the demo; the suffixed code is unique per campaign.
    links.set(ch.linkCode, l); links.set(`${ch.linkCode}-${c.id.slice(-4)}`, l);
    rows.push({ code: `${ch.linkCode}-${c.id.slice(-4)}`, campaign_id: c.id, chapter_id: ch.id, target_url: l.target });
    rows.push({ code: ch.linkCode, campaign_id: c.id, chapter_id: ch.id, target_url: l.target });
  }
  return rows;
}

/** Saves to memory, then awaits the Supabase write so serverless functions don't freeze mid-write. */
export async function saveCampaign(c: Campaign) {
  db.set(c.id, c);
  const rows = registerLinks(c);
  await dbSave(c).then(() => dbSaveLinks(rows)).catch(() => {});
  return c;
}

export async function resolveLink(code: string): Promise<Link | null> {
  const mem = links.get(code);
  if (mem) return mem;
  const r = await dbLink(code);
  return r ? { campaignId: r.campaign_id, chapterId: r.chapter_id, target: r.target_url } : null;
}

export async function logClick(campaignId: string, chapterId: string) {
  const c = await loadCampaign(campaignId);
  if (c) { c.realClicks[chapterId] = (c.realClicks[chapterId] ?? 0) + 1; await saveCampaign(c); }
  await dbClick(campaignId, chapterId);
}

export function targetUrl(c: Campaign, chapterId: string, code: string, channel: string) {
  const medium = ["newsletter"].includes(channel) ? "email" : ["reddit", "community"].includes(channel) ? "community" : "social";
  const slug = c.extract.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  const params = new URLSearchParams({ utm_source: channel, utm_medium: medium, utm_campaign: slug, utm_content: chapterId });
  return `/asset/${c.id}?${params.toString()}&code=${code}`;
}
