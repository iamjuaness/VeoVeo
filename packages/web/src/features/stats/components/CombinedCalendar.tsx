import { useMemo } from "react";
import CalendarHeatmap from "react-calendar-heatmap";
import { Tooltip as ReactTooltip } from "react-tooltip";
import { CalendarDays, Flame } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../shared/components/ui/card";
import { dayKey, type DayActivity } from "../../../shared/utils/gamification";

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MESES: [string, string, string, string, string, string, string, string, string, string, string, string] =
  ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

// intensity by total titles that day: 1, 2-3, 4-6, 7-10, 11+
const level = (n: number) => (n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : n <= 10 ? 4 : 5);

type Value = { date: string; movies: number; episodes: number; count: number };

/** One-year heatmap mixing movies and series episodes, on the user's local days. */
export function CombinedCalendar({ days, streak }: { days: Record<string, DayActivity>; streak: { best: number; current: number } }) {
  const { values, start, end, totals } = useMemo(() => {
    const end = new Date();
    const start = new Date(end);
    start.setDate(end.getDate() - 365);
    const from = dayKey(start);
    const values: Value[] = Object.entries(days)
      .filter(([d]) => d >= from)
      .map(([date, a]) => ({ date, ...a, count: a.movies + a.episodes }));
    const totals = values.reduce(
      (t, v) => ({ movies: t.movies + v.movies, episodes: t.episodes + v.episodes, active: t.active + 1 }),
      { movies: 0, episodes: 0, active: 0 },
    );
    return { values, start, end, totals };
  }, [days]);

  return (
    <Card className="py-4 rounded-xl">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-primary" /> Calendario de películas y series
        </CardTitle>
        <CardDescription>
          Último año: {totals.active} días activos · {totals.movies.toLocaleString("es-ES")} películas ·{" "}
          {totals.episodes.toLocaleString("es-ES")} episodios
          <span className="inline-flex items-center gap-1 ml-2 text-orange-500 font-medium">
            <Flame className="w-3.5 h-3.5" /> racha {streak.current} (mejor {streak.best})
          </span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto scrollbar-hide">
          <div className="min-w-[640px]">
            <CalendarHeatmap
              startDate={start}
              endDate={end}
              values={values}
              classForValue={(v) => (v ? `color-veoveo-${level((v as Value).count)}` : "color-empty")}
              tooltipDataAttrs={(v) => {
                const val = v as Value | undefined;
                if (!val?.date) return { "data-tooltip-id": "combined-tooltip", "data-tooltip-content": "Sin actividad" } as any;
                const [y, m, d] = val.date.split("-").map(Number);
                const date = new Date(y, m - 1, d);
                const parts = [
                  val.movies ? `${val.movies} película${val.movies === 1 ? "" : "s"}` : "",
                  val.episodes ? `${val.episodes} episodio${val.episodes === 1 ? "" : "s"}` : "",
                ].filter(Boolean);
                return {
                  "data-tooltip-id": "combined-tooltip",
                  "data-tooltip-content": `${DIAS[date.getDay()]}, ${d} ${MESES[m - 1]} ${y}: ${parts.join(" · ")}`,
                } as any;
              }}
              showWeekdayLabels={false}
              monthLabels={MESES}
            />
          </div>
        </div>
        <div className="flex items-center justify-end gap-1 mt-2 text-[11px] text-muted-foreground">
          Menos
          {[0, 1, 2, 3, 4, 5].map((l) => (
            <svg key={l} width="11" height="11" className="react-calendar-heatmap" aria-hidden="true">
              <rect width="11" height="11" rx="2" className={l ? `color-veoveo-${l}` : "color-empty"} />
            </svg>
          ))}
          Más
        </div>
        <ReactTooltip id="combined-tooltip" />
      </CardContent>
    </Card>
  );
}
