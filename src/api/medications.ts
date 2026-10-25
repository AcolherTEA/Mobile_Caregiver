import { apiFetch } from "./client";
import type { Administration, AdministrationStatus, Medication } from "./types";

export function listMedications(patientId: string) {
  return apiFetch<Medication[]>(`/api/v1/patients/${patientId}/medications`);
}

export function createMedication(
  patientId: string,
  body: { name: string; dose?: string; notes?: string; times: string[]; active?: boolean },
) {
  return apiFetch<Medication>(`/api/v1/patients/${patientId}/medications`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateMedication(
  patientId: string,
  medicationId: string,
  body: { name: string; dose?: string; notes?: string; times: string[]; active?: boolean },
) {
  return apiFetch<Medication>(`/api/v1/patients/${patientId}/medications/${medicationId}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function deleteMedication(patientId: string, medicationId: string) {
  return apiFetch<void>(`/api/v1/patients/${patientId}/medications/${medicationId}`, {
    method: "DELETE",
  });
}

export function listAdministrations(patientId: string, from?: string, to?: string) {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const q = params.toString() ? `?${params}` : "";
  return apiFetch<Administration[]>(
    `/api/v1/patients/${patientId}/medications/administrations${q}`,
  );
}

export function createAdministration(
  patientId: string,
  body: {
    medicationId?: string | null;
    plannedTimeId?: string | null;
    plannedAt?: string | null;
    administeredAt: string;
    status: AdministrationStatus;
    actualDose?: string | null;
    actualNotes?: string | null;
    medicationName?: string | null;
    medicationDose?: string | null;
  },
) {
  return apiFetch<Administration>(
    `/api/v1/patients/${patientId}/medications/administrations`,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );
}
