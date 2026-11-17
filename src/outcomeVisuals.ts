import type { DiaryFillStatus } from "./api/types";
import {
  softTone as lightSoftTone,
  type SoftToneMap,
  type ThemeColors,
  lightColors,
} from "./theme";

export type FillKind = "complete" | "partial" | "pending" | "late";

export type FillStatusStyle = Record<
  FillKind,
  { bg: string; border: string; fg: string; label: string }
>;

/** Status visual: verde = completo · amarelo = pendente/parcial · vermelho = atraso/erro. */
export function fillStatusStyleFor(c: ThemeColors): FillStatusStyle {
  return {
    complete: {
      bg: c.successSoft,
      border: c.success,
      fg: c.success,
      label: "Completo",
    },
    partial: {
      bg: c.warningSoft,
      border: c.warningBorder,
      fg: c.warning,
      label: "Incompleto",
    },
    pending: {
      bg: c.warningSoft,
      border: c.warningBorder,
      fg: c.warning,
      label: "Pendente",
    },
    late: {
      bg: c.dangerSoft,
      border: c.dangerBorder,
      fg: c.danger,
      label: "Em atraso",
    },
  };
}

/** @deprecated Prefer fillStatusStyleFor(useTheme().colors) */
export const fillStatusStyle: FillStatusStyle = fillStatusStyleFor(lightColors);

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
  BEHAVIORAL: "indigo",
  MEDICATION_OUTCOME: "indigo",
  MEDICATION_ADHOC: "indigo",
  MEDICATION_CHANGE: "purple",
  THERAPY: "blue",
  SCHOOL_SUPPORT: "purple",
  CRISIS: "red",
  INTERCURRENCE: "amber",
};

/** Resolve tom de UI a partir de uiColor da API (com fallback por código). */
export function toneForOutcome(
  uiColor?: string | null,
  outcomeCode?: string,
  toneMap: SoftToneMap = lightSoftTone,
) {
  const key = (uiColor || FALLBACK_BY_CODE[(outcomeCode ?? "").toUpperCase()] || "purple")
    .trim()
    .toLowerCase();
  return toneMap[key] ?? toneMap.purple ?? toneMap.primary;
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

export function friendlyFillStatus(
  status?: DiaryFillStatus | string | null,
  late?: boolean,
  c: ThemeColors = lightColors,
) {
  return fillStatusStyleFor(c)[fillKind(status, late)].label;
}
