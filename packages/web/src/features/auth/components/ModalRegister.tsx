import { useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../../../shared/components/ui/dialog";
import { Label } from "../../../shared/components/ui/label";
import { Button } from "../../../shared/components/ui/button";
import { Input } from "../../../shared/components/ui/input";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "../../../shared/components/ui/avatar";
import { register } from "../../movies/services/auth";
import { predefinedAvatars } from "../../../shared/components/common/PredefinedAvatars";
import { useAuth } from "../hooks/useAuth";

interface RegisterDialogProps {
  open: boolean;
  setOpen: (open: boolean) => void;
}

export function ModalRegister({ open, setOpen }: RegisterDialogProps) {
  const { login } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setConfirm] = useState("");
  const [selectedAvatar, setSelectedAvatar] = useState<string>(
    predefinedAvatars[0].id
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const getPasswordStrength = (pass: string) => {
    if (!pass) return { strength: 0, label: "" };
    let strength = 0;
    if (pass.length >= 8) strength++;
    if (pass.length >= 10) strength++;
    if (/[a-z]/.test(pass) && /[A-Z]/.test(pass)) strength++;
    if (/\d/.test(pass)) strength++;
    if (/[^a-zA-Z\d]/.test(pass)) strength++;

    const labels = ["Muy débil", "Débil", "Aceptable", "Fuerte", "Muy fuerte"];
    return {
      strength: Math.min(strength, 5),
      label: labels[Math.min(strength - 1, 4)] || "",
    };
  };

  const passwordStrength = getPasswordStrength(password);

  function validateForm() {
    const newErrors: Record<string, string> = {};

    if (!name.trim()) {
      newErrors.name = "El nombre es obligatorio.";
    }
    if (!email.trim()) {
      newErrors.email = "El email es obligatorio.";
    } else {
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailPattern.test(email)) {
        newErrors.email = "El email no tiene un formato válido.";
      }
    }
    if (!password) {
      newErrors.password = "La contraseña es obligatoria.";
    } else if (password.length < 8) {
      newErrors.password = "La contraseña debe tener al menos 8 caracteres.";
    }
    if (password !== passwordConfirm) {
      newErrors.passwordConfirm = "Las contraseñas no coinciden.";
    }

    if (!selectedAvatar) {
      newErrors.selectedAvatar = "Debes seleccionar un avatar.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    if (!validateForm()) {
      return;
    }
    setIsLoading(true);
    try {
      const result = await register({
        name,
        email,
        password,
        passwordConfirm,
        selectedAvatar,
      });

      if (result.accessToken && result.refreshToken) {
        login(result.accessToken, result.refreshToken);
        
        // Solo cerramos y limpiamos si todo fue bien
        setOpen(false);
        setName("");
        setEmail("");
        setPassword("");
        setConfirm("");
        setSelectedAvatar(predefinedAvatars[0].id);
      } else {
        setErrors({ submit: "No pudimos crear la cuenta. Intenta de nuevo." });
      }
    } catch (error: any) {
      setErrors({
        submit:
          !error?.message || error.message === "Failed to fetch"
            ? "No se pudo conectar con el servidor. Intenta de nuevo."
            : error.message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 w-full sm:w-auto">
          <UserPlus className="size-4" />
          Crear cuenta
        </Button>
      </DialogTrigger>

      <DialogContent className="flex max-h-[calc(100dvh-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="border-b p-4">
          <DialogTitle>Crear cuenta</DialogTitle>
          <DialogDescription>Guarda y organiza tus películas y series.</DialogDescription>
        </DialogHeader>

        {/* noValidate: our own Spanish messages replace the browser popups */}
        <form noValidate onSubmit={handleRegister} className="flex min-h-0 flex-1 flex-col text-left">
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
            <div className="space-y-1.5">
              <Label htmlFor="register-name">Nombre</Label>
              <Input
                id="register-name"
                type="text"
                autoComplete="name"
                placeholder="Tu nombre"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={!!errors.name}
                disabled={isLoading}
              />
              {errors.name && <p role="alert" className="text-xs text-destructive">{errors.name}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="register-email">Correo electrónico</Label>
              <Input
                id="register-email"
                type="email"
                autoComplete="email"
                placeholder="tu@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={!!errors.email}
                disabled={isLoading}
              />
              {errors.email && <p role="alert" className="text-xs text-destructive">{errors.email}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="register-password">Contraseña</Label>
              <Input
                id="register-password"
                type="password"
                autoComplete="new-password"
                placeholder="Mínimo 8 caracteres"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={!!errors.password}
                disabled={isLoading}
              />
              {errors.password && <p role="alert" className="text-xs text-destructive">{errors.password}</p>}
              {password && (
                <div className="flex items-center gap-2">
                  <div className="flex flex-1 gap-1" aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div
                        key={i}
                        className={`h-1 flex-1 rounded-full ${i <= passwordStrength.strength ? "bg-primary" : "bg-muted"}`}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">Seguridad: {passwordStrength.label}</p>
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="register-confirm">Confirmar contraseña</Label>
              <Input
                id="register-confirm"
                type="password"
                autoComplete="new-password"
                placeholder="Repite tu contraseña"
                value={passwordConfirm}
                onChange={(e) => setConfirm(e.target.value)}
                aria-invalid={!!errors.passwordConfirm}
                disabled={isLoading}
              />
              {errors.passwordConfirm && <p role="alert" className="text-xs text-destructive">{errors.passwordConfirm}</p>}
            </div>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-semibold">Elige tu avatar</legend>
              {errors.selectedAvatar && <p className="text-xs text-destructive">{errors.selectedAvatar}</p>}
              <div className="grid max-h-40 grid-cols-5 gap-2 overflow-y-auto rounded-lg border p-2 sm:grid-cols-6">
                {predefinedAvatars.map((avatar) => (
                  <button
                    key={avatar.id}
                    type="button"
                    aria-label={`Avatar ${avatar.name}`}
                    aria-pressed={selectedAvatar === avatar.id}
                    onClick={() => setSelectedAvatar(avatar.id)}
                    className={`flex justify-center rounded-lg border-2 p-0.5 ${
                      selectedAvatar === avatar.id ? "border-primary bg-accent" : "border-transparent hover:border-border"
                    }`}
                    disabled={isLoading}
                  >
                    <Avatar className="size-11">
                      <AvatarImage src={avatar.url || "/placeholder.svg"} alt="" className="object-cover" />
                      <AvatarFallback>{avatar.name[0]}</AvatarFallback>
                    </Avatar>
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="space-y-2 border-t p-4">
            {errors.submit && (
              <p role="alert" className="text-sm text-destructive">{errors.submit}</p>
            )}
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? <Loader2 className="animate-spin" /> : <UserPlus />}
              {isLoading ? "Creando..." : "Crear cuenta"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
