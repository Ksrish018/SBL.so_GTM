import type { Campaign } from "./types";

/**
 * In-memory store (default). Survives hot reload via globalThis. Clients also keep a localStorage copy and
 * re-seed the server with PUT /api/campaign/:id if the server restarted. Supabase is used only when its env vars are set
 * (see supabase/schema.sql); not wired for the demo build.
 */
const g = globalThis as unknown as { __storyline?: Map<string, Campaign>; __links?: Map<string, { campaignId: string; chapterId: string; target: string }> };
const db: Map<string, Campaign> = (g.__storyline ??= new Map());
export const links: Map<string, { campaignId: string; chapterId: string; target: string }> = (g.__links ??= new Map());

export const getCampaign = (id: string) => db.get(id) ?? null;
export function saveCampaign(c: Campaign) {
  db.set(c.id, c);
  for (const ch of c.chapters) if (ch.linkCode) links.set(ch.linkCode + ":" + c.id.slice(-4), { campaignId: c.id, chapterId: ch.id, target: targetUrl(c, ch.id, ch.linkCode, ch.channel) });
  // Also register the bare code for the most recent campaign so /r/li-2 works in the demo.
  for (const ch of c.chapters) if (ch.linkCode) links.set(ch.linkCode, { campaignId: c.id, chapterId: ch.id, target: targetUrl(c, ch.id, ch.linkCode, ch.channel) });
  return c;
}

export function targetUrl(c: Campaign, chapterId: string, code: string, channel: string) {
  const medium = ["newsletter"].includes(channel) ? "email" : ["reddit", "community"].includes(channel) ? "community" : "social";
  const slug = c.extract.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  const params = new URLSearchParams({ utm_source: channel, utm_medium: medium, utm_campaign: slug, utm_content: chapterId });
  return `/asset/${c.id}?${params.toString()}&code=${code}`;
}
