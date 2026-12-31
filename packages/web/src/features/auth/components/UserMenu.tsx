import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from "../../../shared/components/ui/sheet";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "../../../shared/components/ui/avatar";
import { Button } from "../../../shared/components/ui/button";
import {
  LogOut,
  Moon,
  BarChart3,
  Settings,
  User as UserIcon,
  Users,
} from "lucide-react";
import { Switch } from "../../../shared/components/ui/switch";
import { predefinedAvatars } from "../../../shared/components/common/PredefinedAvatars";
import { ModalSettings } from "./ModalSettings";
import { useGamification } from "../../stats/hooks/useGamification";
import { levelTitle } from "../../../shared/utils/gamification";
import { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { ThemeContext } from "../../../core/providers/ThemeContext";

const APP_VERSION = "2.9.0"; // Update this when releasing new versions

interface UserMenuProps {
  open: boolean;
  setOpen(val: boolean): void;
}

export function UserMenu({ open, setOpen }: UserMenuProps) {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const { game } = useGamification();
  const userAvatarObj =
    predefinedAvatars.find((a) => a.id === user?.avatar) ||
    predefinedAvatars[0];
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const { isDarkMode, toggleTheme } = useContext(ThemeContext);

  if (!user) return null;

  const go = (path: string) => {
    navigate(path);
    setOpen(false);
  };
  const row = "h-11 w-full justify-start gap-3 px-3";

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" aria-label="Menú de usuario" className="size-10 overflow-hidden rounded-full border p-0">
          <Avatar className="h-full w-full">
            <AvatarImage src={userAvatarObj.url || "/placeholder.svg"} alt="" className="object-cover" />
            <AvatarFallback>{user.name.substring(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-80 gap-0 overflow-y-auto p-4 pt-safe text-left">
        <SheetTitle className="sr-only">Menú de usuario</SheetTitle>
        <SheetDescription className="sr-only">Cuenta, preferencias y sesión</SheetDescription>

        <div className="flex items-center gap-3 border-b pb-4 pr-10 pt-2">
          <Avatar className="size-12">
            <AvatarImage src={userAvatarObj.url || "/placeholder.svg"} alt="" className="object-cover" />
            <AvatarFallback>{user.name.substring(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h3 className="truncate text-lg font-bold">{user.name}</h3>
            <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            <p className="text-xs font-semibold text-primary">
              Nivel {game.level} · {levelTitle(game.level)}
            </p>
          </div>
        </div>

        <nav aria-label="Cuenta" className="flex flex-col gap-1 py-4">
          {/* hidden below lg: BottomNav already has these */}
          <Button variant="ghost" className={`${row} max-lg:hidden`} onClick={() => go("/profile")}>
            <UserIcon /> Mi perfil
          </Button>
          <Button variant="ghost" className={`${row} max-lg:hidden`} onClick={() => go("/stats")}>
            <BarChart3 /> Estadísticas
          </Button>
          <Button variant="ghost" className={`${row} max-lg:hidden`} onClick={() => go("/social")}>
            <Users /> Social
          </Button>
          <Button variant="ghost" className={row} onClick={() => setShowSettingsModal(true)}>
            <Settings /> Configuración
          </Button>
          <label className="flex h-11 items-center gap-3 px-3 text-sm font-semibold">
            <Moon className="size-4" aria-hidden="true" />
            <span className="flex-1">Modo oscuro</span>
            <Switch checked={isDarkMode} onCheckedChange={toggleTheme} />
          </label>
        </nav>

        <div className="border-t pt-4">
          <Button variant="ghost" className={`${row} text-destructive hover:text-destructive`} onClick={logout}>
            <LogOut /> Cerrar sesión
          </Button>
          <p className="mt-4 px-3 text-xs text-muted-foreground">CineMate v{APP_VERSION}</p>
        </div>

        <ModalSettings open={showSettingsModal} setOpen={setShowSettingsModal} user={user} setUser={setUser} />
      </SheetContent>
    </Sheet>
  );
}
