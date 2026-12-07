import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { ArrowUp, WifiOff, Loader2 } from "lucide-react";
import { API_BASE_URL } from "../../utils/urls";

// Render free tier sleeps after ~15 min without traffic: ping while the app is open
const KEEPALIVE_MS = 10 * 60 * 1000;
const SLOW_WAKE_MS = 2500;

const TITLES: Record<string, string> = {
  "/home": "Películas",
  "/series": "Series",
  "/stats": "Estadísticas",
  "/social": "Social",
  "/profile": "Perfil",
};

/** Route scroll reset, per-page title, offline banner, server wake-up/keep-alive and scroll-to-top button. */
export function GlobalExtras() {
  const { pathname } = useLocation();
  const [online, setOnline] = useState(navigator.onLine);
  const [showTop, setShowTop] = useState(false);
  const [waking, setWaking] = useState(false);

  // Wake the API as soon as the app opens and keep it warm while the tab is visible
  useEffect(() => {
    let alive = true;
    const ping = async (announce: boolean) => {
      const slow = announce ? setTimeout(() => alive && setWaking(true), SLOW_WAKE_MS) : undefined;
      try {
        await fetch(`${API_BASE_URL}health`, { cache: "no-store" });
      } catch {
        // offline or still booting: the offline banner and the next ping cover it
      } finally {
        clearTimeout(slow);
        if (alive) setWaking(false);
      }
    };
    ping(true);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") ping(false);
    }, KEEPALIVE_MS);
    const onVisible = () => document.visibilityState === "visible" && ping(true);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    const title = TITLES[pathname];
    // Detail pages set their own title
    if (title) document.title = `${title} · CineMate`;
  }, [pathname]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      {!online && (
        <div
          role="status"
          className="fixed top-0 inset-x-0 z-[60] flex items-center justify-center gap-2 bg-destructive px-4 py-1.5 text-xs font-semibold text-white"
        >
          <WifiOff className="h-3.5 w-3.5" />
          Sin conexión. Algunas funciones no estarán disponibles.
        </div>
      )}
      {online && waking && (
        <div
          role="status"
          className="fixed top-0 inset-x-0 z-[60] flex items-center justify-center gap-2 bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Conectando con CineMate…
        </div>
      )}
      {showTop && (
        <button
          type="button"
          aria-label="Volver arriba"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="fixed right-4 bottom-24 lg:bottom-6 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-110 active:scale-95"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
    </>
  );
}
