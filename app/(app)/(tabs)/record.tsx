import { Redirect, useLocalSearchParams } from "expo-router";

/** Compat: antigos tiles locais → diary-fill dinâmico. */
const TYPE_TO_CODE: Record<string, string> = {
  Sono: "SLEEP",
  Crise: "CRISIS",
  Comida: "FEEDING",
  Terapia: "THERAPY",
  Outro: "SCHOOL_SUPPORT",
};

export default function RecordRedirect() {
  const { type, outcomeCode, adhoc } = useLocalSearchParams<{
    type?: string;
    outcomeCode?: string;
    adhoc?: string;
  }>();
  const code = outcomeCode || (type ? TYPE_TO_CODE[type] : undefined) || "SLEEP";
  const isAdhoc = adhoc === "1" || code === "CRISIS" || code === "INTERCURRENCE";
  return (
    <Redirect
      href={{
        pathname: "/(app)/(tabs)/diary-fill",
        params: { outcomeCode: code, ...(isAdhoc ? { adhoc: "1" } : {}) },
      }}
    />
  );
}
