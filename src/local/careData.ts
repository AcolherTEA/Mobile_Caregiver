/**
 * Helpers de UI/local ainda usados pelo app (X-009: mock AsyncStorage removido).
 */

export const localDate = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export function initials(name = "") {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
}

/** Placeholder que a API grava quando o médico não preenche demografia. */
export const DEMOGRAPHICS_PLACEHOLDER = "PENDENTE";

export function needsCaregiverDemographics(patient: {
  profileStatus?: string;
  municipality?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  missingFields?: string[] | null;
}): boolean {
  if (patient.missingFields && patient.missingFields.length > 0) return true;
  if (patient.profileStatus === "COMPLETE") return false;
  if (patient.profileStatus === "PENDING_CAREGIVER") return true;
  const blank = (v?: string | null) => {
    if (!v || !v.trim()) return true;
    const t = v.trim().toUpperCase();
    return t === DEMOGRAPHICS_PLACEHOLDER || t === "A DEFINIR" || t === "A_DEFINIR";
  };
  return blank(patient.municipality) || blank(patient.emergencyContactName) || blank(patient.emergencyContactPhone);
}
