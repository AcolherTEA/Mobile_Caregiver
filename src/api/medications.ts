import { apiFetch } from "./client";
import { appendPageParams, type PageResponse } from "./pagination";
import type {
  Administration,
  AdministrationStatus,
  DoseUnit,
  Medication,
  MedicationScheduleMode,
  PeriodOfDay,
} from "./types";

export type SaveMedicationBody = {
  name: string;
  dose?: string;
  doseUnit?: DoseUnit | null;
  notes?: string;
  active?: boolean;
  courseType?: "CONTINUOUS" | "FIXED_DAYS" | null;
  durationDays?: number | null;
  scheduleMode?: MedicationScheduleMode;
  timesPerDay?: number | null;
  intervalHours?: number | null;
  anchorTime?: string | null;
  periods?: PeriodOfDay[];
  times?: string[];
};

export function listMedications(patientId: string) {
  return apiFetch<Medication[]>(`/api/v1/patients/${patientId}/medications`);
}

export function createMedication(patientId: string, body: SaveMedicationBody) {
  return apiFetch<Medication>(`/api/v1/patients/${patientId}/medications`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateMedication(patientId: string, medicationId: string, body: SaveMedicationBody) {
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

export function listAdministrations(
  patientId: string,
  from?: string,
  to?: string,
  paging?: { page?: number; size?: number },
) {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  appendPageParams(params, paging?.page, paging?.size);
  const q = params.toString() ? `?${params}` : "";
  return apiFetch<PageResponse<Administration>>(
    `/api/v1/patients/${patientId}/medications/administrations${q}`,
  );
}

export type SaveAdministrationBody = {
  medicationId?: string | null;
  plannedTimeId?: string | null;
  plannedAt?: string | null;
  administeredAt: string;
  status: AdministrationStatus;
  varianceFlags?: string[] | null;
  actualDose?: string | null;
  actualNotes?: string | null;
  medicationName?: string | null;
  medicationDose?: string | null;
};

export function createAdministration(patientId: string, body: SaveAdministrationBody) {
  return apiFetch<Administration>(
    `/api/v1/patients/${patientId}/medications/administrations`,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );
}

export function updateAdministration(
  patientId: string,
  administrationId: string,
  body: SaveAdministrationBody,
) {
  return apiFetch<Administration>(
    `/api/v1/patients/${patientId}/medications/administrations/${administrationId}`,
    {
      method: "PUT",
      body: JSON.stringify(body),
    },
  );
}
