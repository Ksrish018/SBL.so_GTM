"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, cacheCampaign } from "@/lib/client";
import type { Campaign } from "@/lib/types";

/**
 * In-app guided tour (~3 minutes). It runs on the real app: creates a sample plan, then walks the four screens,
 * spotlighting one feature per step with what it does and why it exists. Steps can run code (create the plan,
 * select a chapter, approve + simulate) so the demo never depends on the presenter clicking the right thing.
 */
type Ctx = { id: string | null };
type Step = {
  target: string; screen: string; title: string; what: string; why: string;
  path?: (c: Ctx) => string; enter?: (c: Ctx) => Promise<string | void>; secs?: number;
};

async function newSampleCampaign(): Promise<string> {
  let c = await api<Campaign>("/api/extract", { sample: true, goal: "leads" });
  cacheCampaign(c);
  c = await api<Campaign>("/api/plan", { campaignId: c.id, campaign: c }, c.id);
  cacheCampaign(c);
  return c.id;
}
async function approveAndSimulate(id: string) {
  const c = await fetch(`/api/campaign/${id}`).then((r) => r.json()) as Campaign;
  const ready = c.chapters.filter((x) => x.status === "ready").map((x) => x.id);
  if (ready.length) await api("/api/approve", { campaignId: id, chapterIds: ready }, id);
  const s = await api<Campaign>("/api/simulate", { campaignId: id }, id);
  cacheCampaign(s);
}
const select = (channel: string, n: number) => window.dispatchEvent(new CustomEvent("tour:select", { detail: { channel, n } }));

