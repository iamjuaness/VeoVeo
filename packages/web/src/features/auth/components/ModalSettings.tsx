import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../shared/components/ui/dialog";
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
} from "../../../shared/components/ui/avatar";
import { Label } from "../../../shared/components/ui/label";
import { User as UserIcon, Shield, Palette, Check } from "lucide-react";
import { useState, useEffect, useContext } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ThemeContext } from "../../../core/providers/ThemeContext";
import { Button } from "../../../shared/components/ui/button";
import { Input } from "../../../shared/components/ui/input";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../../../shared/components/ui/tabs";
import type { User } from "../../../interfaces/User";
import { Switch } from "../../../shared/components/ui/switch";
import { predefinedAvatars } from "../../../shared/components/common/PredefinedAvatars";
import {
  getUserProfile,
  updateUserProfile,
  updatePrivacy,
  changePassword,
} from "../../../shared/services/userService";
import { useAuth } from "../hooks/useAuth";
import { updateProfile } from "../../social/services/social";
import { LetterboxdImport } from "../../import/LetterboxdImport";
import { toast } from "sonner";

interface SettingsDialogProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  user: User;
  setUser: (user: User) => void;
}

export function ModalSettings({
  open,
  setOpen,
  user,
  setUser,
}: SettingsDialogProps) {
  const [editingProfile, setEditingProfile] = useState<User>({ ...user });
  const [showAvatarGrid, setShowAvatarGrid] = useState(false);
  // null until loaded, so a save cannot erase the stored links
  const [links, setLinks] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    if (!open) return;
    getUserProfile()
      .then((p) => setLinks(p.socialLinks ?? {}))
      .catch(() => setLinks(null));
  }, [open]);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const [pwd, setPwd] = useState({ current: "", next: "", confirm: "" });
  const [pwdLoading, setPwdLoading] = useState(false);
  const pwdError =
    pwd.next && pwd.next.length < 8
      ? "Mínimo 8 caracteres"
      : pwd.confirm && pwd.next !== pwd.confirm
        ? "Las contraseñas no coinciden"
        : pwd.next && pwd.next === pwd.current
          ? "Debe ser distinta a la actual"
          : "";

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwdError || !pwd.current || !pwd.next || !pwd.confirm) return;
    setPwdLoading(true);
    try {
      const tokens = await changePassword({ currentPassword: pwd.current, newPassword: pwd.next });
      login(tokens.accessToken, tokens.refreshToken);
      setPwd({ current: "", next: "", confirm: "" });
      toast.success("Contraseña actualizada. Se cerró la sesión en tus otros dispositivos.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo cambiar la contraseña");
    } finally {
      setPwdLoading(false);
    }
  };

  const queryClient = useQueryClient();
  const [originalEmail, setOriginalEmail] = useState(user.email ?? "");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const emailChanged =
    (editingProfile.email ?? "").trim().toLowerCase() !== originalEmail.trim().toLowerCase();
  // null until the profile arrives: the switches stay disabled
  const [privacy, setPrivacy] = useState<{ publicProfile: boolean; showActivity: boolean } | null>(null);

  const handlePrivacy = async (key: "publicProfile" | "showActivity", value: boolean) => {
    if (!privacy) return;
    setPrivacy({ ...privacy, [key]: value });
    try {
      await updatePrivacy({ [key]: value });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    } catch {
      setPrivacy((p) => p && { ...p, [key]: !value });
      toast.error("No pudimos guardar el cambio de privacidad");
    }
  };

  const { isDarkMode, toggleTheme } = useContext(ThemeContext);

  useEffect(() => {
    if (open) {
      loadProfileData();
    }
  }, [open]);

  const loadProfileData = async () => {
    try {
      const fullUser = await getUserProfile();
      setEditingProfile(fullUser);
      setOriginalEmail(fullUser.email ?? "");
      setEmailPassword("");
      setEmailError("");
      setPrivacy({
        publicProfile: fullUser.privacyPreferences?.publicProfile ?? false,
        showActivity: fullUser.privacyPreferences?.showActivity ?? true,
      });
    } catch (error) {
      console.error("Error loading profile:", error);
    }
  };

  const currentAvatar =
    predefinedAvatars.find((a) => a.id === editingProfile.avatar) ||
    predefinedAvatars[0];

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setEmailError("");
    try {
      const updated = await updateUserProfile({
        name: editingProfile.name,
        email: editingProfile.email,
        bio: editingProfile.bio,
        selectedAvatar: editingProfile.avatar,
        ...(emailChanged && { currentPassword: emailPassword }),
      });
      if (links) await updateProfile({ socialLinks: links });
      setUser(updated);
      setOriginalEmail(updated.email ?? "");
      setEmailPassword("");
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Perfil actualizado");
      setOpen(false);
    } catch (error) {
      console.error("Error updating profile:", error);
      const message = error instanceof Error ? error.message : "No se pudo actualizar el perfil";
      if (emailChanged) setEmailError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-2xl h-[min(80dvh,720px)] flex flex-col overflow-y-auto text-left">
        <DialogHeader>
          <DialogTitle>Configuración</DialogTitle>
          <DialogDescription>
            Personaliza tu cuenta y preferencias
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="profile" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="profile" className="gap-2">
              <UserIcon className="w-4 h-4" />
              <span>Perfil</span>
            </TabsTrigger>
            <TabsTrigger value="security" className="gap-2">
              <Shield className="w-4 h-4" />
              <span>Privacidad</span>
            </TabsTrigger>
            <TabsTrigger value="appearance" className="gap-2">
              <Palette className="w-4 h-4" />
              <span>Apariencia</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="space-y-4 pt-4">
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-4">
                  <Avatar className="h-20 w-20 border-2 border-primary/20">
                    <AvatarImage
                      src={currentAvatar.url}
                      alt={editingProfile.name}
                      className="object-cover"
                    />
                    <AvatarFallback>{editingProfile.name?.[0]}</AvatarFallback>
                  </Avatar>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowAvatarGrid(!showAvatarGrid)}
                  >
                    {showAvatarGrid ? "Cerrar avatares" : "Cambiar avatar"}
                  </Button>
                </div>

                {showAvatarGrid && (
                  <div className="grid grid-cols-5 gap-2 p-4 border rounded-lg bg-muted/50">
                    {predefinedAvatars.map((avatar) => (
                      <button
                        key={avatar.id}
                        type="button"
                        aria-label={`Avatar ${avatar.name}`}
                        aria-pressed={editingProfile.avatar === avatar.id}
                        onClick={() => {
                          setEditingProfile({
                            ...editingProfile,
                            avatar: avatar.id,
                          });
                          setShowAvatarGrid(false);
                        }}
                        className={`relative rounded-full overflow-hidden border-2 transition-all ${
                          editingProfile.avatar === avatar.id
                            ? "border-primary"
                            : "border-transparent hover:border-primary/50"
                        }`}
                      >
                        <img
                          src={avatar.url}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                        {editingProfile.avatar === avatar.id && (
                          <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                            <Check className="w-6 h-6 text-white" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-name">Nombre completo</Label>
                <Input
                  id="edit-name"
                  value={editingProfile.name}
                  onChange={(e) =>
                    setEditingProfile({
                      ...editingProfile,
                      name: e.target.value,
                    })
                  }
                  placeholder="Tu nombre"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-email">Email</Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={editingProfile.email}
                  onChange={(e) =>
                    setEditingProfile({
                      ...editingProfile,
                      email: e.target.value,
                    })
                  }
                  placeholder="tu@email.com"
                />
              </div>

              {emailChanged && (
                <div className="space-y-2">
                  <Label htmlFor="email-password">Contraseña actual</Label>
                  <Input
                    id="email-password"
                    type="password"
                    autoComplete="current-password"
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    aria-describedby="email-password-help"
                    required
                  />
                  <p id="email-password-help" className="text-sm text-muted-foreground">
                    La pedimos porque vas a cambiar tu email.
                  </p>
                  {emailError && <p className="text-sm text-destructive" role="alert">{emailError}</p>}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="edit-bio">Biografía</Label>
                <textarea
                  id="edit-bio"
                  className="w-full min-h-[100px] p-3 rounded-md border bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={editingProfile.bio || ""}
                  onChange={(e) =>
                    setEditingProfile({
                      ...editingProfile,
                      bio: e.target.value,
                    })
                  }
                  placeholder="Cuéntanos algo sobre ti..."
                />
              </div>

              {links && (
                <div className="grid gap-4 sm:grid-cols-3">
                  {(["instagram", "twitter", "facebook"] as const).map((key) => (
                    <div key={key} className="space-y-2">
                      <Label htmlFor={`link-${key}`} className="capitalize">{key}</Label>
                      <Input
                        id={`link-${key}`}
                        placeholder="usuario"
                        maxLength={100}
                        value={links[key] ?? ""}
                        onChange={(e) => setLinks({ ...links, [key]: e.target.value })}
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setOpen(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" className="flex-1" disabled={loading}>
                  {loading ? "Guardando..." : "Guardar perfil"}
                </Button>
              </div>
            </form>
            <LetterboxdImport />
          </TabsContent>

          <TabsContent value="security" className="space-y-6 pt-4">
            {(
              [
                ["publicProfile", "Perfil público", "Cualquier usuario puede ver tu perfil. Si está apagado, solo tus amigos."],
                ["showActivity", "Mostrar lo que veo", "Muestra en tu perfil lo que viste hace poco. Tus reseñas se ven siempre."],
              ] as const
            ).map(([key, title, help]) => (
              <label key={key} htmlFor={`privacy-${key}`} className="flex min-h-10 items-center justify-between gap-4">
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="block text-sm text-muted-foreground">{help}</span>
                </span>
                <Switch
                  id={`privacy-${key}`}
                  checked={privacy?.[key] ?? false}
                  disabled={!privacy}
                  onCheckedChange={(value) => handlePrivacy(key, value)}
                />
              </label>
            ))}
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <p className="font-medium">Cambiar contraseña</p>
                <p className="text-sm text-muted-foreground">
                  Solo necesitas tu contraseña actual. Tus otros dispositivos tendrán que iniciar sesión de nuevo.
                </p>
              </div>
              {/* hidden username helps password managers update the right entry */}
              <input type="email" name="username" autoComplete="username" value={editingProfile.email ?? ""} readOnly hidden />
              <div className="space-y-2">
                <Label htmlFor="pwd-current">Contraseña actual</Label>
                <Input id="pwd-current" type="password" autoComplete="current-password" value={pwd.current} onChange={(e) => setPwd({ ...pwd, current: e.target.value })} required />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="pwd-new">Nueva contraseña</Label>
                  <Input id="pwd-new" type="password" autoComplete="new-password" minLength={8} maxLength={64} value={pwd.next} onChange={(e) => setPwd({ ...pwd, next: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pwd-confirm">Confirmar nueva</Label>
                  <Input id="pwd-confirm" type="password" autoComplete="new-password" value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} required />
                </div>
              </div>
              {pwdError && <p className="text-sm text-destructive" role="alert">{pwdError}</p>}
              <Button type="submit" variant="outline" className="w-full" disabled={pwdLoading || !!pwdError || !pwd.current || !pwd.next || !pwd.confirm}>
                {pwdLoading ? "Cambiando..." : "Cambiar contraseña"}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="appearance" className="space-y-4 pt-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Tema oscuro</p>
                  <p className="text-sm text-muted-foreground">
                    Cambia la apariencia visual
                  </p>
                </div>
                <Switch
                  checked={isDarkMode}
                  onCheckedChange={toggleTheme}
                />
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
