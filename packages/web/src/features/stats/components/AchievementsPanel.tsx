import { useMemo, useState } from "react";
import { Trophy, Flame, Sparkles, Target, Info } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../shared/components/ui/card";
import { Progress } from "../../../shared/components/ui/progress";
import { Badge } from "../../../shared/components/ui/badge";
import { levelTitle, tierName, tierXp, type AchievementCategory, type Gamification, type Track } from "../../../shared/utils/gamification";

const fmt = (n: number) => n.toLocaleString("es-ES");

const CATEGORIES: [AchievementCategory | "all", string][] = [
  ["all", "Todos"],
  ["movies", "🎬 Películas"],
  ["series", "📺 Series"],
  ["general", "🌍 General"],
];

const TIER_STYLE = [
  "from-zinc-400 to-zinc-500", // sin empezar
  "from-amber-700 to-orange-800", // bronce
  "from-slate-300 to-slate-500", // plata
  "from-yellow-300 to-amber-500", // oro
  "from-cyan-300 to-sky-500", // platino
  "from-sky-300 to-indigo-500", // diamante
  "from-violet-400 to-fuchsia-600", // maestro y superiores
];
const tierStyle = (level: number) => TIER_STYLE[Math.min(level, TIER_STYLE.length - 1)];

function TrackCard({ t, compact = false }: { t: Track; compact?: boolean }) {
  const maxed = t.next === null;
  return (
    <div
      className={`flex gap-3 p-3 rounded-xl border bg-card transition-shadow hover:shadow-md ${
        t.level === 0 ? "border-border/60" : "border-primary/25"
      }`}
    >
      <div
        className={`relative w-12 h-12 shrink-0 rounded-full flex items-center justify-center text-2xl bg-gradient-to-br ${tierStyle(t.level)} ${
          t.level === 0 ? "grayscale opacity-60" : "shadow-md"
        }`}
        aria-hidden="true"
      >
        {t.icon}
        {t.level > 0 && (
          <span className="absolute -bottom-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-background border text-[10px] font-bold flex items-center justify-center">
            {t.level}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold text-sm truncate" title={t.title}>{t.title}</p>
          <Badge variant={t.level ? "default" : "outline"} className="text-[10px] h-5 shrink-0">
            {t.tierName}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
          {maxed ? "¡Nivel máximo alcanzado!" : t.goal(t.next!)}
        </p>
        {!maxed && (
          <>
            <Progress value={t.pct} className="h-1.5 mt-2" aria-label={`Progreso de ${t.title}`} />
            <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
              <span>
                {fmt(t.current)} / {fmt(t.next!)}
              </span>
              <span className="font-medium text-primary">+{tierXp(t.level)} XP</span>
            </div>
          </>
        )}
        {!compact && (
          <div className="flex gap-0.5 mt-2" aria-label={`${t.level} de ${t.thresholds.length} niveles`}>
            {t.thresholds.map((n, i) => (
              <span
                key={n}
                title={`${tierName(i + 1)}: ${t.goal(n)}`}
                className={`h-1 flex-1 rounded-full ${i < t.level ? "bg-primary" : "bg-muted"}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AchievementsPanel({ game }: { game: Gamification }) {
  const [cat, setCat] = useState<AchievementCategory | "all">("all");
  const [sort, setSort] = useState<"close" | "level">("close");

  const list = useMemo(() => {
    const l = game.tracks.filter((t) => cat === "all" || t.category === cat);
    return [...l].sort((a, b) =>
      sort === "level"
        ? b.level - a.level || b.pct - a.pct
        : // closest to the next tier first; maxed tracks last
          (a.next === null ? 1 : 0) - (b.next === null ? 1 : 0) || b.pct - a.pct,
    );
  }, [game.tracks, cat, sort]);

  const levelPct = (game.xpIntoLevel / game.xpForNext) * 100;
  const catCount = (c: AchievementCategory) => {
    const ts = game.tracks.filter((t) => t.category === c);
    return `${ts.reduce((a, t) => a + t.level, 0)}/${ts.reduce((a, t) => a + t.thresholds.length, 0)}`;
  };

  return (
    // #root centers text globally; achievement cards read better left-aligned
    <div className="space-y-6 text-left">
      <section>
        <h2 className="text-xl sm:text-2xl font-bold mb-2 flex items-center gap-2">
          <Trophy className="w-6 h-6 text-primary" /> Logros y nivel
        </h2>
        <p className="text-muted-foreground text-sm mb-4">
          <Info className="w-4 h-4 inline mr-1" />
          Cada logro tiene muchos niveles (Bronce, Plata, Oro… hasta Eterno). Cada nivel da XP, y la XP sube tu nivel
          de usuario. Siempre hay un siguiente objetivo.
        </p>

        <Card className="rounded-xl border-primary/30 bg-gradient-to-br from-primary/10 via-card to-accent">
          <CardContent className="pt-6 flex flex-col sm:flex-row gap-5 sm:items-center">
            <div className="relative w-24 h-24 shrink-0 mx-auto sm:mx-0">
              <svg viewBox="0 0 36 36" className="w-24 h-24 -rotate-90" aria-hidden="true">
                <circle cx="18" cy="18" r="16" fill="none" className="stroke-muted" strokeWidth="3" />
                <circle
                  cx="18" cy="18" r="16" fill="none" className="stroke-primary" strokeWidth="3"
                  strokeLinecap="round" strokeDasharray={`${levelPct} 100`} pathLength={100}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Nivel</span>
                <span className="text-3xl font-extrabold leading-none">{game.level}</span>
              </div>
            </div>
            <div className="flex-1 min-w-0 text-center sm:text-left">
              <Badge variant="outline" className="gap-1 mb-1">
                <Sparkles className="w-3 h-3" /> {levelTitle(game.level)}
              </Badge>
              <p className="text-sm text-muted-foreground">
                {fmt(game.xp)} XP en total · faltan{" "}
                <b className="text-foreground">{fmt(game.xpForNext - game.xpIntoLevel)} XP</b> para el nivel {game.level + 1}
              </p>
              <Progress value={levelPct} className="h-2 mt-2" aria-label="Progreso al siguiente nivel" />
              <div className="grid grid-cols-3 gap-2 mt-4">
                <div className="rounded-lg bg-background/60 p-2">
                  <p className="text-lg font-bold">{fmt(game.unlocked)}</p>
                  <p className="text-[11px] text-muted-foreground">de {fmt(game.total)} niveles</p>
                </div>
                <div className="rounded-lg bg-background/60 p-2">
                  <p className="text-lg font-bold flex items-center justify-center sm:justify-start gap-1">
                    <Flame className="w-4 h-4 text-orange-500" /> {game.streak.current}
                  </p>
                  <p className="text-[11px] text-muted-foreground">racha actual (días)</p>
                </div>
                <div className="rounded-lg bg-background/60 p-2">
                  <p className="text-lg font-bold">{game.streak.best}</p>
                  <p className="text-[11px] text-muted-foreground">mejor racha</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      <Card className="rounded-xl">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Target className="w-5 h-5 text-primary" /> Casi lo tienes
          </CardTitle>
          <CardDescription>
            {game.streak.current > 0
              ? `Llevas ${game.streak.current} día(s) seguidos: ve algo hoy para no romper la racha.`
              : "Los objetivos más cercanos. Ve algo hoy para empezar una racha."}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {game.nextUp.map((t) => (
            <TrackCard key={t.id} t={t} compact />
          ))}
        </CardContent>
      </Card>

      <section>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <div role="tablist" aria-label="Categoría de logros" className="flex gap-1 p-1 rounded-xl bg-muted overflow-x-auto scrollbar-hide">
            {CATEGORIES.map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={cat === key}
                onClick={() => setCat(key)}
                className={`whitespace-nowrap px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                  cat === key ? "bg-background shadow text-foreground" : "text-foreground/70 hover:text-foreground"
                }`}
              >
                {label}
                {key !== "all" && <span className="ml-1 text-muted-foreground">{catCount(key)}</span>}
              </button>
            ))}
          </div>
          <select
            aria-label="Ordenar logros"
            value={sort}
            onChange={(e) => setSort(e.target.value as "close" | "level")}
            className="ml-auto h-9 rounded-lg border bg-background px-2 text-sm"
          >
            <option value="close">Más cerca de subir</option>
            <option value="level">Mayor nivel</option>
          </select>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {list.map((t) => (
            <TrackCard key={t.id} t={t} />
          ))}
        </div>
      </section>
    </div>
  );
}
