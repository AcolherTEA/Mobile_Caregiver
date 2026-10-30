import { Redirect } from "expo-router";

/** Rota legada — o inbox clínico é Atualizações. */
export default function NotificationsRedirect() {
  return <Redirect href="/(app)/updates" />;
}
