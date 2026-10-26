import { Platform } from "react-native";

import { apiFetch, apiFetchRaw } from "./client";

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

function mimeFromName(name: string): string | null {
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  return null;
}

export function resolveUploadMime(name: string, mime?: string | null) {
  const raw = (mime ?? "").toLowerCase().trim();
  if (raw && raw !== "application/octet-stream") return raw;
  return mimeFromName(name) ?? "application/octet-stream";
}

export function listAttachments(patientId: string, entityType?: string, entityId?: string) {
  const params = new URLSearchParams();
  if (entityType) params.set("entityType", entityType);
  if (entityId) params.set("entityId", entityId);
  const q = params.toString() ? `?${params}` : "";
  return apiFetch<AttachmentMeta[]>(`/api/v1/patients/${patientId}/attachments${q}`);
}

async function appendFileToForm(
  form: FormData,
  file: { uri: string; name: string; type: string },
) {
  const contentType = resolveUploadMime(file.name, file.type);

  if (Platform.OS === "web") {
    const response = await fetch(file.uri);
    if (!response.ok) {
      throw new Error("Não foi possível ler o arquivo selecionado.");
    }
    const blob = await response.blob();
    const typedBlob =
      blob.type && blob.type !== "application/octet-stream"
        ? blob
        : new Blob([blob], { type: contentType });
    form.append("file", typedBlob, file.name);
    return contentType;
  }

  form.append("file", {
    uri: file.uri,
    name: file.name,
    type: contentType,
  } as unknown as Blob);
  return contentType;
}

export async function uploadAttachment(
  patientId: string,
  file: { uri: string; name: string; type: string },
  entityType?: string,
  entityId?: string,
) {
  const form = new FormData();
  await appendFileToForm(form, file);
  // Só na query string — se for no form + query, o Spring junta em "A,A" e o filtro de laudo falha.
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

export type AttachmentBlob = {
  blob: Blob;
  contentType: string;
  fileName: string;
  objectUrl: string;
};

/** Baixa o anexo com Authorization (query token não é aceito pelo backend). */
export async function fetchAttachmentBlob(
  patientId: string,
  attachmentId: string,
  fileName?: string,
): Promise<AttachmentBlob> {
  const response = await apiFetchRaw(
    `/api/v1/patients/${patientId}/attachments/${attachmentId}/download`,
  );
  const blob = await response.blob();
  const contentType =
    response.headers.get("Content-Type") || blob.type || "application/octet-stream";
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = /filename="?([^"]+)"?/i.exec(disposition);
  const resolvedName = fileName || match?.[1] || "anexo";
  const objectUrl = URL.createObjectURL(blob);
  return { blob, contentType, fileName: resolvedName, objectUrl };
}

export function revokeAttachmentUrl(url: string | null | undefined) {
  if (url?.startsWith("blob:")) {
    URL.revokeObjectURL(url);
  }
}

export async function downloadAttachmentFile(
  patientId: string,
  attachmentId: string,
  fileName: string,
) {
  const file = await fetchAttachmentBlob(patientId, attachmentId, fileName);
  try {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const anchor = document.createElement("a");
      anchor.href = file.objectUrl;
      anchor.download = file.fileName;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      return;
    }
    const { Linking } = await import("react-native");
    await Linking.openURL(file.objectUrl);
  } finally {
    // Mantém o blob URL um pouco no web para o download iniciar.
    if (Platform.OS === "web") {
      setTimeout(() => revokeAttachmentUrl(file.objectUrl), 60_000);
    } else {
      revokeAttachmentUrl(file.objectUrl);
    }
  }
}
