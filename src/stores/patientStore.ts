import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type PatientState = {
  selectedPatientId: string | null;
  setSelectedPatientId: (id: string | null) => void;
};

export const usePatientStore = create<PatientState>()(
  persist(
    (set) => ({
      selectedPatientId: null,
      setSelectedPatientId: (id) => set({ selectedPatientId: id }),
    }),
    {
      name: "acolher-selected-patient",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
