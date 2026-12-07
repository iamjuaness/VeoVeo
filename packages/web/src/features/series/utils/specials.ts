// La API devuelve los especiales como temporada "unknown" y sin episodeNumber.
// Se guardan como temporada 0, numerados por fecha de estreno (mismo criterio que el servidor).
export const isSpecialSeason = (s: unknown) =>
  s === undefined || s === null || s === "" || s === "unknown" || Number(s) === 0;

export const seasonToNumber = (s: unknown) => (isSpecialSeason(s) ? 0 : Number(s));

export function numberSpecials<T extends { id: string; releaseDate?: { year?: number; month?: number; day?: number } }>(
  eps: T[],
): (T & { episodeNumber: number })[] {
  const key = (e: T) => {
    const d = e.releaseDate || {};
    return `${String(d.year || 9999).padStart(4, "0")}${String(d.month || 0).padStart(2, "0")}${String(d.day || 0).padStart(2, "0")}${e.id}`;
  };
  return [...eps].sort((a, b) => key(a).localeCompare(key(b))).map((e, i) => ({ ...e, episodeNumber: i + 1 }));
}
