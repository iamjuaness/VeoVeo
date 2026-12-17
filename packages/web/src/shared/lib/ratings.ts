/** Rating filter options: "min-max" ranges. The upper bound is exclusive, except 10. */
export const RATING_OPTIONS = [
  { value: "All", label: "Cualquiera" },
  { value: "8-10", label: "8 o más" },
  { value: "7-10", label: "7 o más" },
  { value: "9-10", label: "Entre 9 y 10" },
  { value: "8-9", label: "Entre 8 y 9" },
  { value: "7-8", label: "Entre 7 y 8" },
  { value: "6-7", label: "Entre 6 y 7" },
  { value: "5-6", label: "Entre 5 y 6" },
  { value: "0-5", label: "Menos de 5" },
] as const;

export type RatingValue = (typeof RATING_OPTIONS)[number]["value"];

/** Maps any stored value (old saves used a number N meaning "N or more") to a valid option. */
export function normalizeRating(value: unknown): RatingValue {
  if (typeof value === "number" || /^\d+$/.test(String(value))) {
    const legacy = `${Number(value)}-10`;
    return RATING_OPTIONS.some((o) => o.value === legacy) ? (legacy as RatingValue) : "All";
  }
  return RATING_OPTIONS.some((o) => o.value === value) ? (value as RatingValue) : "All";
}

export function inRatingRange(rating: number | undefined, value: RatingValue): boolean {
  if (value === "All") return true;
  const [min, max] = value.split("-").map(Number);
  const r = rating ?? 0;
  return r >= min && (max === 10 ? r <= 10 : r < max);
}

/** Normalizes every tab of a stored { tab: rating } object. */
export function normalizeRatings<T extends Record<string, unknown>>(saved: T) {
  return Object.fromEntries(
    Object.entries(saved).map(([k, v]) => [k, normalizeRating(v)]),
  ) as { [K in keyof T]: RatingValue };
}
