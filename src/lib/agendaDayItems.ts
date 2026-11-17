import type { CareEventOccurrence } from "../api/careEvents";
import type { Consultation } from "../api/consultations";
import type { Medication } from "../api/types";
import { buildDaySlots } from "./medicationDaySlots";
import { formatMedicationDose } from "./medicationDose";
import {
  AGENDA_DEFAULT_CONSULT_MIN,
  AGENDA_MED_BLOCK_MIN,
  formatTimeLabel,
  fortalezaDateKey,
  minutesOnDay,
} from "./agendaCalendar";

export type AgendaItemKind = "consultation" | "medication" | "care_event";

export type AgendaDayItem = {
  key: string;
  kind: AgendaItemKind;
  startMin: number;
  endMin: number;
  title: string;
  subtitle?: string;
};

const AGENDA_CARE_EVENT_MIN = 45;

const EVENT_TYPE_LABEL: Record<string, string> = {
  THERAPY: "Terapia",
  PHYSIO: "Fisioterapia",
  OTHER: "Evento",
};

const OCC_STATUS_LABEL: Record<string, string> = {
  PENDING: "Pendente",
  ATTENDED: "Compareceu",
  MISSED: "Faltou",
  RESCHEDULED: "Remarcado",
};

function isFixedDaySlotLabel(label: string) {
  if (label.startsWith("Próx.")) return false;
  if (label.startsWith("A cada")) return false;
  if (label === "Sem horário fixo") return false;
  return /^\d{1,2}:\d{2}$/.test(label.slice(0, 5));
}

export function countConsultationsByDay(consultations: Consultation[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const c of consultations) {
    if (!c.scheduledAt) continue;
    if (c.status === "CANCELLED") continue;
    const key = fortalezaDateKey(c.scheduledAt);
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

/** Consultas SCHEDULED nos próximos `withinDays` dias (inclui hoje). */
export function countUpcomingScheduled(
  consultations: Consultation[],
  withinDays = 7,
  now = Date.now(),
) {
  const horizon = now + withinDays * 24 * 60 * 60 * 1000;
  return consultations.filter((c) => {
    if (c.status !== "SCHEDULED" || !c.scheduledAt) return false;
    const t = new Date(c.scheduledAt).getTime();
    return t >= now - 60 * 60 * 1000 && t <= horizon;
  }).length;
}

export function buildAgendaDayItems(args: {
  consultations: Consultation[];
  medications: Medication[];
  careEvents?: CareEventOccurrence[];
  dateKey: string;
  showMeds: boolean;
}): AgendaDayItem[] {
  const { consultations, medications, careEvents = [], dateKey, showMeds } = args;
  const items: AgendaDayItem[] = [];

  for (const c of consultations) {
    if (!c.scheduledAt) continue;
    if (c.status === "CANCELLED") continue;
    if (fortalezaDateKey(c.scheduledAt) !== dateKey) continue;

    const startMin = minutesOnDay(c.scheduledAt);
    let endMin = startMin + AGENDA_DEFAULT_CONSULT_MIN;
    if (c.scheduledEndAt) {
      const end = minutesOnDay(c.scheduledEndAt);
      if (end > startMin) endMin = end;
    }

    items.push({
      key: `c-${c.id}`,
      kind: "consultation",
      startMin,
      endMin,
      title: c.title?.trim() || "Consulta médica",
      subtitle: [
        c.physicianName,
        c.careSite?.name,
        `${formatTimeLabel(startMin)}–${formatTimeLabel(endMin)}`,
      ]
        .filter(Boolean)
        .join(" · "),
    });
  }

  if (showMeds) {
    const active = medications.filter((m) => m.active !== false);
    for (const med of active) {
      const slots = buildDaySlots(med, [], dateKey);
      for (const slot of slots) {
        if (slot.plannedMinutes >= 24 * 60) continue;
        if (!isFixedDaySlotLabel(slot.timeLabel)) continue;
        const startMin = slot.plannedMinutes;
        items.push({
          key: `m-${slot.key}`,
          kind: "medication",
          startMin,
          endMin: startMin + AGENDA_MED_BLOCK_MIN,
          title: med.name,
          subtitle: [formatMedicationDose(med.dose, med.doseUnit), formatTimeLabel(startMin)]
            .filter(Boolean)
            .join(" · "),
        });
      }
    }
  }

  for (const o of careEvents) {
    if (fortalezaDateKey(o.effectiveAt) !== dateKey) continue;
    const startMin = minutesOnDay(o.effectiveAt);
    items.push({
      key: `e-${o.eventId}-${o.scheduledAt}`,
      kind: "care_event",
      startMin,
      endMin: startMin + AGENDA_CARE_EVENT_MIN,
      title: o.title,
      subtitle: [
        EVENT_TYPE_LABEL[o.eventType] ?? o.eventType,
        OCC_STATUS_LABEL[o.status] ?? o.status,
        formatTimeLabel(startMin),
      ]
        .filter(Boolean)
        .join(" · "),
    });
  }

  return items.sort((a, b) => a.startMin - b.startMin || a.title.localeCompare(b.title, "pt-BR"));
}
