import { notFound } from "next/navigation";
import { loadCampaign } from "@/lib/store";
import { CHANNELS, ROLE_LABEL } from "@/lib/engine/channels";
import { fmtDate } from "@/lib/engine/arc";

/** Read-only review link (Could): a teammate can read every post and its checks. No edit or approve controls. */
export default async function Share({ params }: { params: Promise<{ id: string }> }) {
  const c = await loadCampaign((await params).id);
  if (!c) notFound();
  const enabled = new Set(c.channelPlans.filter((p) => p.enabled).map((p) => p.channel));
  const chapters = c.chapters.filter((x) => enabled.has(x.channel)).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  return (
    <div className="fade-up max-w-4xl">
      <div className="pill bg-pale text-primary">Read-only review link</div>
      <h1 className="text-[30px] font-bold tracking-tight mt-3">{c.extract.title}: story plan</h1>
      <p className="text-body2 mt-1">{chapters.length} posts across {enabled.size} channels · {c.source.label}. Nothing is posted until the owner approves it.</p>
      <div className="mt-6 space-y-4">
        {chapters.map((ch) => (
          <article key={ch.id} className="card p-5">
            <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
              <span className="pill" style={{ background: CHANNELS[ch.channel].color.bg, color: CHANNELS[ch.channel].color.text }}>{CHANNELS[ch.channel].display}</span>
              <span className="label">Ch {ch.n} · {ROLE_LABEL[ch.role]} · {fmtDate(ch.scheduledAt)}</span>
              <span className={`pill ml-auto ${ch.status === "approved" ? "bg-ok-bg text-ok" : ch.status === "needs_review" ? "bg-warn-bg text-warn" : "bg-pale text-primary"}`}>{ch.status.replace("_", " ")}</span>
            </div>
            <h2 className="font-semibold text-[16px] mt-2">{ch.hooks[ch.selectedHook]?.text}</h2>
            <p className="text-[14px] whitespace-pre-wrap mt-2">{ch.body}</p>
            <p className="text-[13px] text-primary font-medium mt-2">{ch.ctaOptions[ch.cta]?.text}</p>
            <ul className="mt-3 flex flex-wrap gap-1.5">{ch.checks.map((k) => <li key={k.id} className={`pill ${k.pass ? "bg-ok-bg text-ok" : "bg-warn-bg text-warn"}`} title={k.detail}>{k.pass ? "✓" : "!"} {k.label}</li>)}</ul>
          </article>
        ))}
      </div>
    </div>
  );
}
