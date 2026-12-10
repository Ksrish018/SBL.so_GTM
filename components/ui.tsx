"use client";
import type { ChapterStatus, ChannelId, FitLabel } from "@/lib/types";
import { CHANNELS } from "@/lib/engine/channels";

export function StatusChip({ s }: { s: ChapterStatus }) {
  const m: Record<string, [string, string]> = {
    approved: ["bg-ok-bg text-ok", "Approved"], ready: ["bg-pale text-primary", "Ready"],
    needs_review: ["bg-warn-bg text-warn", "Needs review"], draft: ["bg-draft-bg text-draft", "Draft"],
    published_sim: ["bg-ok-bg text-ok", "Published (sim)"], measured: ["bg-ok-bg text-ok", "Measured"], advised: ["bg-ok-bg text-ok", "Advised"],
  };
  const [cls, label] = m[s] ?? m.draft;
  return <span className={`pill ${cls}`}>{s === "approved" ? "✓ " : s === "needs_review" ? "! " : ""}{label}</span>;
}

export function FitChip({ f }: { f: FitLabel }) {
  const cls = f === "Strong fit" ? "bg-ok-bg text-ok" : f === "Worth testing" ? "bg-pale text-primary" : "bg-draft-bg text-draft";
  return <span className={`pill ${cls}`}>{f}</span>;
}

export function ChannelTag({ ch, small }: { ch: ChannelId; small?: boolean }) {
  const c = CHANNELS[ch].color;
  return <span className={`pill ${small ? "text-[11px]" : ""}`} style={{ background: c.bg, color: c.text }}><span className="w-1.5 h-1.5 rounded-full" style={{ background: c.dot }} />{CHANNELS[ch].display}</span>;
}

export function SampleChip() {
  return <span className="pill bg-warn-bg text-warn" title="Simulated metrics, not real platform data">◷ Sample data</span>;
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return <div className="space-y-3"><div className="h-8 w-72 rounded-lg shimmer" /><div className="h-40 rounded-xl shimmer" /><div className="text-muted text-[13px]">{label}</div></div>;
}

export function Missing() {
  return <div className="card p-8 text-center"><div className="font-semibold text-heading">This story plan isn't here anymore</div>
    <p className="text-muted mt-1">The demo store resets when the server restarts. Start again from the sample in one click.</p>
    <a href="/new" className="btn btn-primary mt-4">Add content</a></div>;
}
