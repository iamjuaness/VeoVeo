import { describe, it, expect } from "vitest";
import { inRatingRange, normalizeRating } from "./ratings";

describe("rating ranges", () => {
  it("uses an exclusive upper bound except for 10", () => {
    expect(inRatingRange(7, "7-8")).toBe(true);
    expect(inRatingRange(8, "7-8")).toBe(false);
    expect(inRatingRange(10, "9-10")).toBe(true);
    expect(inRatingRange(4.9, "0-5")).toBe(true);
    expect(inRatingRange(undefined, "0-5")).toBe(true);
    expect(inRatingRange(3, "All")).toBe(true);
  });

  it("migrates old saved values", () => {
    expect(normalizeRating(7)).toBe("7-10");
    expect(normalizeRating("8")).toBe("8-10");
    expect(normalizeRating(5)).toBe("All");
    expect(normalizeRating("6-7")).toBe("6-7");
    expect(normalizeRating("junk")).toBe("All");
  });
});
