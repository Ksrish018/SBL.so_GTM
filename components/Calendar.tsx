"use client";
import { useState } from "react";
import type { Chapter } from "@/lib/types";
import { CHANNELS, ROLE_LABEL } from "@/lib/engine/channels";
import { addDays, dow, isHoliday, mondayOnOrAfter } from "@/lib/engine/arc";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** 3 weeks × 7 days. Platform colours, holidays and weekends greyed. Drag a chapter to another day to reschedule (rule: max 1 per channel per day, no holidays). */
export default function Calendar({ chapters, start, onMove }: { chapters: Chapter[]; start: string; onMove?: (id: string, day: string) => string | null }) {
  const [drag, setDrag] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  // Grid starts on the Monday of the first chapter's week.
  const first = chapters.map((c) => c.scheduledAt.slice(0, 10)).sort()[0] ?? start;
  let monday = first; while (dow(monday) !== 1) monday = addDays(monday, -1);
  if (!monday) monday = mondayOnOrAfter(start);
  const days = Array.from({ length: 21 }, (_, i) => addDays(monday, i));
  const byDay = new Map<string, Chapter[]>();
  for (const c of chapters) { const d = c.scheduledAt.slice(0, 10); byDay.set(d, [...(byDay.get(d) ?? []), c]); }

  return (
    <div>
      <div className="scroll-x">
        <div className="grid grid-cols-7 gap-1.5 min-w-[760px]">
          {DAYS.map((d) => <div key={d} className="label text-center pb-1">{d}</div>)}
          {days.map((d) => {
            const hol = isHoliday(d), wknd = [0, 6].includes(dow(d));
            const list = byDay.get(d) ?? [];
            return (
              <div key={d}
                onDragOver={(e) => { if (drag && !hol) e.preventDefault(); }}
                onDrop={() => { if (drag && onMove) { const err = onMove(drag, d); setMsg(err ?? ""); } setDrag(null); }}
                className={`min-h-[92px] rounded-lg border p-1.5 ${hol ? "bg-warn-bg/50 border-amber-200" : wknd ? "bg-soft border-line" : "bg-white border-line"} ${drag && !hol ? "outline-dashed outline-1 outline-primary/40" : ""}`}>
                <div className="flex justify-between text-[11px] text-muted"><span>{parseInt(d.slice(8))} {new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}</span>{hol && <span className="text-warn font-semibold">Holiday</span>}</div>
                <div className="mt-1 space-y-1">
                  {list.map((c) => {
                    const col = CHANNELS[c.channel].color;
                    return (
                      <div key={c.id} draggable={!!onMove && c.status !== "approved"} onDragStart={() => setDrag(c.id)} onDragEnd={() => setDrag(null)}
                        title={`${CHANNELS[c.channel].display} · Ch ${c.n} · ${c.title}`}
                        className={`rounded-md px-1.5 py-1 text-[11px] leading-tight ${onMove && c.status !== "approved" ? "cursor-grab active:cursor-grabbing" : ""}`} style={{ background: col.bg, color: col.text }}>
                        <b>{CHANNELS[c.channel].short.toUpperCase()} {c.n}</b> · {ROLE_LABEL[c.role]}{c.status === "approved" && " ✓"}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 mt-3 text-[12px] text-muted">
        {Object.values(CHANNELS).map((c) => <span key={c.id} className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: c.color.dot }} />{c.display}</span>)}
        {onMove && <span className="ml-auto">Drag a post to move it · approved posts are locked</span>}
      </div>
      {msg && <p className="mt-2 text-[12.5px] text-warn" role="status">{msg}</p>}
    </div>
  );
}
