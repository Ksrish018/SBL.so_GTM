import type { Chapter, Claim, Suggestion } from "../types";
import { CHANNELS } from "./channels";
import { fmtDate } from "./arc";
import { lengthCheck } from "./checks";

export function buildSuggestions(c: Chapter, claims: Claim[]): Suggestion[] {
  const spec = CHANNELS[c.channel];
  const s: Suggestion[] = [];
  s.push({ kind: "when", text: `Post ${fmtDate(c.scheduledAt)}: a best time for ${spec.display} with no past results yet.` });
  const len = lengthCheck(c);
  s.push({ kind: "length", text: len.pass ? `Length is fine: ${len.detail}.` : `Trim it: ${len.detail}.` });
  if (c.channel === "linkedin")
    s.push({ kind: "first_comment", text: c.firstComment ? `First comment: “${c.firstComment.slice(0, 90)}${c.firstComment.length > 90 ? "…" : ""}”` : "Put the tracked link in the first comment, not the post." });
  const rec = c.scoreBreakdown;
  for (const f of rec.filter((f) => f.rating < 3)) {
    if (f.key === "hook") {
      const num = claims.find((cl) => cl.hasNumber && !cl.fictional && !c.hooks[c.selectedHook]?.text.includes(cl.text.slice(0, 10)));
      s.push({ kind: "fix", text: `Hook is weak (${f.reason}).${num ? ` Try claim ${num.id}: “${num.quote.slice(0, 80)}”` : ""}` });
    } else s.push({ kind: "fix", text: `${f.label} is low: ${f.reason}.` });
  }
  if (c.variantB !== c.selectedHook)
    s.push({ kind: "variant_b", text: `If engagement is low after ${spec.medium === "email" ? "72" : "48"} h, Storyline will suggest Variant B (${c.hooks[c.variantB]?.approach} hook).` });
  return s;
}
