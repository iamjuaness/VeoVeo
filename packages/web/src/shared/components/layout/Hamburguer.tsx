import { Button } from "../ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "../ui/sheet";
import { Menu, Film, Tv, LogIn, UserPlus, Sun, Moon } from "lucide-react";
import { NavLink } from "react-router-dom";
import type { User } from "../../../interfaces/User";

interface HamburgerProps {
  showMobileMenu: boolean;
  setShowMobileMenu: (val: boolean) => void;
  setUser: (user: User | null) => void;
  handleLogout: () => void;
  toggleTheme: () => void;
  isDarkMode: boolean;
  setShowLoginModal: (open: boolean) => void;
  showLoginModal: boolean;
  setShowRegisterModal: (open: boolean) => void;
  showRegisterModal: boolean;
}

const LINKS = [
  { to: "/home", label: "Películas", icon: Film },
  { to: "/series", label: "Series", icon: Tv },
];

export function Hamburger(props: HamburgerProps) {
  return (
    <Sheet open={props.showMobileMenu} onOpenChange={props.setShowMobileMenu}>
      <SheetTrigger asChild>
        <Button variant="outline" className="size-10 p-0 lg:hidden" aria-label="Abrir menú">
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-72 gap-0 p-4 pt-safe">
        <SheetHeader className="p-0 pb-4 pt-2 text-left">
          <SheetTitle className="font-display text-xl font-extrabold">Menú</SheetTitle>
          <SheetDescription className="sr-only">Navegación y cuenta</SheetDescription>
        </SheetHeader>
        <nav aria-label="Menú" className="flex flex-col gap-1">
          {LINKS.map(({ to, label, icon: Icon }) => (
            <SheetClose asChild key={to}>
              <NavLink
                to={to}
                // SheetClose merges class names as text, so no function here
                className="flex h-12 items-center gap-3 rounded-lg px-3 font-semibold hover:bg-accent aria-[current=page]:bg-accent aria-[current=page]:text-primary"
              >
                <Icon className="size-5" aria-hidden="true" />
                {label}
              </NavLink>
            </SheetClose>
          ))}
        </nav>
        <div className="mt-4 flex flex-col gap-2 border-t pt-4">
          <SheetClose asChild>
            <Button onClick={() => props.setShowLoginModal(true)}>
              <LogIn /> Iniciar sesión
            </Button>
          </SheetClose>
          <SheetClose asChild>
            <Button variant="outline" onClick={() => props.setShowRegisterModal(true)}>
              <UserPlus /> Crear cuenta
            </Button>
          </SheetClose>
          <Button variant="ghost" onClick={props.toggleTheme}>
            {props.isDarkMode ? <Sun /> : <Moon />}
            {props.isDarkMode ? "Modo claro" : "Modo oscuro"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
