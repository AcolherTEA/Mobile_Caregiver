import { apiFetch } from "./client";
import { appendPageParams, type PageResponse } from "./pagination";

export type ConsultationStatus = "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export type ConsultationCareSite = {
  id: string;
  organizationId: string;
  organizationName?: string | null;
  name: string;
  addressLine?: string | null;
  city?: string | null;
  state?: string | null;
  phone?: string | null;
};

export type Consultation = {
  id: string;
  patientId: string;
  physicianName?: string | null;
  careSiteId?: string | null;
  careSite?: ConsultationCareSite | null;
  status: ConsultationStatus;
  title?: string | null;
  scheduledAt?: string | null;
  scheduledEndAt?: string | null;
  recommendations?: string | null;
};

export function formatConsultationPlace(
  site: ConsultationCareSite | null | undefined,
): string {
  if (!site) return "";
  return [
    site.organizationName,
    site.name,
    site.addressLine,
    [site.city, site.state].filter(Boolean).join("/"),
  ]
    .filter(Boolean)
    .join(" · ");
}

export function listConsultations(
  patientId: string,
  params?: { page?: number; size?: number },
) {
  const search = new URLSearchParams();
  appendPageParams(search, params?.page, params?.size);
  const qs = search.toString();
  return apiFetch<PageResponse<Consultation>>(
    `/api/v1/patients/${patientId}/consultations${qs ? `?${qs}` : ""}`,
  );
}
