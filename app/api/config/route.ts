import { NextResponse } from "next/server";
import { hasFirecrawl } from "@/lib/integrations/firecrawl";
import { hasSlack } from "@/lib/integrations/slack";
import { hasSupabase } from "@/lib/integrations/supabase";
import { defaultProvider, modelFor, modelLabel, providers } from "@/lib/ai/llm";

/** Which integrations are connected (booleans only; never returns keys). */
export async function GET() {
  return NextResponse.json({
    gemini: !!process.env.GEMINI_API_KEY, claude: !!process.env.ANTHROPIC_API_KEY, providers: providers(), defaultProvider: defaultProvider(),
    models: { claude: { write: modelLabel(modelFor("write", "claude")), fast: modelLabel(modelFor("fast", "claude")) }, gemini: { write: modelLabel(modelFor("write", "gemini")), fast: modelLabel(modelFor("fast", "gemini")) } }, firecrawl: hasFirecrawl(), supabase: hasSupabase(), slack: hasSlack(),
    demoMode: (process.env.DEMO_MODE ?? "true") !== "false",
  });
}
