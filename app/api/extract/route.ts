import { NextResponse } from "next/server";
import { extract, newCampaign, SAMPLE_TEXT, voiceFrom } from "@/lib/build";
import { saveCampaign } from "@/lib/store";
import type { Goal } from "@/lib/types";
import { scrapeUrl } from "@/lib/integrations/firecrawl";
import { AUDIO_TYPES, docxText, transcribeAudio, transcribeYouTube } from "@/lib/integrations/media";
import type { Campaign } from "@/lib/types";
import { resolveProvider } from "@/lib/ai/llm";

export const maxDuration = 300;

async function pdfText(buf: ArrayBuffer): Promise<{ text: string; pages: number }> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { totalPages, text } = await extractText(pdf, { mergePages: false });
  return { text: (text as string[]).map((t, i) => `[Page ${i + 1}]\n${t}`).join("\n\n"), pages: totalPages };
}

export async function POST(req: Request) {
  let body: Record<string, string> = {};
  let file: File | null = null;
  if (req.headers.get("content-type")?.includes("multipart/form-data")) {
    const fd = await req.formData();
    fd.forEach((v, k) => { if (typeof v === "string") body[k] = v; else file = v as File; });
  } else body = await req.json();

  const goal = (body.goal as Goal) || "leads";
  const sample = body.sample === "true" || (body.sample as unknown) === true;
  let text = body.text ?? "", pages: number | undefined, kind: Campaign["source"]["kind"] = "paste", label = "Pasted text", filename: string | undefined;
  if (sample) { text = SAMPLE_TEXT(); kind = "sample"; label = "Sample · demo digest of public reports"; pages = 4; }
  else if (body.youtube) {
    try { const r = await transcribeYouTube(body.youtube); text = r.text; kind = "youtube"; label = "YouTube · transcript"; filename = body.youtube; }
    catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 400 }); }
  }
  else if (body.url) {
    try { const r = await scrapeUrl(body.url); text = r.text; kind = "url"; label = `Blog · ${new URL(body.url).hostname}`; filename = body.url; }
    catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 400 }); }
  }
  else if (file) {
    const f = file as File; filename = f.name;
    if (f.name.toLowerCase().endsWith(".pdf")) { const r = await pdfText(await f.arrayBuffer()); text = r.text; pages = r.pages; kind = "pdf"; label = `PDF · ${f.name}`; }
    else if (f.name.toLowerCase().endsWith(".docx")) { text = await docxText(await f.arrayBuffer()); kind = "docx"; label = `DOCX · ${f.name}`; }
    else if (AUDIO_TYPES[f.name.split(".").pop()?.toLowerCase() ?? ""]) {
      try { text = await transcribeAudio(await f.arrayBuffer(), f.name); kind = "audio"; label = `Voice note · ${f.name}`; }
      catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 400 }); }
    }
    else { text = await f.text(); label = `File · ${f.name}`; }
  }
  if (!text.trim()) return NextResponse.json({ error: "No content to read" }, { status: 400 });

  const provider = resolveProvider(body.provider);
  const [{ ex, mode }, voice] = await Promise.all([extract(text, sample, provider), voiceFrom(body.pastPosts ?? "", provider)]);
  const brand = body.brand ? JSON.parse(body.brand) : undefined;
  const c = newCampaign({ text, kind, label, pages, filename, goal, audience: body.audience || ex.guessedAudience, brand, voice, storyLines: body.storyLines, provider });
  c.extract = ex; c.aiMode = mode;
  await saveCampaign(c);
  return NextResponse.json(c);
}
