import { Loader2 } from "lucide-react";

export function FullScreenLoader({
  message = "Cargando, por favor espera...",
}) {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-background z-50 px-4 text-center">
      <Loader2 className="size-10 text-primary animate-spin" />
      <p className="mt-4 text-muted-foreground">{message}</p>
    </div>
  );
}
