// Gamificación: logros por niveles (tracks), XP, nivel de usuario, rachas y calendario combinado.
// Funciones puras (sin React) para poder testearlas.
import { genreEs } from "./profileAnalysis";

type Movie = {
  id: string;
  year?: number;
  genres?: string[];
  rating?: number;
  duration?: number; // segundos
  watchCount?: number;
  watchedAt?: string[];
};
type SeriesEp = { seasonNumber: number; episodeNumber: number; watchedAt?: string | Date; count?: number };
type Series = {
  id: string;
  genres?: string[];
  duration?: number; // segundos por episodio
  isCompleted?: boolean;
  episodes?: SeriesEp[];
};
type Review = { mediaType: "movie" | "series"; rating: number; comment?: string };

export type AchievementCategory = "movies" | "series" | "general";

export interface Track {
  id: string;
  category: AchievementCategory;
  icon: string;
  title: string;
  current: number;
  thresholds: number[];
  /** Text of the goal for a given threshold, e.g. "Ve 500 películas" */
  goal: (n: number) => string;
  level: number; // thresholds reached
  next: number | null; // next threshold, null when maxed
  pct: number; // progress towards next (0-100)
  tierName: string; // name of the current tier ("Sin empezar" at 0)
  xp: number; // XP earned in this track
}

export interface DayActivity {
  movies: number;
  episodes: number;
}

const DEFAULT_EP_SECONDS = 45 * 60;

const TIER_NAMES = [
  "Bronce", "Plata", "Oro", "Platino", "Diamante", "Maestro",
  "Gran maestro", "Leyenda", "Mítico", "Inmortal", "Cósmico", "Eterno",
];
export const tierName = (level: number) =>
  level <= 0
    ? "Sin empezar"
    : level <= TIER_NAMES.length
      ? TIER_NAMES[level - 1]
      : `Eterno ${level - TIER_NAMES.length + 1}`;

/** XP for reaching tier i (0-based): grows quadratically so high tiers are worth chasing. */
export const tierXp = (i: number) => 20 * (i + 1) ** 2;

/** XP needed to go from level L to L+1: grows as L^1.5, so levels stay reachable but never run out. */
export const xpToNext = (level: number) => Math.round(150 * level ** 1.5);

const LEVEL_TITLES = [
  "Espectador", "Aficionado", "Cinéfilo", "Maratonista", "Crítico", "Curador",
  "Director", "Productor", "Leyenda del cine", "Icono", "Mito", "Deidad del séptimo arte",
];
export const levelTitle = (level: number) =>
  LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.floor((level - 1) / 5))];

export function levelFromXp(xp: number) {
  let level = 1;
  let rest = Math.max(0, Math.floor(xp));
  while (rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level++;
  }
  return { level, xpIntoLevel: rest, xpForNext: xpToNext(level) };
}

const fmt = (n: number) => n.toLocaleString("es-ES");
/** Local calendar day (YYYY-MM-DD), so a movie at 23:30 counts for that evening, not tomorrow's UTC date. */
export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const toDate = (v: string | Date | undefined) => {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
};

function makeTrack(
  id: string,
  category: AchievementCategory,
  icon: string,
  title: string,
  current: number,
  thresholds: number[],
  goal: (n: number) => string,
): Track {
  const level = thresholds.filter((t) => current >= t).length;
  const next = level < thresholds.length ? thresholds[level] : null;
  const prev = level > 0 ? thresholds[level - 1] : 0;
  const pct = next === null ? 100 : Math.max(0, Math.min(100, ((current - prev) / (next - prev)) * 100));
  let xp = 0;
  for (let i = 0; i < level; i++) xp += tierXp(i);
  return { id, category, icon, title, current, thresholds, goal, level, next, pct, tierName: tierName(level), xp };
}

/** Longest run of consecutive days, and the run that is still alive (ends today or yesterday). */
export function streaks(days: string[], today = new Date()) {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const k of sorted) {
    const [y, m, d] = k.split("-").map(Number);
    const cur = new Date(y, m - 1, d);
    // round() absorbs the 23/25 h days of daylight-saving changes
    run = prev && Math.round((cur.getTime() - prev.getTime()) / 86400000) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = cur;
  }
  const last = sorted[sorted.length - 1];
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const alive = last === dayKey(today) || last === dayKey(yesterday);
  return { best, current: alive ? run : 0 };
}

