import { Redirect, Stack } from "expo-router";

import { Loading } from "../../src/components/ui";
import { useAuthStore } from "../../src/stores/authStore";
import { colors } from "../../src/theme";

export default function AppLayout() {
  const hydrated = useAuthStore((s) => s.hydrated);
  const session = useAuthStore((s) => s.session);

  if (!hydrated) return <Loading />;
  if (!session) return <Redirect href="/(auth)/welcome" />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}
