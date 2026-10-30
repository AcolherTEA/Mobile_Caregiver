import { apiFetch } from "./client";
import { appendPageParams, type PageResponse } from "./pagination";

export type CaregiverUpdateType =
  | "CONSULTATION_SCHEDULE_CHANGED"
  | "CONSULTATION_CANCELLED"
  | "CLINICAL_PROFILE_CHANGED"
  | "OUTCOME_MONITORS_CHANGED"
  | string;

export type CaregiverUpdate = {
  id: string;
  patientId: string;
  patientName?: string | null;
  type: CaregiverUpdateType;
  title: string;
  body: string;
  payload?: string | null;
  createdAt: string;
  readAt?: string | null;
  unread: boolean;
};

export type CaregiverUpdateSummary = {
  totalUnread: number;
  /** patientId → unread count (JSON keys are strings). */
  byPatientId: Record<string, number>;
};

export function listCaregiverUpdates(params?: {
  page?: number;
  size?: number;
  patientId?: string;
  unreadOnly?: boolean;
}) {
  const search = new URLSearchParams();
  appendPageParams(search, params?.page, params?.size);
  if (params?.patientId) search.set("patientId", params.patientId);
  if (params?.unreadOnly) search.set("unreadOnly", "true");
  const qs = search.toString();
  return apiFetch<PageResponse<CaregiverUpdate>>(`/api/v1/me/updates${qs ? `?${qs}` : ""}`);
}

export function getCaregiverUpdateSummary() {
  return apiFetch<CaregiverUpdateSummary>("/api/v1/me/updates/summary");
}

export function markCaregiverUpdateRead(updateId: string) {
  return apiFetch<CaregiverUpdate>(`/api/v1/me/updates/${updateId}/read`, {
    method: "POST",
  });
}

export function markCaregiverUpdatesReadBatch(body: {
  ids?: string[];
  patientId?: string;
  all?: boolean;
}) {
  return apiFetch<{ marked: number }>("/api/v1/me/updates/read-batch", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function friendlyUpdateType(type: string) {
  switch (type) {
    case "CONSULTATION_SCHEDULE_CHANGED":
      return "Consulta";
    case "CONSULTATION_CANCELLED":
      return "Consulta cancelada";
    case "CLINICAL_PROFILE_CHANGED":
      return "Perfil clínico";
    case "OUTCOME_MONITORS_CHANGED":
      return "Acompanhamento";
    default:
      return type.replaceAll("_", " ");
  }
}