export const STEPS: Step[] = [
  { screen: "Why Storyline", target: "hero", path: () => "/new", secs: 13,
    title: "One piece of content. Weeks of stories.",
    what: "Founders write one good report, post it once, on one channel, with the same text everywhere. It's gone in days.",
    why: "Leads = Ideas × Channels × Audience fit × Action rate. Storyline moves each term: Spread (every channel), Sharpen (the right hook and CTA per channel) and Steer (what to do after results)." },
  { screen: "1 · Add content", target: "sources", path: () => "/new", secs: 10,
    title: "Start from whatever you already have",
    what: "Paste text, upload a PDF or DOCX, drop a blog link (Firecrawl), a YouTube link or a voice note (Gemini transcribes both).",
    why: "Founders' best ideas live in reports, talks and voice memos, not in neat drafts. Every input ends up as the same clean source text." },
  { screen: "1 · Add content", target: "context", path: () => "/new", secs: 11,
    title: "Brand, audience and goal steer everything",
    what: "Banned phrases and your voice rules become checks. The goal (Leads, Engagement, Awareness) changes the channel weights.",
    why: "\"Leads\" favours LinkedIn and email; \"Awareness\" lifts X and video. Same content, different plan, for a stated reason." },
  { screen: "1 · Add content", target: "sample", path: () => "/new", secs: 10,
    title: "The demo uses a real, cited sample",
    what: "A short digest of three public cold-email reports (Instantly, Belkins, Smartlead). Every number is cited; the one story is labelled fictional.",
    why: "A demo built on made-up numbers would undercut the product's core promise. Next, the tour builds the plan for you.",
    enter: async () => {} },
  { screen: "2 · Story plan", target: "found", secs: 12,
    path: (c) => `/plan/${c.id}`, enter: async (c) => (c.id ? undefined : newSampleCampaign()),
    title: "What we found: angles and traced claims",
    what: "Gemini pulls 5 angles (surprising, myth, mistake, how-to, story) and claims. Each claim keeps a verbatim quote and its location.",
    why: "AI runs at two steps only (extract and write). Quotes are checked as exact substrings of the source, so no number can be invented." },
  { screen: "2 · Story plan", target: "spread", path: (c) => `/plan/${c.id}`, secs: 13,
    title: "Spread: every channel, ranked for this content",
    what: "All 7 channels get at least one chapter. A score (audience, content fit, goal, measurability, effort, safety, past results) sets order and cadence.",
    why: "Mentors asked for all channels. Fit is shown in words (Strong fit, Worth testing, Light touch), not fake-precise percentages. Light touch still gets a chapter plus a tip." },
  { screen: "2 · Story plan", target: "lanes", path: (c) => `/plan/${c.id}`, secs: 12,
    title: "A story in chapters, not one post",
    what: "Each channel is a lane on an arc: Hook → Reveal → Twist → Test → Your turn → Payoff over 3 weeks. Every chapter teases the next.",
    why: "A series gives many draws per idea and builds anticipation. Diversity rules stop chapters repeating each other." },
  { screen: "2 · Story plan", target: "hooks", path: (c) => `/plan/${c.id}`, secs: 13, enter: async () => { select("linkedin", 1); },
    title: "Sharpen: three hooks, scored per channel",
    what: "Every chapter gets a Data, a Story and a Contrarian hook. Code scores each hook × CTA with that channel's weights (X weighs the hook most, Reddit weighs proof and rules).",
    why: "\"Content should differ per channel\" is only useful if something decides how. Recommended is the top score; Variant B is kept for a re-test." },
  { screen: "2 · Story plan", target: "cta", path: (c) => `/plan/${c.id}`, secs: 11,
    title: "Platform rules are built in",
    what: "The greyed CTA put a link in the LinkedIn post body. It fails a rule, so it can never be recommended. Reddit gets no links at all.",
    why: "LinkedIn shows fewer people posts with links, and Reddit removes self-promotion. Following the rules is part of reach." },
  { screen: "2 · Story plan", target: "checks", path: (c) => `/plan/${c.id}`, secs: 13, enter: async () => { select("linkedin", 3); },
    title: "Checks catch what AI gets wrong",
    what: "This chapter has a \"2%\" that no source supports, so it's flagged Needs review. One click removes the sentence. See scoring shows every factor × weight.",
    why: "Trust is the product: every number must trace to a quoted claim, and the scoring is open, not a black box." },
  { screen: "3 · Approve and schedule", target: "approve", path: (c) => `/review/${c.id}`, secs: 12,
    title: "Nothing goes out without you",
    what: "Approve all only approves Ready posts; flagged ones need a human. Each chapter gets a tracking link (sbl.so/r/li-2) that logs real clicks.",
    why: "LinkedIn's terms ban automation, so Storyline never auto-posts. Tracked links turn \"did it work?\" into numbers." },
  { screen: "3 · Approve and schedule", target: "calendar", path: (c) => `/review/${c.id}`, secs: 10,
    title: "A calendar that respects reality",
    what: "Chapters land on each channel's best times, never on 24–25 Dec, max one per channel per day. Drag to move; checks re-run.",
    why: "Good content posted on Christmas Day is wasted. Next, the tour approves the ready posts and simulates week 1.",
    enter: async () => {} },
  { screen: "4 · Results", target: "kpis", path: (c) => `/results/${c.id}`, secs: 11, enter: async (c) => { if (c.id) await approveAndSimulate(c.id); },
    title: "Results, honestly labelled",
    what: "Reach, engagements, clicks and leads per chapter. Everything simulated wears a Sample data chip; real clicks from tracking links are counted separately.",
    why: "Simulated numbers that look real would mislead judges and users. Honesty is a feature." },
  { screen: "4 · Results", target: "bars", path: (c) => `/results/${c.id}`, secs: 10,
    title: "See which chapter carried the story",
    what: "LinkedIn Ch 2 (the Reveal) wins at about 2× its benchmark. Reddit brings readers but no leads. Upcoming chapters show dashed.",
    why: "The summary is written from the numbers in the data; Gemini may reword it but can't add a number." },
  { screen: "4 · Results", target: "nextmove", path: (c) => `/results/${c.id}`, secs: 14,
    title: "Steer: your next move, with the reason",
    what: "Sequel, New format and Change cards come from advisor rules. Each cites its metric and rule (e.g. \"Ch 2 engagement 2.1× benchmark · A3\"). Add to plan writes the new chapter.",
    why: "Mentors asked what to do after posting. Results also feed back into scores (the learning loop), so the next plan is smarter." },
  { screen: "4 · Results", target: "leads", path: (c) => `/results/${c.id}`, secs: 13,
    title: "Warm readers flow to SBL's outbound",
    what: "Engagers get a lead score (comment +3, DM keyword +5, click +2, ICP ×1.5). At 8+ you can hand them to SBL, with your approval.",
    why: "Storyline is the warm-up layer before outbound: one idea, every channel, the right hook and CTA, and a clear next step." },
];

const TourCtx = createContext<{ start: () => void; active: boolean }>({ start: () => {}, active: false });
export const useTour = () => useContext(TourCtx);

