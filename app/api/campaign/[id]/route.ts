import { NextResponse } from "next/server";
import { loadCampaign, saveCampaign } from "@/lib/store";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await loadCampaign((await params).id);
  return c ? NextResponse.json(c) : NextResponse.json({ error: "not found" }, { status: 404 });
}
/** Re-seed / sync from the client's copy (in-memory store may have restarted). */
export async function PUT(req: Request) {
  const c = await req.json();
  if (!c?.id) return NextResponse.json({ error: "bad campaign" }, { status: 400 });
  await saveCampaign(c);
  return NextResponse.json(c);
}
