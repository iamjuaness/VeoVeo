import { Link, useLocation } from "react-router-dom";
import {
  Film,
  Tv,
  Users,
  LayoutDashboard,
  User as UserIcon,
} from "lucide-react";

import { useAuth } from "../../../features/auth/hooks/useAuth";

export function BottomNav() {
  const location = useLocation();
  const path = location.pathname;
  const { user } = useAuth();

  const navItems = [
    { label: "Películas", path: "/home", icon: Film },
    { label: "Series", path: "/series", icon: Tv },
    { label: "Social", path: "/social", icon: Users, authRequired: true },
    {
      label: "Estadísticas",
      path: "/stats",
      icon: LayoutDashboard,
      authRequired: true,
    },
    { label: "Perfil", path: "/profile", icon: UserIcon, authRequired: true },
  ];

  const filteredItems = navItems.filter((item) => !item.authRequired || user);

  return (
    <nav
      aria-label="Principal"
      className="fixed bottom-0 left-0 right-0 z-50 flex border-t bg-background pb-safe lg:hidden"
    >
      {filteredItems.map((item) => {
        const Icon = item.icon;
        const isActive = path === item.path || path.startsWith(item.path + "/");
        return (
          <Link
            key={item.path}
            to={item.path}
            aria-current={isActive ? "page" : undefined}
            className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 border-t-[3px] pt-1 text-xs font-semibold ${
              isActive ? "border-primary text-primary" : "border-transparent text-muted-foreground"
            }`}
          >
            <Icon className="size-5" aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
