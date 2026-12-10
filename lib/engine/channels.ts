import type { ChannelId, CtaRung, Goal } from "../types";

export interface ChannelSpec {
  id: ChannelId; display: string; short: string; nativeFormat: string; firstLook: string;
  firstLookLimit: number; limit: number; limitLabel: string; defaultCta: string; notAllowed: string[];
  allowedCtas: CtaRung[]; medium: "social" | "email" | "community"; trackingDefault: boolean;
  /** Engagement rate benchmark (fraction). LinkedIn from icp.md (Socialinsider); others ASSUMED starting values. */
  benchmarkEngagementRate: number;
  bestTimes: { day: number; hour: number }[]; // day: 1=Mon..5=Fri
  audienceType: "B2B" | "B2C" | "both";
  base: { goalFit: Record<Goal, number>; measurability: number; effort: number; safety: number };
  postWeights: { hook: number; format: number; cta: number; proof: number; rules: number; past: number };
  color: { bg: string; text: string; dot: string };
}

export const CHANNELS: Record<ChannelId, ChannelSpec> = {
  linkedin: {
    id: "linkedin", display: "LinkedIn", short: "li", nativeFormat: "Text post or document carousel",
    firstLook: "First 2 lines", firstLookLimit: 210, limit: 3000, limitLabel: "3,000 chars",
    defaultCta: "Comment KEYWORD → DM the full asset", notAllowed: ["External link in body (move to first comment)"],
    allowedCtas: ["comment", "dm_keyword", "save"], medium: "social", trackingDefault: true,
    benchmarkEngagementRate: 0.045, // Socialinsider (icp.md): documents outperform text/link posts
    bestTimes: [{ day: 2, hour: 9 }, { day: 3, hour: 9 }, { day: 4, hour: 10 }],
    audienceType: "B2B",
    base: { goalFit: { leads: 5, engagement: 4, awareness: 4 }, measurability: 4, effort: 4, safety: 4 },
    postWeights: { hook: 30, format: 20, cta: 20, proof: 10, rules: 10, past: 10 },
    color: { bg: "#E0E7FF", text: "#1E3A8A", dot: "#3657D5" },
  },
  newsletter: {
    id: "newsletter", display: "Email newsletter", short: "nl", nativeFormat: "Issue with “Previously on” recap",
    firstLook: "Subject line", firstLookLimit: 60, limit: 4000, limitLabel: "subject ≤ 60 chars",
    defaultCta: "One button to full asset (tracked)", notAllowed: ["Two main CTAs"],
    allowedCtas: ["click", "reply", "subscribe"], medium: "email", trackingDefault: true,
    benchmarkEngagementRate: 0.04, // ASSUMED: click-to-open style starting value
    bestTimes: [{ day: 2, hour: 8 }, { day: 4, hour: 8 }],
    audienceType: "both",
    base: { goalFit: { leads: 5, engagement: 4, awareness: 3 }, measurability: 5, effort: 4, safety: 5 },
    postWeights: { hook: 25, format: 10, cta: 30, proof: 15, rules: 10, past: 10 },
    color: { bg: "#D2F3D6", text: "#1F5A1A", dot: "#16A34A" },
  },
  x: {
    id: "x", display: "X", short: "x", nativeFormat: "Thread (4–8 posts)", firstLook: "First post",
    firstLookLimit: 280, limit: 280, limitLabel: "280 chars per post",
    defaultCta: "Reply for part 2; link in last post", notAllowed: ["Link in first post"],
    allowedCtas: ["reply", "click", "save"], medium: "social", trackingDefault: true,
    benchmarkEngagementRate: 0.02, // ASSUMED
    bestTimes: [{ day: 2, hour: 13 }, { day: 3, hour: 12 }, { day: 5, hour: 11 }],
    audienceType: "both",
    base: { goalFit: { leads: 3, engagement: 4, awareness: 5 }, measurability: 4, effort: 3, safety: 4 },
    postWeights: { hook: 35, format: 15, cta: 15, proof: 15, rules: 10, past: 10 },
    color: { bg: "#F1F5F9", text: "#0F172A", dot: "#0F172A" },
  },
  reddit: {
    id: "reddit", display: "Reddit · r/sales", short: "rd", nativeFormat: "Plain discussion thread", firstLook: "Title",
    firstLookLimit: 300, limit: 4000, limitLabel: "no promo language",
    defaultCta: "Ask a question back", notAllowed: ["Links in new threads", "“DM me”", "Product pitch"],
    allowedCtas: ["reply"], medium: "community", trackingDefault: false,
    benchmarkEngagementRate: 0.03, // ASSUMED
    bestTimes: [{ day: 2, hour: 7 }, { day: 4, hour: 7 }],
    audienceType: "both",
    base: { goalFit: { leads: 2, engagement: 4, awareness: 3 }, measurability: 2, effort: 3, safety: 2 },
    postWeights: { hook: 20, format: 15, cta: 5, proof: 25, rules: 25, past: 10 },
    color: { bg: "#FFE4D6", text: "#7C2D12", dot: "#EA580C" },
  },
  instagram: {
    id: "instagram", display: "Instagram", short: "ig", nativeFormat: "Carousel (slide texts)", firstLook: "Slide 1 text",
    firstLookLimit: 80, limit: 2200, limitLabel: "≤ 10 slides; caption ≤ 2,200",
    defaultCta: "Save this, or DM KEYWORD", notAllowed: ["Link in caption"],
    allowedCtas: ["save", "dm_keyword", "comment"], medium: "social", trackingDefault: true,
    benchmarkEngagementRate: 0.035, // ASSUMED
    bestTimes: [{ day: 3, hour: 18 }, { day: 5, hour: 12 }],
    audienceType: "B2C",
    base: { goalFit: { leads: 2, engagement: 4, awareness: 4 }, measurability: 3, effort: 2, safety: 4 },
    postWeights: { hook: 30, format: 30, cta: 15, proof: 5, rules: 10, past: 10 },
    color: { bg: "#FCE7F3", text: "#831843", dot: "#DB2777" },
  },
  video: {
    id: "video", display: "Short video", short: "vid", nativeFormat: "Script with on-screen text", firstLook: "First 3 seconds",
    firstLookLimit: 90, limit: 900, limitLabel: "30–60 s script",
    defaultCta: "Comment KEYWORD", notAllowed: ["Hard sell in first 3 s"],
    allowedCtas: ["comment", "save", "dm_keyword"], medium: "social", trackingDefault: true,
    benchmarkEngagementRate: 0.05, // ASSUMED
    bestTimes: [{ day: 2, hour: 17 }, { day: 4, hour: 17 }],
    audienceType: "both",
    base: { goalFit: { leads: 3, engagement: 5, awareness: 5 }, measurability: 3, effort: 2, safety: 4 },
    postWeights: { hook: 35, format: 25, cta: 15, proof: 5, rules: 10, past: 10 },
    color: { bg: "#EDE9FE", text: "#4C1D95", dot: "#7C3AED" },
  },
  community: {
    id: "community", display: "Slack / WhatsApp groups", short: "cm", nativeFormat: "Short discussion starter", firstLook: "First line",
    firstLookLimit: 120, limit: 600, limitLabel: "600 chars",
    defaultCta: "Ask for views", notAllowed: ["Same text in many groups"],
    allowedCtas: ["reply", "comment"], medium: "community", trackingDefault: false,
    benchmarkEngagementRate: 0.06, // ASSUMED
    bestTimes: [{ day: 2, hour: 11 }, { day: 4, hour: 11 }],
    audienceType: "B2B",
    base: { goalFit: { leads: 3, engagement: 4, awareness: 3 }, measurability: 2, effort: 4, safety: 3 },
    postWeights: { hook: 15, format: 10, cta: 20, proof: 20, rules: 25, past: 10 },
    color: { bg: "#CCFBF1", text: "#134E4A", dot: "#0D9488" },
  },
};

