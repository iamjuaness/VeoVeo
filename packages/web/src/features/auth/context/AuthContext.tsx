import React, { createContext, useEffect, useState, useMemo } from "react";
import { jwtDecode } from "jwt-decode";
import type { User } from "../../../interfaces/User";

import { refreshAccessToken } from "../../../core/api/apiClient";
import { API_BASE_URL } from "../../../shared/utils/urls";

interface AuthContextType {
  user: User | null;
  setUser: (user: User | null) => void;
  accessToken: string | null;
  refreshToken: string | null;
  login: (accessToken: string, refreshToken: string) => void;
  logout: () => void;
  isLoading: boolean;
}

export const AuthContext = createContext<AuthContextType | undefined>(
  undefined,
);

function getUserFromToken(token: string): User | null {
  try {
    return jwtDecode<User>(token);
  } catch {
    return null;
  }
}

function isTokenExpired(token: string): boolean {
  try {
    const decoded = jwtDecode<{ exp?: number }>(token);
    if (!decoded.exp) return false;
    // Buffer of 10 seconds
    return Date.now() / 1000 >= decoded.exp - 10;
  } catch {
    return true;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [rawUser, setRawUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Memoiza user para mantener referencia estable
  const user = useMemo(() => rawUser, [rawUser]);

  // Carga inicial de tokens y user desde almacenamiento
  useEffect(() => {
    const initAuth = async () => {
      const storedAccessToken = localStorage.getItem("accessToken");
      const storedRefreshToken = localStorage.getItem("refreshToken");

      if (storedAccessToken && storedRefreshToken) {
        if (isTokenExpired(storedAccessToken)) {
          const newAccess = await refreshAccessToken();
          if (newAccess) {
            setAccessToken(newAccess);
            setRefreshToken(localStorage.getItem("refreshToken"));
            setRawUser(getUserFromToken(newAccess));
          }
        } else {
          setAccessToken(storedAccessToken);
          setRefreshToken(storedRefreshToken);
          setRawUser(getUserFromToken(storedAccessToken));
        }
      }
      setIsLoading(false);
    };

    initAuth();
  }, []);

  // Función para iniciar sesión
  const login = (access: string, refresh: string) => {
    localStorage.setItem("accessToken", access);
    localStorage.setItem("refreshToken", refresh);
    setAccessToken(access);
    setRefreshToken(refresh);
    setRawUser(getUserFromToken(access));
  };

  // Función para cerrar sesión
  const logout = () => {
    // Revoke the refresh token server side (best effort)
    const stored = localStorage.getItem("refreshToken");
    if (stored) {
      fetch(`${API_BASE_URL}api/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: stored }),
      }).catch(() => {});
    }
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    setAccessToken(null);
    setRefreshToken(null);
    setRawUser(null);
  };

  // Escuchar evento de cierre de sesión global (p.ej. desde apiClient)
  useEffect(() => {
    const handleLogout = () => logout();
    // apiClient renovó el token: mantener el estado del contexto al día
    const handleRefreshed = (e: Event) => {
      const data = (e as CustomEvent).detail;
      if (!data?.accessToken) return;
      setAccessToken(data.accessToken);
      setRefreshToken(data.refreshToken);
    };
    window.addEventListener("auth-logout", handleLogout);
    window.addEventListener("auth-token-refreshed", handleRefreshed);
    return () => {
      window.removeEventListener("auth-logout", handleLogout);
      window.removeEventListener("auth-token-refreshed", handleRefreshed);
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser: setRawUser,
        accessToken,
        refreshToken,
        login,
        logout,
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
