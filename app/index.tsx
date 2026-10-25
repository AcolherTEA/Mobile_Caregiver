import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";

import { Loading } from "../src/components/ui";
import { useAuthStore } from "../src/stores/authStore";
import { usePatientStore } from "../src/stores/patientStore";

export default function Index() {
  const hydrated = useAuthStore((s) => s.hydrated);
  const session = useAuthStore((s) => s.session);
  const selectedPatientId = usePatientStore((s) => s.selectedPatientId);
  const [patientReady, setPatientReady] = useState(() => usePatientStore.persist.hasHydrated());

  useEffect(() => {
    const unsub = usePatientStore.persist.onFinishHydration(() => setPatientReady(true));
    if (usePatientStore.persist.hasHydrated()) setPatientReady(true);
    return unsub;
  }, []);

  useEffect(() => {
    if (!hydrated || !patientReady) return;
    if (!session) {
      router.replace("/(auth)/welcome");
      return;
    }
    if (!selectedPatientId) {
      router.replace("/(app)/(tabs)/children");
      return;
    }
    router.replace("/(app)/(tabs)/home");
  }, [hydrated, patientReady, session, selectedPatientId]);

  if (!hydrated || !patientReady) {
    return <Loading />;
  }

  // Fallback estático caso o replace ainda não tenha ocorrido
  if (!session) return <Redirect href="/(auth)/welcome" />;
  if (!selectedPatientId) return <Redirect href="/(app)/(tabs)/children" />;
  return <Redirect href="/(app)/(tabs)/home" />;
}
