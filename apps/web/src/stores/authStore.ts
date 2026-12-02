import {
  AuthResponseSchema,
  type AuthResponse,
  type User,
} from '@tuda-suda/contracts';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getCurrentUser } from '@/lib/api/auth';
import { ApiError, setAuthToken } from '@/lib/api/client';
import { USE_MOCKS } from '@/lib/config';
import { useChatStore } from './chatStore';

interface AuthState {
  token: string | null;
  user: User | null;
  ready: boolean;
  restoreSession: () => Promise<void>;
  setSession: (session: AuthResponse) => void;
  signOut: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => {
      let restoration: Promise<void> | undefined;

      function updateSession(session: AuthResponse | null) {
        const token = session?.token ?? null;
        const user = session?.user ?? null;
        if (get().user?.id !== user?.id) useChatStore.getState().reset();
        setAuthToken(USE_MOCKS ? null : token);
        set({ token, user, ready: true });
      }

      async function restore() {
        try {
          await useAuthStore.persist?.rehydrate();
        } catch {
          updateSession(null);
          return;
        }

        const { token } = get();
        setAuthToken(USE_MOCKS ? null : token);
        set({ ready: true });
        if (!token || USE_MOCKS) return;

        try {
          const user = await getCurrentUser();
          if (get().token === token) set({ user });
        } catch (error) {
          if (
            get().token === token &&
            error instanceof ApiError &&
            error.status === 401
          ) {
            updateSession(null);
          }
        }
      }

      return {
        token: null,
        user: null,
        ready: false,
        restoreSession: async () => {
          if (!get().ready) await (restoration ??= restore());
        },
        setSession: updateSession,
        signOut: () => updateSession(null),
      };
    },
    {
      name: USE_MOCKS ? 'tuda-suda-auth-demo' : 'tuda-suda-auth',
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: ({ token, user }) => ({ token, user }),
      merge: (stored, current) => {
        const parsed = AuthResponseSchema.safeParse(stored);
        return parsed.success && parsed.data.token
          ? { ...current, ...parsed.data }
          : current;
      },
    },
  ),
);
