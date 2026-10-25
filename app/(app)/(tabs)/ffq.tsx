import { Redirect } from "expo-router";

/** Questionário alimentar → desfecho FEEDING dinâmico. */
export default function FfqScreen() {
  return (
    <Redirect
      href={{
        pathname: "/(app)/(tabs)/diary-fill",
        params: { outcomeCode: "FEEDING" },
      }}
    />
  );
}
