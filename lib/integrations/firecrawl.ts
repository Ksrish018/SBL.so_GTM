/** Blog link ingest via Firecrawl (Should, D7). Returns clean markdown of the main content, or throws a readable error. */
export const hasFirecrawl = () => !!process.env.FIRECRAWL_API_KEY;

export async function scrapeUrl(url: string): Promise<{ text: string; title: string }> {
  if (!hasFirecrawl()) throw new Error("Blog links need a Firecrawl key. Paste the article text instead.");
  let u: URL;
  try { u = new URL(url); } catch { throw new Error("That doesn't look like a link. Check the URL."); }
  if (!/^https?:$/.test(u.protocol)) throw new Error("Only http(s) links are supported.");
  const r = await fetch("https://api.firecrawl.dev/v2/scrape", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ url: u.toString(), formats: ["markdown"], onlyMainContent: true }),
    signal: AbortSignal.timeout(45000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j?.data?.markdown) throw new Error(`Couldn't read that page (${j?.error ?? r.status}). Paste the text instead.`);
  const md: string = j.data.markdown;
  return { text: md.slice(0, 80000), title: j.data.metadata?.title ?? u.hostname };
}
