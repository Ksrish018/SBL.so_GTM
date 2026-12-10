import type { Campaign } from "../types";

/** Optional: post the top next-move card to Slack via an incoming webhook (Could). No engager details are ever sent. */
export const hasSlack = () => !!process.env.SLACK_WEBHOOK_URL;

export async function notifyNextMove(c: Campaign, appUrl: string): Promise<boolean> {
  if (!hasSlack() || !c.recommendations?.length) return false;
  const r = c.recommendations[0];
  const blocks = [
    { type: "header", text: { type: "plain_text", text: `Storyline · next move for “${c.extract.title}”` } },
    { type: "section", text: { type: "mrkdwn", text: `*${r.cardType}: ${r.title}*\n${r.reason}\n_${r.metric}_` } },
    ...c.recommendations.slice(1).map((x) => ({ type: "context", elements: [{ type: "mrkdwn", text: `• *${x.cardType}:* ${x.title} · ${x.metric}` }] })),
    { type: "context", elements: [{ type: "mrkdwn", text: `Sample data while simulated · <${appUrl}/results/${c.id}|Open results>` }] },
  ];
  const res = await fetch(process.env.SLACK_WEBHOOK_URL!, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: `${r.cardType}: ${r.title}`, blocks }) }).catch(() => null);
  return !!res?.ok;
}
