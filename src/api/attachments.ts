import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths, UploadType } from "expo-file-system";
import * as LegacyFS from "expo-file-system/legacy";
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

export type PickedUploadFile = {
  uri: string;
  name: string;
  type: string;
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

function safeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_") || "upload.bin";
}

function ensureUploadDir(): Directory {
  const dir = new Directory(Paths.cache, "uploads");
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

/**
 * Copia o arquivo escolhido para um path nosso em cache.
 * No Expo Go Android, DocumentPicker/.../cache frequentemente “não é legível”.
 * Preferimos content:// (copyToCacheDirectory:false) ou File.pickFileAsync.
 */
async function materializeOwnedFile(
  sourceUri: string,
  fileName: string,
): Promise<File> {
  const dest = new File(ensureUploadDir(), `${Date.now()}-${safeFileName(fileName)}`);
  if (dest.exists) dest.delete();

  const errors: string[] = [];

  try {
    const source = new File(sourceUri);
    await source.copy(dest, { overwrite: true });
    if (dest.exists && dest.size > 0) return dest;
  } catch (err) {
    errors.push(`File.copy: ${err instanceof Error ? err.message : String(err)}`);
  }

  try {
    if (LegacyFS.cacheDirectory) {
      const legacyDest = `${LegacyFS.cacheDirectory}uploads/${Date.now()}-${safeFileName(fileName)}`;
      await LegacyFS.makeDirectoryAsync(`${LegacyFS.cacheDirectory}uploads/`, {
        intermediates: true,
      }).catch(() => undefined);
      await LegacyFS.copyAsync({ from: sourceUri, to: legacyDest });
      const copied = new File(legacyDest);
      if (copied.exists && copied.size > 0) return copied;
    }
  } catch (err) {
    errors.push(`legacy.copy: ${err instanceof Error ? err.message : String(err)}`);
  }

  try {
    const response = await fetch(sourceUri);
    const buffer = await response.arrayBuffer();
    if (!buffer.byteLength) throw new Error("arquivo vazio");
    dest.create({ overwrite: true });
    await dest.write(new Uint8Array(buffer));
    if (dest.exists && dest.size > 0) return dest;
  } catch (err) {
    errors.push(`fetch: ${err instanceof Error ? err.message : String(err)}`);
  }

  try {
    const base64 = await LegacyFS.readAsStringAsync(sourceUri, {
      encoding: LegacyFS.EncodingType.Base64,
    });
    if (!base64) throw new Error("base64 vazio");
    dest.create({ overwrite: true });
    await dest.write(base64, { encoding: "base64" });
    if (dest.exists && dest.size > 0) return dest;
  } catch (err) {
    errors.push(`legacy.read: ${err instanceof Error ? err.message : String(err)}`);
  }

  throw new Error(
    `Não foi possível ler o arquivo escolhido (${errors.slice(0, 2).join(" | ") || "sem detalhes"}).`,
  );
}

/** Seleciona e materializa um arquivo legível para upload nativo. */
export async function pickAttachmentFile(
  mimeTypes?: string[],
): Promise<PickedUploadFile | null> {
  if (Platform.OS === "web") {
    const picked = await DocumentPicker.getDocumentAsync({
      multiple: false,
      type: mimeTypes?.length ? mimeTypes : "*/*",
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets?.[0]) return null;
    const asset = picked.assets[0];
    return {
      uri: asset.uri,
      name: asset.name || "arquivo",
      type: resolveUploadMime(asset.name, asset.mimeType),
    };
  }

  let sourceUri: string | null = null;
  let name = "arquivo";
  let type = "application/octet-stream";

  try {
    const picked = await File.pickFileAsync({
      mimeTypes: mimeTypes?.length ? mimeTypes : undefined,
    });
    if (picked.canceled || !picked.result) return null;
    sourceUri = picked.result.uri;
    name = picked.result.name || name;
    type = resolveUploadMime(name, picked.result.type);
  } catch {
    // Fallback: content:// (copyToCacheDirectory:false). O cache DocumentPicker
    // costuma falhar com "isn't readable" no Expo Go Android.
    const picked = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: false,
      multiple: false,
      type: mimeTypes?.length ? mimeTypes : "*/*",
    });
    if (picked.canceled || !picked.assets?.[0]) return null;
    const asset = picked.assets[0];
    sourceUri = asset.uri;
    name = asset.name || name;
    type = resolveUploadMime(name, asset.mimeType);
  }

  if (!sourceUri) return null;
  const owned = await materializeOwnedFile(sourceUri, name);
  return { uri: owned.uri, name, type };
}

function authHeaders(accessToken?: string): Record<string, string> {
  return {
    "X-Client-Id": CLIENT_ID,
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  };
}

async function uploadWithModernFile(
  url: string,
  fileUri: string,
  contentType: string,
  accessToken?: string,
): Promise<{ status: number; body: string }> {
  const file = new File(fileUri);
  const result = await file.upload(url, {
    httpMethod: "POST",
    uploadType: UploadType.MULTIPART,
    fieldName: "file",
    mimeType: contentType,
    sessionType: "foreground",
    headers: authHeaders(accessToken),
  });
  return { status: result.status, body: result.body };
}

async function uploadWithRnFormData(
  url: string,
  file: { uri: string; name: string; type: string },
  accessToken?: string,
): Promise<{ status: number; body: string }> {
  const form = new FormData();
  // React Native FormData file shape (não é Blob).
  form.append("file", {
    uri: file.uri,
    name: file.name,
    type: file.type,
  } as unknown as Blob);
  const response = await expoFetch(url, {
    method: "POST",
    headers: authHeaders(accessToken),
    body: form,
  });
  return { status: response.status, body: await response.text() };
}

async function uploadWithLegacyFs(
  url: string,
  fileUri: string,
  contentType: string,
  accessToken?: string,
): Promise<{ status: number; body: string }> {
  const result = await LegacyFS.uploadAsync(url, fileUri, {
    httpMethod: "POST",
    uploadType: LegacyFS.FileSystemUploadType.MULTIPART,
    fieldName: "file",
    mimeType: contentType,
    sessionType: LegacyFS.FileSystemSessionType.FOREGROUND,
    headers: authHeaders(accessToken),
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
  const owned = await materializeOwnedFile(file.uri, file.name);
  const local = { uri: owned.uri, name: file.name, type: contentType };
  const url = `${getApiBaseUrl()}/api/v1/patients/${patientId}/attachments${attachmentQuery(entityType, entityId)}`;

  const send = async (accessToken?: string) => {
    const errors: string[] = [];
    try {
      return await uploadWithModernFile(url, local.uri, contentType, accessToken);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
    try {
      return await uploadWithRnFormData(url, local, accessToken);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
    try {
      return await uploadWithLegacyFs(url, local.uri, contentType, accessToken);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
    throw new Error(`Falha no envio do laudo (celular): ${errors[errors.length - 1] || errors[0]}`);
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
