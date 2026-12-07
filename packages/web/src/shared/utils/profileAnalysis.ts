// Análisis de series y perfil cinéfilo. Funciones puras (sin React) para poder testearlas.

type Movie = {
  id: string;
  title: string;
  year: number;
  genres?: string[];
  rating: number;
  duration: number; // segundos
  watchCount: number;
  watchedAt?: string[];
};

type SeriesEp = { seasonNumber: number; episodeNumber: number; watchedAt?: string | Date; count?: number };
type Series = {
  id: string;
  title: string;
  year?: number;
  genres?: string[];
  rating?: number;
  poster?: string;
  duration?: number; // segundos por episodio
  totalEpisodes?: number;
  isCompleted?: boolean;
  episodes?: SeriesEp[];
};

const DEFAULT_EP_SECONDS = 45 * 60;
const DOW = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

export const GENRE_ES: Record<string, string> = {
  Action: "Acción", Adventure: "Aventura", Animation: "Animación", Biography: "Biografía",
  Comedy: "Comedia", Crime: "Crimen", Documentary: "Documental", Drama: "Drama",
  Family: "Familiar", Fantasy: "Fantasía", History: "Historia", Horror: "Terror",
  Music: "Música", Musical: "Musical", Mystery: "Misterio", Romance: "Romance",
  "Sci-Fi": "Ciencia ficción", Sport: "Deporte", Thriller: "Suspenso", War: "Bélica",
  Western: "Western", "Reality-TV": "Reality", "Talk-Show": "Talk show", News: "Noticias",
  "Game-Show": "Concurso", "Film-Noir": "Cine negro", "Short": "Corto",
};
export const genreEs = (g: string) => GENRE_ES[g] ?? g;

const epCount = (e: SeriesEp) => Math.max(1, e.count ?? 1);

export function analyzeSeries(list: Series[]) {
  const all = list.filter((s) => s && s.id);
  let episodes = 0; // episodios distintos
  let views = 0; // vistas incluyendo repeticiones
  let seconds = 0;
  let specials = 0;
  const genreMap: Record<string, number> = {};
  const decadeMap: Record<number, number> = {};
  const monthMap: Record<string, number> = {};
  const dowMap = Array(7).fill(0) as number[];
  const dayMap: Record<string, number> = {};

  const perSeries = all.map((s) => {
    const eps = s.episodes ?? [];
    const dur = s.duration && s.duration > 0 ? s.duration : DEFAULT_EP_SECONDS;
    const v = eps.reduce((a, e) => a + epCount(e), 0);
    const sp = eps.filter((e) => e.seasonNumber === 0).length;
    episodes += eps.length;
    views += v;
    specials += sp;
    seconds += v * dur;
    (s.genres ?? []).forEach((g) => (genreMap[g] = (genreMap[g] || 0) + eps.length));
    if (s.year) {
      const d = Math.floor(s.year / 10) * 10;
      decadeMap[d] = (decadeMap[d] || 0) + 1;
    }
    eps.forEach((e) => {
      if (!e.watchedAt) return;
      const d = new Date(e.watchedAt);
      if (isNaN(d.getTime())) return;
      const m = d.toISOString().slice(0, 7);
      monthMap[m] = (monthMap[m] || 0) + 1;
      dowMap[d.getDay()]++;
      const day = d.toISOString().slice(0, 10);
      dayMap[day] = (dayMap[day] || 0) + 1;
    });
    const seasons = new Set(eps.filter((e) => e.seasonNumber > 0).map((e) => e.seasonNumber));
    const regular = eps.filter((e) => e.seasonNumber > 0).length;
    return {
      id: s.id,
      title: s.title,
      poster: s.poster,
      rating: s.rating ?? 0,
      episodes: eps.length,
      views: v,
      seconds: v * dur,
      seasons: seasons.size,
      specials: sp,
      progress: s.totalEpisodes ? Math.min(100, (regular / s.totalEpisodes) * 100) : s.isCompleted ? 100 : 0,
      completed: !!s.isCompleted,
      rewatches: eps.filter((e) => epCount(e) > 1).length,
    };
  });

  const completed = perSeries.filter((s) => s.completed).length;
  const rated = all.filter((s) => (s.rating ?? 0) > 0);
  const maxDay = Math.max(0, ...Object.values(dayMap));
  const bingeDays = Object.values(dayMap).filter((c) => c >= 4).length;

  return {
    count: all.length,
    completed,
    inProgress: all.length - completed,
    episodes,
    views,
    rewatchedEpisodes: views - episodes,
    specials,
    seconds,
    hours: Math.floor(seconds / 3600),
    minutesRest: Math.floor((seconds % 3600) / 60),
    avgRating: rated.length ? rated.reduce((a, s) => a + (s.rating ?? 0), 0) / rated.length : 0,
    avgEpisodesPerSeries: all.length ? episodes / all.length : 0,
    topGenres: Object.entries(genreMap).sort(([, a], [, b]) => b - a).slice(0, 8),
    decades: Object.entries(decadeMap).map(([d, c]) => ({ decade: `${d}s`, count: c })).sort((a, b) => a.decade.localeCompare(b.decade)),
    byMonth: Object.entries(monthMap).map(([month, count]) => ({ month, count })).sort((a, b) => a.month.localeCompare(b.month)).slice(-12),
    byDow: DOW.map((day, i) => ({ day, count: dowMap[i] })),
    perSeries,
    topByEpisodes: [...perSeries].sort((a, b) => b.views - a.views).slice(0, 6),
    maxEpisodesInDay: maxDay,
    bingeDays,
    activeDays: Object.keys(dayMap).length,
    dayMap,
  };
}

