import { describe, expect, it } from "vitest";
import { genreQueries, genreWeights, rankCandidates, seenWeight, topGenres } from "./recommend";

const NOW = Date.parse("2026-12-17");
const seen = [
  { id: "a", title: "A", genres: ["Drama", "Crime"] },
  { id: "b", title: "B", genres: ["Drama"] },
  { id: "c", title: "C", genres: ["Comedy"] },
];

describe("recommend", () => {
  it("weights: good review +, bad review -, rewatch and recency boost", () => {
    expect(seenWeight(seen[0], 10, NOW)).toBeCloseTo(1);
    expect(seenWeight(seen[0], 2, NOW)).toBeCloseTo(-0.6);
    expect(seenWeight(seen[0], undefined, NOW)).toBeCloseTo(0.5);
    expect(seenWeight({ ...seen[0], count: 3 }, 10, NOW)).toBeCloseTo(1.5);
    expect(seenWeight({ ...seen[0], lastAt: "2026-12-01" }, 10, NOW)).toBeCloseTo(1.3);
  });
  it("disliked genre is not a top genre", () => {
    const w = genreWeights(seen, { a: 10, c: 1 }, NOW);
    expect(w.get("Comedy")).toBeLessThan(0);
    expect(topGenres(w, 3)).toEqual(["Drama", "Crime"]);
  });
  it("builds single + pair queries", () => {
    expect(genreQueries(["A", "B", "C"])).toEqual([["A"], ["A", "B"], ["A", "C"], ["B", "C"]]);
    expect(genreQueries([])).toEqual([]);
  });
  it("ranks, dedupes, excludes, penalises disliked genres, explains", () => {
    const w = genreWeights(seen, { a: 10, c: 1 }, NOW);
    const out = rankCandidates(
      [
        { id: "a", genres: ["Drama"], rating: 9 },
        { id: "x", genres: ["Comedy"], rating: 9 },
        { id: "y", genres: ["Drama", "Crime"], rating: 7 },
        { id: "y", genres: ["Drama", "Crime"], rating: 7 },
      ],
      w,
      new Set(["a"]),
      seen,
      { a: 10, c: 1 },
      12,
      NOW,
    );
    expect(out.map((o) => o.item.id)).toEqual(["y", "x"]);
    expect(out[0].because).toBe("A");
  });
  it("spreads the 'because' labels across seen titles", () => {
    const sn = [
      { id: "big", title: "Big", genres: ["Drama", "Crime", "Action"] },
      { id: "small", title: "Small", genres: ["Drama"] },
    ];
    const w = genreWeights(sn, {}, NOW);
    const cands = Array.from({ length: 4 }, (_, i) => ({ id: `c${i}`, genres: ["Drama"], rating: 8 }));
    const labels = rankCandidates(cands, w, new Set(), sn, {}, 12, NOW).map((o) => o.because);
    expect(new Set(labels).size).toBe(2);
  });
});
