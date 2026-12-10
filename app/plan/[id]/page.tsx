"use client";
import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useCampaign, api } from "@/lib/client";
import type { Campaign, Chapter, ChannelId } from "@/lib/types";
import { CHANNELS, ROLE_LABEL } from "@/lib/engine/channels";
import { finalize } from "@/lib/engine/plan";
import { fmtDate } from "@/lib/engine/arc";
import { scoreWords, bestForHook } from "@/lib/engine/score";
import { ChannelTag, FitChip, Loading, Missing, StatusChip } from "@/components/ui";
import PostPreview from "@/components/PostPreview";
import WeightsDrawer from "@/components/WeightsDrawer";

const ARC = ["Hook", "Reveal", "Twist", "Test", "Your turn", "Payoff"];
const ANGLE_ICON: Record<string, string> = { surprising: "⚡", myth: "◐", mistake: "⚠", howto: "✓", story: "✎" };

export default function StoryPlan({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { c, setC, missing } = useCampaign(id);
  const [sel, setSel] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [weights, setWeights] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);
  // Guided tour can select a chapter (e.g. LinkedIn Ch 3) even before the plan has loaded.
  const [pending, setPending] = useState<{ channel: string; n: number } | null>(null);
  useEffect(() => {
    const on = (e: Event) => setPending((e as CustomEvent).detail);
    window.addEventListener("tour:select", on);
    return () => window.removeEventListener("tour:select", on);
  }, []);
  useEffect(() => {
    if (!pending || !c) return;
    const ch = c.chapters.find((x) => x.channel === pending.channel && x.n === pending.n);
    if (ch) { setSel(ch.id); setPending(null); }
  }, [pending, c]);

  const lanes = useMemo(() => (c ? c.channelPlans.map((p) => ({ p, chapters: c.chapters.filter((x) => x.channel === p.channel).sort((a, b) => a.n - b.n) })) : []), [c]);
  if (missing) return <Missing />;
  if (!c) return <Loading label="Loading your story plan…" />;
  const selected = c.chapters.find((x) => x.id === sel) ?? lanes[0]?.chapters[0];
  const enabledCount = c.channelPlans.filter((p) => p.enabled).length;

  const replaceChapter = (ch: Chapter) => setC({ ...c, chapters: c.chapters.map((x) => (x.id === ch.id ? ch : x)) });
  const pickHook = (i: number) => {
    if (!selected) return;
    const best = bestForHook(selected.candidates, i);
    replaceChapter(finalize({ ...selected, selectedHook: i, cta: best?.cta ?? selected.cta, status: selected.status === "approved" ? "ready" : selected.status }, c, true));
  };
  const pickCta = (i: number) => selected && replaceChapter(finalize({ ...selected, cta: i }, c, true));
  const toggle = (ch: ChannelId) => setC({ ...c, channelPlans: c.channelPlans.map((p) => (p.channel === ch ? { ...p, enabled: !p.enabled } : p)) });
  async function quickEdit(type: string) {
    if (!selected) return;
    setEditing(type);
    try { const next = await api<Campaign>(`/api/chapter/${selected.id}/edit`, { campaignId: c!.id, type }, c!.id); setC(next, false); }
    finally { setEditing(null); }
  }

  return (
    <div className="fade-up">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="label">Story plan</div>
          <h1 className="text-[28px] md:text-[32px] font-bold tracking-tight mt-1">Story plan for {c.extract.title}</h1>
          <div className="flex flex-wrap gap-2 mt-3">
            <span className="pill bg-white border border-line text-body2">{c.source.label}</span>
            {c.source.pages && <span className="pill bg-white border border-line text-body2">{c.source.pages} pages</span>}
            <span className="pill bg-white border border-line text-body2">For: {c.audience}</span>
            <span className="pill bg-pale text-primary">Goal: {c.goal}</span>
            <span className="pill bg-soft border border-line text-muted" title="How the drafts were written">{c.aiMode === "live" ? `✦ Written live by ${c.aiModel ?? "AI"}` : c.aiMode === "fixture" ? `✦ Demo fixture (${c.aiModel ?? "AI"} output, cached)` : "Template drafts (no AI)"}</span>
            <button className="pill bg-white border border-line2 text-primary hover:bg-pale disabled:opacity-50" disabled={rebuilding}
              onClick={async () => {
                const other = c.provider === "gemini" ? "claude" : "gemini";
                if (!confirm(`Rebuild every chapter with ${other === "claude" ? "Claude" : "Gemini"}? Your edits to chapters will be replaced.`)) return;
                setRebuilding(true);
                try { setC(await api<Campaign>("/api/plan", { campaignId: c.id, campaign: c, provider: other }, c.id), false); } finally { setRebuilding(false); }
              }}>
              {rebuilding ? "Rebuilding…" : `⇄ Rebuild with ${c.provider === "gemini" ? "Claude" : "Gemini"}`}
            </button>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-ghost" onClick={() => setWeights(true)}><span aria-hidden>⚙</span> Scoring weights{c.weightOverrides && " (edited)"}</button>
          <Link href={`/review/${c.id}`} className="btn btn-primary">Send to review →</Link>
        </div>
      </header>

      {/* A. What we found */}
      <section data-tour="found" className="mt-8">
        <h2 className="text-[18px] font-semibold">A. What we found</h2>
        <p className="mt-2 text-[15px] max-w-3xl">{c.extract.summary}</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 mt-4">
          {c.extract.angles.map((a) => (
            <div key={a.id} className="card p-3.5">
              <div className="flex items-center gap-2"><span className="w-6 h-6 rounded-md bg-pale text-primary grid place-items-center text-[12px]">{ANGLE_ICON[a.type]}</span><span className="label">{a.type === "howto" ? "How-to" : a.type}</span></div>
              <p className="text-[13.5px] text-heading mt-2 leading-snug">{a.text}</p>
              <p className="text-[11.5px] text-muted mt-2">{a.location}</p>
            </div>
          ))}
        </div>
      </section>

      {/* B. Where it belongs */}
      <section data-tour="spread" className="mt-8">
        <div className="flex items-baseline justify-between"><h2 className="text-[18px] font-semibold">B. Where it belongs</h2><span className="text-[13px] text-muted">All 7 channels, ranked for this content · {c.chapters.filter((x) => c.channelPlans.find((p) => p.channel === x.channel)?.enabled).length} chapters</span></div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3 mt-4">
          {c.channelPlans.map((p) => (
            <div key={p.channel} className={`card p-3.5 flex flex-col ${p.enabled ? "" : "opacity-50"}`}>
              <div className="flex items-center justify-between"><span className="text-[12px] text-muted font-semibold">#{p.rank}</span>
                <label className="relative inline-flex items-center cursor-pointer" title={p.enabled ? "Switch off" : "Switch on"}>
                  <input type="checkbox" className="sr-only peer" checked={p.enabled} onChange={() => toggle(p.channel)} aria-label={`Use ${CHANNELS[p.channel].display}`} />
                  <span className="w-8 h-[18px] bg-line2 rounded-full peer-checked:bg-primary transition after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:w-[14px] after:h-[14px] after:bg-white after:rounded-full after:transition peer-checked:after:translate-x-[14px]" />
                </label>
              </div>
              <div className="font-semibold text-heading mt-1.5 text-[14px]">{CHANNELS[p.channel].display}</div>
              <div className="mt-1.5"><FitChip f={p.fitLabel} /></div>
              <div className="text-[12.5px] text-body2 mt-2">{p.cadence} chapter{p.cadence > 1 ? "s" : ""}</div>
              <p className="text-[12px] text-muted mt-1 leading-snug flex-1">{p.reason}</p>
              {p.tip && <p className="text-[12px] mt-2 rounded-md bg-soft p-2 text-body2">💡 {p.tip}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* C. The story */}
      <div className="grid xl:grid-cols-[1fr_440px] gap-6 mt-8 items-start">
        <section data-tour="lanes" className="min-w-0">
          <h2 className="text-[18px] font-semibold">C. The story, chapter by chapter</h2>
          <div className="mt-3 card p-3 flex items-center gap-1 scroll-x text-[12.5px]">
            {ARC.map((a, i) => (
              <div key={a} className="flex items-center gap-1 shrink-0"><span className="px-2.5 py-1 rounded-full bg-pale text-primary font-semibold">{a}</span><span className="text-muted">wk {i < 2 ? 1 : i < 5 ? 2 : 3}</span>{i < ARC.length - 1 && <span className="text-line2 mx-1">→</span>}</div>
            ))}
          </div>
          <div className="mt-4 space-y-4">
            {lanes.filter((l) => l.p.enabled).slice(0, showAll ? 7 : 3).map(({ p, chapters }) => (
              <div key={p.channel} className="card p-4">
                <div className="flex items-center justify-between"><div className="flex items-center gap-2"><ChannelTag ch={p.channel} /><FitChip f={p.fitLabel} /></div><span className="text-[12px] text-muted">{CHANNELS[p.channel].nativeFormat}</span></div>
                <div className="scroll-x flex gap-3 mt-3 pb-1">
                  {chapters.map((ch) => (
                    <button key={ch.id} onClick={() => setSel(ch.id)}
                      className={`text-left shrink-0 w-[250px] rounded-xl border p-3 transition ${selected?.id === ch.id ? "border-primary ring-2 ring-primary/20 bg-pale/40" : "border-line hover:border-line2 bg-white"}`}>
                      <div className="flex justify-between items-center"><span className="label !text-primary">Ch {ch.n} · {ROLE_LABEL[ch.role]}</span><span className={`w-2 h-2 rounded-full ${ch.status === "approved" ? "bg-green-600" : ch.status === "needs_review" ? "bg-amber-500" : ch.status === "ready" ? "bg-primary" : "bg-line2"}`} aria-hidden /></div>
                      <div className="font-semibold text-heading text-[13.5px] mt-1.5 leading-snug line-clamp-2">{ch.title}</div>
                      <div className="text-[12px] text-muted mt-1">{CHANNELS[ch.channel].nativeFormat.split(" (")[0]} · {fmtDate(ch.scheduledAt)}</div>
                      {ch.teases && <div className="text-[12px] text-body2 mt-2 border-t border-line pt-2 line-clamp-2"><b>Teases:</b> {ch.teases}</div>}
                      <div className="mt-2 flex items-center gap-1.5"><StatusChip s={ch.status} />{ch.originRule && <span className="pill bg-ok-bg text-ok">+ {ch.originRule}</span>}</div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {enabledCount > 3 && (
              <button className="btn btn-ghost w-full" onClick={() => setShowAll(!showAll)}>{showAll ? "Show top 3 channels" : `Show all ${enabledCount} channels`}</button>
            )}
          </div>
        </section>

        {weights && <WeightsDrawer c={c} onApply={(n) => setC(n)} onClose={() => setWeights(false)} />}
        {selected && <SidePanel c={c} ch={selected} onHook={pickHook} onCta={pickCta} onEdit={quickEdit} editing={editing} />}
      </div>
    </div>
  );
}

function SidePanel({ c, ch, onHook, onCta, onEdit, editing }: { c: Campaign; ch: Chapter; onHook: (i: number) => void; onCta: (i: number) => void; onEdit: (t: string) => void; editing: string | null }) {
  const [scoring, setScoring] = useState(false);
  const spec = CHANNELS[ch.channel];
  const hookBest = ch.hooks.map((_, i) => bestForHook(ch.candidates, i)?.score ?? 0);
  const rec = ch.candidates.filter((x) => !x.ruleFail).sort((a, b) => b.score - a.score)[0];
  return (
    <aside className="card p-5 xl:sticky xl:top-[70px] max-h-none xl:max-h-[calc(100vh-90px)] overflow-y-auto">
      <div className="flex items-center justify-between"><ChannelTag ch={ch.channel} /><StatusChip s={ch.status} /></div>
      <div className="label mt-3">Ch {ch.n} · {ROLE_LABEL[ch.role]} · {fmtDate(ch.scheduledAt)}</div>
      <h3 className="font-semibold text-[16px] mt-1">{ch.title}</h3>

      <div className="mt-4 rounded-xl border border-line p-4 bg-white"><PostPreview ch={ch} brand={c.brand} /></div>

      <div data-tour="hooks" className="mt-5"><div className="label">Pick a hook</div>
        <div className="mt-2 space-y-2">
          {ch.hooks.map((h, i) => (
            <button key={i} onClick={() => onHook(i)} className={`w-full text-left rounded-lg border p-3 ${ch.selectedHook === i ? "border-primary bg-pale/50" : "border-line hover:border-line2"}`}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="pill bg-white border border-line text-body2 capitalize">{h.approach}</span>
                {rec?.hook === i && <span className="pill bg-primary text-white">Recommended</span>}
                {ch.variantB === i && rec?.hook !== i && <span className="pill bg-pale text-primary">Variant B</span>}
                <span className="text-[12px] text-muted ml-auto">{scoreWords(hookBest[i])}</span>
              </div>
              <p className="text-[13.5px] text-heading mt-1.5">{h.text}</p>
            </button>
          ))}
        </div>
      </div>

      <div data-tour="cta" className="mt-5"><div className="label">Call to action</div>
        <div className="mt-2 space-y-1.5">
          {ch.ctaOptions.map((o, i) => {
            const cand = ch.candidates.find((x) => x.hook === ch.selectedHook && x.cta === i);
            const fail = cand?.ruleFail;
            return (
              <button key={i} disabled={!!fail} onClick={() => onCta(i)} title={fail}
                className={`w-full text-left rounded-lg border px-3 py-2 text-[13.5px] ${fail ? "opacity-50 cursor-not-allowed bg-soft border-line" : ch.cta === i ? "border-primary bg-pale/50" : "border-line hover:border-line2"}`}>
                <span className="font-medium text-heading">{o.text}</span> <span className="text-[11.5px] text-muted">· {o.rung.replace("_", " ")}</span>
                {fail && <div className="text-[12px] text-warn mt-0.5">⊘ {fail}</div>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5"><div className="label">Suggestions</div>
        <ul className="mt-2 space-y-1.5 text-[13.5px]">{ch.suggestions.map((s, i) => <li key={i} className="flex gap-2"><span className="text-primary">→</span><span>{s.text}</span></li>)}</ul>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {[["shorter", "Shorter"], ["direct", "More direct"], ["question", "Add a question"], ["rewrite", "Rewrite"]].map(([t, l]) => (
          <button key={t} className="btn btn-ghost !min-h-[34px] !px-3 !text-[13px]" disabled={!!editing} onClick={() => onEdit(t)}>{editing === t ? "Working…" : l}</button>
        ))}
      </div>

      <div data-tour="checks" className="mt-5"><div className="label">Checks</div>
        <ul className="mt-2 space-y-1.5">
          {ch.checks.map((k) => (
            <li key={k.id} className="flex gap-2.5 text-[13.5px]">
              <span className={`w-5 h-5 shrink-0 rounded-full grid place-items-center text-[11px] font-bold ${k.pass ? "bg-ok-bg text-ok" : "bg-warn-bg text-warn"}`}>{k.pass ? "✓" : "!"}</span>
              <span><b className="text-heading">{k.label}</b> <span className="text-body2">· {k.detail}</span>
                {k.id === "claims" && !k.pass && <button className="block mt-1 text-[12.5px] font-semibold text-primary hover:underline" disabled={!!editing} onClick={() => onEdit("remove_unsourced")}>{editing === "remove_unsourced" ? "Removing…" : "Remove the unsourced sentence"}</button>}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5 rounded-xl border border-line">
        <button className="w-full flex justify-between items-center px-4 py-3 text-[13.5px] font-semibold text-heading" onClick={() => setScoring(!scoring)} aria-expanded={scoring}>
          See scoring <span className="text-muted">{scoring ? "−" : "+"}</span>
        </button>
        {scoring && (
          <div className="px-4 pb-4 text-[12.5px]">
            <table className="w-full">
              <thead><tr className="text-muted text-left"><th className="font-medium py-1">Factor</th><th className="font-medium">Rating</th><th className="font-medium">× Weight</th><th className="font-medium">Why</th></tr></thead>
              <tbody>
                {ch.scoreBreakdown.map((f) => (
                  <tr key={f.key} className="border-t border-line align-top"><td className="py-1.5 font-medium text-heading">{f.label}</td><td>{f.rating}/5</td><td>{f.weight}</td><td className="text-muted">{f.reason}</td></tr>
                ))}
                <tr className="border-t border-line2 font-semibold text-heading"><td className="py-1.5">Total</td><td colSpan={3}>{ch.score.toFixed(2)} / 5 · {scoreWords(ch.score)}</td></tr>
              </tbody>
            </table>
            <p className="text-muted mt-2">{spec.display} weights are starting values; past results update them. Greyed CTAs failed a platform rule.</p>
          </div>
        )}
      </div>
    </aside>
  );
}
