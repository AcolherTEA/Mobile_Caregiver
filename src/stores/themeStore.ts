import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { ThemePreference } from "../theme";

type ThemeState = {
  preference: ThemePreference;
  hydrated: boolean;
  setPreference: (preference: ThemePreference) => void;
  setHydrated: (value: boolean) => void;
  cyclePreference: () => void;
};

const ORDER: ThemePreference[] = ["light", "dark", "system"];

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      preference: "system",
      hydrated: false,
      setPreference: (preference) => set({ preference }),
      setHydrated: (hydrated) => set({ hydrated }),
      cyclePreference: () => {
        const cur = get().preference;
        const next = ORDER[(ORDER.indexOf(cur) + 1) % ORDER.length]!;
        set({ preference: next });
      },
    }),
    {
      name: "acolher-caregiver-theme",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ preference: s.preference }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);
