import { apiFetch } from "./client";
import type {
  AdhocOutcome,
  ContinuityResponse,
  DiaryBoard,
  DiaryCalendar,
  DiaryHistory,
  OutcomeCatalogItem,
  OutcomeMonitor,
} from "./types";

export function listOutcomeCatalog() {
  return apiFetch<OutcomeCatalogItem[]>("/api/v1/outcomes");
}

export function listMonitors(patientId: string) {
  return apiFetch<OutcomeMonitor[]>(`/api/v1/patients/${patientId}/outcome-monitors`);
}

export function saveMonitors(
  patientId: string,
  monitors: Array<{
    outcomeCode: string;
    cadence: string;
    weekday?: number | null;
    dueDayOfMonth?: number | null;
    dueTime?: string | null;
    active: boolean;
  }>,
) {
  return apiFetch<OutcomeMonitor[]>(`/api/v1/patients/${patientId}/outcome-monitors`, {
    method: "PUT",
    body: JSON.stringify({ monitors }),
  });
}

export function getDiaryBoard(patientId: string, date?: string) {
  const q = date ? `?date=${encodeURIComponent(date)}` : "";
  return apiFetch<DiaryBoard>(`/api/v1/patients/${patientId}/diary${q}`);
}

export function getDiaryHistory(
  patientId: string,
  opts?: { from?: string; to?: string; outcomeCode?: string },
) {
  const params = new URLSearchParams();
  if (opts?.from) params.set("from", opts.from);
  if (opts?.to) params.set("to", opts.to);
  if (opts?.outcomeCode) params.set("outcomeCode", opts.outcomeCode);
  const q = params.toString() ? `?${params}` : "";
  return apiFetch<DiaryHistory>(`/api/v1/patients/${patientId}/diary/history${q}`);
}

export function getDiaryCalendar(patientId: string, from?: string, to?: string) {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const q = params.toString() ? `?${params}` : "";
  return apiFetch<DiaryCalendar>(`/api/v1/patients/${patientId}/diary/calendar${q}`);
}

export function saveDiaryCycle(
  patientId: string,
  body: {
    outcomeCode: string;
    date?: string;
    cycleId?: string | null;
    answers: Array<{
      fieldCode: string;
      text?: string | null;
      boolValue?: boolean | null;
      numberValue?: number | null;
    }>;
  },
) {
  return apiFetch<DiaryBoard>(`/api/v1/patients/${patientId}/diary`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function getContinuity(
  patientId: string,
  outcomeCode: string,
  from?: string,
  to?: string,
) {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const q = params.toString() ? `?${params}` : "";
  return apiFetch<ContinuityResponse>(
    `/api/v1/patients/${patientId}/outcomes/${encodeURIComponent(outcomeCode)}/continuity${q}`,
  );
}

export function listAdhocOutcomes(patientId: string) {
  return apiFetch<AdhocOutcome[]>(`/api/v1/patients/${patientId}/adhoc-outcomes`);
}

export function getOutcomeByCode(code: string) {
  return apiFetch<import("./types").OutcomeCatalogItem>(
    `/api/v1/outcomes/${encodeURIComponent(code)}`,
  );
}

export type WeekSummary = {
  patientId: string;
  weekStart: string;
  weekEnd: string;
  diaryCompletions: number;
  administrations: number;
  crisisAlerts: number;
  intercurrences: number;
};

export function getWeekSummary(patientId: string, weekStart?: string) {
  const q = weekStart ? `?weekStart=${encodeURIComponent(weekStart)}` : "";
  return apiFetch<WeekSummary>(`/api/v1/patients/${patientId}/week-summary${q}`);
}
