import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { AuthTokensResponse, UserSummary } from "../api/types";

const STORAGE_KEY = "acolher-caregiver-auth";

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  sessionId?: string | null;
  user: UserSummary;
};

type AuthState = {
  session: AuthSession | null;
  hydrated: boolean;
  setHydrated: (value: boolean) => void;
  setSessionFromResponse: (data: AuthTokensResponse) => AuthSession;
  /** Restaura sessão já guardada (ex.: login com biometria). */
  restoreSession: (session: AuthSession) => void;
  clearSession: () => void;
};

const memoryFallback: Record<string, string> = {};

/** SecureStore no nativo; AsyncStorage no web (SecureStore não roda no browser). */
const storage = {
  getItem: async (name: string) => {
    try {
      if (Platform.OS === "web") {
        return AsyncStorage.getItem(name);
      }
      const SecureStore = await import("expo-secure-store");
      return SecureStore.getItemAsync(name);
    } catch {
      return memoryFallback[name] ?? null;
    }
  },
  setItem: async (name: string, value: string) => {
    try {
      if (Platform.OS === "web") {
        await AsyncStorage.setItem(name, value);
        return;
      }
      const SecureStore = await import("expo-secure-store");
      await SecureStore.setItemAsync(name, value);
    } catch {
      memoryFallback[name] = value;
    }
  },
  removeItem: async (name: string) => {
    try {
      if (Platform.OS === "web") {
        await AsyncStorage.removeItem(name);
        return;
      }
      const SecureStore = await import("expo-secure-store");
      await SecureStore.deleteItemAsync(name);
    } catch {
      delete memoryFallback[name];
    }
  },
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      session: null,
      hydrated: false,
      setHydrated: (value) => set({ hydrated: value }),
      setSessionFromResponse: (data) => {
        const session: AuthSession = {
          accessToken: data.accessToken!,
          refreshToken: data.refreshToken!,
          expiresAt: Date.now() + (data.expiresIn ?? 0) * 1000,
          sessionId: data.sessionId ?? null,
          user: data.user,
        };
        set({ session });
        return session;
      },
      restoreSession: (session) => set({ session }),
      clearSession: () => set({ session: null }),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => storage),
      partialize: ({ session }) => ({ session }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);
