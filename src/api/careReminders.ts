import { apiFetch } from "./client";

export type CareReminderType = {
  id: string;
  code: string;
  name: string;
  systemBuiltin: boolean;
  ownerUserId?: string | null;
};

export type CareReminder = {
  id: string;
  patientId: string;
  typeId: string;
  typeCode: string;
  typeName: string;
  title: string;
  notes?: string | null;
  dueTime: string;
  active: boolean;
  medicationId?: string | null;
};

export function listCareReminderTypes() {
  return apiFetch<CareReminderType[]>("/api/v1/care-reminder-types");
}

export function createCareReminderType(body: { code: string; name: string }) {
  return apiFetch<CareReminderType>("/api/v1/care-reminder-types", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function listCareReminders(patientId: string) {
  return apiFetch<CareReminder[]>(`/api/v1/patients/${patientId}/care-reminders`);
}

export function createCareReminder(
  patientId: string,
  body: {
    typeId: string;
    title: string;
    notes?: string | null;
    dueTime: string;
    active?: boolean;
    medicationId?: string | null;
  },
) {
  return apiFetch<CareReminder>(`/api/v1/patients/${patientId}/care-reminders`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateCareReminder(
  patientId: string,
  reminderId: string,
  body: {
    typeId: string;
    title: string;
    notes?: string | null;
    dueTime: string;
    active?: boolean;
    medicationId?: string | null;
  },
) {
  return apiFetch<CareReminder>(`/api/v1/patients/${patientId}/care-reminders/${reminderId}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function deleteCareReminder(patientId: string, reminderId: string) {
  return apiFetch<void>(`/api/v1/patients/${patientId}/care-reminders/${reminderId}`, {
    method: "DELETE",
  });
}
