import { apiFetch, getApiBaseUrl } from "./client";
import { useAuthStore } from "../stores/authStore";

export type AttachmentMeta = {
  id: string;
  patientId: string;
  uploadedBy: string;
  contentType: string;
  sizeBytes: number;
  storage: "S3" | "LOCAL";
  originalName: string;
  entityType?: string | null;
  entityId?: string | null;
  createdAt: string;
};

export function listAttachments(patientId: string, entityType?: string, entityId?: string) {
  const params = new URLSearchParams();
  if (entityType) params.set("entityType", entityType);
  if (entityId) params.set("entityId", entityId);
  const q = params.toString() ? `?${params}` : "";
  return apiFetch<AttachmentMeta[]>(`/api/v1/patients/${patientId}/attachments${q}`);
}

export async function uploadAttachment(
  patientId: string,
  file: { uri: string; name: string; type: string },
  entityType?: string,
  entityId?: string,
) {
  const form = new FormData();
  form.append("file", {
    uri: file.uri,
    name: file.name,
    type: file.type,
  } as unknown as Blob);
  if (entityType) form.append("entityType", entityType);
  if (entityId) form.append("entityId", entityId);

  const params = new URLSearchParams();
  if (entityType) params.set("entityType", entityType);
  if (entityId) params.set("entityId", entityId);
  const q = params.toString() ? `?${params}` : "";

  return apiFetch<AttachmentMeta>(`/api/v1/patients/${patientId}/attachments${q}`, {
    method: "POST",
    body: form,
  });
}

export function deleteAttachment(patientId: string, attachmentId: string) {
  return apiFetch<void>(`/api/v1/patients/${patientId}/attachments/${attachmentId}`, {
    method: "DELETE",
  });
}

export function attachmentDownloadUrl(patientId: string, attachmentId: string) {
  const token = useAuthStore.getState().session?.accessToken;
  return `${getApiBaseUrl()}/api/v1/patients/${patientId}/attachments/${attachmentId}/download${
    token ? `?access_token=${encodeURIComponent(token)}` : ""
  }`;
}
