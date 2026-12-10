export type ChannelId = "linkedin" | "newsletter" | "x" | "reddit" | "instagram" | "video" | "community";
export type Goal = "leads" | "engagement" | "awareness";
export type AngleType = "surprising" | "myth" | "mistake" | "howto" | "story";
export type HookApproach = "data" | "story" | "contrarian";
export type CtaRung = "comment" | "save" | "dm_keyword" | "reply" | "click" | "subscribe";
export type ChapterRole = "hook" | "reveal" | "twist" | "test" | "your_turn" | "payoff";
export type FitLabel = "Strong fit" | "Worth testing" | "Light touch";
export type ChapterStatus = "draft" | "ready" | "needs_review" | "approved" | "published_sim" | "measured" | "advised";

export interface Angle { id: string; type: AngleType; text: string; location: string }
export interface Claim {
  id: string; text: string; quote: string; location: string;
  citation?: string; hasNumber: boolean; fictional: boolean;
}
export interface ExtractResult {
  title: string; summary: string; angles: Angle[]; claims: Claim[];
  hasVisuals: boolean; guessedAudience: string;
}
export interface VoiceProfile { rules: string[] }
export interface Brand { name: string; tone: string; banned: string[] }

export interface Hook {
  approach: HookApproach; text: string; claimIds: string[];
  ratings?: { specificity: number; curiosity: number; clarity: number };
}
export interface CtaOption { rung: CtaRung; text: string }
export interface ChapterDraft {
  title?: string;
  hooks: Hook[]; body: string; ctaOptions: CtaOption[]; teases: string | null;
  claimIdsUsed: string[]; slides?: string[]; subject?: string; firstComment?: string;
}

export interface Factor { key: string; label: string; rating: number; weight: number; reason: string }
export interface ChannelPlan {
  channel: ChannelId; enabled: boolean; score: number; factors: Factor[];
  fitLabel: FitLabel; cadence: number; reason: string; rank: number; tip?: string;
}
export interface Candidate { hook: number; cta: number; score: number; factors: Factor[]; ruleFail?: string }
export interface Check { id: string; label: string; pass: boolean; detail: string }
export interface Suggestion { kind: string; text: string }

export interface Chapter extends ChapterDraft {
  id: string; channel: ChannelId; n: number; role: ChapterRole; title: string; angleId: string;
  scheduledAt: string; selectedHook: number; variantB: number; cta: number;
  suggestions: Suggestion[]; checks: Check[]; score: number; scoreBreakdown: Factor[];
  candidates: Candidate[]; status: ChapterStatus; originRule?: string; approvedAt?: string;
  linkCode?: string; usesFictional?: boolean; editDistance?: number;
}

export interface Metric {
  chapterId: string; reach: number; engagements: number; engagementRate: number;
  clicks: number; responses: number; leads: number; comments: number; simulated: true;
}
export interface Recommendation {
  id: string; ruleId: string; cardType: "Sequel" | "New format" | "Change";
  title: string; reason: string; metric: string; chapterId: string;
  action: { channel: ChannelId; role: ChapterRole; angleId: string; change: "hook" | "cta" | "format" | "channel" | "topic" };
  impact: number; status: "open" | "added";
}
export interface Engager {
  id: string; chapterId: string; role: string; companyType: string; action: string;
  icpFit: boolean; score: number; status: "new" | "queued_sim"; simulated: true;
}
export interface CommentSample { chapterId: string; count: number; keywords: number; sample: string; reply: string }

export interface Campaign {
  id: string; createdAt: string; goal: Goal; audience: string; brand: Brand; voice: VoiceProfile;
  source: { kind: "paste" | "pdf" | "sample" | "url" | "youtube" | "audio" | "docx"; label: string; text: string; pages?: number; filename?: string };
  extract: ExtractResult; storyLines?: string;
  channelPlans: ChannelPlan[]; chapters: Chapter[];
  metrics?: Metric[]; recommendations?: Recommendation[]; engagers?: Engager[]; comments?: CommentSample[];
  realClicks: Record<string, number>;
  aiMode: "live" | "fixture" | "template";
  plainWords?: string; slackSentAt?: string;
  /** AI provider this plan was built with (switchable per plan) and the writing model label shown in the UI. */
  provider?: "claude" | "gemini"; aiModel?: string;
  /** Learning loop: measured results per "<channel>" and "<channel>|<angleType>" (PRD §7.10). */
  pastResults?: Record<string, { n: number; observed: number }>;
  /** Debug drawer: per-channel post-score weights (each row must sum to 100). */
  weightOverrides?: Partial<Record<ChannelId, { hook: number; format: number; cta: number; proof: number; rules: number; past: number }>>;
}
