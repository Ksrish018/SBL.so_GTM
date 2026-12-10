import { NextResponse } from "next/server";
import { loadCampaign, saveCampaign } from "@/lib/store";
import { hasSlack, notifyNextMove } from "@/lib/integrations/slack";

/** Posts the top next-move card to Slack (incoming webhook). User-triggered only. */
export async function POST(req: Request) {
  const { campaignId } = await req.json();
  const c = await loadCampaign(campaignId);
  if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (!hasSlack()) return NextResponse.json({ error: "Slack isn't connected. Add SLACK_WEBHOOK_URL." }, { status: 400 });
  const ok = await notifyNextMove(c, new URL(req.url).origin);
  if (!ok) return NextResponse.json({ error: "Slack didn't accept the message." }, { status: 502 });
  c.slackSentAt = new Date().toISOString(); await saveCampaign(c);
  return NextResponse.json(c);
}
