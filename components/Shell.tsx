"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLastId } from "@/lib/client";
import { TourProvider, useTour } from "./Tour";

const STEPS = [
  { n: 1, label: "Add content", path: "new" },
  { n: 2, label: "Story plan", path: "plan" },
  { n: 3, label: "Approve and schedule", path: "review" },
  { n: 4, label: "Results", path: "results" },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  return <TourProvider><Frame>{children}</Frame></TourProvider>;
}

function TourButton() {
  const { start } = useTour();
  return (
    <button onClick={start} className="mt-4 w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[14px] font-semibold text-primary bg-pale hover:bg-[#E0E7FF]">
      <span className="w-6 h-6 rounded-full bg-primary text-white grid place-items-center text-[10px]" aria-hidden>▶</span>Product tour <span className="ml-auto text-[11.5px] font-medium text-muted">3 min</span>
    </button>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const last = useLastId();
  const seg = path.split("/")[1] || "new";
  const current = STEPS.findIndex((s) => s.path === seg);
  const href = (p: string) => (p === "new" ? "/new" : last ? `/${p}/${last}` : "/new");
  if (seg === "asset") return <>{children}</>;

  return (
    <div className="min-h-screen md:flex">
      <aside className="md:w-[248px] md:fixed md:inset-y-0 bg-white border-b md:border-b-0 md:border-r border-line flex md:flex-col">
        <div className="px-5 py-5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-[10px] bg-primary text-white grid place-items-center font-bold text-lg shadow-sm">S</div>
          <div className="leading-tight"><div className="font-bold text-heading text-[16px]">Storyline</div><div className="text-[12px] text-muted italic">by SBL.so</div></div>
        </div>
        <nav className="hidden md:block px-3 mt-2 space-y-0.5" aria-label="Main">
          {[["New content", "new"], ["Story plan", "plan"], ["Approve and schedule", "review"], ["Results", "results"]].map(([l, p]) => (
            <Link key={p} href={href(p)} className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[14px] font-medium ${seg === p ? "bg-pale text-primary" : "text-body2 hover:bg-soft"}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${seg === p ? "bg-primary" : "bg-line2"}`} />{l}
            </Link>
          ))}
          <TourButton />
          <div className="label px-3 pt-6 pb-2">Workspace</div>
          {["Brand kit", "Connected accounts", "Content library"].map((l) => (
            <div key={l} className="px-3 py-2 text-[14px] text-muted flex justify-between">{l}<span className="text-[11px] text-line2">soon</span></div>
          ))}
        </nav>
        <div className="hidden md:block mt-auto m-3 p-3 rounded-xl bg-warn-bg text-warn text-[12.5px] leading-snug">
          <b>Simulated mode is on.</b> Nothing is posted to real accounts until you connect them.
        </div>
      </aside>
      <div className="md:ml-[248px] flex-1 min-w-0">
        <div className="sticky top-0 z-20 bg-page/85 backdrop-blur border-b border-line">
          <ol className="scroll-x flex items-center gap-2 px-6 py-3 text-[13px]">
            {STEPS.map((s, i) => {
              const done = i < current, cur = i === current;
              return (
                <li key={s.n} className="flex items-center gap-2 shrink-0">
                  <Link href={href(s.path)} className={`pill ${cur ? "bg-primary text-white" : done ? "bg-ok-bg text-ok" : "bg-white border border-line text-muted"}`}>
                    {done ? "✓" : s.n} · {s.label}
                  </Link>
                  {i < STEPS.length - 1 && <span className="text-line2">→</span>}
                </li>
              );
            })}
          </ol>
        </div>
        <main className="px-5 md:px-8 py-7 max-w-[1400px]">{children}</main>
      </div>
    </div>
  );
}
