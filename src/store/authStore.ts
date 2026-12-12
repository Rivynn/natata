import { create } from 'zustand';

import { authService } from '@/services/authService';
import { tokenStorage } from '@/services/tokenStorage';
import type { LoginPayload, User } from '@/types/api.types';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
  isLoading: boolean;
  error: string | null;

  hydrate: () => Promise<void>;
  refreshUser: () => Promise<void>;
  patchUserLocal: (patch: Partial<User>) => void;
  login: (payload: LoginPayload) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>(set => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isHydrated: false,
  isLoading: false,
  error: null,

  hydrate: async () => {
    try {
      const session = await authService.restoreSession();
      if (session) {
        set({
          user: session.user,
          token: session.token,
          isAuthenticated: true,
          isHydrated: true,
          error: null,
        });
      } else {
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isHydrated: true,
        });
      }
    } catch {
      set({
        user: null,
        token: null,
        isAuthenticated: false,
        isHydrated: true,
      });
    }
  },

  refreshUser: async () => {
    try {
      const freshUser = await authService.getMe();
      await tokenStorage.setUserCache(JSON.stringify(freshUser));
      set({ user: freshUser });
    } catch {
      // Abaikan kegagalan sinkronisasi latar
    }
  },

  patchUserLocal: patch => {
    set(state => {
      if (!state.user) return state;
      const updated = { ...state.user, ...patch };
      void tokenStorage.setUserCache(JSON.stringify(updated));
      return { user: updated };
    });
  },

  login: async payload => {
    set({ isLoading: true, error: null });
    try {
      const session = await authService.login(payload);
      set({
        user: session.user,
        token: session.token,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal masuk. Silakan coba kembali.';
      set({ isLoading: false, error: message });
      throw err;
    }
  },

  logout: async () => {
    set({ isLoading: true });
    await authService.logout();
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
    });
  },

  clearError: () => set({ error: null }),
}));
