import type { Claim } from "../types";

export const sentences = (t: string) =>
  t.replace(/\n+/g, " \n ").split(/(?<=[.!?])\s+|\n/).map((s) => s.trim()).filter(Boolean);

/** Numbers worth checking: anything with %, decimals, commas, or > 10. Thread markers ("1/", "2/6") and small counts are ignored. */
export function numbersIn(text: string): string[] {
  const cleaned = text.replace(/\[[^\]]*\d+\s*s\]/g, " ").replace(/\b\d+\s*(–|-)\s*\d+\s*s\b/g, " ").replace(/(^|\s)\d+\/\d*/g, " ").replace(/\b(19|20)\d{2}\b/g, " ");
  const out: string[] = [];
  for (const m of cleaned.matchAll(/\d[\d,]*(\.\d+)?\s?%?/g)) {
    const raw = m[0].replace(/\s/g, "").replace(/,$/, "");
    const n = parseFloat(raw.replace(/,/g, ""));
    if (raw.includes("%") || raw.includes(".") || n > 10) out.push(raw.replace(/,/g, ""));
  }
  return out;
}

export function numberTraced(num: string, claims: Claim[]): boolean {
  // Whole-number match: "2%" must not be "traced" by "0.22%" or "2025".
  const bare = num.replace("%", "");
  return claims.some((c) => {
    const hay = (c.quote + " " + c.text).replace(/,/g, "");
    return [...hay.matchAll(/\d+(\.\d+)?/g)].some((m) => m[0] === bare);
  });
}

export const hasLink = (t: string) => /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|io|ai|so|co)\/\S*/i.test(t);
export const hasEmoji = (t: string) => /\p{Extended_Pictographic}/u.test(t);

export function trigrams(t: string): Set<string> {
  const w = t.toLowerCase().replace(/[^a-z0-9%\s]/g, " ").split(/\s+/).filter(Boolean);
  const s = new Set<string>();
  for (let i = 0; i + 2 < w.length; i++) s.add(w.slice(i, i + 3).join(" "));
  return s;
}
export function trigramOverlap(a: string, b: string): number {
  const A = trigrams(a), B = trigrams(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  A.forEach((x) => B.has(x) && inter++);
  return inter / Math.min(A.size, B.size);
}

/** Small deterministic PRNG (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export const uid = (p = "") => p + Math.random().toString(36).slice(2, 10);
export const clamp = (v: number, lo = 1, hi = 5) => Math.max(lo, Math.min(hi, v));
export const round2 = (v: number) => Math.round(v * 100) / 100;
