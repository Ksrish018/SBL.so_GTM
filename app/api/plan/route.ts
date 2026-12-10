import { NextResponse } from "next/server";
import { buildPlan } from "@/lib/build";
import { loadCampaign, saveCampaign } from "@/lib/store";
import type { Campaign } from "@/lib/types";

export const maxDuration = 60;

export async function POST(req: Request) {
  const { campaignId, campaign, forceLive, saveFixture, provider } = await req.json();
  const c: Campaign | null = (await loadCampaign(campaignId)) ?? campaign ?? null;
  if (!c) return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  // Switch provider for this plan (rebuild with the other model). Edits to chapters are replaced.
  if (provider === "claude" || provider === "gemini") c.provider = provider;
  const t = Date.now();
  await buildPlan(c, { forceLive, saveFixture });
  await saveCampaign(c);
  console.log(`[plan] ${c.chapters.length} chapters in ${Date.now() - t} ms (${c.aiMode})`);
  return NextResponse.json(c);
}
