import { useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "../../auth/hooks/useAuth";
import { useGamification } from "../hooks/useGamification";
import { readJSON } from "../../../shared/lib/storage";
import { levelTitle, tierName, tierXp, unlockedKeys } from "../../../shared/utils/gamification";

/** Toasts each achievement tier and level reached since the last visit on this device. Renders nothing. */
export function AchievementWatcher() {
  const { user } = useAuth();
  const { game, ready } = useGamification();

  useEffect(() => {
    if (!ready || !user?.id) return;
    const key = `veoveo_unlocked_${user.id}`;
    const first = localStorage.getItem(key) === null;
    const prev = readJSON<{ keys: string[]; level: number }>(key, { keys: [], level: 1 });
    const seen = new Set(prev.keys);
    const now = unlockedKeys(game);
    const fresh = now.filter((k) => !seen.has(k));
    // union: data that loads late (friends, reviews) or drops for a moment never re-triggers a toast
    localStorage.setItem(
      key,
      JSON.stringify({ keys: [...seen, ...fresh], level: Math.max(prev.level, game.level) }),
    );
    if (first) return; // first visit on this device: baseline only, no flood of toasts

    fresh.slice(0, 3).forEach((k) => {
      const [id, i] = k.split(":");
      const t = game.tracks.find((x) => x.id === id);
      if (!t) return;
      const tier = Number(i);
      toast.success(`${t.icon} Logro: ${t.title} · ${tierName(tier + 1)}`, {
        description: `${t.goal(t.thresholds[tier])} · +${tierXp(tier)} XP`,
        duration: 6000,
      });
    });
    if (fresh.length > 3) toast.success(`🏆 …y ${fresh.length - 3} logros más desbloqueados`);
    if (game.level > prev.level) {
      toast.success(`⬆️ ¡Subiste a nivel ${game.level}!`, {
        description: `Ahora eres «${levelTitle(game.level)}»`,
        duration: 7000,
      });
    }
  }, [ready, user?.id, game]);

  return null;
}
