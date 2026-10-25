import { apiFetch } from "./client";

export type ReminderPlanItem = {
  id: string;
  kind: string;
  fireAt: string;
  title: string;
  body: string;
  patientId: string;
  patientName?: string | null;
  data?: Record<string, string>;
};

export type ReminderPlan = {
  generatedAt: string;
  horizonDays: number;
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
  items: ReminderPlanItem[];
};

export function getReminderPlan(days = 14) {
  return apiFetch<ReminderPlan>(`/api/v1/me/reminder-plan?days=${days}`);
}
