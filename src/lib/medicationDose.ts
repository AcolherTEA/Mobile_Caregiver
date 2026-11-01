import type { DoseUnit } from "../api/types";
import { fortalezaDateKey } from "./agendaCalendar";

export const DOSE_UNITS: Array<{ code: DoseUnit; label: string }> = [
  { code: "ML", label: "ml" },
  { code: "MG", label: "mg" },
  { code: "G", label: "g" },
  { code: "MCG", label: "mcg" },
  { code: "DROP", label: "gotas" },
  { code: "CAPSULE", label: "cápsulas" },
  { code: "TABLET", label: "comprimidos" },
  { code: "SACHET", label: "sachês" },
  { code: "IU", label: "UI" },
  { code: "PUFF", label: "jatos" },
  { code: "OTHER", label: "outra" },
];

export function unitLabel(code?: DoseUnit | null) {
  if (!code || code === "OTHER") return "";
  return DOSE_UNITS.find((u) => u.code === code)?.label ?? "";
}

/** Doses previstas para FIXED_DAYS + EVERY_N_HOURS. */
export function plannedIntervalDoses(
  durationDays?: number | null,
  intervalHours?: number | null,
): number {
  if (!durationDays || !intervalHours || durationDays < 1 || intervalHours < 1) return 0;
  return Math.ceil((durationDays * 24) / intervalHours);
}

/** Curso contínuo, por ciclos (intervalo) ou “até DD/MM” (calendário Fortaleza). */
export function formatMedicationCourse(med: {
  courseType?: string | null;
  durationDays?: number | null;
  endsAt?: string | null;
  scheduleMode?: string | null;
  intervalHours?: number | null;
}): string {
  if (med.courseType === "FIXED_DAYS") {
    if (
      med.scheduleMode === "EVERY_N_HOURS" &&
      med.durationDays &&
      med.intervalHours
    ) {
      const planned = plannedIntervalDoses(med.durationDays, med.intervalHours);
      return `${med.durationDays} dias · a cada ${med.intervalHours}h (≈ ${planned} doses)`;
    }
    if (med.endsAt) {
      const day = fortalezaDateKey(med.endsAt);
      const [, m, d] = day.split("-");
      const until = d && m ? `${d}/${m}` : day;
      return med.durationDays
        ? `${med.durationDays} dias · até ${until}`
        : `até ${until}`;
    }
    if (med.durationDays) return `${med.durationDays} dias`;
  }
  return "Uso contínuo";
}

export function formatMedicationDose(
  dose?: string | null,
  doseUnit?: DoseUnit | null,
): string {
  const trimmed = dose?.trim() ?? "";
  if (!trimmed) return "";

  const label = unitLabel(doseUnit);
  if (!label) return trimmed;

  const lower = trimmed.toLowerCase();
  if (lower.includes(label.toLowerCase())) return trimmed;

  // Evita "3 mg mg" se dose já veio com outra unidade textual
  const known = DOSE_UNITS.map((u) => u.label).filter(Boolean);
  if (known.some((u) => lower.endsWith(` ${u}`) || lower === u)) return trimmed;

  return `${trimmed} ${label}`;
}

/** Normaliza "0.5 mg" / "0.5" / "0,5 MG" para comparação. */
export function normalizeDoseText(dose?: string | null, doseUnit?: DoseUnit | null): string {
  let text = (dose ?? "").trim().toLowerCase().replace(/,/g, ".").replace(/\s+/g, " ");
  if (!text) return "";
  const labels = [
    ...DOSE_UNITS.map((u) => u.label.toLowerCase()).filter(Boolean),
    ...DOSE_UNITS.map((u) => u.code.toLowerCase()),
  ];
  if (doseUnit) {
    const u = unitLabel(doseUnit).toLowerCase();
    if (u) labels.unshift(u);
    labels.unshift(doseUnit.toLowerCase());
  }
  for (const label of labels) {
    if (!label) continue;
    if (text.endsWith(` ${label}`)) {
      text = text.slice(0, -(label.length + 1)).trim();
      break;
    }
    if (text.endsWith(label) && text.length > label.length) {
      const before = text[text.length - label.length - 1];
      if (before && !/[a-z0-9]/i.test(before)) {
        text = text.slice(0, -label.length).trim();
        break;
      }
    }
  }
  return text;
}

export function dosesEquivalent(
  actual?: string | null,
  prescribed?: string | null,
  doseUnit?: DoseUnit | null,
): boolean {
  const a = normalizeDoseText(actual, doseUnit);
  const p = normalizeDoseText(prescribed, doseUnit);
  return !!a && !!p && a === p;
}

export function parseDose(dose?: string | null, unit?: DoseUnit | null) {
  if (!dose) return { amount: "", unit: unit ?? ("ML" as DoseUnit) };
  const known = DOSE_UNITS.map((u) => u.label).join("|");
  const re = new RegExp(`^(.*?)\\s*(${known})\\s*$`, "i");
  const m = dose.trim().match(re);
  if (m) {
    const found = DOSE_UNITS.find((u) => u.label.toLowerCase() === m[2].toLowerCase());
    return { amount: m[1].trim(), unit: unit ?? found?.code ?? ("OTHER" as DoseUnit) };
  }
  return { amount: dose.trim(), unit: unit ?? ("ML" as DoseUnit) };
}
