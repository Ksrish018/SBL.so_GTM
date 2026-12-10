"use client";
import { useCallback, useEffect, useState } from "react";
import type { Campaign } from "./types";

const KEY = (id: string) => `storyline:${id}`;
export const LAST = "storyline:last";

export function cacheCampaign(c: Campaign) {
  try { localStorage.setItem(KEY(c.id), JSON.stringify(c)); localStorage.setItem(LAST, c.id); window.dispatchEvent(new Event("storyline")); } catch {}
}
export function cachedCampaign(id: string): Campaign | null {
  try { const s = localStorage.getItem(KEY(id)); return s ? JSON.parse(s) : null; } catch { return null; }
}

/** POST JSON; if the in-memory server lost the campaign (404), re-seed it from the local copy and retry once. */
export async function api<T = Campaign>(url: string, body: unknown, campaignId?: string): Promise<T> {
  const go = () => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  let r = await go();
  if (r.status === 404 && campaignId) {
    const local = cachedCampaign(campaignId);
    if (local) { await fetch(`/api/campaign/${campaignId}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(local) }); r = await go(); }
  }
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `Request failed (${r.status})`);
  return r.json();
}

export function useCampaign(id: string) {
  const [c, setC] = useState<Campaign | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    const local = cachedCampaign(id);
    if (local) setC(local);
    fetch(`/api/campaign/${id}`).then(async (r) => {
      if (r.ok) { const s = await r.json(); setC(s); cacheCampaign(s); }
      else if (local) fetch(`/api/campaign/${id}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(local) });
      else setMissing(true);
    }).catch(() => { if (!local) setMissing(true); });
  }, [id]);
  const update = useCallback((next: Campaign, sync = true) => {
    setC(next); cacheCampaign(next);
    if (sync) fetch(`/api/campaign/${next.id}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(next) });
  }, []);
  return { c, setC: update, missing };
}

export function useLastId() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setId(localStorage.getItem(LAST));
    read(); window.addEventListener("storyline", read);
    return () => window.removeEventListener("storyline", read);
  }, []);
  return id;
}
