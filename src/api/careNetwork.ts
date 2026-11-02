import { apiFetch } from "./client";

export type CareContact = {
  id: string;
  patientId: string;
  name: string;
  role: string;
  phone?: string | null;
  email?: string | null;
  notifyOnCrisis: boolean;
  sortOrder: number;
};

export type SaveCareContactBody = {
  name: string;
  role: string;
  phone?: string | null;
  email?: string | null;
  notifyOnCrisis?: boolean;
  sortOrder?: number;
};

export type CrisisAlert = {
  id: string;
  patientId: string;
  triggeredBy?: string;
  message?: string | null;
  diaryCycleId?: string | null;
  createdAt: string;
  notificationsEnqueued?: number;
  caregiverNotificationsEnqueued?: number;
  contactNotificationsEnqueued?: number;
  contactsAttempted?: number;
};

export function listCareContacts(patientId: string) {
  return apiFetch<CareContact[]>(`/api/v1/patients/${patientId}/care-contacts`);
}

export function createCareContact(patientId: string, body: SaveCareContactBody) {
  return apiFetch<CareContact>(`/api/v1/patients/${patientId}/care-contacts`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateCareContact(patientId: string, contactId: string, body: SaveCareContactBody) {
  return apiFetch<CareContact>(`/api/v1/patients/${patientId}/care-contacts/${contactId}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function deleteCareContact(patientId: string, contactId: string) {
  return apiFetch<void>(`/api/v1/patients/${patientId}/care-contacts/${contactId}`, {
    method: "DELETE",
  });
}

export function createCrisisAlert(
  patientId: string,
  body: {
    message?: string;
    notifyContacts?: boolean;
    diaryCycleId?: string | null;
  } = {},
) {
  return apiFetch<CrisisAlert>(`/api/v1/patients/${patientId}/crisis-alerts`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}
