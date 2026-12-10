import { NextResponse } from "next/server";
import { extract, newCampaign, SAMPLE_TEXT, voiceFrom } from "@/lib/build";
import { saveCampaign } from "@/lib/store";
import type { Goal } from "@/lib/types";
import { scrapeUrl } from "@/lib/integrations/firecrawl";

export const maxDuration = 60;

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
  let text = body.text ?? "", pages: number | undefined, kind: "paste" | "pdf" | "sample" | "url" = "paste", label = "Pasted text", filename: string | undefined;
  if (sample) { text = SAMPLE_TEXT(); kind = "sample"; label = "Sample · demo digest of public reports"; pages = 4; }
  else if (body.url) {
    try { const r = await scrapeUrl(body.url); text = r.text; kind = "url"; label = `Blog · ${new URL(body.url).hostname}`; filename = body.url; }
    catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 400 }); }
  }
  else if (file) {
    const f = file as File; filename = f.name;
    if (f.name.toLowerCase().endsWith(".pdf")) { const r = await pdfText(await f.arrayBuffer()); text = r.text; pages = r.pages; kind = "pdf"; label = `PDF · ${f.name}`; }
    else { text = await f.text(); label = `File · ${f.name}`; }
  }
  if (!text.trim()) return NextResponse.json({ error: "No content to read" }, { status: 400 });

  const [{ ex, mode }, voice] = await Promise.all([extract(text, sample), voiceFrom(body.pastPosts ?? "")]);
  const brand = body.brand ? JSON.parse(body.brand) : undefined;
  const c = newCampaign({ text, kind, label, pages, filename, goal, audience: body.audience || ex.guessedAudience, brand, voice, storyLines: body.storyLines });
  c.extract = ex; c.aiMode = mode;
  saveCampaign(c);
  return NextResponse.json(c);
}
