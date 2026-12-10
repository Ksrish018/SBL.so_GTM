import { NextResponse } from "next/server";
import { loadCampaign, saveCampaign } from "@/lib/store";
import { sharpenOne } from "@/lib/build";
import { chapterFromDraft } from "@/lib/engine/plan";
import { slotFor, addDays } from "@/lib/engine/arc";
import { isB2B } from "@/lib/engine/spread";

export const maxDuration = 60;

/** "Add to plan": creates a new chapter through Sharpen, inserts it into the lane as Draft, marks the card added. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { campaignId } = await req.json();
  const c = (await loadCampaign(campaignId));
  if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });
  let rec = c.recommendations?.find((r) => r.id === id);
  // A5 "Make it a chapter": id = comment_<chapterId>. Turns a good audience question into a Your turn chapter on the same channel.
  if (!rec && id.startsWith("comment_")) {
    const src = c.chapters.find((x) => x.id === id.slice(8));
    const cm = c.comments?.find((x) => x.chapterId === src?.id);
    if (src && cm) {
      rec = { id, ruleId: "A5", cardType: "Sequel", title: "From a comment", reason: cm.sample, metric: `${cm.count} comments on Ch ${src.n} · A5`, chapterId: src.id,
        action: { channel: src.channel, role: "your_turn", angleId: src.angleId, change: "topic" }, impact: 1, status: "open" };
      c.recommendations = [...(c.recommendations ?? []), rec];
    }
  }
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
  ch.title = `${rec.ruleId === "A5" ? "From a comment" : rec.cardType}: ${ch.title}`.slice(0, 90);
  ch.originRule = rec.ruleId;
  ch.status = "draft";
  // Previous lane end now teases the new chapter.
  const prevLast = lane.sort((a, b) => b.n - a.n)[0];
  if (prevLast && !prevLast.teases) prevLast.teases = `Next: ${ch.title}`;
  c.chapters.push(ch);
  rec.status = "added";
  await saveCampaign(c);
  return NextResponse.json(c);
}
