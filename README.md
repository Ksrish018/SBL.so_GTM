# Storyline by SBL.so

One piece of content. Weeks of stories. Turns one source into chapters across all 7 channels (Spread), scores hooks and CTAs per channel (Sharpen), and recommends the next move from results (Steer).

```
npm install
cp .env.example .env.local   # add GEMINI_API_KEY (optional: fixtures work without it)
npm run dev                  # http://localhost:3000
npm test                     # engine evals (E1-E3, E7, E13, E19-E26, E28)
```

- AI runs at two steps only (extract, generate + hook rubric) via Gemini structured output; everything else is pure TypeScript in `lib/engine`.
- `DEMO_MODE=true`: the sample report loads cached Gemini output from `fixtures/sample/drafts.json` (< 3 s). Fresh content goes live; with no key it falls back to templates.
- In-memory store (+ localStorage re-seed). Nothing is posted anywhere; metrics are seeded sample data and labelled as such.
