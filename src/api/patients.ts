import { apiFetch } from "./client";
import { appendPageParams, type PageResponse } from "./pagination";
import type {
  ClinicalCatalogItem,
  CreatePatientBody,
  PatientResponse,
  UpdatePatientBody,
} from "./types";

export function listPatients(params?: { page?: number; size?: number }) {
  const search = new URLSearchParams();
  appendPageParams(search, params?.page, params?.size);
  const qs = search.toString();
  return apiFetch<PageResponse<PatientResponse>>(`/api/v1/patients${qs ? `?${qs}` : ""}`);
}

export function getPatient(patientId: string) {
  return apiFetch<PatientResponse>(`/api/v1/patients/${patientId}`);
}

export function createPatient(body: CreatePatientBody) {
  return apiFetch<PatientResponse>("/api/v1/patients", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updatePatient(patientId: string, body: UpdatePatientBody) {
  return apiFetch<PatientResponse>(`/api/v1/patients/${patientId}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function listClinicalCatalog() {
  return apiFetch<ClinicalCatalogItem[]>("/api/v1/clinical-catalog");
}

export function acceptCaregiverInvite(token: string) {
  return apiFetch("/api/v1/caregiver-invites/accept", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}
