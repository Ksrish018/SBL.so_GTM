import fs from "fs";
import path from "path";

/** Landing page for tracking links: the full asset (sample digest). */
export default async function Asset({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const text = fs.readFileSync(path.join(process.cwd(), "fixtures", "sample", "digest.txt"), "utf8");
  return (
    <main className="max-w-2xl mx-auto px-5 py-12">
      <div className="rounded-xl bg-ok-bg text-ok px-4 py-2.5 text-[13px] font-medium">✓ Real click counted via {sp.code ?? "tracking link"} · utm_source={sp.utm_source} · utm_campaign={sp.utm_campaign}</div>
      <article className="card p-7 mt-5 whitespace-pre-wrap text-[15px] leading-relaxed">{text}</article>
    </main>
  );
}
