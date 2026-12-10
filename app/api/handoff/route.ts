import { NextResponse } from "next/server";
import { loadCampaign, saveCampaign } from "@/lib/store";

/** Simulated SBL hand-off (shape of the SBL webhook). Human approves by clicking. Engager details never go to the model. */
export async function POST(req: Request) {
  const { campaignId, engagerIds } = await req.json();
  const c = (await loadCampaign(campaignId));
  if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });
  c.engagers = (c.engagers ?? []).map((e) => (engagerIds.includes(e.id) ? { ...e, status: "queued_sim" as const } : e));
  await saveCampaign(c);
  return NextResponse.json({ status: "queued_sim", campaign: c });
}
