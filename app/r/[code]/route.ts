import { NextResponse } from "next/server";
import { getCampaign, links, saveCampaign } from "@/lib/store";

/** Real redirect: logs a click (simulated=false) and forwards to the asset with UTM params. */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const l = links.get(code);
  if (!l) return NextResponse.redirect(new URL("/", req.url), 302);
  const c = getCampaign(l.campaignId);
  if (c) { c.realClicks[l.chapterId] = (c.realClicks[l.chapterId] ?? 0) + 1; saveCampaign(c); }
  console.log(`[click] ${code} → ${l.target} (real)`);
  return NextResponse.redirect(new URL(l.target, req.url), 302);
}
