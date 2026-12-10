import { NextResponse } from "next/server";
import { loadCampaign, saveCampaign } from "@/lib/store";
import { simulate, simulateComments, simulateEngagers } from "@/lib/engine/simulate";
import { advise } from "@/lib/engine/advise";
import { wordResults } from "@/lib/wording";
import { applyLearning } from "@/lib/engine/learn";
import { finalize } from "@/lib/engine/plan";

/** Seeded sample metrics (simulated=true) + advisor run + wording. Only approved chapters are "published" (E3). */
export async function POST(req: Request) {
  const { campaignId } = await req.json();
  const c = await loadCampaign(campaignId);
  if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });
  c.metrics = simulate(c);
  applyLearning(c, c.metrics, (ch) => finalize(ch, c, true)); // learning loop: results update past ratings
  const prevAdded = new Set((c.recommendations ?? []).filter((r) => r.status === "added").map((r) => r.id));
  const keepA5 = (c.recommendations ?? []).filter((r) => r.ruleId === "A5");
  c.recommendations = [...advise(c, c.metrics).map((r) => (prevAdded.has(r.id) ? { ...r, status: "added" as const } : r)), ...keepA5];
  c.engagers = simulateEngagers(c, c.metrics).map((e) => ({ ...e, status: c.engagers?.find((x) => x.id === e.id)?.status ?? e.status }));
  c.comments = simulateComments(c, c.metrics);
  await wordResults(c);
  await saveCampaign(c);
  return NextResponse.json(c);
}
