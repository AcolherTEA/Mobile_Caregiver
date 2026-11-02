import type { Administration, Medication } from "../api/types";
import { localDate } from "../local/careData";

export type DayDoseStatus =
  | "given"
  | "different"
  | "skipped"
  | "late"
  | "overdue"
  | "pending";

export type DayDoseSlot = {
  key: string;
  timeId?: string;
  timeLabel: string;
  plannedMinutes: number;
  status: DayDoseStatus;
  admin?: Administration;
};

export function hhmmToMinutes(hhmm: string) {
  const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function nowMinutesFortaleza() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Fortaleza",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

function findAdminForSlot(
  admins: Administration[],
  medId: string,
  timeId?: string,
  timeLabel?: string,
) {
  return admins.find((a) => {
    if (a.medicationId !== medId) return false;
    if (timeId && a.plannedTimeId) return a.plannedTimeId === timeId;
    if (!timeId && timeLabel && a.plannedAt) {
      const planned = new Date(a.plannedAt).toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "America/Fortaleza",
      });
      return planned === timeLabel;
    }
    return !timeId;
  });
}

export function resolveDoseStatus(
  admin: Administration | undefined,
  plannedMinutes: number,
  nowMin: number,
): DayDoseStatus {
  if (admin) {
    if (admin.status === "SKIPPED") return "skipped";
    if (admin.status === "DIFFERENT") return "different";
    if (admin.varianceFlags?.includes("LATE")) return "late";
    return "given";
  }
  if (plannedMinutes < nowMin - 5) return "overdue";
  return "pending";
}

function fortalezaDateKey(iso: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function fortalezaTimeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Fortaleza",
  });
}

/**
 * EVERY_N_HOURS: próxima dose = última administração real + intervalo (campo nextDueAt no backend).
 * A UI lista as doses já dadas hoje + o próximo vencimento (sem marcar a próxima como “dada”
 * só porque houve outra administração no dia).
 */
function buildIntervalSlots(
  med: Medication,
  dayAdmins: Administration[],
  today: string,
  nowMin: number,
): DayDoseSlot[] {
  const slots: DayDoseSlot[] = [];
  const sorted = [...dayAdmins].sort((a, b) =>
    a.administeredAt.localeCompare(b.administeredAt),
  );

  for (const admin of sorted) {
    const timeLabel = fortalezaTimeLabel(admin.administeredAt);
    slots.push({
      key: `admin-${admin.id}`,
      timeLabel,
      plannedMinutes: hhmmToMinutes(timeLabel),
      status: resolveDoseStatus(admin, 0, nowMin),
      admin,
    });
  }

  if (med.active === false) {
    return slots;
  }

  const dueIso = med.nextDueAt ?? null;
  if (dueIso) {
    const dueDate = fortalezaDateKey(dueIso);
    const clock = fortalezaTimeLabel(dueIso);
    const timeLabel =
      dueDate === today
        ? clock
        : `Próx. ${dueDate.slice(8, 10)}/${dueDate.slice(5, 7)} · ${clock}`;
    const dueMs = new Date(dueIso).getTime();
    const overdue = dueMs < Date.now() - 5 * 60 * 1000;
    const plannedMinutes =
      dueDate === today ? hhmmToMinutes(clock) : 24 * 60 + hhmmToMinutes(clock);
    slots.push({
      key: `${med.id}:next`,
      timeLabel,
      plannedMinutes,
      status: overdue ? "overdue" : "pending",
    });
  } else if (slots.length === 0) {
    slots.push({
      key: med.id,
      timeLabel: `A cada ${med.intervalHours ?? "?"}h`,
      plannedMinutes: nowMin,
      status: "pending",
    });
  }

  return slots;
}

function adminBelongsToDay(admin: Administration, dayKey: string) {
  const iso = admin.plannedAt || admin.administeredAt;
  if (!iso) return false;
  return fortalezaDateKey(iso) === dayKey;
}

/** Janela do curso em relação a `dayKey` (yyyy-mm-dd Fortaleza). */
export function courseWindowForDay(
  med: Medication,
  dayKey: string,
): "ok" | "not_started" | "ended" {
  if (med.startsAt) {
    const startDay = fortalezaDateKey(med.startsAt);
    if (startDay && dayKey < startDay) return "not_started";
  }
  // FIXED_DAYS + EVERY_N_HOURS: corte por doses (active/nextDueAt), não por endsAt calendário.
  if (med.scheduleMode === "EVERY_N_HOURS" && med.courseType === "FIXED_DAYS") {
    if (med.active === false) return "ended";
    return "ok";
  }
  const hasFixedEnd =
    med.courseType === "FIXED_DAYS" || (med.endsAt != null && med.endsAt !== "");
  if (hasFixedEnd && med.endsAt) {
    const endDay = fortalezaDateKey(med.endsAt);
    // endsAt é exclusivo (início do dia após o último dia de dose).
    if (endDay && dayKey >= endDay) return "ended";
  }
  return "ok";
}

export function buildDaySlots(
  med: Medication,
  admins: Administration[],
  today: string,
): DayDoseSlot[] {
  if (courseWindowForDay(med, today) !== "ok") {
    return [];
  }
  const nowMin = today === localDate() ? nowMinutesFortaleza() : 24 * 60;
  // Não misturar administrações de outros dias (plannedTimeId se repete no calendário).
  const dayAdmins = admins.filter(
    (a) => a.medicationId === med.id && adminBelongsToDay(a, today),
  );

  if (med.scheduleMode === "EVERY_N_HOURS") {
    return buildIntervalSlots(med, dayAdmins, today, nowMin);
  }

  const schedule = med.schedule?.length
    ? med.schedule
    : (med.times ?? []).map((t, i) => ({ id: `legacy-${i}`, time: t, dueTime: t }));

  if (!schedule.length) {
    const admin = dayAdmins[0];
    return [
      {
        key: med.id,
        timeLabel: "Sem horário fixo",
        plannedMinutes: 12 * 60,
        status: resolveDoseStatus(admin, 12 * 60, nowMin),
        admin,
      },
    ];
  }

  return schedule.map((t) => {
    const hhmm = (t.dueTime ?? t.time ?? "").slice(0, 5) || "—";
    const timeId = t.id.startsWith("legacy-") ? undefined : t.id;
    const plannedMinutes = hhmmToMinutes(hhmm);
    const admin = findAdminForSlot(dayAdmins, med.id, timeId, hhmm);
    return {
      key: `${med.id}:${t.id}`,
      timeId,
      timeLabel: hhmm,
      plannedMinutes,
      status: resolveDoseStatus(admin, plannedMinutes, nowMin),
      admin,
    };
  });
}

export function doseStatusLabel(status: DayDoseStatus) {
  switch (status) {
    case "given":
      return "Administrada";
    case "different":
      return "Dose diferente";
    case "skipped":
      return "Pulada";
    case "late":
      return "Administrada com atraso";
    case "overdue":
      return "Atrasada";
    default:
      return "Falta administrar";
  }
}

/** Próxima dose ainda aberta (pendente ou atrasada), ordenada pelo horário. */
export function nextOpenSlot(slots: DayDoseSlot[]): DayDoseSlot | null {
  const open = slots
    .filter((s) => s.status === "pending" || s.status === "overdue")
    .sort((a, b) => a.plannedMinutes - b.plannedMinutes);
  return open[0] ?? null;
}
