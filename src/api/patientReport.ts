import * as LegacyFS from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

import { apiFetchRaw } from "./client";

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Baixa o PDF do backend e abre o compartilhamento nativo. */
export async function downloadAndSharePatientReport(
  patientId: string,
  opts?: { from?: string; to?: string; fileName?: string },
) {
  const q = new URLSearchParams();
  if (opts?.from) q.set("from", opts.from);
  if (opts?.to) q.set("to", opts.to);
  const suffix = q.toString() ? `?${q}` : "";
  const response = await apiFetchRaw(`/api/v1/patients/${patientId}/report.pdf${suffix}`);
  const buffer = await response.arrayBuffer();
  const base64 = arrayBufferToBase64(buffer);

  const dir = LegacyFS.cacheDirectory;
  if (!dir) {
    throw new Error("Armazenamento local indisponível");
  }
  const fileName = opts?.fileName ?? `relatorio-acolher-tea-${patientId.slice(0, 8)}.pdf`;
  const path = `${dir}${fileName}`;
  await LegacyFS.writeAsStringAsync(path, base64, {
    encoding: LegacyFS.EncodingType.Base64,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error("Compartilhamento não disponível neste dispositivo");
  }
  await Sharing.shareAsync(path, {
    mimeType: "application/pdf",
    dialogTitle: "Compartilhar relatório",
    UTI: "com.adobe.pdf",
  });
  return path;
}
