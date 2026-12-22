import type { GameAnalysis, ProfileLook, PublicUser, UserGame, UserStats } from '../types';

const API_URL = (window.__CHESSYFY_CONFIG__?.apiUrl ?? '').replace(/\/+$/, '');

export class AccountApiError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = 'AccountApiError';
    this.status = status;
  }
}

async function request<T>(path: string, options: { method?: string; body?: unknown; token?: string | null } = {}): Promise<T> {
  if (!API_URL) throw new AccountApiError('Сервер аккаунтов не настроен');
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const message = (payload as { error?: string } | null)?.error ?? `Ошибка сервера (${response.status})`;
      throw new AccountApiError(message, response.status);
    }
    return payload as T;
  } catch (error) {
    if (error instanceof AccountApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new AccountApiError('Сервер не отвечает. Попробуйте ещё раз.');
    }
    throw new AccountApiError('Нет связи с сервером. Проверьте интернет.');
  } finally {
    window.clearTimeout(timer);
  }
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

export function registerAccount(payload: { username: string; password: string; displayName?: string }): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/register', { method: 'POST', body: payload });
}

export function loginAccount(payload: { username: string; password: string }): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/login', { method: 'POST', body: payload });
}

export function logoutAccount(token: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST', token });
}

export function fetchMe(token: string): Promise<{ user: PublicUser }> {
  return request<{ user: PublicUser }>('/api/auth/me', { token });
}

export function updateProfileApi(
  token: string,
  patch: { displayName?: string; look?: ProfileLook },
): Promise<{ user: PublicUser }> {
  return request<{ user: PublicUser }>('/api/profile', { method: 'PATCH', token, body: patch });
}

export function changePasswordApi(
  token: string,
  payload: { currentPassword: string; newPassword: string },
): Promise<{ ok: boolean; user: PublicUser }> {
  return request<{ ok: boolean; user: PublicUser }>('/api/auth/password', { method: 'POST', token, body: payload });
}

export function syncProgressApi(token: string, progress: Partial<UserStats>): Promise<{ user: PublicUser }> {
  return request<{ user: PublicUser }>('/api/profile/sync', { method: 'POST', token, body: { progress } });
}

export function fetchGamesApi(token: string): Promise<{ games: UserGame[] }> {
  return request<{ games: UserGame[] }>('/api/games', { token });
}

export function saveGameApi(token: string, game: Partial<UserGame>): Promise<{ game: UserGame; user: PublicUser }> {
  return request<{ game: UserGame; user: PublicUser }>('/api/games', { method: 'POST', token, body: { game } });
}

export function fetchGameApi(token: string, id: string): Promise<{ game: UserGame }> {
  return request<{ game: UserGame }>(`/api/games/${encodeURIComponent(id)}`, { token });
}

export function saveAnalysisApi(
  token: string,
  gameId: string,
  analysis: GameAnalysis,
): Promise<{ game: UserGame; user: PublicUser }> {
  return request<{ game: UserGame; user: PublicUser }>(`/api/games/${encodeURIComponent(gameId)}/analysis`, {
    method: 'POST',
    token,
    body: { analysis },
  });
}

export function accountWsUrl(): string {
  if (!API_URL) return '';
  return `${API_URL.replace(/^http/i, 'ws')}/ws`;
}
