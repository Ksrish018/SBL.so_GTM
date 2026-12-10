import type { Brand, Chapter, ChannelId, Check, Claim, CtaOption, VoiceProfile } from "../types";
import { CHANNELS, DEFAULT_BANNED } from "./channels";
import { isHoliday, isWeekend, addDays, fmtDate } from "./arc";
import { hasEmoji, hasLink, numbersIn, numberTraced, sentences } from "./text";

export function fullText(c: Pick<Chapter, "hooks" | "selectedHook" | "body">) {
  return `${c.hooks[c.selectedHook]?.text ?? ""}\n${c.body}`;
}

export function xPosts(body: string): string[] {
  return body.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
}

/** Platform rule check for one hook + CTA + body. Returns null if ok, or a reason. */
export function platformRule(ch: ChannelId, hook: string, body: string, cta?: CtaOption): string | null {
  const all = `${hook}\n${body}\n${cta?.text ?? ""}`;
  switch (ch) {
    case "linkedin":
      if (hasLink(all)) return "Link in body: LinkedIn shows fewer people posts with links. Move it to the first comment.";
      break;
    case "reddit":
      if (hasLink(all)) return "No links on Reddit: new threads with links get removed.";
      if (/\bdm me\b|book a (call|demo)|sign up|our (tool|product)/i.test(all)) return "Promotional language: Reddit removes self-promotion.";
      break;
    case "x":
      if (hasLink(hook) || hasLink(xPosts(body)[0] ?? "")) return "Link in first post: move it to the last post.";
      break;
    case "instagram":
      if (hasLink(all)) return "Link in caption: Instagram links aren't clickable. Use DM KEYWORD.";
      break;
    case "video":
      if (/\b(buy|sign up|book a demo)\b/i.test(hook)) return "Hard sell in the first 3 seconds.";
      break;
  }
  if (cta && !CHANNELS[ch].allowedCtas.includes(cta.rung)) return `CTA “${cta.rung.replace("_", " ")}” is not native to ${CHANNELS[ch].display}.`;
  return null;
}

export function lengthCheck(c: Chapter): { pass: boolean; detail: string } {
  const spec = CHANNELS[c.channel];
  const hook = c.hooks[c.selectedHook]?.text ?? "";
  if (c.channel === "x") {
    const posts = [hook, ...xPosts(c.body)];
    const over = posts.filter((p) => p.length > 280);
    return { pass: over.length === 0, detail: over.length ? `${over.length} post(s) over 280 chars (longest ${Math.max(...over.map((p) => p.length))})` : `${posts.length} posts, all ≤ 280 chars` };
  }
  if (c.channel === "newsletter") {
    const subj = (c.subject ?? hook).length;
    return { pass: subj <= 60 && c.body.length <= spec.limit, detail: `Subject ${subj}/60 chars · body ${c.body.length} chars` };
  }
  if (c.channel === "instagram") {
    const n = c.slides?.length ?? 0;
    return { pass: n <= 10 && c.body.length <= spec.limit, detail: `${n} slides (≤ 10) · caption ${c.body.length}/2,200` };
  }
  const len = fullText(c).length;
  return { pass: len <= spec.limit, detail: `${len.toLocaleString()} / ${spec.limit.toLocaleString()} chars` };
}

export function runChecks(c: Chapter, claims: Claim[], brand: Brand, voice: VoiceProfile, b2b = true): Check[] {
  const text = fullText(c);
  const checks: Check[] = [];

  // Claims traced: every number must appear in a claim.
  const unsourced: string[] = [];
  for (const s of sentences(text)) {
    for (const n of numbersIn(s)) if (!numberTraced(n, claims)) unsourced.push(n);
  }
  const needsStory = /\[(add|your) (your )?(story|lines)/i.test(text);
  checks.push({ id: "claims", label: "Claims traced", pass: unsourced.length === 0,
    detail: unsourced.length ? `${unsourced.length} claim unsourced (${unsourced.join(", ")}): confirm it's true or remove it` : `Every number maps to a quoted claim (${c.claimIdsUsed.length} claims used)` });

  const banned = [...DEFAULT_BANNED, ...brand.banned].filter((p) => p && text.toLowerCase().includes(p.toLowerCase()));
  checks.push({ id: "banned", label: "Banned phrases", pass: banned.length === 0, detail: banned.length ? `Found: “${banned.join("”, “")}”` : "None found" });

  const voiceIssues: string[] = [];
  const rules = voice.rules.map((r) => r.toLowerCase());
  if (rules.some((r) => r.includes("no emoji")) && hasEmoji(text)) voiceIssues.push("uses emoji; you don't");
  if (rules.some((r) => r.includes("short sentence"))) {
    const ss = sentences(c.body); const avg = ss.reduce((a, s) => a + s.split(/\s+/).length, 0) / Math.max(1, ss.length);
    if (avg > 22) voiceIssues.push(`sentences average ${Math.round(avg)} words; yours are shorter`);
  }
  checks.push({ id: "voice", label: "Sounds like you", pass: voiceIssues.length === 0, detail: voiceIssues.length ? voiceIssues.join("; ") : `Matches ${voice.rules.length} voice rules` });

  const cta = c.ctaOptions[c.cta];
  const rule = platformRule(c.channel, c.hooks[c.selectedHook]?.text ?? "", c.body, cta);
  checks.push({ id: "platform", label: "Platform rules", pass: !rule,
    detail: rule ?? (c.channel === "linkedin" ? "No link in body; link goes in the first comment" : c.channel === "reddit" ? "No links, no pitch, plain discussion" : "Follows " + CHANNELS[c.channel].display + " rules") });

  const len = lengthCheck(c);
  checks.push({ id: "length", label: "Length", pass: len.pass, detail: len.detail });

  const d = c.scheduledAt.slice(0, 10);
  const badDay = isHoliday(d) || (b2b && isWeekend(d));
  let alt = addDays(d, 1); while (isHoliday(alt) || isWeekend(alt)) alt = addDays(alt, 1);
  checks.push({ id: "timing", label: "Timing", pass: !badDay, detail: badDay ? `Falls on a ${isHoliday(d) ? "holiday" : "weekend"}. Move it to ${fmtDate(alt)}?` : `${fmtDate(c.scheduledAt)} is a working day` });

  if (needsStory) checks.push({ id: "story", label: "Your story", pass: false, detail: "Add 2–3 lines of your own story. We never invent one." });
  if (c.usesFictional) checks.push({ id: "fictional", label: "Example, not a real result", pass: true, detail: "Uses the fictional demo story from the sample. Labelled as an example." });
  return checks;
}

export const statusFrom = (checks: Check[]) => (checks.every((x) => x.pass) ? "ready" : "needs_review") as "ready" | "needs_review";
