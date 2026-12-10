// Runs the same engine evals (E1, E2, E7, E13, E19-E23, E28) against the cached Claude sample drafts.
process.env.DRAFTS = "drafts.claude.json";
await import("./engine.test");
export {};
