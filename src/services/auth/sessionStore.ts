import { APP_CONFIG } from '../../config/env';

const SESSION_KEY = 'censo2024_access_token_v1';
const USER_KEY = 'censo2024_user_v1';

export interface AuthUser {
  id: string;
  username: string;
  role: string;
}

let inFlightRefresh: Promise<string | null> | null = null;

export function getAccessToken(): string | null {
  try {
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function getAuthUser(): AuthUser | null {
  try {
    const raw = sessionStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function saveSession(token: string, user: AuthUser): void {
  sessionStorage.setItem(SESSION_KEY, token);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(USER_KEY);
}

/**
 * Cierra únicamente la sesión local de `/dashboard/` sin invocar `POST /auth/logout` con Bearer,
 * evitando revocar las sesiones activas del usuario en `/boveda/`.
 */
export function logoutFromDashboard(): void {
  clearSession();
}

export async function loginWithBoveda(
  username: string,
  password: string
): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch(`${APP_CONFIG.apiBaseUrl}/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username.trim(), password }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      (err as { detail?: string; message?: string }).detail || 'Credenciales inválidas.'
    );
  }

  const data = (await res.json()) as { token: string; user: AuthUser };
  saveSession(data.token, data.user);
  return data;
}

/**
 * Intenta rotar el token mediante la cookie HttpOnly (`POST /auth/refresh`, `credentials: 'include'`)
 * compartiendo una única promesa en vuelo para evitar condiciones de carrera entre peticiones paralelas.
 */
export async function refreshBovedaSession(): Promise<string | null> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    try {
      const res = await fetch(`${APP_CONFIG.apiBaseUrl}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) return null;

      const data = (await res.json()) as { token?: string; user?: AuthUser };
      if (!data.token) return null;

      const currentUser = getAuthUser();
      const nextUser = data.user ?? currentUser;
      if (nextUser) {
        saveSession(data.token, nextUser);
      } else {
        sessionStorage.setItem(SESSION_KEY, data.token);
      }
      return data.token;
    } catch {
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}
