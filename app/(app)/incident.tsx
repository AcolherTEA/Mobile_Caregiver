import { Redirect } from "expo-router";

/** Intercorrência clínica = outcome ADHOC INTERCURRENCE (form dinâmico). */
export default function IncidentScreen() {
  return (
    <Redirect
      href={{
        pathname: "/(app)/diary-fill",
        params: { outcomeCode: "INTERCURRENCE", adhoc: "1" },
      }}
    />
  );
}