const MOVIE_GENRES: [string, string, string][] = [
  ["Action", "💥", "Héroe de acción"],
  ["Comedy", "😂", "Risa asegurada"],
  ["Drama", "🎭", "Rey del drama"],
  ["Horror", "👻", "Amante del terror"],
  ["Sci-Fi", "👽", "Futurista"],
  ["Animation", "🧸", "Corazón animado"],
  ["Romance", "💘", "Romántico empedernido"],
  ["Thriller", "🔪", "Al borde del asiento"],
  ["Adventure", "🗺️", "Aventurero"],
  ["Fantasy", "🐉", "Soñador de fantasía"],
  ["Crime", "🕵️", "Detective"],
  ["Mystery", "🔎", "Resuelve misterios"],
  ["Family", "👨‍👩‍👧", "Plan familiar"],
  ["Documentary", "📚", "Documentalista"],
  ["History", "🏺", "Historiador"],
  ["Biography", "📖", "Biógrafo"],
  ["War", "🎖️", "Veterano"],
  ["Western", "🤠", "Vaquero"],
  ["Music", "🎵", "Melómano"],
  ["Musical", "🎤", "Estrella de musical"],
  ["Sport", "🏅", "Deportista de sofá"],
];
const GENRE_STEPS = [5, 10, 25, 50, 100, 200, 350, 500, 750, 1000, 2000, 5000];

export interface GamificationInput {
  movies: Movie[];
  series: Series[];
  watchLaterMovies?: number;
  watchLaterSeries?: number;
  reviews?: Review[];
  friends?: number;
  now?: Date;
}

