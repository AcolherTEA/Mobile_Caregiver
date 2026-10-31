/** Tipo de vínculo de anexo para laudo/diagnóstico confirmado. */
export const LAUDO_ENTITY_TYPE = "DIAGNOSIS_REPORT";

export const LAUDO_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
] as const;

export type LaudoFile = {
  uri: string;
  name: string;
  type: string;
};

export function isAllowedLaudoMime(mime?: string | null, fileName?: string | null) {
  const n = (mime ?? "").toLowerCase();
  if ((LAUDO_MIME_TYPES as readonly string[]).includes(n) || n === "image/jpg") return true;
  const name = (fileName ?? "").toLowerCase();
  return (
    name.endsWith(".pdf") ||
    name.endsWith(".png") ||
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg")
  );
}

export function laudoMimeLabel(mime?: string | null) {
  if (!mime) return "Arquivo";
  if (mime.includes("pdf")) return "PDF";
  if (mime.includes("png")) return "PNG";
  if (mime.includes("jpeg") || mime.includes("jpg")) return "JPEG";
  return mime;
}

export function attachmentEntityLabel(entityType?: string | null) {
  switch ((entityType ?? "").toUpperCase()) {
    case "DIAGNOSIS_REPORT":
      return "Laudo";
    case "CLINICAL_NOTE":
      return "Nota clínica";
    case "CONSULTATION":
      return "Consulta";
    case "PATIENT_PHOTO":
      return "Foto";
    case "PATIENT":
      return null;
    case "PATIENT_MEDICATION":
      return "Medicamento";
    default:
      return entityType?.trim() || null;
  }
}
