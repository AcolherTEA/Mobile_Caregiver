import { apiFetch } from "./client";
import { appendPageParams, type PageResponse } from "./pagination";
import type { NotificationItem, NotificationPreference } from "./types";

export function getNotificationPreferences() {
  return apiFetch<NotificationPreference>("/api/v1/me/notification-preferences");
}

export function updateNotificationPreferences(body: {
  emailEnabled?: boolean;
  pushEnabled?: boolean;
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
}) {
  return apiFetch<NotificationPreference>("/api/v1/me/notification-preferences", {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function listNotifications(params?: { page?: number; size?: number }) {
  const search = new URLSearchParams();
  appendPageParams(search, params?.page, params?.size);
  const qs = search.toString();
  return apiFetch<PageResponse<NotificationItem>>(
    `/api/v1/me/notifications${qs ? `?${qs}` : ""}`,
  );
}

export function registerPushToken(expoPushToken: string, platform: string) {
  return apiFetch("/api/v1/me/push-tokens", {
    method: "POST",
    body: JSON.stringify({ expoPushToken, platform }),
  });
}
