# Storyline by SBL.so

**Live demo:** https://storyline-sbl.vercel.app · **3-minute guided tour:** https://storyline-sbl.vercel.app/new?tour=1 · **One-page overview:** https://storyline-sbl.vercel.app/infographic.html

Deploys: every push to `main` deploys to production on Vercel automatically (project `mesa20/storyline-sbl`); other branches get preview URLs.

One piece of content. Weeks of stories. Turns one source into chapters across all 7 channels (Spread), scores hooks and CTAs per channel (Sharpen), and recommends the next move from results (Steer).

```
npm install
cp .env.example .env.local   # add GEMINI_API_KEY (optional: fixtures work without it)
npm run dev                  # http://localhost:3000
npm test                     # engine evals (E1-E3, E7, E13, E19-E26, E28)
```

- AI runs at two steps only (extract, generate + hook rubric); everything else is pure TypeScript in `lib/engine`.
- **Switchable AI provider** (`lib/ai/llm.ts`): Claude (default: Opus 5.5 writes, Haiku 5.5 extracts/rates, structured outputs via `messages.parse` + Zod, server-side refusal fallbacks on Opus) or Gemini (Flash + Flash-Lite, JSON schema output). Pick it on Add content or rebuild any plan with the other model. YouTube and voice notes are transcribed by Gemini (Claude doesn't take audio/video).
- `DEMO_MODE=true`: the sample report loads cached Gemini output from `fixtures/sample/drafts.json` (< 3 s). Fresh content goes live; with no key it falls back to templates.
- Storage: in-memory first, with write-through to Supabase when `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set (run `supabase/schema.sql` once, including its grants). Plans, tracking links and real clicks survive restarts. Without Supabase, the browser re-seeds the server from localStorage.
- Integrations (all optional, check `/api/config`): Gemini (`GEMINI_API_KEY`), Firecrawl blog links (`FIRECRAWL_API_KEY`), Slack next-move card (`SLACK_WEBHOOK_URL`).
- Nothing is posted anywhere; metrics are seeded sample data and labelled as such.
