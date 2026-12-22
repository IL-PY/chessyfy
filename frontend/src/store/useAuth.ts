import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  AccountApiError,
  changePasswordApi,
  fetchMe,
  loginAccount,
  logoutAccount,
  registerAccount,
  saveAnalysisApi,
  saveGameApi,
  syncProgressApi,
  updateProfileApi,
} from '../lib/accountApi';
import { isDefaultLook, sanitizeLook } from '../data/profileLooks';
import { progressToStats } from '../lib/progressSync';
import type { GameAnalysis, ProfileLook, PublicUser, UserGame } from '../types';
import { useGames } from './useGames';
import { useProfileLook } from './useProfileLook';
import { useProgress } from './useProgress';

interface AuthState {
  token: string | null;
  user: PublicUser | null;
  ready: boolean;
  busy: boolean;
  error: string | null;
  init: () => Promise<void>;
  login: (username: string, password: string) => Promise<boolean>;
  register: (username: string, password: string, displayName?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  updateProfile: (displayName: string) => Promise<boolean>;
  updateLook: (look: ProfileLook) => Promise<boolean>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
  syncProgress: () => Promise<void>;
  saveGame: (game: Partial<UserGame>) => Promise<UserGame | null>;
  saveAnalysis: (gameId: string, analysis: GameAnalysis) => Promise<UserGame | null>;
  setUser: (user: PublicUser | null) => void;
  clearError: () => void;
}

let initPromise: Promise<void> | null = null;

function messageOf(error: unknown): string {
  if (error instanceof AccountApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Неизвестная ошибка';
}

/**
 * Reconciles the local appearance with the account after login/refresh:
 * a custom look saved in this browser wins over a default server look, while
 * a customized server look is adopted on new devices.
 */
async function reconcileLook(token: string, serverLook: unknown, applyUser: (user: PublicUser) => void): Promise<void> {
  const local = useProfileLook.getState().look;
  const server = sanitizeLook(serverLook);
  if (!isDefaultLook(local) && isDefaultLook(server)) {
    try {
      const { user } = await updateProfileApi(token, { look: local });
      applyUser(user);
    } catch {
      // keep local look even when the server is unreachable
    }
    return;
  }
  if (!isDefaultLook(server)) {
    useProfileLook.getState().setLook(server);
  }
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      ready: false,
      busy: false,
      error: null,

      init: async () => {
        if (get().ready) return;
        if (initPromise) return initPromise;
        initPromise = (async () => {
          const token = get().token;
          if (token) {
            try {
              const { user } = await fetchMe(token);
              useGames.getState().mergeGames(user.games ?? []);
              set({ user });
              await reconcileLook(token, user.look, (next) => set({ user: next }));
              await get().syncProgress();
            } catch (error) {
              if (error instanceof AccountApiError && error.status === 401) {
                set({ token: null, user: null });
              }
            }
          }
          set({ ready: true });
        })().finally(() => {
          initPromise = null;
        });
        return initPromise;
      },

      login: async (username, password) => {
        set({ busy: true, error: null });
        try {
          const { token, user } = await loginAccount({ username, password });
          useGames.getState().mergeGames(user.games ?? []);
          set({ token, user, busy: false });
          await reconcileLook(token, user.look, (next) => set({ user: next }));
          await get().syncProgress();
          return true;
        } catch (error) {
          set({ busy: false, error: messageOf(error) });
          return false;
        }
      },

      register: async (username, password, displayName) => {
        set({ busy: true, error: null });
        try {
          const { token, user } = await registerAccount({ username, password, displayName });
          useGames.getState().mergeGames(user.games ?? []);
          set({ token, user, busy: false });
          await reconcileLook(token, user.look, (next) => set({ user: next }));
          await get().syncProgress();
          return true;
        } catch (error) {
          set({ busy: false, error: messageOf(error) });
          return false;
        }
      },

      logout: async () => {
        const token = get().token;
        set({ token: null, user: null, error: null });
        if (token) {
          try {
            await logoutAccount(token);
          } catch {
            // local logout is enough
          }
        }
      },

      refresh: async () => {
        const token = get().token;
        if (!token) return;
        try {
          const { user } = await fetchMe(token);
          useGames.getState().mergeGames(user.games ?? []);
          set({ user });
        } catch (error) {
          if (error instanceof AccountApiError && error.status === 401) {
            set({ token: null, user: null });
          }
        }
      },

      updateProfile: async (displayName) => {
        const token = get().token;
        if (!token) return false;
        set({ busy: true, error: null });
        try {
          const { user } = await updateProfileApi(token, { displayName });
          set({ user, busy: false });
          return true;
        } catch (error) {
          set({ busy: false, error: messageOf(error) });
          return false;
        }
      },

      changePassword: async (currentPassword, newPassword) => {
        const token = get().token;
        if (!token) return false;
        set({ busy: true, error: null });
        try {
          const { user } = await changePasswordApi(token, { currentPassword, newPassword });
          set({ user, busy: false });
          return true;
        } catch (error) {
          set({ busy: false, error: messageOf(error) });
          return false;
        }
      },

      updateLook: async (look) => {
        const clean = sanitizeLook(look);
        useProfileLook.getState().setLook(clean);
        const token = get().token;
        if (!token) return true;
        set({ busy: true, error: null });
        try {
          const { user } = await updateProfileApi(token, { look: clean });
          set({ user, busy: false });
          return true;
        } catch (error) {
          set({ busy: false, error: messageOf(error) });
          return false;
        }
      },

      syncProgress: async () => {
        const token = get().token;
        if (!token) return;
        try {
          const { user } = await syncProgressApi(token, progressToStats(useProgress.getState()));
          useGames.getState().mergeGames(user.games ?? []);
          set({ user });
        } catch (error) {
          if (error instanceof AccountApiError && error.status === 401) {
            set({ token: null, user: null });
          }
        }
      },

      saveGame: async (game) => {
        const token = get().token;
        if (!token) return null;
        try {
          const result = await saveGameApi(token, game);
          useGames.getState().mergeGames(result.user.games ?? []);
          set({ user: result.user });
          return result.game;
        } catch {
          return null;
        }
      },

      saveAnalysis: async (gameId, analysis) => {
        const token = get().token;
        if (!token) return null;
        try {
          const result = await saveAnalysisApi(token, gameId, analysis);
          set({ user: result.user });
          return result.game;
        } catch {
          return null;
        }
      },

      setUser: (user) => set({ user }),
      clearError: () => set({ error: null }),
    }),
    {
      name: 'chessyfy-auth-v1',
      version: 1,
      partialize: (state) => ({ token: state.token }),
    },
  ),
);
