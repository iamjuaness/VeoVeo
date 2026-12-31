import { API_BASE_URL } from "../utils/urls";
import { apiClient } from "../../core/api/apiClient";

export async function getUserProfile() {
  const response = await apiClient(`${API_BASE_URL}api/user/profile`);
  if (!response.ok) throw new Error("Failed to fetch profile");
  return response.json();
}

export async function updateUserProfile(data: {
  name?: string;
  email?: string;
  bio?: string;
  selectedAvatar?: string;
  currentPassword?: string;
}) {
  const response = await apiClient(`${API_BASE_URL}api/user/profile`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const messages: Record<number, string> = {
      403: "La contraseña actual no es correcta",
      409: "Ese email ya está registrado",
    };
    throw new Error(messages[response.status] ?? "No se pudo actualizar el perfil");
  }
  return response.json();
}

export async function updatePrivacy(privacyPreferences: { publicProfile?: boolean; showActivity?: boolean }) {
  const response = await apiClient(`${API_BASE_URL}api/user/settings`, {
    method: "PATCH",
    body: JSON.stringify({ privacyPreferences }),
  });
  if (!response.ok) throw new Error("Failed to update settings");
  return response.json();
}

export async function changePassword(data: { currentPassword: string; newPassword: string }) {
  const response = await apiClient(`${API_BASE_URL}api/auth/change-password`, {
    method: "POST",
    body: JSON.stringify(data),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.errors?.[0]?.message || body.message || "No se pudo cambiar la contraseña");
  }
  return body as { accessToken: string; refreshToken: string };
}
