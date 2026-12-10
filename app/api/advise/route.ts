import { NextResponse } from "next/server";
import { getCampaign, saveCampaign } from "@/lib/store";
import { simulate, simulateComments, simulateEngagers } from "@/lib/engine/simulate";
import { advise } from "@/lib/engine/advise";

/** Seeded sample metrics (simulated=true) + advisor run. Only approved chapters are "published" (E3). */
export async function POST(req: Request) {
  const { campaignId } = await req.json();
  const c = getCampaign(campaignId);
  if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });
  c.metrics = simulate(c);
  const prevAdded = new Set((c.recommendations ?? []).filter((r) => r.status === "added").map((r) => r.id));
  c.recommendations = advise(c, c.metrics).map((r) => (prevAdded.has(r.id) ? { ...r, status: "added" as const } : r));
  c.engagers = simulateEngagers(c, c.metrics).map((e) => ({ ...e, status: c.engagers?.find((x) => x.id === e.id)?.status ?? e.status }));
  c.comments = simulateComments(c, c.metrics);
  saveCampaign(c);
  return NextResponse.json(c);
}
