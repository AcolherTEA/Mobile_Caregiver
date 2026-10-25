import { apiFetch } from "./client";
import type {
  ClinicalCatalogItem,
  CreatePatientBody,
  PatientResponse,
  UpdatePatientBody,
} from "./types";

export function listPatients() {
  return apiFetch<PatientResponse[]>("/api/v1/patients");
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
