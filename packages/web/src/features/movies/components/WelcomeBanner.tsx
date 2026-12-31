import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "../../../shared/components/ui/button";

const KEY = "welcomeDismissed";

/** Intro for a first-time guest. Stays closed after the user dismisses it. */
export function WelcomeBanner({ onRegister }: { onRegister: () => void }) {
  const [hidden, setHidden] = useState(() => localStorage.getItem(KEY) === "true");
  if (hidden) return null;

  const dismiss = () => {
    localStorage.setItem(KEY, "true");
    setHidden(true);
  };

  return (
    <section aria-labelledby="welcome-title" className="relative rounded-xl border bg-card p-4 pr-14 sm:p-6 sm:pr-16">
      <Button
        variant="ghost"
        size="icon"
        className="absolute right-2 top-2 h-10 w-10"
        onClick={dismiss}
        aria-label="Cerrar bienvenida"
      >
        <X aria-hidden="true" />
      </Button>
      <h2 id="welcome-title" className="mb-2 text-xl font-bold">
        Bienvenido a CineMate
      </h2>
      <ul className="mb-4 grid max-w-2xl list-disc gap-x-8 gap-y-1 pl-5 text-sm text-muted-foreground sm:grid-cols-2">
        <li>Registra lo que has visto</li>
        <li>Guarda tu lista de pendientes</li>
        <li>Consulta estadísticas y logros</li>
        <li>Descubre dónde ver cada título</li>
        <li>Importa tus datos de Letterboxd</li>
      </ul>
      <Button onClick={onRegister}>Crear cuenta</Button>
    </section>
  );
}
