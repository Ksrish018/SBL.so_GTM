import { NextResponse } from "next/server";
import { logClick, resolveLink } from "@/lib/store";

/** Real redirect: logs a click (simulated=false, also to Supabase events when connected) and forwards with UTM params. */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const l = await resolveLink(code);
  if (!l) return NextResponse.redirect(new URL("/", req.url), 302);
  await logClick(l.campaignId, l.chapterId);
  console.log(`[click] ${code} → ${l.target} (real)`);
  return NextResponse.redirect(new URL(l.target, req.url), 302);
}