export type SeriesAnalysis = ReturnType<typeof analyzeSeries>;

// ───────────────────────── Perfil ─────────────────────────

const GROUPS: { key: string; label: string; genres: string[] }[] = [
  { key: "adrenalina", label: "Adrenalina y tensión", genres: ["Horror", "Thriller", "Mystery", "Crime", "Film-Noir"] },
  { key: "emocion", label: "Emoción y profundidad", genres: ["Drama", "Biography", "History", "Romance", "War"] },
  { key: "ligero", label: "Humor y corazón ligero", genres: ["Comedy", "Family", "Animation", "Musical", "Music"] },
  { key: "fantasia", label: "Imaginación y mundos nuevos", genres: ["Sci-Fi", "Fantasy", "Adventure"] },
  { key: "accion", label: "Acción y epicidad", genres: ["Action", "Western", "Sport"] },
  { key: "realidad", label: "Curiosidad por lo real", genres: ["Documentary", "News", "Talk-Show", "Reality-TV"] },
];

export type Trait = { key: string; label: string; score: number; low: string; high: string; meaning: string; detail: string };

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function buildProfile(movies: Movie[], series: SeriesAnalysis, seriesList: Series[]) {
  const titles = movies.length + series.count;
  if (titles === 0) return null;

  // Género ponderado: cada género de cada título cuenta (películas por veces vistas, series por episodios)
  const genreW: Record<string, number> = {};
  movies.forEach((m) => (m.genres ?? []).forEach((g) => (genreW[g] = (genreW[g] || 0) + Math.max(1, m.watchCount || 1))));
  seriesList.forEach((s) => (s.genres ?? []).forEach((g) => (genreW[g] = (genreW[g] || 0) + 1 + Math.log2(1 + (s.episodes?.length ?? 0)))));
  const genreTotal = Object.values(genreW).reduce((a, b) => a + b, 0) || 1;
  const topGenres = Object.entries(genreW).sort(([, a], [, b]) => b - a);

  const groupScore = GROUPS.map((g) => ({
    ...g,
    share: g.genres.reduce((a, x) => a + (genreW[x] || 0), 0) / genreTotal,
  })).sort((a, b) => b.share - a.share);
  const main = groupScore[0];
  const second = groupScore[1];

  const years = [...movies.map((m) => m.year), ...seriesList.map((s) => s.year ?? 0)].filter((y) => y > 1880);
  const classicShare = years.length ? years.filter((y) => y < 2000).length / years.length : 0;
  const avgYear = years.length ? years.reduce((a, b) => a + b, 0) / years.length : 0;

  const ratings = [...movies.map((m) => m.rating), ...seriesList.map((s) => s.rating ?? 0)].filter((r) => r > 0);
  const avgRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
  const lowShare = ratings.length ? ratings.filter((r) => r < 6).length / ratings.length : 0;

  const movieViews = movies.reduce((a, m) => a + Math.max(1, m.watchCount || 1), 0);
  const rewatchMovies = movieViews - movies.length;
  const rewatchRate = movies.length ? rewatchMovies / movies.length : 0;
  const rewatchSeries = series.episodes ? series.rewatchedEpisodes / series.episodes : 0;

  const durMin = movies.filter((m) => m.duration > 0).map((m) => m.duration / 60);
  const avgDur = durMin.length ? durMin.reduce((a, b) => a + b, 0) / durMin.length : 0;

  // Actividad: películas + series
  const dayMap: Record<string, number> = { ...series.dayMap };
  const hours = Array(24).fill(0) as number[];
  movies.forEach((m) =>
    (m.watchedAt ?? []).forEach((d) => {
      const dt = new Date(d);
      if (isNaN(dt.getTime())) return;
      const day = dt.toISOString().slice(0, 10);
      dayMap[day] = (dayMap[day] || 0) + 1;
      hours[dt.getHours()]++;
    }),
  );
  const days = Object.keys(dayMap).sort();
  const since = Date.now() - 90 * 86400000;
  const active90 = days.filter((d) => new Date(d).getTime() >= since).length;
  const night = hours.slice(21).reduce((a, b) => a + b, 0) + hours.slice(0, 5).reduce((a, b) => a + b, 0);
  const hourTotal = hours.reduce((a, b) => a + b, 0);
  const nightShare = hourTotal ? night / hourTotal : 0;

  const seriesShare = titles ? series.count / titles : 0;
  const movieSeconds = movies.reduce((a, m) => a + (m.duration || 0) * Math.max(1, m.watchCount || 1), 0);
  const totalSeconds = movieSeconds + series.seconds;

  const traits: Trait[] = [
    {
      key: "explorador", label: "Curiosidad", low: "Fiel a lo que conoce", high: "Explorador de géneros",
      score: clamp((Object.keys(genreW).length / 14) * 100),
      meaning: "Cuántos géneros distintos recorres. Alta = pruebas de todo; baja = sabes lo que te gusta.",
      detail: `${Object.keys(genreW).length} géneros distintos`,
    },
    {
      key: "nostalgia", label: "Época", low: "Moderno", high: "Clásico / nostálgico",
      score: clamp(classicShare * 100),
      meaning: "Proporción de títulos estrenados antes del 2000. Alta = te atrae el cine de antes.",
      detail: `${Math.round(classicShare * 100)}% anterior al 2000 · año medio ${Math.round(avgYear) || "–"}`,
    },
    {
      key: "exigencia", label: "Criterio", low: "Disfruta de todo", high: "Muy selectivo",
      score: clamp(((avgRating - 5) / 4) * 100),
      meaning: "Nota media (IMDb) de lo que ves. Alta = eliges obras muy bien valoradas; baja = vas por gusto aunque la crítica no acompañe.",
      detail: `Nota media ${avgRating.toFixed(2)} · ${Math.round(lowShare * 100)}% por debajo de 6`,
    },
    {
      key: "fidelidad", label: "Fidelidad", low: "Siempre algo nuevo", high: "Repite sus favoritas",
      score: clamp(Math.max(rewatchRate, rewatchSeries) * 150),
      meaning: "Cuánto repites. Alta = revisitas lo que amas (comfort watching).",
      detail: `${rewatchMovies} repeticiones de películas · ${series.rewatchedEpisodes} de episodios`,
    },
    {
      key: "maraton", label: "Formato", low: "Cine (historias cerradas)", high: "Series (historias largas)",
      score: clamp(seriesShare * 100),
      meaning: "Reparto entre películas y series. Alta = prefieres historias largas y personajes que evolucionan.",
      detail: `${series.count} series · ${movies.length} películas`,
    },
    {
      key: "epico", label: "Aguante", low: "Películas cortas", high: "Amante de lo épico",
      score: clamp(((avgDur - 85) / 55) * 100),
      meaning: "Duración media de tus películas. Alta = no te asustan las 3 horas.",
      detail: avgDur ? `Duración media ${Math.round(avgDur)} min` : "Sin datos de duración",
    },
    {
      key: "constancia", label: "Constancia", low: "Ocasional", high: "Hábito diario",
      score: clamp((active90 / 90) * 250),
      meaning: "Días con actividad en los últimos 90 días. Alta = el cine/series son parte de tu rutina.",
      detail: `${active90} días activos de los últimos 90`,
    },
  ];

  // Cronotipo
  const chrono = hourTotal < 3 ? null : nightShare >= 0.5 ? "Búho nocturno 🦉" : nightShare <= 0.15 ? "De sesión de tarde ☀️" : "Equilibrado 🌗";

  const ARCH: Record<string, { name: string; icon: string; text: string }> = {
    adrenalina: { name: "El Buscador de Adrenalina", icon: "🔪", text: "Te atraen la tensión, el misterio y los giros oscuros. Disfrutas sintiendo el pulso acelerado y resolviendo enigmas antes que los personajes. Sueles tolerar bien la incertidumbre y el lado oscuro de las historias." },
    emocion: { name: "El Alma Reflexiva", icon: "🎭", text: "Buscas historias con peso humano: dramas, vidas reales y emociones complejas. Valoras que una obra te haga pensar o sentir. Probablemente eres empático y te gusta conversar de lo que ves." },
    ligero: { name: "El Corazón Optimista", icon: "😄", text: "Ves el cine como disfrute y escape: humor, animación y calidez. Priorizas salir de la sesión con buen ánimo. Suele reflejar una personalidad sociable y buscadora de buen rollo." },
    fantasia: { name: "El Soñador Explorador", icon: "🚀", text: "Te atraen los mundos imposibles: ciencia ficción, fantasía y aventura. Tienes imaginación activa y te intriga el 'qué pasaría si'. Eres de los que se quedan pensando en el universo de una historia." },
    accion: { name: "El Aventurero Intenso", icon: "💥", text: "Buscas ritmo, energía y espectáculo. Disfrutas de la acción directa y los héroes decididos. Sueles ser práctico, competitivo y de ir al grano." },
    realidad: { name: "El Curioso Analítico", icon: "🔎", text: "Prefieres lo real: documentales y no ficción. Tienes sed de entender cómo funciona el mundo y de aprender mientras te entretienes." },
  };
  const arch = ARCH[main.key];

  // Modificadores a partir de rasgos
  const t = Object.fromEntries(traits.map((x) => [x.key, x.score])) as Record<string, number>;
  const tags: string[] = [];
  if (t.explorador >= 70) tags.push("Omnívoro: no se casa con un género");
  if (t.explorador <= 25 && titles >= 8) tags.push("Especialista: sabe exactamente lo que le gusta");
  if (t.nostalgia >= 55) tags.push("Nostálgico: valora el cine de otras épocas");
  if (t.nostalgia <= 15 && years.length >= 8) tags.push("Contemporáneo: va a lo recién estrenado");
  if (t.exigencia >= 70) tags.push("Selectivo: filtra por calidad");
  if (t.exigencia <= 35 && ratings.length >= 8) tags.push("Sin prejuicios: disfruta aunque la crítica no lo respalde");
  if (t.fidelidad >= 50) tags.push("Leal: repite lo que ama");
  if (t.maraton >= 65 && titles >= 5) tags.push("Maratonista: vive en las series");
  if (t.maraton <= 25 && titles >= 8) tags.push("Cinéfilo puro: historias de principio a fin en una sesión");
  if (t.epico >= 65) tags.push("Paciente: disfruta las duraciones largas");
  if (t.epico <= 25 && durMin.length >= 5) tags.push("Directo: prefiere películas ágiles");
  if (t.constancia >= 60) tags.push("Constante: hábito casi diario");
  if (series.bingeDays >= 3) tags.push(`Binge-watcher: ${series.bingeDays} días con 4+ episodios`);
  if (series.specials > 0) tags.push("Completista: no se salta ni los capítulos especiales");

  const insights: string[] = [];
  insights.push(`Tu energía dominante es «${main.label}» (${Math.round(main.share * 100)}% de tu consumo)` + (second && second.share > 0.15 ? `, con un segundo plano de «${second.label}» (${Math.round(second.share * 100)}%).` : "."));
  if (topGenres[0]) insights.push(`Tu género insignia es ${genreEs(topGenres[0][0])}${topGenres[1] ? `, seguido de ${genreEs(topGenres[1][0])}` : ""}.`);
  if (totalSeconds > 0) {
    const h = Math.floor(totalSeconds / 3600);
    insights.push(`Has dedicado ${h} horas (${(h / 24).toFixed(1)} días completos) a ver historias.`);
  }
  if (avgRating) insights.push(avgRating >= 7.5 ? "Tu nota media es alta: sabes elegir y no pierdes tiempo en lo mediocre." : avgRating >= 6.5 ? "Tu nota media es sólida: mezclas obras aclamadas con caprichos personales." : "Tu nota media es baja: te mueve el gusto propio por encima del consenso.");
  if (chrono) insights.push(`Cronotipo cinéfilo: ${chrono}.`);

  const focus = {
    movies: movies.length,
    series: series.count,
    movieHours: Math.floor(movieSeconds / 3600),
    seriesHours: series.hours,
  };

  return { arch, main, groupScore, traits, tags, insights, chrono, topGenres: topGenres.slice(0, 10), focus, avgRating, titles, hoursByHour: hours };
}

export type Profile = NonNullable<ReturnType<typeof buildProfile>>;
