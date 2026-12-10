"use client";
import { use, useState } from "react";
import Link from "next/link";
import { api, useCampaign } from "@/lib/client";
import type { Campaign } from "@/lib/types";
import { CHANNELS, ROLE_LABEL } from "@/lib/engine/channels";
import { fmtDate } from "@/lib/engine/arc";
import { ChannelTag, Loading, Missing, StatusChip } from "@/components/ui";
import Calendar from "@/components/Calendar";
import { finalize } from "@/lib/engine/plan";

const DOMAIN = process.env.NEXT_PUBLIC_SHORTLINK_DOMAIN ?? "sbl.so/r";

export default function Review({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { c, setC, missing } = useCampaign(id);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  if (missing) return <Missing />;
  if (!c) return <Loading />;

  const enabled = new Set(c.channelPlans.filter((p) => p.enabled).map((p) => p.channel));
  const chapters = c.chapters.filter((x) => enabled.has(x.channel)).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const ready = chapters.filter((x) => x.status === "ready");
  const flagged = chapters.flatMap((x) => x.checks.filter((k) => !k.pass).map((k) => ({ ch: x, k }))).slice(0, 3);
  const dates = chapters.map((x) => x.scheduledAt);

  function move(chId: string, day: string): string | null {
    const ch = c!.chapters.find((x) => x.id === chId)!;
    if (c!.chapters.some((x) => x.id !== chId && x.channel === ch.channel && x.scheduledAt.startsWith(day))) return `${CHANNELS[ch.channel].display} already has a post that day (max 1 per channel per day).`;
    const moved = finalize({ ...ch, scheduledAt: day + ch.scheduledAt.slice(10) }, c!, true);
    setC({ ...c!, chapters: c!.chapters.map((x) => (x.id === chId ? moved : x)) });
    const t = moved.checks.find((k) => k.id === "timing");
    return t && !t.pass ? t.detail : null;
  }

  async function approve(ids: string[], override = false) {
    setBusy(true);
    try {
      const r = await api<{ campaign: Campaign; rejected: string[] }>("/api/approve", { campaignId: c!.id, chapterIds: ids, override }, c!.id);
      setC({ ...r.campaign, metrics: undefined }, false);
      setNote(r.rejected.length ? `${r.rejected.length} post(s) need review and were not approved.` : `Approved ${ids.length} post${ids.length > 1 ? "s" : ""}.`);
    } finally { setBusy(false); }
  }

  return (
    <div className="fade-up">
      <header className="flex flex-wrap justify-between items-start gap-4">
        <div>
          <div className="label">Approve and schedule</div>
          <h1 className="text-[28px] md:text-[32px] font-bold tracking-tight mt-1">Review and schedule</h1>
          <p className="text-body2 mt-1">{chapters.length} posts · {enabled.size} platforms · {dates.length ? `${fmtDate(dates[0].slice(0, 10))} – ${fmtDate(dates[dates.length - 1].slice(0, 10))}` : ""}. Nothing goes out until it's approved.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-ghost" onClick={() => { const u = `${location.origin}/share/${c.id}`; navigator.clipboard?.writeText(u); setNote(`Read-only review link copied: ${u}`); }}>Share review link</button>
          <button className="btn btn-primary" disabled={!ready.length || busy} onClick={() => approve(ready.map((x) => x.id))}>Approve all {ready.length} ready posts</button>
        </div>
      </header>

      <div className="mt-5 rounded-xl bg-warn-bg text-warn px-4 py-3 text-[13.5px]"><b>Simulated publishing.</b> Approving changes status only. Nothing is posted to real accounts.</div>
      {note && <div className="mt-3 rounded-xl bg-pale text-primary px-4 py-2.5 text-[13.5px] font-medium" role="status">{note}</div>}

      <div className="grid xl:grid-cols-[1fr_320px] gap-5 mt-5 items-start">
        <section data-tour="approve" className="card overflow-hidden">
          <div className="scroll-x">
            <table className="w-full text-[13.5px] min-w-[860px]">
              <thead className="bg-soft text-left text-muted"><tr>
                <th className="px-4 py-3 font-medium">Post</th><th className="font-medium">Platform</th><th className="font-medium">Goes out</th><th className="font-medium">Checks</th><th className="font-medium">Tracking link</th><th className="font-medium">Status</th><th />
              </tr></thead>
              <tbody>
                {chapters.map((x) => {
                  const passed = x.checks.filter((k) => k.pass).length;
                  return (
                    <tr key={x.id} className="border-t border-line align-middle">
                      <td className="px-4 py-3 max-w-[280px]"><Link href={`/plan/${c.id}`} className="font-medium text-heading hover:text-primary line-clamp-1">{x.title}</Link><div className="text-[12px] text-muted">Ch {x.n} · {ROLE_LABEL[x.role]}{x.originRule && ` · from ${x.originRule}`}</div></td>
                      <td><ChannelTag ch={x.channel} small /></td>
                      <td className="whitespace-nowrap">{fmtDate(x.scheduledAt)}</td>
                      <td><span className={passed === x.checks.length ? "text-ok font-medium" : "text-warn font-medium"}>{passed}/{x.checks.length} passed</span></td>
                      <td className="text-[12.5px]">{x.linkCode ? <a href={`/r/${x.linkCode}`} target="_blank" rel="noreferrer" className="text-primary hover:underline">{DOMAIN}/{x.linkCode}</a> : <span className="text-muted" title={`Links aren't allowed on ${CHANNELS[x.channel].display}`}>Not used</span>}</td>
                      <td><StatusChip s={x.status} /></td>
                      <td className="pr-4 text-right whitespace-nowrap">
                        {x.status === "ready" && <button className="btn btn-ghost !min-h-[32px] !text-[12.5px]" disabled={busy} onClick={() => approve([x.id])}>Approve</button>}
                        {(x.status === "needs_review" || x.status === "draft") && <button className="btn btn-ghost !min-h-[32px] !text-[12.5px]" disabled={busy} title="You reviewed it yourself" onClick={() => approve([x.id], true)}>I checked it · approve</button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="space-y-4">
          <div className="card p-4">
            <div className="font-semibold text-heading">{flagged.length ? `${flagged.length} thing${flagged.length > 1 ? "s" : ""} to look at` : "All checks pass"}</div>
            <ul className="mt-3 space-y-3 text-[13px]">
              {flagged.map(({ ch, k }, i) => (
                <li key={i} className="flex gap-2"><span className="w-5 h-5 shrink-0 rounded-full bg-warn-bg text-warn grid place-items-center text-[11px] font-bold">!</span>
                  <span><b className="text-heading">{CHANNELS[ch.channel].display} Ch {ch.n} · {k.label}</b><br /><span className="text-body2">{k.detail}</span></span></li>
              ))}
              {!flagged.length && <li className="text-body2">Every claim is traced, no platform rules broken, and nothing lands on a holiday.</li>}
            </ul>
          </div>
          <div className="card p-4">
            <div className="font-semibold text-heading">How tracking works</div>
            <p className="text-[13px] text-body2 mt-1.5">Each chapter gets a short link like <b>{DOMAIN}/li-2</b>. It logs a real click, adds UTM tags and forwards to your full asset. Reddit and community posts don't use links.</p>
            <Link href={`/results/${c.id}`} className="btn btn-primary w-full mt-3">See results →</Link>
          </div>
        </aside>
      </div>

      <section data-tour="calendar" className="card p-5 mt-5">
        <div className="flex justify-between items-baseline"><h2 className="text-[18px] font-semibold">Publishing calendar</h2><span className="text-[12.5px] text-muted">3 weeks · holidays kept free · B2B posts on working days</span></div>
        <div className="mt-4"><Calendar chapters={chapters} start={c.createdAt.slice(0, 10)} onMove={move} /></div>
      </section>
    </div>
  );
}
