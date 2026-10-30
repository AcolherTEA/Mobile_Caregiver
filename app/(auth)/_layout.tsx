import { Redirect, Stack } from "expo-router";

import { useAuthStore } from "../../src/stores/authStore";

/**
 * Sempre monta o Stack — evita estado de linking incompleto no Expo Router 58.
 */
export default function AuthLayout() {
  const hydrated = useAuthStore((s) => s.hydrated);
  const session = useAuthStore((s) => s.session);

  return (
    <>
      {hydrated && session ? <Redirect href="/(app)/(tabs)/home" /> : null}
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="login" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="verify-email" />
        <Stack.Screen name="signup" />
        <Stack.Screen name="google-callback" options={{ title: "Google" }} />
      </Stack>
    </>
  );
}
