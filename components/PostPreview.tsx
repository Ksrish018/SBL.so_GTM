"use client";
import type { Brand, Chapter } from "@/lib/types";
import { xPosts } from "@/lib/engine/checks";

export default function PostPreview({ ch, brand }: { ch: Chapter; brand: Brand }) {
  const hook = ch.hooks[ch.selectedHook]?.text ?? "";
  const cta = ch.ctaOptions[ch.cta]?.text ?? "";
  const avatar = <div className="w-9 h-9 rounded-full bg-primary text-white grid place-items-center font-bold text-[13px] shrink-0">{brand.name[0]}</div>;
  switch (ch.channel) {
    case "x":
      return (
        <div className="space-y-0">
          {[hook, ...xPosts(ch.body)].map((p, i, a) => (
            <div key={i} className="flex gap-2.5">
              <div className="flex flex-col items-center">{avatar}{i < a.length - 1 && <div className="w-0.5 flex-1 bg-line my-1" />}</div>
              <div className="pb-3 min-w-0"><div className="text-[13px]"><b className="text-heading">{brand.name}</b> <span className="text-muted">@founder · {i + 1}/{a.length}</span></div>
                <p className="text-[14px] whitespace-pre-wrap break-words">{p}</p></div>
            </div>
          ))}
        </div>
      );
    case "newsletter":
      return (
        <div className="rounded-lg border border-line overflow-hidden">
          <div className="bg-soft px-3 py-2 text-[12.5px] border-b border-line"><span className="text-muted">Subject:</span> <b className="text-heading">{ch.subject ?? hook}</b></div>
          <div className="p-4 text-[14px] whitespace-pre-wrap">{ch.body}</div>
          <div className="px-4 pb-4"><span className="inline-block bg-primary text-white rounded-md px-4 py-2 text-[13px] font-semibold">{cta}</span></div>
        </div>
      );
    case "instagram":
      return (
        <div>
          <div className="scroll-x flex gap-2 pb-2">
            {(ch.slides ?? [hook]).map((s, i) => (
              <div key={i} className={`shrink-0 w-[170px] h-[170px] rounded-lg p-3 flex items-center justify-center text-center text-[13.5px] font-semibold ${i === 0 ? "bg-gradient-to-br from-[#3657D5] to-[#7C3AED] text-white" : "bg-pale text-heading"}`}>{s}</div>
            ))}
          </div>
          <p className="text-[13.5px] whitespace-pre-wrap mt-1"><b className="text-heading">{brand.name.toLowerCase()}</b> {ch.body}</p>
        </div>
      );
    case "video":
      return (
        <div className="flex gap-3">
          <div className="w-[120px] h-[200px] rounded-xl bg-heading text-white p-2.5 text-[12px] font-bold flex items-end shrink-0">{hook}</div>
          <pre className="text-[12.5px] whitespace-pre-wrap font-sans">{ch.body}</pre>
        </div>
      );
    case "reddit":
      return (
        <div className="rounded-lg border border-line p-3">
          <div className="text-[12px] text-muted">r/sales · Posted by u/founder</div>
          <div className="font-semibold text-heading text-[15.5px] mt-1">{hook}</div>
          <p className="text-[14px] whitespace-pre-wrap mt-2">{ch.body}</p>
        </div>
      );
    case "community":
      return (
        <div className="flex gap-2.5">{avatar}<div className="rounded-2xl rounded-tl-sm bg-soft border border-line p-3 text-[14px] whitespace-pre-wrap"><b className="text-heading block text-[12.5px] mb-1">{brand.name} founder</b>{hook}{"\n\n"}{ch.body}</div></div>
      );
    default:
      return (
        <div>
          <div className="flex gap-2.5 items-center">{avatar}<div><div className="text-[13.5px] font-semibold text-heading">Founder, {brand.name}</div><div className="text-[12px] text-muted">Founder-seller · 1d · 🌐</div></div></div>
          <p className="mt-3 text-[14px] font-semibold text-heading whitespace-pre-wrap">{hook}</p>
          <p className="mt-2 text-[14px] whitespace-pre-wrap">{ch.body}</p>
          {ch.firstComment && <div className="mt-3 rounded-lg bg-soft border border-line p-2.5 text-[12.5px]"><span className="label">First comment</span><div className="mt-1">{ch.firstComment}</div></div>}
        </div>
      );
  }
}
