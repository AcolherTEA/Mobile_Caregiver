import type { DiaryFillStatus } from "./api/types";
import { colors, softTone } from "./theme";

export type FillKind = "complete" | "partial" | "pending" | "late";

/** Status visual unificado: verde / amarelo / vermelho. */
export const fillStatusStyle: Record<
  FillKind,
  { bg: string; border: string; fg: string; label: string }
> = {
  complete: {
    bg: "#E6F7F3",
    border: "#9AD9CB",
    fg: colors.tealDark,
    label: "Completo",
  },
  partial: {
    bg: "#FFF6E5",
    border: "#F0D29A",
    fg: colors.amberDark,
    label: "Incompleto",
  },
  pending: {
    bg: "#FFF0F1",
    border: "#F0B8BC",
    fg: colors.red,
    label: "Pendente",
  },
  late: {
    bg: "#FFF0F1",
    border: "#F0B8BC",
    fg: colors.red,
    label: "Em atraso",
  },
};

export function fillKind(status?: string | null, late?: boolean): FillKind {
  if (status === "COMPLETE") return "complete";
  if (status === "PARTIAL" || status === "LATE_PARTIAL") return "partial";
  if (late || status === "LATE_EMPTY") return "late";
  return "pending";
}

const FALLBACK_BY_CODE: Record<string, string> = {
  SLEEP: "teal",
  FEEDING: "amber",
  GI: "green",
  SOCIAL_COMMUNICATION: "blue",
  MEDICATION_OUTCOME: "indigo",
  MEDICATION_CHANGE: "purple",
  THERAPY: "blue",
  SCHOOL_SUPPORT: "purple",
  CRISIS: "red",
  INTERCURRENCE: "amber",
};

/** Resolve tom de UI a partir de uiColor da API (com fallback por código). */
export function toneForOutcome(uiColor?: string | null, outcomeCode?: string) {
  const key = (uiColor || FALLBACK_BY_CODE[(outcomeCode ?? "").toUpperCase()] || "purple")
    .trim()
    .toLowerCase();
  return softTone[key] ?? softTone.purple;
}

export function cadenceLabel(cadence?: string) {
  switch (cadence) {
    case "DAILY":
      return "Diário";
    case "WEEKLY":
      return "Semanal";
    case "MONTHLY":
      return "Mensal";
    case "ADHOC":
      return "Avulso";
    default:
      return cadence ?? "";
  }
}

export function formatPeriod(start?: string, end?: string) {
  if (!start) return "";
  const fmt = (iso: string) => {
    const [y, m, d] = iso.split("-");
    if (!y || !m || !d) return iso;
    return `${d}/${m}/${y}`;
  };
  if (!end || end === start) return fmt(start);
  return `${fmt(start)} → ${fmt(end)}`;
}

export function friendlyFillStatus(status?: DiaryFillStatus | string | null, late?: boolean) {
  return fillStatusStyle[fillKind(status, late)].label;
}
