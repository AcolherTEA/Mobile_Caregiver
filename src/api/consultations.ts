import { apiFetch } from "./client";

export type ConsultationStatus = "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export type Consultation = {
  id: string;
  patientId: string;
  physicianName?: string | null;
  status: ConsultationStatus;
  title?: string | null;
  scheduledAt?: string | null;
  recommendations?: string | null;
};

export function listConsultations(patientId: string) {
  return apiFetch<Consultation[]>(`/api/v1/patients/${patientId}/consultations`);
}
