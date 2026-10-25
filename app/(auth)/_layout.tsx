import { Redirect, Stack } from "expo-router";

import { Loading } from "../../src/components/ui";
import { useAuthStore } from "../../src/stores/authStore";

export default function AuthLayout() {
  const hydrated = useAuthStore((s) => s.hydrated);
  const session = useAuthStore((s) => s.session);

  if (!hydrated) return <Loading />;
  // Evita bounce index↔auth que enfileira redirects infinitos no Expo Router 58
  if (session) return <Redirect href="/(app)/(tabs)/home" />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="welcome" />
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="google-callback" options={{ title: "Google" }} />
    </Stack>
  );
}
