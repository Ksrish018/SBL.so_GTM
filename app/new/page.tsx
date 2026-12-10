"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, cacheCampaign } from "@/lib/client";
import { useTour } from "@/components/Tour";
import type { Campaign, Goal } from "@/lib/types";

const TABS = [
  { id: "paste", label: "Paste text", ready: true },
  { id: "file", label: "Upload file", ready: true },
  { id: "url", label: "Blog link", ready: false },
  { id: "yt", label: "YouTube link", ready: true },
  { id: "voice", label: "Voice note", ready: true },
] as const;
const GOALS: { id: Goal; label: string; hint: string }[] = [
  { id: "awareness", label: "Awareness", hint: "Awareness favours X, video and Instagram reach." },
  { id: "engagement", label: "Engagement", hint: "Engagement favours video, communities and Reddit threads." },
  { id: "leads", label: "Leads", hint: "Leads favours LinkedIn and email." },
];
const STAGES = ["Reading your content", "Finding angles and claims", "Ranking all 7 channels", "Writing chapters for each channel", "Scoring hooks and CTAs", "Running checks"];

export default function NewContent() {
  const router = useRouter();
  const tour = useTour();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("paste");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [goal, setGoal] = useState<Goal>("leads");
  const [audience, setAudience] = useState("Founder-sellers at early B2B companies");
  const [brandName, setBrandName] = useState("SBL.so");
  const [tone, setTone] = useState("Plain, direct, a little dry");
  const [banned, setBanned] = useState("synergy, game-changer, revolutionize");
  const [editBrand, setEditBrand] = useState(false);
  const [pastPosts, setPastPosts] = useState("");
  const [showVoice, setShowVoice] = useState(false);
  const [story, setStory] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);
  const [err, setErr] = useState("");
  const [url, setUrl] = useState("");
  const [ytUrl, setYtUrl] = useState("");
  const [cfg, setCfg] = useState<{ firecrawl?: boolean; gemini?: boolean; claude?: boolean; supabase?: boolean; slack?: boolean; defaultProvider?: "claude" | "gemini"; models?: Record<string, { write: string; fast: string }> }>({});
  const [provider, setProvider] = useState<"claude" | "gemini">("claude");
  useEffect(() => { const p = localStorage.getItem("storyline:provider"); if (p === "claude" || p === "gemini") setProvider(p); }, []);
  const pickProvider = (p: "claude" | "gemini") => { setProvider(p); localStorage.setItem("storyline:provider", p); };
  useEffect(() => { fetch("/api/config").then((r) => r.json()).then(setCfg).catch(() => {}); }, []);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  async function build(sample = false) {
    setBusy(true); setErr(""); setStage(0);
    timer.current = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), sample ? 450 : 3500);
    try {
      const brand = JSON.stringify({ name: brandName, tone, banned: banned.split(",").map((s) => s.trim()).filter(Boolean) });
      let c: Campaign;
      const fields = { goal, provider, audience: sample ? "" : audience, brand, pastPosts, storyLines: story, ...(tab === "url" && !sample ? { url } : {}), ...(tab === "yt" && !sample ? { youtube: ytUrl } : {}) };
      if (!sample && (tab === "file" || tab === "voice") && file) {
        const fd = new FormData(); fd.append("file", file); Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
        const r = await fetch("/api/extract", { method: "POST", body: fd });
        if (!r.ok) throw new Error((await r.json()).error); c = await r.json();
      } else c = await api("/api/extract", { ...fields, text, sample });
      cacheCampaign(c);
      c = await api("/api/plan", { campaignId: c.id, campaign: c }, c.id);
      cacheCampaign(c);
      router.push(`/plan/${c.id}`);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
    finally { if (timer.current) clearInterval(timer.current); }
  }

  const canBuild = (tab === "paste" && text.trim().length > 40) || (tab === "file" && !!file) || (tab === "url" && !!cfg.firecrawl && /^https?:\/\/\S+\.\S+/.test(url))
    || (tab === "yt" && !!cfg.gemini && /(youtube\.com|youtu\.be)\//.test(ytUrl)) || (tab === "voice" && !!cfg.gemini && !!file);

  return (
    <div className="fade-up">
      <div data-tour="hero" className="max-w-3xl">
        <h1 className="text-[34px] md:text-[44px] font-bold tracking-tight leading-[1.1]">One piece of content. <span className="text-primary">Weeks of stories.</span></h1>
        <p className="mt-3 text-[16px] text-body2 max-w-2xl">Add a report, post or case study. Storyline turns it into a story told in chapters across every channel, with the best hook and call to action for each, and tells you what to do next once results come in.</p>
        <button onClick={tour.start} className="mt-4 inline-flex items-center gap-2.5 rounded-full border border-primary/30 bg-white pl-1.5 pr-4 py-1.5 text-[14px] font-semibold text-primary shadow-sm hover:bg-pale">
          <span className="w-7 h-7 rounded-full bg-primary text-white grid place-items-center text-[11px]" aria-hidden>▶</span>
          Take the 3-minute tour <span className="font-normal text-muted">· how it works and why</span>
        </button>
      </div>

      <div className="grid lg:grid-cols-[1fr_340px] gap-6 mt-8">
        <section data-tour="sources" className="card p-5">
          <div className="flex flex-wrap gap-1.5 border-b border-line pb-3" role="tablist">
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => { setTab(t.id); setFile(null); }}
                className={`px-3 py-1.5 rounded-lg text-[13.5px] font-medium ${tab === t.id ? "bg-pale text-primary" : "text-body2 hover:bg-soft"}`}>
                {t.label}{!(t.ready || (t.id === "url" && cfg.firecrawl)) && <span className="ml-1.5 text-[10.5px] text-muted">soon</span>}
              </button>
            ))}
          </div>
          {tab === "paste" && (
            <div className="mt-4">
              <label htmlFor="src" className="label">Your content</label>
              <textarea id="src" value={text} onChange={(e) => setText(e.target.value)} rows={12}
                placeholder="Paste a report, blog post, case study or transcript…"
                className="mt-2 w-full rounded-xl border border-line2 bg-soft p-4 text-[14px] leading-relaxed focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/30" />
              <div className="text-[12px] text-muted mt-1">{text.trim().split(/\s+/).filter(Boolean).length} words</div>
            </div>
          )}
          {tab === "file" && (
            <label className="mt-4 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line2 bg-soft p-10 text-center cursor-pointer hover:border-primary">
              <input type="file" accept=".pdf,.docx,.txt,.md" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              <div className="w-11 h-11 rounded-full bg-pale text-primary grid place-items-center text-xl">↑</div>
              <div className="font-semibold text-heading">Drop a file or click to upload</div>
              <div className="text-[13px] text-muted">PDF, DOCX, MP3 or M4A, up to 50 MB (PDF, DOCX and text here; audio goes in Voice note)</div>
              {file && <span className="pill bg-ok-bg text-ok mt-2">✓ {file.name} · read on build</span>}
            </label>
          )}
          {tab === "url" && cfg.firecrawl && (
            <div className="mt-4">
              <label htmlFor="url" className="label">Blog or article link</label>
              <input id="url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://yourblog.com/post"
                className="mt-2 w-full rounded-xl border border-line2 bg-soft px-4 py-3 text-[14px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/30" />
              <p className="text-[12px] text-muted mt-1.5">We read the main text of the page with Firecrawl. Paywalled or login pages won&apos;t work.</p>
            </div>
          )}
          {tab === "yt" && (
            <div className="mt-4">
              <label htmlFor="yt" className="label">YouTube link</label>
              <input id="yt" type="url" value={ytUrl} onChange={(e) => setYtUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…"
                className="mt-2 w-full rounded-xl border border-line2 bg-soft px-4 py-3 text-[14px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/30" />
              <p className="text-[12px] text-muted mt-1.5">Gemini watches the video and writes a transcript (Claude doesn&apos;t take video), then your chosen model builds the plan. Public videos only.</p>
            </div>
          )}
          {tab === "voice" && (
            <label className="mt-4 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line2 bg-soft p-10 text-center cursor-pointer hover:border-primary">
              <input type="file" accept=".mp3,.m4a,.wav,.ogg,.webm,.aac,.flac,audio/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              <div className="w-11 h-11 rounded-full bg-pale text-primary grid place-items-center text-xl">🎙</div>
              <div className="font-semibold text-heading">Upload a voice note</div>
              <div className="text-[13px] text-muted">MP3, M4A, WAV or OGG, up to 19 MB. Gemini transcribes it; your chosen model builds the plan.</div>
              {file && <span className="pill bg-ok-bg text-ok mt-2">✓ {file.name}</span>}
            </label>
          )}
          {tab === "url" && !cfg.firecrawl && (
            <div className="mt-4 rounded-xl bg-soft border border-line p-8 text-center">
              <div className="font-semibold text-heading">Coming soon</div>
              <p className="text-[13.5px] text-muted mt-1">Blog links read through Firecrawl once a key is added. For now, paste the article text.</p>
            </div>
          )}

          <details className="mt-4 group">
            <summary className="cursor-pointer text-[13.5px] font-medium text-primary">+ Add your own story (2–3 lines, for the final chapter)</summary>
            <textarea value={story} onChange={(e) => setStory(e.target.value)} rows={3} placeholder="What happened when you tried this? We never invent stories."
              className="mt-2 w-full rounded-xl border border-line2 bg-soft p-3 text-[14px]" />
          </details>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button className="btn btn-primary" disabled={!canBuild || busy} onClick={() => build(false)}>Build my story plan →</button>
            <button data-tour="sample" className="btn btn-ghost" disabled={busy} onClick={() => build(true)}>✦ Try with a sample report</button>
          </div>
          <p className="text-[12.5px] text-muted mt-2">Takes about 30 seconds. Nothing is posted without your approval. The sample is a demo digest of real, cited public reports.</p>
          {err && <p className="mt-3 text-[13px] text-red-700 bg-red-50 rounded-lg p-3">{err}</p>}
        </section>

        <aside data-tour="context" className="space-y-4">
          <div className="card p-4">
            <div className="flex justify-between items-center"><span className="label">Brand</span>
              <button className="text-[12.5px] text-primary font-medium" onClick={() => setEditBrand(!editBrand)}>{editBrand ? "Done" : "Edit kit"}</button></div>
            {editBrand ? (
              <div className="mt-2 space-y-2 text-[13px]">
                <input aria-label="Brand name" className="w-full border border-line2 rounded-lg px-2 py-1.5" value={brandName} onChange={(e) => setBrandName(e.target.value)} />
                <input aria-label="Tone" className="w-full border border-line2 rounded-lg px-2 py-1.5" value={tone} onChange={(e) => setTone(e.target.value)} />
                <input aria-label="Banned phrases" className="w-full border border-line2 rounded-lg px-2 py-1.5" value={banned} onChange={(e) => setBanned(e.target.value)} />
              </div>
            ) : (
              <div className="mt-2"><div className="font-semibold text-heading">{brandName}</div>
                <div className="text-[13px] text-muted">{tone} · {banned.split(",").filter((s) => s.trim()).length} banned phrases</div></div>
            )}
          </div>
          <div className="card p-4">
            <label htmlFor="aud" className="label">Who is it for?</label>
            <input id="aud" className="mt-2 w-full border border-line2 rounded-lg px-3 py-2 text-[14px]" value={audience} onChange={(e) => setAudience(e.target.value)} />
            <p className="text-[12px] text-muted mt-1.5">Guessed from your content. Change it if it's wrong.</p>
          </div>
          <div className="card p-4">
            <span className="label">AI model</span>
            <div className="mt-2 grid grid-cols-2 gap-1.5 bg-soft p-1 rounded-lg" role="radiogroup" aria-label="AI model">
              {(["claude", "gemini"] as const).map((p) => {
                const on = cfg[p] !== false; const m = cfg.models?.[p];
                return (
                  <button key={p} role="radio" aria-checked={provider === p} disabled={!on} onClick={() => pickProvider(p)}
                    className={`py-1.5 px-2 rounded-md text-left ${provider === p ? "bg-white shadow-sm" : ""} ${on ? "" : "opacity-40 cursor-not-allowed"}`}>
                    <div className={`text-[13px] font-semibold ${provider === p ? "text-primary" : "text-body2"}`}>{p === "claude" ? "Claude" : "Gemini"}</div>
                    <div className="text-[11px] text-muted leading-tight">{m ? `${m.write} + ${m.fast.replace(/^(Claude|Gemini) /, "")}` : p === "claude" ? "Opus 5.5 + Haiku 5.5" : "Flash + Flash-Lite"}</div>
                  </button>
                );
              })}
            </div>
            <p className="text-[12px] text-muted mt-2">Writes the chapters and rates hooks. Scoring, checks and advice are code, so they work the same on both. You can rebuild a plan with the other model later.</p>
          </div>
          <div className="card p-4">
            <span className="label">Goal</span>
            <div className="mt-2 grid grid-cols-3 gap-1.5 bg-soft p-1 rounded-lg">
              {GOALS.map((g) => (
                <button key={g.id} onClick={() => setGoal(g.id)} aria-pressed={goal === g.id}
                  className={`py-1.5 rounded-md text-[13px] font-semibold ${goal === g.id ? "bg-white shadow-sm text-primary" : "text-body2"}`}>{g.label}</button>
              ))}
            </div>
            <p className="text-[12px] text-muted mt-2">{GOALS.find((g) => g.id === goal)!.hint}</p>
          </div>
          <div className="card p-4">
            <div className="flex justify-between items-center"><span className="label">Writes like you</span>
              <button className="text-[12.5px] text-primary font-medium" onClick={() => setShowVoice(!showVoice)}>Update voice</button></div>
            <ul className="mt-2 flex flex-wrap gap-1.5">{["Short sentences", "No emojis", "First person", "Ends with a question"].map((r) => <li key={r} className="pill bg-pale text-primary">{r}</li>)}</ul>
            {showVoice && <textarea value={pastPosts} onChange={(e) => setPastPosts(e.target.value)} rows={4} placeholder="Paste 3–5 of your past posts…" className="mt-2 w-full rounded-lg border border-line2 p-2 text-[13px]" />}
          </div>
        </aside>
      </div>

      {busy && (
        <div className="fixed inset-0 z-50 bg-heading/30 backdrop-blur-sm grid place-items-center p-4">
          <div className="card p-6 w-full max-w-md fade-up">
            <div className="font-semibold text-heading text-[17px]">Building your story plan…</div>
            <ol className="mt-4 space-y-2.5">
              {STAGES.map((s, i) => (
                <li key={s} className={`flex items-center gap-3 text-[14px] ${i <= stage ? "text-heading" : "text-muted"}`}>
                  <span className={`w-5 h-5 rounded-full grid place-items-center text-[11px] ${i < stage ? "bg-ok-bg text-ok" : i === stage ? "bg-primary text-white animate-pulse" : "bg-line"}`}>{i < stage ? "✓" : i + 1}</span>{s}
                </li>
              ))}
            </ol>
            <div className="mt-5 h-1.5 rounded-full shimmer" />
          </div>
        </div>
      )}
    </div>
  );
}