export const CHANNEL_IDS = Object.keys(CHANNELS) as ChannelId[];

export const SPREAD_WEIGHTS: Record<Goal, Record<string, number>> = {
  leads: { audience: 25, content: 20, goal: 20, measurability: 10, effort: 5, safety: 10, past: 10 },
  engagement: { audience: 25, content: 25, goal: 20, measurability: 5, effort: 5, safety: 10, past: 10 },
  awareness: { audience: 25, content: 25, goal: 20, measurability: 5, effort: 5, safety: 10, past: 10 },
};

/** CTA ladder: higher = bigger ask. Goal picks the target rung. */
export const CTA_LADDER: Record<CtaRung, number> = { save: 1, reply: 2, comment: 2, subscribe: 3, dm_keyword: 4, click: 4 };
export const GOAL_RUNG: Record<Goal, number> = { awareness: 1, engagement: 2, leads: 4 };

export const DEFAULT_BANNED = ["I'm excited to share", "In today's fast-paced", "game-changer", "game changer", "unlock the power", "synergy", "delve"];
export const BANNED_OPENERS = ["i'm excited to share", "in today's fast-paced", "i am excited to share"];

export const HOLIDAYS = ["2026-12-25", "2027-01-01", "2026-12-24", "2026-12-31"];

export const ROLE_LABEL: Record<string, string> = {
  hook: "Hook", reveal: "Reveal", twist: "Twist", test: "Test", your_turn: "Your turn", payoff: "Payoff",
};
