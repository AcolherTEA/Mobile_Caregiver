import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { clearBiometricSession } from "../lib/biometricSession";

const STORAGE_KEY = "acolher-caregiver-biometric";

type BiometricState = {
  /** Preferência: permitir entrar de novo com biometria (sessão no aparelho). */
  enabled: boolean;
  hydrated: boolean;
  setHydrated: (value: boolean) => void;
  setEnabled: (value: boolean) => void;
};

export const useBiometricStore = create<BiometricState>()(
  persist(
    (set) => ({
      enabled: false,
      hydrated: false,
      setHydrated: (value) => set({ hydrated: value }),
      setEnabled: (value) => {
        set({ enabled: value });
        if (!value) {
          void clearBiometricSession();
        }
      },
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ enabled }) => ({ enabled }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);
