import { NextResponse } from "next/server";
import { hasFirecrawl } from "@/lib/integrations/firecrawl";
import { hasSlack } from "@/lib/integrations/slack";
import { hasSupabase } from "@/lib/integrations/supabase";

/** Which integrations are connected (booleans only; never returns keys). */
export async function GET() {
  return NextResponse.json({
    gemini: !!process.env.GEMINI_API_KEY, firecrawl: hasFirecrawl(), supabase: hasSupabase(), slack: hasSlack(),
    demoMode: (process.env.DEMO_MODE ?? "true") !== "false", modelWrite: process.env.GEMINI_MODEL_WRITE, modelFast: process.env.GEMINI_MODEL_FAST,
  });
}
