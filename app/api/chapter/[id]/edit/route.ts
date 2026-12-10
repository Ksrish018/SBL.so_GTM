import { NextResponse } from "next/server";
import { z } from "zod";
import { loadCampaign, saveCampaign } from "@/lib/store";
import { finalize } from "@/lib/engine/plan";
import { callJSON, MODEL_WRITE } from "@/lib/ai/gemini";
import { SYSTEM_GUARD } from "@/lib/ai/prompts";
import { CHANNELS } from "@/lib/engine/channels";
import { numbersIn, numberTraced, sentences } from "@/lib/engine/text";

const EDITS: Record<string, string> = {
  shorter: "Make the body about 40% shorter. Keep the strongest facts.",
  direct: "Make it more direct: cut hedges and filler, lead with the point.",
  question: "End the body with one sharp question to the reader.",
  rewrite: "Rewrite the body with a fresh structure and wording, same facts.",
};
const Out = z.object({ body: z.string() });

function codeEdit(type: string, body: string) {
  const ss = sentences(body);
  if (type === "shorter") return ss.slice(0, Math.max(2, Math.ceil(ss.length * 0.6))).join(" ");
  if (type === "direct") return body.replace(/\b(really|very|just|actually|basically|I think that|In my opinion,)\s*/gi, "");
  if (type === "question") return body.trim() + "\n\nWhat would you change first?";
  return body;
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { campaignId, type, hookIndex } = await req.json();
  const c = (await loadCampaign(campaignId));
  if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });
  const ch = c.chapters.find((x) => x.id === id);
  if (!ch) return NextResponse.json({ error: "chapter not found" }, { status: 404 });
  let next = { ...ch };
  if (type === "select_hook") next.selectedHook = hookIndex;
  else if (type === "remove_unsourced") {
    // Code-only fix: drop every paragraph sentence that carries a number not found in a claim.
    next.body = ch.body.split(/\n\s*\n/).map((p) => sentences(p).filter((s) => numbersIn(s).every((n) => numberTraced(n, c.extract.claims))).join(" ")).filter(Boolean).join("\n\n");
  }
  else {
    const used = c.extract.claims.filter((x) => ch.claimIdsUsed.includes(x.id));
    const r = await callJSON({ model: MODEL_WRITE(), system: SYSTEM_GUARD, schema: Out, label: `quick_edit:${type}`,
      prompt: `${EDITS[type] ?? EDITS.rewrite}\nChannel: ${CHANNELS[ch.channel].display} (${CHANNELS[ch.channel].nativeFormat}, limit ${CHANNELS[ch.channel].limitLabel}). Keep the same channel format and rules (no links on LinkedIn/Reddit/Instagram). Use only these facts; every number must come from them: ${JSON.stringify(used.map((u) => u.text))}\nVoice: ${c.voice.rules.join("; ")}\n\nBODY:\n${ch.body}` });
    const before = ch.body;
    next.body = r?.body ?? codeEdit(type, ch.body);
    next.editDistance = Math.abs(before.length - next.body.length);
  }
  next = finalize({ ...next, status: next.status === "approved" ? "ready" : next.status }, c, true);
  c.chapters = c.chapters.map((x) => (x.id === id ? next : x));
  await saveCampaign(c);
  return NextResponse.json(c);
}
