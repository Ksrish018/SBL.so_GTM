"use client";
import { useState } from "react";
import type { Campaign, ChannelId } from "@/lib/types";
import { CHANNELS, CHANNEL_IDS } from "@/lib/engine/channels";
import { finalize } from "@/lib/engine/plan";

const KEYS = ["hook", "format", "cta", "proof", "rules", "past"] as const;
type W = Record<(typeof KEYS)[number], number>;

/** Debug drawer (PRD §7.3): edit per-channel post-score weights. Rows must sum to 100; Apply re-scores every unapproved chapter in code. */
export default function WeightsDrawer({ c, onApply, onClose }: { c: Campaign; onApply: (next: Campaign) => void; onClose: () => void }) {
  const init = () => Object.fromEntries(CHANNEL_IDS.map((ch) => [ch, { ...(c.weightOverrides?.[ch] ?? CHANNELS[ch].postWeights) }])) as Record<ChannelId, W>;
  const [w, setW] = useState<Record<ChannelId, W>>(init);
  const sum = (ch: ChannelId) => KEYS.reduce((s, k) => s + (Number(w[ch][k]) || 0), 0);
  const valid = CHANNEL_IDS.every((ch) => sum(ch) === 100);
  const changed = CHANNEL_IDS.filter((ch) => KEYS.some((k) => w[ch][k] !== CHANNELS[ch].postWeights[k]));

  function apply(reset = false) {
    const overrides = reset ? undefined : Object.fromEntries(changed.map((ch) => [ch, w[ch]])) as Campaign["weightOverrides"];
    const base = { ...c, weightOverrides: overrides };
    const before = new Map(c.chapters.map((x) => [x.id, x.selectedHook]));
    base.chapters = c.chapters.map((x) => (x.status === "approved" ? x : finalize(x, base, false)));
    const flipped = base.chapters.filter((x) => before.get(x.id) !== x.selectedHook).length;
    onApply(base);
    const n = base.chapters.filter((x) => x.status !== "approved").length;
    alertMsg(reset ? "Weights reset to the starting values." : `Re-scored ${n} chapter${n === 1 ? "" : "s"} · ${flipped} changed ${flipped === 1 ? "its" : "their"} recommended hook.`);
  }
  const [msg, alertMsg] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-heading/30 backdrop-blur-[2px]" onClick={onClose} role="dialog" aria-modal aria-label="Scoring weights">
      <div className="h-full w-full max-w-[680px] bg-white shadow-2xl p-6 overflow-y-auto fade-up" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-start">
          <div><div className="label">Debug drawer</div><h2 className="text-[20px] font-semibold mt-1">Post-score weights by channel</h2>
            <p className="text-[13px] text-body2 mt-1">Starting values from the PRD. Each row must add up to 100. Apply re-scores every unapproved chapter instantly (code only, no AI).</p></div>
          <button className="btn btn-ghost !min-h-[34px]" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="scroll-x mt-5">
          <table className="w-full text-[13px] min-w-[560px]">
            <thead><tr className="text-left text-muted"><th className="py-2 font-medium">Channel</th>{KEYS.map((k) => <th key={k} className="font-medium capitalize text-center">{k === "cta" ? "CTA" : k}</th>)}<th className="font-medium text-center">Sum</th></tr></thead>
            <tbody>
              {CHANNEL_IDS.map((ch) => (
                <tr key={ch} className="border-t border-line">
                  <td className="py-2 font-medium text-heading whitespace-nowrap pr-2">{CHANNELS[ch].display}</td>
                  {KEYS.map((k) => (
                    <td key={k} className="px-1 text-center">
                      <input type="number" min={0} max={100} value={w[ch][k]} aria-label={`${CHANNELS[ch].display} ${k} weight`}
                        onChange={(e) => setW({ ...w, [ch]: { ...w[ch], [k]: Math.max(0, Math.min(100, Number(e.target.value) || 0)) } })}
                        className={`w-14 rounded-md border px-1.5 py-1 text-center ${w[ch][k] !== CHANNELS[ch].postWeights[k] ? "border-primary bg-pale" : "border-line2"}`} />
                    </td>
                  ))}
                  <td className={`text-center font-semibold ${sum(ch) === 100 ? "text-ok" : "text-red-700"}`}>{sum(ch)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!valid && <p className="mt-3 text-[13px] text-red-700" role="alert">Every row must add up to 100 before you can apply.</p>}
        {msg && <p className="mt-3 text-[13px] text-primary font-medium" role="status">{msg}</p>}
        <div className="flex gap-2 mt-5">
          <button className="btn btn-primary" disabled={!valid} onClick={() => apply(false)}>Apply and re-score</button>
          <button className="btn btn-ghost" onClick={() => { setW(Object.fromEntries(CHANNEL_IDS.map((ch) => [ch, { ...CHANNELS[ch].postWeights }])) as Record<ChannelId, W>); apply(true); }}>Reset to starting values</button>
        </div>
        <p className="text-[12px] text-muted mt-4">Approved chapters keep their scores. Overrides are saved with this plan only.</p>
      </div>
    </div>
  );
}
