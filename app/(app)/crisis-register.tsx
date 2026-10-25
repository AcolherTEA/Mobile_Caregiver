import { Redirect } from "expo-router";

/** Registro do desfecho CRISIS (form dinâmico) — distinto do alerta urgente em /crisis. */
export default function CrisisRegisterScreen() {
  return (
    <Redirect
      href={{
        pathname: "/(app)/diary-fill",
        params: { outcomeCode: "CRISIS", adhoc: "1" },
      }}
    />
  );
}
