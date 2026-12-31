import { useContext, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { ModalLogin } from "../../../features/auth/components/ModalLogin";
import { ModalRegister } from "../../../features/auth/components/ModalRegister";
import { UserMenu } from "../../../features/auth/components/UserMenu";
import { useAuth } from "../../../features/auth/hooks/useAuth";
import { NotificationCenter } from "../../../features/social/components/NotificationCenter";
import { ThemeContext } from "../../../core/providers/ThemeContext";
import { Hamburger } from "./Hamburguer";
import { Theme } from "./Theme";

const LINKS = [
  { to: "/home", label: "Películas" },
  { to: "/series", label: "Series" },
  { to: "/social", label: "Social", auth: true },
  { to: "/stats", label: "Estadísticas", auth: true },
];

type Toggle = [boolean, (open: boolean) => void];

/** The one top bar of the app. Pages pass the login state when their content must open it. */
export function AppHeader({
  actions,
  login,
  register,
}: {
  actions?: ReactNode;
  login?: Toggle;
  register?: Toggle;
}) {
  const { user, setUser, logout } = useAuth();
  const { isDarkMode, toggleTheme } = useContext(ThemeContext);
  const [menu, setMenu] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const ownLogin = useState(false);
  const ownRegister = useState(false);
  const [showLogin, setShowLogin] = login ?? ownLogin;
  const [showRegister, setShowRegister] = register ?? ownRegister;

  return (
    <header className="navbar-safe fixed inset-x-0 top-0 z-50 border-b bg-background/95 backdrop-blur">
      <div className="container mx-auto flex h-[72px] items-center gap-6 px-4">
        <Link to="/home" className="flex items-center gap-2" aria-label="CineMate, inicio">
          <img src="/pelicula-de-video.png" alt="" className="h-8 w-8" />
          <span className="font-display text-2xl font-extrabold tracking-tight">CineMate</span>
        </Link>

        <nav aria-label="Principal" className="hidden h-full gap-1 lg:flex">
          {LINKS.filter((l) => !l.auth || user).map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `flex items-center border-b-[3px] px-3 text-sm font-semibold transition-colors ${
                  isActive
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {actions}
          {user ? (
            <>
              <span className="hidden lg:block">
                <Theme toggleTheme={toggleTheme} />
              </span>
              <NotificationCenter />
              <UserMenu open={userMenu} setOpen={setUserMenu} />
            </>
          ) : (
            <>
              <Theme toggleTheme={toggleTheme} />
              <div className="hidden items-center gap-2 lg:flex">
                <ModalLogin
                  open={showLogin}
                  setOpen={setShowLogin}
                  onLogin={setUser}
                  openRegisterModal={() => setShowRegister(true)}
                />
                <ModalRegister open={showRegister} setOpen={setShowRegister} />
              </div>
              <Hamburger
                showLoginModal={showLogin}
                setShowLoginModal={setShowLogin}
                showRegisterModal={showRegister}
                setShowRegisterModal={setShowRegister}
                showMobileMenu={menu}
                setShowMobileMenu={setMenu}
                setUser={setUser}
                toggleTheme={toggleTheme}
                isDarkMode={isDarkMode}
                handleLogout={logout}
              />
            </>
          )}
        </div>
      </div>
    </header>
  );
}
