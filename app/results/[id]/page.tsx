"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { api, useCampaign } from "@/lib/client";
import type { Campaign, ChannelId } from "@/lib/types";
import { CHANNELS, ROLE_LABEL } from "@/lib/engine/channels";
import { ChannelTag, Loading, Missing, SampleChip } from "@/components/ui";

const n = (v: number) => v.toLocaleString();
const CARD_STYLE: Record<string, string> = { Sequel: "bg-ok-bg text-ok", "New format": "bg-pale text-primary", Change: "bg-warn-bg text-warn" };

export default function Results({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { c, setC, missing } = useCampaign(id);
  const [busy, setBusy] = useState<string | null>(null);
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const [slack, setSlack] = useState<{ on: boolean; msg: string }>({ on: false, msg: "" });
  useEffect(() => { fetch("/api/config").then((r) => r.json()).then((x) => setSlack((s) => ({ ...s, on: !!x.slack }))).catch(() => {}); }, []);

  const live = c?.chapters.filter((x) => x.approvedAt) ?? [];
  useEffect(() => {
    if (c && live.length && !c.metrics) api<Campaign>("/api/simulate", { campaignId: c.id }, c.id).then((x) => setC(x, false));
  }, [c?.id, live.length, c?.metrics]); // eslint-disable-line react-hooks/exhaustive-deps

  if (missing) return <Missing />;
  if (!c) return <Loading />;

  async function approveAndRun() {
    setBusy("approve");
    const ready = c!.chapters.filter((x) => x.status === "ready").map((x) => x.id);
    await api("/api/approve", { campaignId: c!.id, chapterIds: ready }, c!.id);
    const x = await api<Campaign>("/api/simulate", { campaignId: c!.id }, c!.id);
    setC(x, false); setBusy(null);
  }
  if (!live.length) return (
    <div className="card p-10 text-center max-w-xl mx-auto fade-up">
      <div className="text-[20px] font-semibold text-heading">Nothing has gone out yet</div>
      <p className="text-muted mt-2">Results appear once chapters are approved. Approve the ready ones to see how the story would do (sample data).</p>
      <div className="flex gap-3 justify-center mt-5">
        <Link href={`/review/${c.id}`} className="btn btn-ghost">Review first</Link>
        <button className="btn btn-primary" onClick={approveAndRun} disabled={!!busy}>{busy ? "Working…" : "Approve ready posts and simulate"}</button>
      </div>
    </div>
  );
  if (!c.metrics) return <Loading label="Reading results…" />;

  const m = c.metrics;
  const tot = m.reduce((a, x) => ({ reach: a.reach + x.reach, eng: a.eng + x.engagements, clicks: a.clicks + x.clicks, leads: a.leads + x.leads }), { reach: 0, eng: 0, clicks: 0, leads: 0 });
  const realClicks = Object.values(c.realClicks ?? {}).reduce((a, b) => a + b, 0);
  const rows = m.map((x) => ({ x, ch: c.chapters.find((y) => y.id === x.chapterId)! })).sort((a, b) => b.x.engagementRate - a.x.engagementRate);
  const best = rows[0];
  const upcoming = c.chapters.filter((y) => !y.approvedAt || y.role === "payoff").filter((y) => c.channelPlans.find((p) => p.channel === y.channel)?.enabled);
  const maxEr = Math.max(...rows.map((r) => r.x.engagementRate));
  const byPlatform = c.channelPlans.map((p) => {
    const ms = rows.filter((r) => r.ch.channel === p.channel).map((r) => r.x);
    return { ch: p.channel as ChannelId, posts: ms.length, reach: ms.reduce((s, v) => s + v.reach, 0), eng: ms.reduce((s, v) => s + v.engagements, 0), clicks: ms.reduce((s, v) => s + v.clicks, 0), leads: ms.reduce((s, v) => s + v.leads, 0) };
  }).filter((p) => p.posts);
  const topLead = [...byPlatform].sort((a, b) => b.leads - a.leads)[0];
  const zeroLead = byPlatform.find((p) => p.leads === 0 && p.reach > 2000);

  async function add(rid: string) {
    setBusy(rid);
    try { setC(await api<Campaign>(`/api/advise/${rid}/add`, { campaignId: c!.id }, c!.id), false); } finally { setBusy(null); }
  }
  async function handoff(eid: string) {
    const r = await api<{ campaign: Campaign }>("/api/handoff", { campaignId: c!.id, engagerIds: [eid] }, c!.id);
    setC(r.campaign, false);
  }

  return (
    <div className="fade-up">
      <header className="flex flex-wrap justify-between items-start gap-3">
        <div>
          <div className="label">Results and next move</div>
          <h1 className="text-[28px] md:text-[32px] font-bold tracking-tight mt-1">How the story is doing</h1>
          <p className="text-body2 mt-1">{c.extract.title} · {m.length} posts live · as of {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</p>
        </div>
        <SampleChip />
      </header>

      <div data-tour="kpis" className="grid grid-cols-2 lg:grid-cols-5 gap-3 mt-6">
        {[["People reached", tot.reach], ["Engagements", tot.eng], ["Clicks to the report", tot.clicks]].map(([l, v]) => (
          <div key={l as string} className="card p-4"><div className="label">{l}</div><div className="text-[28px] font-bold text-heading mt-1">{n(v as number)}</div><div className="mt-1"><SampleChip /></div></div>
        ))}
        <div className="card p-4 !border-primary ring-2 ring-primary/15 bg-pale/40"><div className="label !text-primary">Leads</div><div className="text-[28px] font-bold text-primary mt-1">{n(tot.leads)}</div><div className="mt-1"><SampleChip /></div></div>
        <div className="card p-4"><div className="label">Real clicks</div><div className="text-[28px] font-bold text-heading mt-1">{realClicks}</div><div className="text-[12px] text-ok mt-1 font-semibold">● Live from tracking links</div></div>
      </div>

      <div className="mt-5 rounded-[14px] bg-dark text-white p-5 md:p-6">
        <div className="flex items-center gap-2"><span className="label !text-slate-300">In plain words</span><span className="pill bg-white/10 text-amber-200">Sample data</span></div>
        <p className="mt-2 text-[16px] leading-relaxed text-slate-100">{c.plainWords || "Reading the numbers…"}</p>
      </div>

      <div className="grid xl:grid-cols-[1.1fr_1fr] gap-5 mt-5">
        <section data-tour="bars" className="card p-5">
          <div className="flex justify-between items-center"><h2 className="text-[18px] font-semibold">Engagement by chapter</h2><SampleChip /></div>
          <ul className="mt-4 space-y-2.5">
            {rows.map(({ x, ch }) => (
              <li key={ch.id} className="grid grid-cols-[150px_1fr_56px] items-center gap-3 text-[13px]">
                <span className="truncate text-body2">{CHANNELS[ch.channel].display} · Ch {ch.n}</span>
                <div className="h-5 rounded-md bg-soft overflow-hidden"><div className={`h-full rounded-md ${ch.id === best.ch.id ? "bg-primary" : "bg-primary/35"}`} style={{ width: `${Math.max(4, (x.engagementRate / maxEr) * 100)}%` }} /></div>
                <span className="text-right font-semibold text-heading">{(x.engagementRate * 100).toFixed(1)}%</span>
              </li>
            ))}
            {upcoming.slice(0, 5).map((ch) => (
              <li key={ch.id} className="grid grid-cols-[150px_1fr_56px] items-center gap-3 text-[13px] text-muted">
                <span className="truncate">{CHANNELS[ch.channel].display} · Ch {ch.n}</span><div className="h-5 rounded-md border-2 border-dashed border-line2" /><span className="text-right">upcoming</span>
              </li>
            ))}
          </ul>
          <p className="text-[13px] text-body2 mt-4">→ {ROLE_LABEL[best.ch.role]} chapters land best: the finding behind the hook is what people engage with.</p>
        </section>

        <section className="card p-5 overflow-hidden">
          <div className="flex justify-between items-center"><h2 className="text-[18px] font-semibold">By platform</h2><SampleChip /></div>
          <div className="scroll-x mt-3">
            <table className="w-full text-[13px] min-w-[460px]">
              <thead><tr className="text-left text-muted"><th className="py-2 font-medium">Platform</th><th className="font-medium">Posts</th><th className="font-medium">Reached</th><th className="font-medium">Engaged</th><th className="font-medium">Clicks</th><th className="font-medium">Leads</th></tr></thead>
              <tbody>
                {byPlatform.map((p) => (
                  <tr key={p.ch} className="border-t border-line"><td className="py-2"><ChannelTag ch={p.ch} small /></td><td>{p.posts}</td><td>{n(p.reach)}</td><td>{n(p.eng)}</td><td>{CHANNELS[p.ch].trackingDefault ? n(p.clicks) : <span className="text-muted">not used</span>}</td><td className="font-semibold text-heading">{p.leads}</td></tr>
                ))}
                <tr className="border-t-2 border-line2 font-semibold text-heading"><td className="py-2">Total</td><td>{m.length}</td><td>{n(tot.reach)}</td><td>{n(tot.eng)}</td><td>{n(tot.clicks)}</td><td>{tot.leads}</td></tr>
              </tbody>
            </table>
          </div>
          <p className="text-[12px] text-muted mt-3">Every number comes from that post's tracking link or the platform's own stats (sample data while simulated).</p>
        </section>
      </div>

      <section data-tour="nextmove" className="mt-6">
        <div className="flex flex-wrap justify-between items-center gap-2"><h2 className="text-[18px] font-semibold">Your next move</h2>
          {slack.on && <button className="btn btn-ghost !min-h-[34px] !text-[13px]" onClick={async () => { try { setC(await api<Campaign>("/api/notify", { campaignId: c.id }, c.id), false); setSlack({ ...slack, msg: "Sent to Slack" }); } catch (e) { setSlack({ ...slack, msg: (e as Error).message }); } }}>{slack.msg || (c.slackSentAt ? "✓ Sent to Slack" : "Send top card to Slack")}</button>}</div>
        <div className="grid md:grid-cols-3 gap-4 mt-3">
          {(c.recommendations ?? []).filter((r) => r.ruleId !== "A5").map((r) => (
            <div key={r.id} className="card p-5 flex flex-col">
              <span className={`pill self-start ${CARD_STYLE[r.cardType]}`}>{r.cardType}</span>
              <h3 className="font-semibold text-[15.5px] mt-3">{r.title}</h3>
              <p className="text-[13.5px] text-body2 mt-1.5 flex-1">{r.reason}</p>
              <div className="mt-3 rounded-lg bg-soft border border-line px-3 py-2 text-[12px] text-body2 font-medium">{r.metric}</div>
              {r.status === "added"
                ? <Link href={`/plan/${c.id}`} className="btn mt-3 bg-ok-bg text-ok">✓ Added to plan · view</Link>
                : <button className="btn btn-primary mt-3" disabled={!!busy} onClick={() => add(r.id)}>{busy === r.id ? "Writing chapter…" : "Add to plan"}</button>}
            </div>
          ))}
        </div>
      </section>

      <div className="grid xl:grid-cols-[1.4fr_1fr] gap-5 mt-6">
        <section data-tour="leads" className="card p-5 overflow-hidden">
          <div className="flex justify-between items-center"><h2 className="text-[18px] font-semibold">Where each lead came from</h2><SampleChip /></div>
          <div className="scroll-x mt-3">
            <table className="w-full text-[13px] min-w-[560px]">
              <thead><tr className="text-left text-muted"><th className="py-2 font-medium">Lead</th><th className="font-medium">Came from</th><th className="font-medium">Action</th><th className="font-medium">Score</th><th /></tr></thead>
              <tbody>
                {(c.engagers ?? []).map((e) => {
                  const ch = c.chapters.find((y) => y.id === e.chapterId)!;
                  return (
                    <tr key={e.id} className="border-t border-line">
                      <td className="py-2"><div className="font-medium text-heading">{e.role}</div><div className="text-muted text-[12px]">{e.companyType}{e.icpFit && " · ICP fit"}</div></td>
                      <td>{CHANNELS[ch.channel].display} · Ch {ch.n}{ch.linkCode && <div className="text-[11.5px] text-muted">{process.env.NEXT_PUBLIC_SHORTLINK_DOMAIN ?? "sbl.so/r"}/{ch.linkCode}</div>}</td>
                      <td>{e.action}</td>
                      <td><span className={`pill ${e.score >= 8 ? "bg-ok-bg text-ok" : "bg-soft text-body2"}`}>{e.score}</span></td>
                      <td className="text-right">{e.status === "queued_sim" ? <span className="pill bg-ok-bg text-ok">✓ Sent (sim)</span> : e.score >= 8 ? <button className="btn btn-ghost !min-h-[32px] !text-[12.5px]" onClick={() => handoff(e.id)}>Send to SBL</button> : <span className="text-muted text-[12px]">nurture</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[12px] text-muted mt-2">Score ≥ 8 suggests an SBL hand-off (rule A6). You approve each one. Simulated, nothing is sent.</p>
        </section>

        <section className="card p-5">
          <div className="flex justify-between items-center"><h2 className="text-[18px] font-semibold">Comments</h2><SampleChip /></div>
          {(c.comments ?? []).slice(0, 1).map((cm) => {
            const ch = c.chapters.find((y) => y.id === cm.chapterId)!;
            return (
              <div key={cm.chapterId} className="mt-3">
                <div className="text-[13px] text-body2">{cm.count} comments · {cm.keywords} keyword replies on {CHANNELS[ch.channel].display} Ch {ch.n} <span className="text-muted">(A5)</span></div>
                <div className="mt-3 rounded-xl bg-soft border border-line p-3 text-[13.5px]">“{cm.sample}”</div>
                <label className="label block mt-3" htmlFor="reply">Suggested reply in your voice</label>
                <textarea id="reply" defaultValue={cm.reply} rows={3} className="mt-1.5 w-full rounded-lg border border-line2 p-2.5 text-[13.5px]" />
                <div className="flex gap-2 mt-2">
                  <button className="btn btn-primary !min-h-[36px]" onClick={() => setSent({ ...sent, [cm.chapterId]: true })}>{sent[cm.chapterId] ? "✓ Sent (sim)" : "Edit and send"}</button>
                  {c.recommendations?.find((r) => r.id === `comment_${cm.chapterId}`)?.status === "added"
                    ? <Link href={`/plan/${c.id}`} className="btn !min-h-[36px] bg-ok-bg text-ok">✓ Chapter added · view</Link>
                    : <button className="btn btn-ghost !min-h-[36px]" disabled={!!busy} onClick={() => add(`comment_${cm.chapterId}`)}>{busy === `comment_${cm.chapterId}` ? "Writing…" : "Make it a chapter"}</button>}
                </div>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}
