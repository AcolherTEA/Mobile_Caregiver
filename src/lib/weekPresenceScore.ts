import type { Administration, DiaryCalendarDay, Medication } from "../api/types";
import { buildDaySlots } from "./medicationDaySlots";

const DONE: ReadonlySet<string> = new Set(["given", "different", "skipped", "late"]);

function isFixedSlotLabel(label: string) {
  if (label.startsWith("Próx.")) return false;
  if (label.startsWith("A cada")) return false;
  if (label === "Sem horário fixo") return false;
  return /^\d{1,2}:\d{2}/.test(label);
}

function addDaysKey(dateKey: string, days: number) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export type WeekPresenceInput = {
  calendarDays: DiaryCalendarDay[];
  medications: Medication[];
  administrations: Administration[];
  weekStart: string;
  today: string;
  /** Minutos desde 00:00 em Fortaleza — só aplica no dia de hoje. */
  nowMin: number;
  /** Há monitores/meds ativos? Se expected=0 e há acompanhamento, score=0; senão 100. */
  hasCareLoad: boolean;
};

export type WeekPresenceResult = {
  expected: number;
  completed: number;
  percent: number;
};

/**
 * Presença Mon→hoje: esperado vs concluído (diário + doses com horário fixo).
 * Dias passados sem preenchimento baixam o % (entram no denominador, não no numerador).
 */
export function computeWeekPresenceScore(input: WeekPresenceInput): WeekPresenceResult {
  const { calendarDays, medications, administrations, weekStart, today, nowMin, hasCareLoad } =
    input;

  let expected = 0;
  let completed = 0;

  for (const day of calendarDays) {
    if (day.date < weekStart || day.date > today) continue;
    expected += day.expectedDaily ?? 0;
    completed += day.completeDaily ?? 0;
  }

  const activeMeds = medications.filter((m) => m.active !== false);
  for (let cursor = weekStart; cursor <= today; cursor = addDaysKey(cursor, 1)) {
    for (const med of activeMeds) {
      const slots = buildDaySlots(med, administrations, cursor);
      for (const slot of slots) {
        if (!isFixedSlotLabel(slot.timeLabel)) continue;
        if (cursor === today && slot.plannedMinutes > nowMin) continue;
        expected += 1;
        if (DONE.has(slot.status)) completed += 1;
      }
    }
  }

  if (expected <= 0) {
    return { expected: 0, completed: 0, percent: hasCareLoad ? 0 : 100 };
  }

  const percent = Math.min(100, Math.round((completed / expected) * 100));
  return { expected, completed, percent };
}
