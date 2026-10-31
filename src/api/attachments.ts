import { File } from "expo-file-system";
import * as FileSystem from "expo-file-system/legacy";
import { fetch as expoFetch } from "expo/fetch";
import { Platform } from "react-native";

import { ApiError, apiFetch, apiFetchRaw, getApiBaseUrl } from "./client";
import type { ApiErrorBody } from "./types";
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

const CLIENT_ID = "mobile-caregiver";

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

async function appendFileToFormWeb(
  form: FormData,
  file: { uri: string; name: string; type: string },
) {
  const contentType = resolveUploadMime(file.name, file.type);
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

/** Garante file:// legível — content:// no Android quebra multipart do fetch RN. */
async function ensureFileUri(uri: string, fileName: string): Promise<string> {
  if (uri.startsWith("file://")) return uri;
  if (!FileSystem.cacheDirectory) {
    throw new Error("Armazenamento temporário indisponível neste aparelho.");
  }
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_") || "upload.bin";
  const dest = `${FileSystem.cacheDirectory}upload-${Date.now()}-${safeName}`;
  await FileSystem.copyAsync({ from: uri, to: dest });
  return dest;
}

function attachmentQuery(entityType?: string, entityId?: string) {
  const params = new URLSearchParams();
  if (entityType) params.set("entityType", entityType);
  if (entityId) params.set("entityId", entityId);
  const q = params.toString();
  return q ? `?${q}` : "";
}

async function parseUploadFailure(status: number, body: string): Promise<never> {
  let data: ApiErrorBody = {};
  try {
    data = JSON.parse(body) as ApiErrorBody;
  } catch {
    /* ignore */
  }
  const message = data.detail || data.message || data.error || `Erro ${status}`;
  throw new ApiError(message, status, data);
}

async function parseJsonBody(body: string): Promise<AttachmentMeta> {
  try {
    return JSON.parse(body) as AttachmentMeta;
  } catch {
    throw new Error("Resposta inválida do servidor ao enviar o laudo.");
  }
}

async function refreshAccessTokenSoft() {
  try {
    await apiFetchRaw("/api/v1/me/notification-preferences");
  } catch {
    /* ignore */
  }
}

/** Preferido no Android: File (Blob) + expo/fetch — evita bug do FormData{uri} do RN. */
async function uploadWithExpoFile(
  url: string,
  fileUri: string,
  fileName: string,
  accessToken?: string,
): Promise<{ status: number; body: string }> {
  const expoFile = new File(fileUri);
  const form = new FormData();
  // File estende Blob; o 3º arg define o filename no multipart.
  form.append("file", expoFile as unknown as Blob, fileName);

  const response = await expoFetch(url, {
    method: "POST",
    headers: {
      "X-Client-Id": CLIENT_ID,
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: form,
  });
  const body = await response.text();
  return { status: response.status, body };
}

/** Fallback: upload nativo multipart do FileSystem. */
async function uploadWithFileSystem(
  url: string,
  fileUri: string,
  contentType: string,
  accessToken?: string,
): Promise<{ status: number; body: string }> {
  const result = await FileSystem.uploadAsync(url, fileUri, {
    httpMethod: "POST",
    uploadType: FileSystem.FileSystemUploadType.MULTIPART,
    fieldName: "file",
    mimeType: contentType,
    sessionType: FileSystem.FileSystemSessionType.FOREGROUND,
    headers: {
      "X-Client-Id": CLIENT_ID,
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
  });
  return { status: result.status, body: result.body };
}

async function uploadAttachmentNative(
  patientId: string,
  file: { uri: string; name: string; type: string },
  entityType?: string,
  entityId?: string,
): Promise<AttachmentMeta> {
  const contentType = resolveUploadMime(file.name, file.type);
  const fileUri = await ensureFileUri(file.uri, file.name);
  const url = `${getApiBaseUrl()}/api/v1/patients/${patientId}/attachments${attachmentQuery(entityType, entityId)}`;

  const send = async (accessToken?: string) => {
    try {
      return await uploadWithExpoFile(url, fileUri, file.name, accessToken);
    } catch (first) {
      try {
        return await uploadWithFileSystem(url, fileUri, contentType, accessToken);
      } catch (second) {
        const a = first instanceof Error ? first.message : String(first);
        const b = second instanceof Error ? second.message : String(second);
        throw new Error(`Falha no envio do laudo (celular): ${b || a}`);
      }
    }
  };

  let result = await send(useAuthStore.getState().session?.accessToken);
  if (result.status === 401) {
    await refreshAccessTokenSoft();
    result = await send(useAuthStore.getState().session?.accessToken);
  }
  if (result.status < 200 || result.status >= 300) {
    await parseUploadFailure(result.status, result.body);
  }
  return parseJsonBody(result.body);
}

export async function uploadAttachment(
  patientId: string,
  file: { uri: string; name: string; type: string },
  entityType?: string,
  entityId?: string,
) {
  if (Platform.OS !== "web") {
    return uploadAttachmentNative(patientId, file, entityType, entityId);
  }

  const form = new FormData();
  await appendFileToFormWeb(form, file);
  return apiFetch<AttachmentMeta>(
    `/api/v1/patients/${patientId}/attachments${attachmentQuery(entityType, entityId)}`,
    { method: "POST", body: form },
  );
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
    if (Platform.OS === "web") {
      setTimeout(() => revokeAttachmentUrl(file.objectUrl), 60_000);
    } else {
      revokeAttachmentUrl(file.objectUrl);
    }
  }
}
