import type { Angle, AngleType, ChannelId, ChannelPlan, ChapterRole } from "../types";
import { CHANNELS, HOLIDAYS } from "./channels";

export const ROLE_INFO: Record<ChapterRole, { week: number; purpose: string; technique: string; angle: AngleType[] }> = {
  hook: { week: 1, purpose: "Biggest, most surprising angle", technique: "Open loop", angle: ["surprising", "myth", "howto"] },
  reveal: { week: 1, purpose: "The finding behind the hook", technique: "Callback: “On Monday we said…”", angle: ["mistake", "myth", "surprising"] },
  twist: { week: 2, purpose: "Myth-busting or common mistake", technique: "Contrast", angle: ["myth", "mistake", "surprising"] },
  test: { week: 2, purpose: "How-to the reader can try", technique: "Practical step", angle: ["howto", "mistake", "surprising"] },
  your_turn: { week: 2, purpose: "Poll or question", technique: "Audience chapter", angle: ["mistake", "myth", "howto"] },
  payoff: { week: 3, purpose: "Story + recap", technique: "Clear ending", angle: ["story", "howto", "surprising"] },
};
export const ROLE_ORDER: ChapterRole[] = ["hook", "reveal", "twist", "test", "your_turn", "payoff"];

const MIDDLE: Record<ChannelId, ChapterRole> = {
  linkedin: "twist", newsletter: "test", x: "twist", video: "test", community: "your_turn", reddit: "test", instagram: "twist",
};
const SINGLE: Record<ChannelId, ChapterRole> = {
  linkedin: "hook", newsletter: "hook", x: "hook", video: "test", community: "your_turn", reddit: "test", instagram: "twist",
};

export function rolesFor(plan: ChannelPlan): ChapterRole[] {
  if (plan.cadence >= 3) return ["hook", "reveal", "payoff"];
  if (plan.cadence === 2) return ["hook", MIDDLE[plan.channel]];
  return [SINGLE[plan.channel]];
}

export function angleFor(role: ChapterRole, angles: Angle[], usedOnChannel: string[]): Angle {
  for (const t of ROLE_INFO[role].angle) {
    const a = angles.find((x) => x.type === t && !usedOnChannel.includes(x.id));
    if (a) return a;
  }
  return angles.find((a) => !usedOnChannel.includes(a.id)) ?? angles[0];
}

// ---------- dates (naive local strings "YYYY-MM-DDTHH:00") ----------
const D = (s: string) => new Date(s.slice(0, 10) + "T00:00:00Z");
const iso = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (s: string, n: number) => { const d = D(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
export const dow = (s: string) => D(s).getUTCDay(); // 0 Sun..6 Sat
export const isHoliday = (s: string) => HOLIDAYS.includes(s.slice(0, 10));
export const isWeekend = (s: string) => [0, 6].includes(dow(s));

export function nextWorkingDay(today: string) {
  let d = addDays(today, 1);
  while (isWeekend(d) || isHoliday(d)) d = addDays(d, 1);
  return d;
}
export function mondayOnOrAfter(s: string) {
  let d = s; while (dow(d) !== 1) d = addDays(d, 1); return d;
}

/** Pick a slot for a chapter: earliest best-time day on/after `from` that is a working, non-holiday day and free on this channel. */
export function slotFor(channel: ChannelId, from: string, taken: Set<string>, b2b = true): string {
  const times = CHANNELS[channel].bestTimes;
  for (let i = 0; i < 40; i++) {
    const d = addDays(from, i);
    if (isHoliday(d) || (b2b && isWeekend(d)) || taken.has(d)) continue;
    const t = times.find((x) => x.day === dow(d));
    if (t || i >= 6) return `${d}T${String((t ?? times[0]).hour).padStart(2, "0")}:00`;
  }
  return `${from}T09:00`;
}

export function weekStart(start: string, week: number) {
  if (week === 1) return start;
  return addDays(mondayOnOrAfter(addDays(start, 1)), (week - 2) * 7);
}

export const fmtDate = (s: string) => {
  const d = D(s);
  const day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const h = s.length > 10 ? parseInt(s.slice(11, 13)) : null;
  return h === null ? day : `${day}, ${h > 12 ? h - 12 : h}${h >= 12 ? "pm" : "am"}`;
};