export function computeGamification({
  movies,
  series,
  watchLaterMovies = 0,
  watchLaterSeries = 0,
  reviews = [],
  friends = 0,
  now = new Date(),
}: GamificationInput) {
  // ---- calendario combinado y horarios
  const days: Record<string, DayActivity> = {};
  const bump = (d: Date, kind: keyof DayActivity, n = 1) => {
    const k = dayKey(d);
    (days[k] ??= { movies: 0, episodes: 0 })[kind] += n;
  };
  let night = 0;
  let early = 0;
  let weekend = 0;
  const hourOf = (d: Date) => {
    const h = d.getHours();
    if (h < 5) night++;
    else if (h < 9) early++;
    if (d.getDay() === 0 || d.getDay() === 6) weekend++;
  };

  // ---- películas
  let views = 0;
  let movieSeconds = 0;
  let maxRewatch = 0;
  let classics = 0;
  let recent = 0;
  let highRated = 0;
  let epics = 0;
  const genreCount: Record<string, number> = {};
  const decades = new Set<number>();
  const year = now.getFullYear();
  for (const m of movies) {
    const wc = Math.max(1, m.watchCount ?? 1);
    views += wc;
    movieSeconds += (m.duration ?? 0) * wc;
    maxRewatch = Math.max(maxRewatch, wc);
    if (m.year && m.year < 1980) classics++;
    if (m.year && m.year >= year - 1) recent++;
    if ((m.rating ?? 0) >= 8) highRated++;
    if ((m.duration ?? 0) >= 150 * 60) epics++;
    if (m.year) decades.add(Math.floor(m.year / 10));
    (m.genres ?? []).forEach((g) => (genreCount[g] = (genreCount[g] || 0) + 1));
    (m.watchedAt ?? []).forEach((s) => {
      const d = toDate(s);
      if (!d) return;
      bump(d, "movies");
      hourOf(d);
    });
  }
  const movieDays = Object.values(days).filter((d) => d.movies > 0);
  const maxMoviesDay = Math.max(0, ...movieDays.map((d) => d.movies));

  // ---- series
  let episodes = 0;
  let epViews = 0;
  let seriesSeconds = 0;
  let specials = 0;
  let seasons = 0;
  let longSeries = 0;
  const seriesGenres = new Set<string>();
  for (const s of series) {
    const eps = s.episodes ?? [];
    const dur = s.duration && s.duration > 0 ? s.duration : DEFAULT_EP_SECONDS;
    episodes += eps.length;
    if (eps.length >= 100) longSeries++;
    seasons += new Set(eps.filter((e) => e.seasonNumber > 0).map((e) => e.seasonNumber)).size;
    (s.genres ?? []).forEach((g) => seriesGenres.add(g));
    for (const e of eps) {
      const c = Math.max(1, e.count ?? 1);
      epViews += c;
      seriesSeconds += c * dur;
      if (e.seasonNumber === 0) specials++;
      const d = toDate(e.watchedAt);
      if (d) {
        bump(d, "episodes");
        hourOf(d);
      }
    }
  }
  const completed = series.filter((s) => s.isCompleted).length;
  const epDays = Object.values(days).filter((d) => d.episodes > 0);
  const bingeDays = epDays.filter((d) => d.episodes >= 4).length;
  const maxEpisodesDay = Math.max(0, ...epDays.map((d) => d.episodes));

  // ---- general
  const allDays = Object.keys(days);
  const streak = streaks(allDays, now);
  const doubleFeature = Object.values(days).filter((d) => d.movies > 0 && d.episodes > 0).length;
  const totalHours = Math.floor((movieSeconds + seriesSeconds) / 3600);
  const perfect = reviews.filter((r) => r.rating === 10).length;
  const harsh = reviews.filter((r) => r.rating <= 2).length;
  const eloquent = reviews.filter((r) => (r.comment ?? "").trim().length >= 100).length;

  const M = "movies" as const;
  const S = "series" as const;
  const G = "general" as const;
  const tracks: Track[] = [
    // Películas
    makeTrack("m-watched", M, "🎬", "Coleccionista de películas", movies.length,
      [1, 5, 10, 25, 50, 100, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000, 7500, 10000, 15000, 20000, 30000, 50000, 100000],
      (n) => `Ve ${fmt(n)} películas distintas`),
    makeTrack("m-views", M, "🎟️", "Taquilla personal", views,
      [10, 50, 100, 250, 500, 1000, 2000, 3000, 5000, 7500, 10000, 20000, 50000, 100000],
      (n) => `Suma ${fmt(n)} reproducciones de películas`),
    makeTrack("m-hours", M, "⏰", "Horas de cine", Math.floor(movieSeconds / 3600),
      [1, 10, 24, 50, 100, 250, 500, 1000, 2000, 3000, 5000, 7500, 10000, 20000, 50000, 100000],
      (n) => `Acumula ${fmt(n)} horas de películas`),
    makeTrack("m-rewatch-one", M, "🔄", "Fan incondicional", maxRewatch,
      [2, 3, 5, 10, 15, 20, 30, 50, 75, 100, 150, 250],
      (n) => `Ve una misma película ${fmt(n)} veces`),
    makeTrack("m-rewatches", M, "♻️", "Maestro del rewatch", views - movies.length,
      [1, 10, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000],
      (n) => `Repite películas ${fmt(n)} veces en total`),
    makeTrack("m-genres", M, "🧭", "Explorador de géneros", Object.keys(genreCount).length,
      [3, 5, 8, 12, 16, 20, 24, 28],
      (n) => `Ve películas de ${n} géneros distintos`),
    makeTrack("m-decades", M, "🕰️", "Viajero del tiempo", decades.size,
      [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      (n) => `Ve películas de ${n} décadas distintas`),
    makeTrack("m-classics", M, "🏛️", "Arqueólogo", classics,
      [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500],
      (n) => `Ve ${fmt(n)} películas anteriores a 1980`),
    makeTrack("m-recent", M, "🆕", "Siempre al día", recent,
      [1, 5, 10, 25, 50, 100, 250, 500, 1000],
      (n) => `Ve ${fmt(n)} estrenos de este año o el anterior`),
    makeTrack("m-high", M, "⭐", "Buen ojo", highRated,
      [1, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000],
      (n) => `Ve ${fmt(n)} películas con nota IMDb de 8 o más`),
    makeTrack("m-epic", M, "🏔️", "Amante de lo épico", epics,
      [1, 5, 10, 25, 50, 100, 250, 500, 1000],
      (n) => `Ve ${fmt(n)} películas de 2,5 horas o más`),
    makeTrack("m-days", M, "📅", "Constancia cinéfila", movieDays.length,
      [1, 7, 30, 60, 100, 200, 365, 500, 730, 1000, 1500, 2000, 3650],
      (n) => `Ve películas en ${fmt(n)} días distintos`),
    makeTrack("m-day-max", M, "🍿", "Maratón de pelis", maxMoviesDay,
      [2, 3, 4, 5, 6, 8, 10, 12, 15, 20],
      (n) => `Ve ${n} películas en un solo día`),
    makeTrack("m-later", M, "📝", "Planificador", watchLaterMovies,
      [10, 50, 100, 250, 500, 1000, 2000, 5000],
      (n) => `Guarda ${fmt(n)} películas en Ver después`),
    ...MOVIE_GENRES.map(([g, icon, title]) =>
      makeTrack(`m-genre-${g}`, M, icon, title, genreCount[g] ?? 0, GENRE_STEPS,
        (n) => `Ve ${fmt(n)} películas de ${genreEs(g).toLowerCase()}`)),

    // Series
    makeTrack("s-followed", S, "📺", "Seriéfilo", series.length,
      [1, 3, 5, 10, 25, 50, 75, 100, 150, 200, 300, 500, 750, 1000, 2000],
      (n) => `Sigue ${fmt(n)} series`),
    makeTrack("s-completed", S, "✅", "Terminador de series", completed,
      [1, 3, 5, 10, 25, 50, 75, 100, 150, 250, 500, 1000],
      (n) => `Termina ${fmt(n)} series`),
    makeTrack("s-episodes", S, "🎞️", "Devorador de episodios", episodes,
      [1, 10, 50, 100, 250, 500, 1000, 2500, 5000, 7500, 10000, 15000, 25000, 50000, 100000],
      (n) => `Ve ${fmt(n)} episodios distintos`),
    makeTrack("s-views", S, "📡", "Audiencia récord", epViews,
      [10, 100, 500, 1000, 2500, 5000, 10000, 20000, 50000, 100000, 250000],
      (n) => `Suma ${fmt(n)} reproducciones de episodios`),
    makeTrack("s-hours", S, "⌛", "Horas de series", Math.floor(seriesSeconds / 3600),
      [1, 10, 24, 50, 100, 250, 500, 1000, 2500, 5000, 7500, 10000, 20000, 50000],
      (n) => `Acumula ${fmt(n)} horas de series`),
    makeTrack("s-seasons", S, "🗂️", "Temporada tras temporada", seasons,
      [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500],
      (n) => `Ve episodios de ${fmt(n)} temporadas`),
    makeTrack("s-specials", S, "✨", "Cazador de especiales", specials,
      [1, 5, 10, 25, 50, 100, 250, 500],
      (n) => `Ve ${fmt(n)} capítulos especiales`),
    makeTrack("s-binge", S, "🛋️", "Binge-watcher", bingeDays,
      [1, 5, 10, 25, 50, 100, 250, 500, 1000],
      (n) => `Ten ${fmt(n)} días de maratón (4+ episodios)`),
    makeTrack("s-day-max", S, "🔥", "Sin pausa", maxEpisodesDay,
      [3, 5, 8, 10, 15, 20, 30, 50, 75, 100],
      (n) => `Ve ${n} episodios en un solo día`),
    makeTrack("s-rewatch", S, "🔁", "Lo vuelvo a ver", epViews - episodes,
      [1, 10, 50, 100, 250, 500, 1000, 2500, 5000, 10000],
      (n) => `Repite episodios ${fmt(n)} veces`),
    makeTrack("s-long", S, "🧱", "Series larguísimas", longSeries,
      [1, 3, 5, 10, 25, 50, 100],
      (n) => `Ve 100+ episodios de ${fmt(n)} series`),
    makeTrack("s-genres", S, "🌈", "Series de todo tipo", seriesGenres.size,
      [3, 5, 8, 12, 16, 20, 24],
      (n) => `Sigue series de ${n} géneros distintos`),
    makeTrack("s-days", S, "🗓️", "Episodio diario", epDays.length,
      [1, 7, 30, 60, 100, 200, 365, 500, 730, 1000, 1500, 2000, 3650],
      (n) => `Ve episodios en ${fmt(n)} días distintos`),
    makeTrack("s-later", S, "📌", "Lista infinita", watchLaterSeries,
      [5, 25, 50, 100, 250, 500, 1000],
      (n) => `Guarda ${fmt(n)} series en Ver después`),

    // General
    makeTrack("g-hours", G, "🌍", "Vida en pantalla", totalHours,
      [10, 100, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000],
      (n) => `Acumula ${fmt(n)} horas entre películas y series`),
    makeTrack("g-streak", G, "⚡", "Racha imparable", streak.best,
      [2, 3, 5, 7, 14, 21, 30, 60, 90, 180, 365, 730, 1000],
      (n) => `Ten actividad ${fmt(n)} días seguidos`),
    makeTrack("g-days", G, "☀️", "Parte de tu rutina", allDays.length,
      [7, 30, 100, 200, 365, 500, 1000, 2000, 3650, 5000],
      (n) => `Ten actividad en ${fmt(n)} días distintos`),
    makeTrack("g-double", G, "🎬", "Doble función", doubleFeature,
      [1, 10, 50, 100, 250, 500, 1000, 2000],
      (n) => `Ve película y serie el mismo día ${fmt(n)} veces`),
    makeTrack("g-night", G, "🦉", "Noctámbulo", night,
      [1, 10, 50, 100, 250, 500, 1000, 2500, 5000],
      (n) => `Ve ${fmt(n)} títulos entre las 0:00 y las 5:00`),
    makeTrack("g-early", G, "🌅", "Madrugador", early,
      [1, 10, 50, 100, 250, 500, 1000, 2500],
      (n) => `Ve ${fmt(n)} títulos entre las 5:00 y las 9:00`),
    makeTrack("g-weekend", G, "🎉", "Fin de semana de cine", weekend,
      [10, 50, 100, 500, 1000, 2500, 5000, 10000, 25000],
      (n) => `Ve ${fmt(n)} títulos en fin de semana`),
    makeTrack("g-reviews", G, "✍️", "Crítico", reviews.length,
      [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500],
      (n) => `Escribe ${fmt(n)} reseñas`),
    makeTrack("g-perfect", G, "💎", "Perfeccionista", perfect,
      [1, 5, 10, 25, 50, 100, 250],
      (n) => `Da ${fmt(n)} notas de 10/10`),
    makeTrack("g-harsh", G, "🔨", "Crítico duro", harsh,
      [1, 5, 10, 25, 50, 100],
      (n) => `Da ${fmt(n)} notas de 2/10 o menos`),
    makeTrack("g-eloquent", G, "📜", "Pluma elocuente", eloquent,
      [1, 5, 10, 25, 50, 100, 250],
      (n) => `Escribe ${fmt(n)} reseñas de 100+ caracteres`),
    makeTrack("g-friends", G, "🤝", "Cinéfilo social", friends,
      [1, 3, 5, 10, 25, 50, 100, 250],
      (n) => `Ten ${fmt(n)} amigos en CineMate`),
  ];

  const xp = tracks.reduce((a, t) => a + t.xp, 0);
  const unlocked = tracks.reduce((a, t) => a + t.level, 0);
  const total = tracks.reduce((a, t) => a + t.thresholds.length, 0);
  // closest goals first, ignoring tracks not started when there are better options
  const nextUp = tracks
    .filter((t) => t.next !== null)
    .sort((a, b) => b.pct - a.pct || tierXp(a.level) - tierXp(b.level))
    .slice(0, 6);

  return {
    tracks,
    xp,
    ...levelFromXp(xp),
    unlocked,
    total,
    nextUp,
    days,
    streak,
  };
}

export type Gamification = ReturnType<typeof computeGamification>;

/** Keys of every tier reached, used to detect new unlocks between visits. */
export const unlockedKeys = (g: Gamification) =>
  g.tracks.flatMap((t) => Array.from({ length: t.level }, (_, i) => `${t.id}:${i}`));
