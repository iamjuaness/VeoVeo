import { useMemo } from "react";
import { Info, Sparkles, Brain } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../shared/components/ui/card";
import { Badge } from "../../../shared/components/ui/badge";
import { useMovies } from "../../movies/context/MoviesContext";
import { useSeries } from "../../series/context/SeriesContext";
import { analyzeSeries, buildProfile, genreEs } from "../../../shared/utils/profileAnalysis";
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
} from "recharts";

const tip = { backgroundColor: "#1f2937", borderColor: "#374151", color: "#f3f4f6" };

export function ProfileInsights() {
  const { moviesWatchedList } = useMovies();
  const { seriesWatchedList, seriesInProgressList } = useSeries();

  const { profile, tracked } = useMemo(() => {
    const tracked: any[] = [...seriesWatchedList, ...seriesInProgressList];
    const sa = analyzeSeries(tracked);
    return { profile: buildProfile(moviesWatchedList as any, sa, tracked), tracked };
  }, [moviesWatchedList, seriesWatchedList, seriesInProgressList]);

  if (!profile) {
    return (
      <Card className="py-10 text-center">
        <CardContent>
          <p className="text-4xl mb-3">🎬</p>
          <p className="font-semibold">Aún no hay suficientes datos</p>
          <p className="text-sm text-muted-foreground mt-1">
            Marca películas o series como vistas y aquí aparecerá el análisis de tu personalidad cinéfila.
          </p>
        </CardContent>
      </Card>
    );
  }

  const radar = profile.traits.map((t) => ({ trait: t.label, score: t.score }));
  const groups = profile.groupScore.map((g) => ({ name: g.label, value: Math.round(g.share * 100) }));
  const lowData = profile.titles < 8;

  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-xl sm:text-2xl font-bold mb-2 flex items-center gap-2">
          <Brain className="w-6 h-6 text-primary" /> Tu Perfil Cinéfilo
        </h2>
        <p className="text-muted-foreground text-sm mb-4">
          <Info className="w-4 h-4 inline mr-1" />
          Una lectura de cómo eres según lo que ves, combinando películas y series. Es un análisis de entretenimiento
          basado en tus géneros, épocas, notas, repeticiones y horarios; no un diagnóstico psicológico.
        </p>

        <Card className="rounded-xl bg-gradient-to-br from-purple-600/10 via-card to-pink-600/10 border-purple-500/30">
          <CardContent className="pt-6 flex flex-col sm:flex-row gap-5 items-start">
            <div className="text-6xl shrink-0">{profile.arch.icon}</div>
            <div className="min-w-0">
              <Badge variant="outline" className="mb-2 gap-1">
                <Sparkles className="w-3 h-3" /> Tu arquetipo
              </Badge>
              <h3 className="text-2xl font-extrabold">{profile.arch.name}</h3>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{profile.arch.text}</p>
              {profile.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {profile.tags.map((t) => (
                    <Badge key={t} variant="secondary" className="text-xs whitespace-normal text-left">
                      {t}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
        {lowData && (
          <p className="text-xs text-orange-500 mt-2">
            Tienes pocos títulos ({profile.titles}); el perfil se vuelve más preciso con 10 o más.
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <Card className="py-4 rounded-lg shadow bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Mapa de personalidad</CardTitle>
            <CardDescription>7 rasgos de 0 a 100. Más lejos del centro = más marcado.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radar} outerRadius="70%">
                <PolarGrid opacity={0.3} />
                <PolarAngleAxis dataKey="trait" tick={{ fontSize: 11, fill: "#9ca3af" }} />
                <Radar dataKey="score" stroke="#a855f7" fill="#a855f7" fillOpacity={0.4} />
                <Tooltip contentStyle={tip} />
              </RadarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="py-4 rounded-lg shadow bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Qué buscas en una historia</CardTitle>
            <CardDescription>% de tu consumo por tipo de experiencia.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={groups} layout="vertical" margin={{ left: 10, right: 20 }}>
                <XAxis type="number" hide domain={[0, 100]} />
                <YAxis dataKey="name" type="category" width={130} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tip} formatter={(v) => `${v}%`} />
                <Bar dataKey="value" fill="#ec4899" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card className="py-4 rounded-lg shadow bg-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">¿Qué significa cada rasgo?</CardTitle>
          <CardDescription>Cada barra va de un extremo a otro; tu posición indica hacia dónde te inclinas.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {profile.traits.map((t) => (
            <div key={t.key}>
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <span className="font-semibold text-sm">{t.label}</span>
                <span className="text-xs text-muted-foreground">{t.detail}</span>
              </div>
              <div className="relative h-2 rounded-full bg-muted overflow-hidden">
                <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full" style={{ width: `${t.score}%` }} />
              </div>
              <div className="flex justify-between text-[11px] text-muted-foreground mt-1">
                <span>{t.low}</span>
                <span className="font-medium text-foreground">{t.score}/100</span>
                <span className="text-right">{t.high}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">{t.meaning}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <Card className="py-4 rounded-lg shadow bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Lo que dicen tus datos</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3 text-sm">
              {profile.insights.map((i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span>{i}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="py-4 rounded-lg shadow bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Tus géneros combinados</CardTitle>
            <CardDescription>Películas + series, con todos los géneros de cada título.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {profile.topGenres.map(([g]) => (
                <Badge key={g} variant="outline">{genreEs(g)}</Badge>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 mt-5 text-center">
              <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <div className="text-xl font-bold text-blue-500">{profile.focus.movieHours}h</div>
                <div className="text-xs text-muted-foreground">en {profile.focus.movies} películas</div>
              </div>
              <div className="p-3 rounded-lg bg-pink-500/10 border border-pink-500/20">
                <div className="text-xl font-bold text-pink-500">{profile.focus.seriesHours}h</div>
                <div className="text-xs text-muted-foreground">en {profile.focus.series} series</div>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground mt-3">
              Series seguidas: {tracked.length}. Las horas de series usan la duración típica de episodio × veces visto.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
