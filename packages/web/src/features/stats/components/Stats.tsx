import { Loader2, Film, Eye, Clock } from "lucide-react";

interface Props {
  total: number;
  watched: number;
  watchLater: number;
  loading: boolean;
}

export function Stats({ total, watched, watchLater, loading }: Props) {
  const items = [
    { label: "Catálogo", value: total, Icon: Film, tint: "bg-primary/10 text-primary" },
    { label: "Vistas", value: watched, Icon: Eye, tint: "bg-green-500/10 text-green-600" },
    { label: "Pendientes", value: watchLater, Icon: Clock, tint: "bg-blue-500/10 text-blue-600" },
  ];

  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-6 sm:mb-8 w-full max-w-4xl mx-auto">
      {items.map(({ label, value, Icon, tint }) => (
        <div
          key={label}
          className="bg-card/80 backdrop-blur-sm border rounded-xl p-2.5 sm:p-4 flex flex-col sm:flex-row items-center text-center sm:text-left gap-1.5 sm:gap-4 shadow-sm hover:shadow-md transition-all duration-300 group min-w-0"
        >
          <div className={`p-2 sm:p-3 rounded-full group-hover:scale-110 transition-transform ${tint}`}>
            <Icon className="w-4 h-4 sm:w-6 sm:h-6" />
          </div>
          <div className="flex flex-col items-center sm:items-start min-w-0">
            <p className="text-[11px] sm:text-sm text-muted-foreground font-medium truncate max-w-full">
              {label}
            </p>
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin text-primary mt-1" />
            ) : (
              <h3 className="text-lg sm:text-2xl font-bold text-foreground leading-tight">
                {value.toLocaleString("es-ES")}
              </h3>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
