import { describe, expect, it } from "vitest";
import { observedRating, pastForPost } from "@/lib/engine/learn";
import { pastRating } from "@/lib/engine/spread";

describe("learning loop", () => {
  it("maps engagement vs benchmark to a 1–5 rating", () => {
    expect(observedRating(2.1)).toBe(5);
    expect(observedRating(1.0)).toBe(4);
    expect(observedRating(0.45)).toBe(2);
    expect(observedRating(0.1)).toBe(1);
  });
  it("blends with the cold-start prior: past = (n × observed + 5 × 3) / (n + 5)", () => {
    expect(pastRating(1, 5)).toBeCloseTo((5 + 15) / 6);
    expect(pastForPost(undefined, "linkedin", "myth")).toBe(3);
    expect(pastForPost({ linkedin: { n: 1, observed: 5 } }, "linkedin", "myth")).toBeCloseTo(3.33, 2);
    // angle × channel history wins over channel-level history
    expect(pastForPost({ linkedin: { n: 1, observed: 1 }, "linkedin|myth": { n: 1, observed: 5 } }, "linkedin", "myth")).toBeCloseTo(3.33, 2);
  });
});
