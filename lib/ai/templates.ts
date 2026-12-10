/** Last-resort, deterministic drafts and extraction used when no AI is available. Never invents facts: only uses claim text. */
import type { Angle, ChapterDraft, ChannelId, ChapterRole, Claim, ExtractResult } from "../types";
import { sentences, numbersIn } from "../engine/text";

const KEYWORD = "REPORT";

export function templateExtract(text: string): ExtractResult {
  const ss = sentences(text).filter((s) => s.length > 30 && s.length < 260);
  const withNum = ss.filter((s) => numbersIn(s).length);
  const pool = [...withNum, ...ss.filter((s) => !withNum.includes(s))].slice(0, 10);
  const claims: Claim[] = pool.map((s, i) => ({ id: `c${i + 1}`, text: s.replace(/\.$/, ""), quote: s, location: `Paragraph ${1 + Math.floor((text.indexOf(s) / Math.max(1, text.length)) * 10)}`, hasNumber: numbersIn(s).length > 0, fictional: /fictional/i.test(s) }));
  const types: Angle["type"][] = ["surprising", "myth", "mistake", "howto", "story"];
  const angles: Angle[] = types.map((t, i) => ({ id: `a${i + 1}`, type: t, text: (claims[i] ?? claims[0])?.text ?? "Main idea", location: (claims[i] ?? claims[0])?.location ?? "Start" }));
  const first = text.split("\n").find((l) => l.trim().length > 3)?.trim().slice(0, 80) ?? "Your content";
  return { title: first, summary: ss.slice(0, 2).join(" ").slice(0, 280), angles, claims, hasVisuals: /chart|figure|graph|image/i.test(text), guessedAudience: "Founder-sellers at early B2B companies" };
}

export function templateDraft(ch: ChannelId, role: ChapterRole, angle: Angle, claims: Claim[], storyLines?: string): ChapterDraft {
  const real = claims.filter((c) => !c.fictional);
  const num = real.filter((c) => c.hasNumber);
  const lead = num.find((c) => angle.text.includes(numbersIn(c.text)[0] ?? "§")) ?? num[0] ?? real[0];
  const second = num.find((c) => c.id !== lead?.id) ?? real[1] ?? lead;
  const fictional = claims.find((c) => c.fictional);
  const useStory = role === "payoff";
  const ids = [lead?.id, second?.id].filter(Boolean) as string[];
  const storyText = useStory ? (storyLines?.trim() || (fictional ? `${fictional.text}. (Example, not a real result.)` : "[Add your story: 2–3 lines of what happened when you tried this]")) : "";
  if (useStory && fictional && !storyLines) ids.push(fictional.id);

  const hooks: ChapterDraft["hooks"] = [
    { approach: "data", text: `${lead?.text ?? angle.text}.`, claimIds: lead ? [lead.id] : [] },
    { approach: "story", text: role === "payoff" ? "Here's how this story ends." : "I read three reports so you don't have to.", claimIds: [] },
    { approach: "contrarian", text: `Most advice gets this wrong: ${angle.text.charAt(0).toLowerCase()}${angle.text.slice(1, 90)}.`, claimIds: [] },
  ];
  const bodyCore = [lead && `${lead.text}.`, second && second.id !== lead?.id && `${second.text}.`, `What it means: ${angle.text.charAt(0).toLowerCase()}${angle.text.slice(1)}.`, storyText].filter(Boolean) as string[];
  const d: ChapterDraft = { hooks, body: "", ctaOptions: [], teases: "Next: what to do about it.", claimIdsUsed: ids };
  switch (ch) {
    case "linkedin":
      d.body = bodyCore.join("\n\n") + `\n\nComment "${KEYWORD}" and I'll send you the full digest.`;
      d.ctaOptions = [{ rung: "comment", text: `Comment "${KEYWORD}" and I'll DM you the digest` }, { rung: "dm_keyword", text: `DM me "${KEYWORD}"` }];
      d.firstComment = "Full digest with sources: [tracked link]"; break;
    case "newsletter":
      d.subject = (lead?.text ?? angle.text).slice(0, 58);
      d.body = `Previously on: we looked at where replies come from.\n\n${bodyCore.join("\n\n")}`;
      d.ctaOptions = [{ rung: "click", text: "Read the full digest →" }, { rung: "reply", text: "Hit reply and tell me your reply rate" }]; break;
    case "x":
      d.body = bodyCore.map((s) => s.slice(0, 270)).join("\n\n") + "\n\nFull digest in the last post.";
      d.ctaOptions = [{ rung: "reply", text: "Reply and I'll share part 2" }, { rung: "save", text: "Bookmark this thread" }]; break;
    case "reddit":
      d.body = `${bodyCore.slice(0, 3).join(" ")}\n\nHas anyone else seen this in their own numbers? What do you measure against?`;
      d.ctaOptions = [{ rung: "reply", text: "What's your experience?" }];
      d.hooks[0].text = `${angle.text.slice(0, 120)}? Here's what three reports say`; break;
    case "instagram":
      d.slides = [hooks[0].text.slice(0, 80), ...bodyCore.slice(0, 3).map((s) => s.slice(0, 120)), `Save this for your next campaign`];
      d.body = `${angle.text}.\n\nSave this, or DM "${KEYWORD}" for the digest.`;
      d.ctaOptions = [{ rung: "save", text: "Save this for later" }, { rung: "dm_keyword", text: `DM "${KEYWORD}"` }]; break;
    case "video":
      d.body = `[0–3s] On screen: "${(lead?.text ?? angle.text).slice(0, 60)}"\n[3–20s] ${bodyCore[0] ?? ""}\n[20–45s] ${bodyCore[2] ?? ""}\n[45–60s] Comment ${KEYWORD} for the digest.`;
      d.ctaOptions = [{ rung: "comment", text: `Comment ${KEYWORD}` }, { rung: "save", text: "Save this" }]; break;
    case "community":
      d.body = `${(lead?.text ?? angle.text)}. Curious what this group sees: what's your number?`.slice(0, 590);
      d.ctaOptions = [{ rung: "reply", text: "What do you see in your own numbers?" }]; break;
  }
  d.title = angle.text.slice(0, 70);
  return d;
}
