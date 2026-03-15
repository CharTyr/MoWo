import { createStore } from 'zustand/vanilla';
import { checkSession, login as apiLogin, register as apiRegister, logout as apiLogout, type ApiError } from '../lib/api';

export interface AuthUser {
  id: string;
  handle: string;
  displayName: string;
  avatarJson: unknown;
  avatarPngUrl: string | null;
}

export interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  sessionLoading: boolean;
  roomId: string | null;

  initSession: () => Promise<void>;
  login: (handle: string, password: string) => Promise<void>;
  register: (data: { handle: string; email: string; password: string; displayName: string }) => Promise<string>;
  logout: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
  updateAvatar: (avatarJson: unknown, avatarPngUrl: string | null) => void;
}

export const authStore = createStore<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  sessionLoading: true,
  roomId: null,

  initSession: async () => {
    set({ sessionLoading: true });
    try {
      const data = await checkSession();
      const user = data.user as AuthUser;
      set({ user, isAuthenticated: true, sessionLoading: false });
    } catch {
      set({ user: null, isAuthenticated: false, sessionLoading: false });
    }
  },

  login: async (handle, password) => {
    const data = await apiLogin(handle, password);
    const user = data.user as AuthUser;
    set({ user, isAuthenticated: true });
  },

  register: async (data) => {
    const result = await apiRegister(data);
    const user = result.user as AuthUser;
    set({ user, isAuthenticated: true, roomId: result.roomId });
    return result.roomId;
  },

  logout: async () => {
    await apiLogout();
    set({ user: null, isAuthenticated: false, roomId: null });
  },

  setUser: (user) => set({ user, isAuthenticated: user !== null }),

  updateAvatar: (avatarJson, avatarPngUrl) => {
    const current = get().user;
    if (!current) return;
    set({ user: { ...current, avatarJson, avatarPngUrl } });
  },
}));

/** Check if the user's avatar is empty (no strokes drawn) */
export function isAvatarEmpty(user: AuthUser | null): boolean {
  if (!user?.avatarJson) return true;
  const avatar = user.avatarJson as { strokes?: unknown[] };
  return !avatar.strokes || avatar.strokes.length === 0;
}
