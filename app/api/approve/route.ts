import { NextResponse } from "next/server";
import { loadCampaign, saveCampaign } from "@/lib/store";

/** Approves only chapters whose checks all pass (status ready). Needs-review chapters are rejected unless `override` is set for a single chapter the user reviewed. */
export async function POST(req: Request) {
  const { campaignId, chapterIds, override } = await req.json();
  const c = (await loadCampaign(campaignId));
  if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });
  const rejected: string[] = [];
  for (const ch of c.chapters) {
    if (!chapterIds.includes(ch.id)) continue;
    if (ch.status === "ready" || (override && chapterIds.length === 1 && ch.status === "needs_review")) { ch.status = "approved"; ch.approvedAt = new Date().toISOString(); }
    else if (ch.status !== "approved") rejected.push(ch.id);
  }
  await saveCampaign(c);
  return NextResponse.json({ campaign: c, rejected });
}
