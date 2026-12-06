import { APP_CONFIG } from '../../config/env';

const SESSION_KEY = 'censo2024_access_token_v1';
const USER_KEY = 'censo2024_user_v1';

export interface AuthUser {
  id: string;
  username: string;
  role: string;
}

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

export async function loginWithBoveda(username: string, password: string): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch(`${APP_CONFIG.apiBaseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username.trim(), password }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string; message?: string }).detail || 'Credenciales inválidas.');
  }

  const data = (await res.json()) as { token: string; user: AuthUser };
  saveSession(data.token, data.user);
  return data;
}
