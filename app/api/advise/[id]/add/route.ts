import { NextResponse } from "next/server";
import { getCampaign, saveCampaign } from "@/lib/store";
import { sharpenOne } from "@/lib/build";
import { chapterFromDraft } from "@/lib/engine/plan";
import { slotFor, addDays } from "@/lib/engine/arc";
import { isB2B } from "@/lib/engine/spread";

export const maxDuration = 60;

/** "Add to plan": creates a new chapter through Sharpen, inserts it into the lane as Draft, marks the card added. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { campaignId } = await req.json();
  const c = getCampaign(campaignId);
  if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });
  const rec = c.recommendations?.find((r) => r.id === id);
  if (!rec) return NextResponse.json({ error: "recommendation not found" }, { status: 404 });
  if (rec.status === "added") return NextResponse.json(c);

  const lane = c.chapters.filter((x) => x.channel === rec.action.channel);
  const lastDate = lane.map((x) => x.scheduledAt.slice(0, 10)).sort().pop() ?? c.createdAt.slice(0, 10);
  const taken = new Set(lane.map((x) => x.scheduledAt.slice(0, 10)));
  const angle = c.extract.angles.find((a) => a.id === rec.action.angleId) ?? c.extract.angles[0];
  const slot = { channel: rec.action.channel, n: Math.max(0, ...lane.map((x) => x.n)) + 1, role: rec.action.role, angle,
    scheduledAt: slotFor(rec.action.channel, addDays(lastDate, 1), taken, isB2B(c.audience)), last: true };

  const draft = await sharpenOne(c, slot);
  if (rec.action.change === "hook") { const src = c.chapters.find((x) => x.id === rec.chapterId); if (src) { draft.body = src.body; draft.hooks = src.hooks; } }
  const ch = chapterFromDraft(slot, draft, c);
  ch.title = `${rec.cardType}: ${ch.title}`.slice(0, 90);
  ch.originRule = rec.ruleId;
  ch.status = "draft";
  // Previous lane end now teases the new chapter.
  const prevLast = lane.sort((a, b) => b.n - a.n)[0];
  if (prevLast && !prevLast.teases) prevLast.teases = `Next: ${ch.title}`;
  c.chapters.push(ch);
  rec.status = "added";
  saveCampaign(c);
  return NextResponse.json(c);
}