export function TourProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [i, setI] = useState(-1);
  const [ctx, setCtx] = useState<Ctx>({ id: null });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [auto, setAuto] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const active = i >= 0;
  const step = active ? STEPS[i] : null;
  const ran = useRef(-1);

  const start = useCallback(() => { setCtx({ id: null }); ran.current = -1; setErr(""); setAuto(false); setI(0); }, []);
  const stop = useCallback(() => { setI(-1); setRect(null); setAuto(false); }, []);

  // ?tour=1 starts the tour (shareable link for judges). Read from window to avoid a Suspense boundary in the root layout.
  useEffect(() => { if (new URLSearchParams(window.location.search).get("tour") === "1") start(); }, [start]);

  // Enter step: run its action once, then navigate.
  useEffect(() => {
    if (!step || ran.current === i) return;
    ran.current = i; setElapsed(0); setRect(null);
    (async () => {
      try {
        setBusy(true); setErr("");
        let next = ctx;
        const r = await step.enter?.(ctx);
        if (typeof r === "string") { next = { id: r }; setCtx(next); }
        const p = step.path?.(next);
        if (p && pathname !== p) router.push(p);
        if (step.target === "hooks" || step.target === "checks") setTimeout(() => step.enter?.(next), 600);
      } catch (e) { setErr((e as Error).message || "Something went wrong. Press Next to continue."); }
      finally { setBusy(false); }
    })();
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  // Track the target element (pages load async, panels scroll).
  useEffect(() => {
    if (!step) return;
    let raf = 0; let last = ""; let lastScroll = 0; const t0 = performance.now();
    const tick = () => {
      const el = document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null;
      if (el) {
        // Keep re-centring for the first 1.5 s: content may still be loading or changing height (e.g. a chapter switch).
        const now = performance.now(), b0 = el.getBoundingClientRect();
        const off = b0.top < 70 || b0.bottom > window.innerHeight - 20;
        if (now - t0 < 1500 && off && now - lastScroll > 250) { el.scrollIntoView({ block: b0.height > window.innerHeight * 0.7 ? "start" : "center", behavior: "smooth" }); lastScroll = now; }
        const r = el.getBoundingClientRect();
        const key = [r.x, r.y, r.width, r.height].map(Math.round).join();
        if (key !== last) { last = key; setRect(r); }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step, pathname]);

  // Auto-play timer.
  useEffect(() => {
    if (!active || !auto || busy) return;
    const t = setInterval(() => setElapsed((e) => e + 0.1), 100);
    return () => clearInterval(t);
  }, [active, auto, busy, i]);
  useEffect(() => { if (auto && step && elapsed >= (step.secs ?? 11)) { if (i < STEPS.length - 1) setI(i + 1); else setAuto(false); } }, [elapsed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard: ← → Esc.
  useEffect(() => {
    if (!active) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") stop();
      if (e.key === "ArrowRight" && !busy) setI((x) => Math.min(x + 1, STEPS.length));
      if (e.key === "ArrowLeft" && !busy) setI((x) => Math.max(x - 1, 0));
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [active, busy, stop]);

  const total = STEPS.reduce((s, x) => s + (x.secs ?? 11), 0);
  const done = i >= STEPS.length;

  return (
    <TourCtx.Provider value={{ start, active }}>
      {children}
      {active && !done && step && <Overlay step={step} i={i} rect={rect} busy={busy} err={err} auto={auto} elapsed={elapsed} total={total}
        onNext={() => setI(i + 1)} onBack={() => setI(Math.max(0, i - 1))} onClose={stop} onAuto={() => setAuto(!auto)} />}
      {done && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-heading/50 p-4" role="dialog" aria-modal aria-label="Tour complete">
          <div className="card p-7 max-w-md text-center fade-up">
            <div className="w-12 h-12 rounded-full bg-ok-bg text-ok grid place-items-center text-2xl mx-auto">✓</div>
            <h2 className="text-[20px] font-semibold mt-3">That&apos;s Storyline</h2>
            <p className="text-body2 mt-2 text-[14.5px]">One idea, every channel, the right hook and CTA for each, and a clear next step after it goes live.</p>
            <div className="flex gap-2 justify-center mt-5">
              <button className="btn btn-ghost" onClick={start}>Replay tour</button>
              <button className="btn btn-primary" onClick={() => { stop(); router.push("/new"); }}>Try your own content</button>
            </div>
          </div>
        </div>
      )}
    </TourCtx.Provider>
  );
}

function Overlay({ step, i, rect, busy, err, auto, elapsed, total, onNext, onBack, onClose, onAuto }: {
  step: Step; i: number; rect: DOMRect | null; busy: boolean; err: string; auto: boolean; elapsed: number; total: number;
  onNext: () => void; onBack: () => void; onClose: () => void; onAuto: () => void;
}) {
  const pad = 8;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const mobile = vw < 640;
  const cardW = Math.min(400, vw - 24);
  let style: React.CSSProperties = { width: cardW };
  if (mobile || !rect) style = { ...style, left: 12, right: 12, bottom: 12, width: "auto" };
  else {
    const below = rect.bottom + pad + 12, above = rect.top - pad - 12;
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - cardW / 2), vw - cardW - 12);
    if (vh - below > 300) style = { ...style, top: below, left };
    else if (above > 300) style = { ...style, bottom: vh - above, left };
    else style = { ...style, top: Math.max(12, Math.min(vh - 340, rect.top)), left: rect.right + cardW + 24 < vw ? rect.right + 16 : Math.max(12, rect.left - cardW - 16) };
  }
  const elapsedTotal = STEPS.slice(0, i).reduce((s, x) => s + (x.secs ?? 11), 0) + (auto ? elapsed : 0);
  const mins = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  return (
    <div className="fixed inset-0 z-[70]" aria-live="polite">
      {/* Dim everything except the spotlight. Clicks outside the card are blocked so the demo stays on rails. */}
      {rect ? (
        <div className="fixed rounded-[14px] transition-all duration-300 ease-out pointer-events-none ring-2 ring-primary"
          style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: "0 0 0 9999px rgba(15,23,42,.55)" }} />
      ) : <div className="fixed inset-0 bg-heading/55" />}
      <div className="fixed inset-0" onClick={(e) => e.stopPropagation()} />
      <section role="dialog" aria-label={`Tour step ${i + 1} of ${STEPS.length}: ${step.title}`}
        className="fixed bg-white rounded-[14px] shadow-2xl border border-line p-5 fade-up" style={style}>
        <div className="flex items-center justify-between gap-2">
          <span className="pill bg-pale text-primary">{step.screen}</span>
          <span className="text-[12px] text-muted">Step {i + 1} of {STEPS.length} · {mins(elapsedTotal)} / {mins(total)}</span>
        </div>
        <h3 className="font-semibold text-[16.5px] mt-3 leading-snug">{step.title}</h3>
        <p className="text-[13.5px] text-body mt-2 leading-relaxed">{step.what}</p>
        <div className="mt-3 rounded-lg bg-soft border border-line px-3 py-2.5">
          <div className="label !text-primary">Why it&apos;s here</div>
          <p className="text-[13px] text-body2 mt-1 leading-relaxed">{step.why}</p>
        </div>
        {busy && <p className="text-[12.5px] text-muted mt-2 flex items-center gap-2"><span className="w-3 h-3 rounded-full border-2 border-primary border-t-transparent animate-spin" />Preparing this screen…</p>}
        {err && <p className="text-[12.5px] text-red-700 mt-2" role="alert">{err}</p>}
        <div className="mt-3 h-1 rounded-full bg-line overflow-hidden">
          <div className="h-full bg-primary transition-[width] duration-100" style={{ width: `${auto ? Math.min(100, (elapsed / (step.secs ?? 11)) * 100) : ((i + 1) / STEPS.length) * 100}%` }} />
        </div>
        <div className="flex items-center gap-2 mt-3">
          <button className="btn btn-ghost !min-h-[36px] !px-3 !text-[13px]" onClick={onAuto} aria-pressed={auto}>{auto ? "❚❚ Pause" : "▶ Auto-play"}</button>
          <button className="text-[13px] text-muted hover:text-heading px-1" onClick={onClose}>Exit</button>
          <div className="ml-auto flex gap-2">
            <button className="btn btn-ghost !min-h-[36px] !px-3 !text-[13px]" disabled={i === 0 || busy} onClick={onBack}>Back</button>
            <button className="btn btn-primary !min-h-[36px] !px-4 !text-[13px]" disabled={busy} onClick={onNext} autoFocus>{i === STEPS.length - 1 ? "Finish" : "Next →"}</button>
          </div>
        </div>
      </section>
    </div>
  );
}
