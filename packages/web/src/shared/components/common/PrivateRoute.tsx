// components/PrivateRoute.tsx
import { isTokenExpired } from "../../lib/utils";
import type { ReactNode } from "react";
import { useAuth } from "../../../features/auth/hooks/useAuth";
import { LoginRequired } from "./LoginRequired";

export default function PrivateRoute({ children }: { children: ReactNode }) {
  const { accessToken, isLoading } = useAuth();

  if (isLoading) return null;

  if (!accessToken || isTokenExpired(accessToken)) {
    return <LoginRequired />;
  }
  return children;
}
