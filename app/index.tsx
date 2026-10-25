import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";

import { Loading } from "../src/components/ui";
import { useAuthStore } from "../src/stores/authStore";
import { usePatientStore } from "../src/stores/patientStore";

export default function Index() {
  const hydrated = useAuthStore((s) => s.hydrated);
  const session = useAuthStore((s) => s.session);
  const selectedPatientId = usePatientStore((s) => s.selectedPatientId);
  const [patientReady, setPatientReady] = useState(() => usePatientStore.persist.hasHydrated());
  const lastTarget = useRef<string | null>(null);

  useEffect(() => {
    const unsub = usePatientStore.persist.onFinishHydration(() => setPatientReady(true));
    if (usePatientStore.persist.hasHydrated()) setPatientReady(true);
    return unsub;
  }, []);

  useEffect(() => {
    if (!hydrated || !patientReady) return;

    const target = !session
      ? "/(auth)/welcome"
      : !selectedPatientId
        ? "/(app)/children"
        : "/(app)/(tabs)/home";

    if (lastTarget.current === target) return;
    lastTarget.current = target;
    router.replace(target as never);
  }, [hydrated, patientReady, session, selectedPatientId]);

  return <Loading />;
}
