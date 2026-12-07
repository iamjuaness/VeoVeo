import { useMemo } from "react";
import { Info, Tv, Clock, Star, CheckCircle2, PlayCircle, Repeat, Sparkles, Calendar } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../shared/components/ui/card";
import { Progress } from "../../../shared/components/ui/progress";
import { Badge } from "../../../shared/components/ui/badge";
import { useSeries } from "../../series/context/SeriesContext";
import { analyzeSeries, genreEs } from "../../../shared/utils/profileAnalysis";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  LabelList,
} from "recharts";

const tip = { backgroundColor: "#1f2937", borderColor: "#374151", color: "#f3f4f6" };

function Kpi({ icon, label, value, sub, color }: { icon: React.ReactNode; label: string; value: React.ReactNode; sub?: string; color: string }) {
  return (
    <Card className="py-4 rounded-lg shadow bg-card">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{label}</CardTitle>
        <span className="text-muted-foreground">{icon}</span>
      </CardHeader>
      <CardContent>
        <div className={`text-xl sm:text-2xl font-bold whitespace-nowrap ${color}`}>{value}</div>
        {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
      </CardContent>
    </Card>
  );
}

export function SeriesStats() {
  const { seriesWatchedList, seriesInProgressList, seriesWatchLaterList } = useSeries();
  const s = useMemo(
    () => analyzeSeries([...seriesWatchedList, ...seriesInProgressList] as any[]),
    [seriesWatchedList, seriesInProgressList],
  );

  if (s.count === 0) {
    return (
      <Card className="py-10 text-center">
        <CardContent>
          <p className="text-4xl mb-3">📺</p>
          <p className="font-semibold">Aún no sigues ninguna serie</p>
          <p className="text-sm text-muted-foreground mt-1">Marca episodios como vistos y aquí verás tus estadísticas de series.</p>
        </CardContent>
      </Card>
    );
  }

  const genres = s.topGenres.map(([name, value]) => ({ name: genreEs(name), value }));
  const days = Math.floor(s.hours / 24);
  const completion = (s.completed / s.count) * 100;
  const avgSeriesH = s.count ? (s.hours + s.minutesRest / 60) / s.count : 0;

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-xl sm:text-2xl font-bold mb-2 flex items-center gap-2">
          <Tv className="w-6 h-6 text-primary" /> Resumen de Series
        </h2>
        <p className="text-muted-foreground text-sm mb-4">
          <Info className="w-4 h-4 inline mr-1" />
          Tu actividad en series: cuántas sigues, cuántas terminaste, el tiempo invertido y cuánto repites. Los capítulos
          especiales cuentan para tu tiempo y tus repeticiones.
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Kpi icon={<Tv className="h-4 w-4" />} label="Series seguidas" value={s.count} sub={`${seriesWatchLaterList.length} en Ver después`} color="text-purple-500" />
          <Kpi icon={<CheckCircle2 className="h-4 w-4" />} label="Completadas" value={s.completed} sub={`${s.inProgress} en progreso`} color="text-green-500" />
          <Kpi icon={<PlayCircle className="h-4 w-4" />} label="Episodios vistos" value={s.episodes.toLocaleString("es-ES")} sub={`${s.views.toLocaleString("es-ES")} vistas totales`} color="text-blue-500" />
          <Kpi icon={<Clock className="h-4 w-4" />} label="Tiempo total" value={`${s.hours}h ${s.minutesRest}m`} sub={`${days} días de series`} color="text-pink-500" />
          <Kpi icon={<Star className="h-4 w-4" />} label="Nota media" value={s.avgRating.toFixed(2)} sub="IMDb de tus series" color="text-yellow-500" />
          <Kpi icon={<Repeat className="h-4 w-4" />} label="Repeticiones" value={s.rewatchedEpisodes} sub="episodios vistos otra vez" color="text-orange-500" />
          <Kpi icon={<Sparkles className="h-4 w-4" />} label="Especiales" value={s.specials} sub="capítulos especiales vistos" color="text-fuchsia-500" />
          <Kpi icon={<Calendar className="h-4 w-4" />} label="Días activos" value={s.activeDays} sub={`máx. ${s.maxEpisodesInDay} episodios en un día`} color="text-teal-500" />
        </div>
        <div className="mt-4">
          <div className="flex justify-between text-xs text-muted-foreground mb-1">
            <span>Tasa de finalización</span>
            <span>{completion.toFixed(0)}%</span>
          </div>
          <Progress value={completion} />
          <p className="text-xs text-muted-foreground mt-2">
            {completion >= 70 ? "Terminas lo que empiezas: eres de los que llegan al final." : completion >= 35 ? "Equilibrio entre terminar y probar cosas nuevas." : "Muchas series a medias: te gusta probar y abandonar sin culpa."}
            {" "}Promedio de {avgSeriesH.toFixed(1)}h por serie.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <Card className="py-4 rounded-lg shadow bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Géneros de series</CardTitle>
            <CardDescription>Episodios vistos por género. Muestra qué tipo de historia larga te engancha.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={genres} layout="vertical" margin={{ left: 10, right: 30 }}>
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tip} cursor={{ fill: "rgba(255,255,255,0.05)" }} />
                <Bar dataKey="value" name="Episodios" fill="#8b5cf6" radius={[0, 4, 4, 0]} barSize={22}>
                  <LabelList dataKey="value" position="right" style={{ fill: "#9ca3af", fontSize: 11 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="py-4 rounded-lg shadow bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Estrenos por década</CardTitle>
            <CardDescription>Si prefieres series actuales o clásicas.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={s.decades} margin={{ left: -20, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.1} vertical={false} />
                <XAxis dataKey="decade" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tip} cursor={{ fill: "rgba(255,255,255,0.05)" }} />
                <Bar dataKey="count" name="Series" fill="#ec4899" radius={[4, 4, 0, 0]} barSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="py-4 rounded-lg shadow bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Episodios por mes</CardTitle>
            <CardDescription>Últimos 12 meses con actividad: tu ritmo de consumo.</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={s.byMonth} margin={{ left: -20, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.1} vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tip} />
                <Area dataKey="count" name="Episodios" stroke="#22c55e" fill="#22c55e" fillOpacity={0.25} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="py-4 rounded-lg shadow bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Día de la semana</CardTitle>
            <CardDescription>
              {s.bingeDays > 0 ? `${s.bingeDays} día(s) de maratón (4+ episodios).` : "Cuándo ves más episodios."}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={s.byDow} margin={{ left: -20, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.1} vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tip} cursor={{ fill: "rgba(255,255,255,0.05)" }} />
                <Bar dataKey="count" name="Episodios" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card className="py-4 rounded-lg shadow bg-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">Tus series más vistas</CardTitle>
          <CardDescription>Ordenadas por vistas totales (episodios × repeticiones). La barra es el avance de la serie.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {s.topByEpisodes.map((x, i) => (
            <div key={x.id} className="flex gap-3 p-3 rounded-lg bg-muted/20 border border-border/50">
              <div className="relative shrink-0">
                <img src={x.poster || "/placeholder.svg"} alt={x.title} className="w-12 h-16 rounded object-cover" loading="lazy" decoding="async" />
                <div className="absolute -top-2 -left-2 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
                  {i + 1}
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-sm truncate" title={x.title}>{x.title}</p>
                <p className="text-xs text-muted-foreground">
                  {x.episodes} episodios · {Math.round(x.seconds / 3600)}h
                  {x.specials > 0 && ` · ${x.specials} especial(es)`}
                </p>
                <Progress value={x.progress} className="mt-2 h-1.5" />
                <div className="flex gap-1 mt-2 flex-wrap">
                  {x.completed && <Badge className="text-[10px] h-4 bg-green-600">Completada</Badge>}
                  {x.rewatches > 0 && <Badge variant="secondary" className="text-[10px] h-4">{x.rewatches} repetidos</Badge>}
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="py-4 rounded-lg shadow bg-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">¿Cómo se calcula?</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground space-y-2">
          <p><b className="text-foreground">Tiempo total:</b> duración típica del episodio de cada serie × veces que viste cada episodio. Si la serie no informa duración se asumen 45 min.</p>
          <p><b className="text-foreground">Completadas:</b> series marcadas como terminadas (todos los episodios regulares vistos). Los especiales no bloquean la finalización.</p>
          <p><b className="text-foreground">Especiales:</b> capítulos fuera de temporada (navideños, películas, minisodios). Se numeran por fecha de estreno.</p>
          <p><b className="text-foreground">Repeticiones:</b> episodios vistos más de una vez (botón «+» al lado de cada episodio).</p>
        </CardContent>
      </Card>
    </div>
  );
}
