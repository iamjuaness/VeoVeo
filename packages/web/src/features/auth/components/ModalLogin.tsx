import { toast } from "sonner";
import type { User } from "@veoveo/shared";
import { useState } from "react";
import { login } from "../../movies/services/auth";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../../../shared/components/ui/dialog";
import { LogIn, EyeOff, Eye, Loader2 } from "lucide-react";
import { Button } from "../../../shared/components/ui/button";
import { Input } from "../../../shared/components/ui/input";
import { Label } from "../../../shared/components/ui/label";
import { useAuth } from "../hooks/useAuth";

interface LoginDialogProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  onLogin: (user: User) => void;
  openRegisterModal: () => void;
}

export function ModalLogin({
  open,
  setOpen,
  openRegisterModal,
}: LoginDialogProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const { login: contextLogin } = useAuth();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      const result = await login({ email, password });

      if (result.accessToken && result.refreshToken) {
        // Usar la función de login del contexto que maneja ambos tokens
        contextLogin(result.accessToken, result.refreshToken);

        // El usuario se decodifica automáticamente en el contexto
        setOpen(false);
        // Eliminamos window.location.reload() ya que el contexto actualizará la app
      } else {
        setError(result.message || "Error al iniciar sesión");
      }
    } catch (error: any) {
      setError(
        !error?.message || error.message === "Failed to fetch"
          ? "No se pudo conectar con el servidor. Intenta de nuevo."
          : error.message
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <LogIn className="size-4" />
          Iniciar sesión
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Iniciar sesión</DialogTitle>
          <DialogDescription>Entra para guardar lo que ves.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleLogin} className="space-y-4 text-left">
          {error && (
            <p role="alert" className="rounded-lg border border-destructive p-3 text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Correo electrónico</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              required
              disabled={isLoading}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Contraseña</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pr-12"
                required
                disabled={isLoading}
              />
              <Button
                type="button"
                variant="ghost"
                className="absolute right-0 top-0 size-10 p-0"
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                onClick={() => setShowPassword(!showPassword)}
                disabled={isLoading}
              >
                {showPassword ? <EyeOff /> : <Eye />}
              </Button>
            </div>
          </div>
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? <Loader2 className="animate-spin" /> : <LogIn />}
            {isLoading ? "Entrando..." : "Entrar"}
          </Button>
          <div className="flex flex-wrap justify-between gap-2">
            <Button
              type="button"
              variant="link"
              className="h-10 px-0"
              onClick={() =>
                toast.info(
                  "Si recuerdas tu contraseña, cámbiala en Configuración › Seguridad. Si la olvidaste, pide al administrador que la restablezca.",
                  { duration: 8000 },
                )
              }
            >
              ¿Olvidaste tu contraseña?
            </Button>
            <Button
              type="button"
              variant="link"
              className="h-10 px-0"
              onClick={() => {
                setOpen(false);
                openRegisterModal();
              }}
              disabled={isLoading}
            >
              Crear cuenta
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
