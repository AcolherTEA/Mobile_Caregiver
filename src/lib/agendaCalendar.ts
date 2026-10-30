/** Calendário / timezone Fortaleza para a Agenda do cuidador. */

export const AGENDA_WORK_START_HOUR = 6;
export const AGENDA_WORK_END_HOUR = 22;
export const AGENDA_PX_PER_HOUR = 56;
export const AGENDA_DEFAULT_CONSULT_MIN = 60;
export const AGENDA_MED_BLOCK_MIN = 15;

export const AGENDA_WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"] as const;

export function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function toDateKey(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseDateKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

/** Grade 6×7 com segunda como primeiro dia. */
export function monthGrid(viewMonth: Date) {
  const first = startOfMonth(viewMonth);
  const startPad = (first.getDay() + 6) % 7;
  const gridStart = addDays(first, -startPad);
  return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
}

export function fortalezaDateKey(iso: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

export function minutesOnDay(iso: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Fortaleza",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

export function formatTimeLabel(mins: number) {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatDayHeading(dateKey: string) {
  const d = parseDateKey(dateKey);
  return d
    .toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    })
    .replace(/^./, (c) => c.toUpperCase());
}
