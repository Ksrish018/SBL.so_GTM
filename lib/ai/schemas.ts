import { z } from "zod";

const s15 = z.number().min(1).max(5);

export const ExtractSchema = z.object({
  title: z.string(),
  summary: z.string(),
  angles: z.array(z.object({ id: z.string(), type: z.enum(["surprising", "myth", "mistake", "howto", "story"]), text: z.string(), location: z.string() })).min(3),
  claims: z.array(z.object({ id: z.string(), text: z.string(), quote: z.string(), location: z.string(), citation: z.string().optional(), hasNumber: z.boolean(), fictional: z.boolean() })).min(1),
  hasVisuals: z.boolean(),
  guessedAudience: z.string(),
});

export const VoiceSchema = z.object({ rules: z.array(z.string()) });

export const DraftSchema = z.object({
  title: z.string(),
  hooks: z.array(z.object({ approach: z.enum(["data", "story", "contrarian"]), text: z.string(), claimIds: z.array(z.string()) })).length(3),
  body: z.string(),
  ctaOptions: z.array(z.object({ rung: z.enum(["comment", "save", "dm_keyword", "reply", "click", "subscribe"]), text: z.string() })).min(1).max(3),
  teases: z.string().nullable(),
  claimIdsUsed: z.array(z.string()),
  slides: z.array(z.string()).optional(),
  subject: z.string().optional(),
  firstComment: z.string().optional(),
});
export const ChannelDraftsSchema = z.object({ chapters: z.array(DraftSchema) });

export const HookRatingsSchema = z.object({
  ratings: z.array(z.object({ key: z.string(), specificity: s15, curiosity: s15, clarity: s15 })),
});

export const WordCardSchema = z.object({ title: z.string(), reason: z.string() });
export const WordCardsSchema = z.object({ cards: z.array(z.object({ id: z.string(), title: z.string(), reason: z.string() })), summary: z.string() });

export function jsonSchema(s: z.ZodType) {
  const j = z.toJSONSchema(s, { target: "draft-7" }) as Record<string, unknown>;
  delete j.$schema;
  return j;
}
