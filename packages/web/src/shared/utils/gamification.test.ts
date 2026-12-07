import { describe, it, expect } from "vitest";
import { computeGamification, levelFromXp, streaks, tierName, xpToNext, unlockedKeys } from "./gamification";

const now = new Date(2026, 11, 6, 12);
const at = (y: number, m: number, d: number, h = 20) => new Date(y, m - 1, d, h).toISOString();

describe("levelFromXp", () => {
  it("starts at level 1 and carries the remainder", () => {
    expect(levelFromXp(0)).toEqual({ level: 1, xpIntoLevel: 0, xpForNext: 150 });
    expect(levelFromXp(150)).toEqual({ level: 2, xpIntoLevel: 0, xpForNext: 424 });
    expect(levelFromXp(600)).toEqual({ level: 3, xpIntoLevel: 26, xpForNext: 779 });
  });
  it("level cost always grows", () => {
    expect(xpToNext(10)).toBeGreaterThan(xpToNext(9));
  });
});

describe("streaks", () => {
  it("finds best and live streak with gaps", () => {
    const r = streaks(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-05", "2026-12-06"], now);
    expect(r).toEqual({ best: 3, current: 2 });
  });
  it("current streak is 0 when the last activity is older than yesterday", () => {
    expect(streaks(["2026-11-01", "2026-11-02"], now).current).toBe(0);
  });
});

describe("computeGamification", () => {
  const g = computeGamification({
    now,
    movies: [
      { id: "a", year: 1975, genres: ["Drama"], rating: 8.5, duration: 9000, watchCount: 3, watchedAt: [at(2026, 12, 5), at(2026, 12, 6, 2)] },
      { id: "b", year: 2026, genres: ["Comedy"], rating: 6, duration: 5400, watchCount: 1, watchedAt: [at(2026, 12, 6)] },
    ],
    series: [
      { id: "s", genres: ["Drama"], duration: 1800, isCompleted: true, episodes: [
        { seasonNumber: 1, episodeNumber: 1, watchedAt: at(2026, 12, 6), count: 2 },
        { seasonNumber: 0, episodeNumber: 1, watchedAt: at(2026, 12, 6) },
      ] },
    ],
    reviews: [{ mediaType: "movie", rating: 10, comment: "x".repeat(120) }],
    friends: 1,
  });
  const t = (id: string) => g.tracks.find((x) => x.id === id)!;

  it("counts tiers from the metrics", () => {
    expect(t("m-watched").level).toBe(1); // 2 movies: only the 1 threshold
    expect(t("m-rewatch-one").level).toBe(2); // watched 3 times: 2 and 3
    expect(t("m-classics").level).toBe(1);
    expect(t("s-specials").level).toBe(1);
    expect(t("s-rewatch").current).toBe(1);
    expect(t("g-perfect").level).toBe(1);
    expect(t("g-eloquent").level).toBe(1);
    expect(t("g-night").current).toBe(1);
    expect(t("g-double").current).toBe(1);
  });

  it("builds the combined calendar on local days", () => {
    expect(g.days["2026-12-06"]).toEqual({ movies: 2, episodes: 2 });
    expect(g.streak).toEqual({ best: 2, current: 2 });
  });

  it("progress, xp and unlock keys are consistent", () => {
    expect(t("m-watched").next).toBe(5);
    expect(t("m-watched").pct).toBeCloseTo(25);
    expect(g.xp).toBe(g.tracks.reduce((a, x) => a + x.xp, 0));
    expect(unlockedKeys(g)).toHaveLength(g.unlocked);
    expect(g.nextUp.every((x) => x.next !== null)).toBe(true);
  });

  it("names tiers past the named list", () => {
    expect(tierName(0)).toBe("Sin empezar");
    expect(tierName(1)).toBe("Bronce");
    expect(tierName(14)).toBe("Eterno 3");
  });
});
