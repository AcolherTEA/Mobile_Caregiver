import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

const STORAGE_KEY = "acolher-caregiver-biometric";
/** Relock após este tempo em background (ms). */
export const BIOMETRIC_LOCK_AFTER_MS = 30_000;

type BiometricState = {
  /** Preferência do usuário: exigir biometria para ver o app com sessão. */
  enabled: boolean;
  /** Estado em memória: app bloqueado até autenticar. */
  locked: boolean;
  hydrated: boolean;
  setHydrated: (value: boolean) => void;
  setEnabled: (value: boolean) => void;
  setLocked: (value: boolean) => void;
};

export const useBiometricStore = create<BiometricState>()(
  persist(
    (set) => ({
      enabled: false,
      locked: false,
      hydrated: false,
      setHydrated: (value) => set({ hydrated: value }),
      setEnabled: (value) => set({ enabled: value, locked: value }),
      setLocked: (value) => set({ locked: value }),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ enabled }) => ({ enabled }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
        // Com biometria ligada e sessão existente, começa bloqueado (gate confere sessão).
        if (state?.enabled && Platform.OS !== "web") {
          state.setLocked(true);
        }
      },
    },
  ),
);
