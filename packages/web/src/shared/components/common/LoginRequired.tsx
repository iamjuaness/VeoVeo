import { useState } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { ModalLogin } from "../../../features/auth/components/ModalLogin";
import { ModalRegister } from "../../../features/auth/components/ModalRegister";
import { useAuth } from "../../../features/auth/hooks/useAuth";

export function LoginRequired() {
  const { setUser } = useAuth();
  const [showLogin, setShowLogin] = useState(false);
  const [showRegister, setShowRegister] = useState(false);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 pb-24 lg:pb-0">
      <div className="text-center space-y-4">
        <Lock className="w-10 h-10 mx-auto text-primary" aria-hidden="true" />
        <h1 className="text-2xl font-extrabold">Inicia sesión para ver esto</h1>
        <p className="text-muted-foreground">Entra con tu cuenta o crea una nueva.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <ModalLogin
            open={showLogin}
            setOpen={setShowLogin}
            onLogin={setUser}
            openRegisterModal={() => setShowRegister(true)}
          />
          <ModalRegister open={showRegister} setOpen={setShowRegister} />
        </div>
        <Link to="/home" className="inline-block text-sm text-primary hover:underline">
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
