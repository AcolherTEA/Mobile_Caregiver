import AsyncStorage from "@react-native-async-storage/async-storage";

export type CareEntry = {
  id: string;
  type: string;
  detail: string;
  time: string;
  note?: string;
  date?: string;
  patientId?: string;
};

export type Contact = {
  id: string;
  name: string;
  role: string;
  initial: string;
  color: string;
  description: string;
  phone?: string;
  email?: string;
};

export const contacts: Contact[] = [
  { id: "pai", name: "Marcos", role: "Pai", initial: "M", color: "purple", description: "pai · cuidador", phone: "" },
  { id: "mae", name: "Luana", role: "Mãe", initial: "L", color: "purple", description: "mãe · cuidadora" },
  { id: "colegio", name: "Colégio Aurora", role: "Colégio", initial: "CA", color: "amber", description: "coordenação pedagógica" },
  { id: "medica", name: "Dra. Helena Arruda", role: "Médica", initial: "H", color: "teal", description: "psiquiatra infantil" },
  { id: "psicologa", name: "Beatriz Nunes", role: "Psicóloga", initial: "B", color: "teal", description: "psicóloga" },
  { id: "terapeuta", name: "Camila Reis", role: "Terapeuta", initial: "C", color: "teal", description: "fonoaudióloga" },
];

export const trackOptions = [
  { type: "Sono", title: "Sono", hint: "como foi a noite, despertares e pesadelos" },
  { type: "Crise", title: "Crises", hint: "fatores, duração, intensidade e manejo" },
  { type: "Comida", title: "Alimentação", hint: "como comeu, tipos de alimento e frequência" },
  { type: "Terapia", title: "Terapias", hint: "se foi às sessões e como foram" },
  { type: "Outro", title: "Outros acontecimentos", hint: "escola, conquistas e o que mais for importante" },
] as const;

export const typeTone: Record<string, string> = {
  Sono: "teal",
  Crise: "red",
  Humor: "purple",
  Comida: "amber",
  Terapia: "blue",
  Outro: "purple",
  Intercorrência: "amber",
};

export function weekKey(date = new Date()) {
  const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
  const week = Math.ceil(((day.getTime() - Date.UTC(day.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export const localDate = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export function careStats(entries: CareEntry[], today = new Date()) {
  const days = new Set(entries.map((entry) => entry.date ?? localDate(today)));
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + index);
    return days.has(localDate(day));
  });
  let streak = 0;
  for (const day = new Date(today); days.has(localDate(day)); day.setDate(day.getDate() - 1)) streak++;
  return { week, daysThisWeek: week.filter(Boolean).length, streak };
}

export async function readLocal<T>(key: string, fallback: T): Promise<T> {
  try {
    const value = await AsyncStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function saveLocal(key: string, value: unknown) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* preview usable without storage */
  }
}

export function entriesKey(patientId: string) {
  return `acolher-entries:${patientId}`;
}

export function trackedKey(patientId: string) {
  return `acolher-tracked:${patientId}`;
}

export function weeklyKey(patientId: string) {
  return `acolher-weekly:${patientId}`;
}

export function ffqKey(patientId: string) {
  return `acolher-ffq:${patientId}`;
}

export function attachmentsKey(patientId: string) {
  return `acolher-files:${patientId}`;
}

export function medGivenKey(patientId: string) {
  return `acolher-med:${patientId}`;
}

/** Tipos padrão de lembrete (o usuário pode acrescentar outros). */
export const DEFAULT_REMINDER_TYPES = ["Medicação", "Consulta", "Terapia"];

export type LocalReminder = {
  id: string;
  type: string;
  title: string;
  time: string;
  note?: string;
  dose?: string;
  createdAt: string;
};

export function reminderTypesKey(patientId: string) {
  return `acolher-reminder-types:${patientId}`;
}

export function remindersKey(patientId: string) {
  return `acolher-reminders:${patientId}`;
}

export async function loadReminderTypes(patientId: string): Promise<string[]> {
  const custom = await readLocal<string[]>(reminderTypesKey(patientId), []);
  const seen = new Set(DEFAULT_REMINDER_TYPES.map((t) => t.toLowerCase()));
  const extras = custom.filter((t) => {
    const key = t.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return [...DEFAULT_REMINDER_TYPES, ...extras];
}

export async function addCustomReminderType(patientId: string, type: string) {
  const trimmed = type.trim();
  if (!trimmed) return;
  const custom = await readLocal<string[]>(reminderTypesKey(patientId), []);
  const exists =
    DEFAULT_REMINDER_TYPES.some((t) => t.toLowerCase() === trimmed.toLowerCase()) ||
    custom.some((t) => t.toLowerCase() === trimmed.toLowerCase());
  if (exists) return;
  await saveLocal(reminderTypesKey(patientId), [...custom, trimmed]);
}

export async function loadLocalReminders(patientId: string): Promise<LocalReminder[]> {
  return readLocal<LocalReminder[]>(remindersKey(patientId), []);
}

export async function saveLocalReminders(patientId: string, items: LocalReminder[]) {
  await saveLocal(remindersKey(patientId), items);
}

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
  // Médico pode ter preenchido demografia sem placeholders — status ainda PENDING até o cuidador confirmar.
  if (patient.profileStatus === "PENDING_CAREGIVER") return true;
  const blank = (v?: string | null) => {
    if (!v || !v.trim()) return true;
    const t = v.trim().toUpperCase();
    return t === DEMOGRAPHICS_PLACEHOLDER || t === "A DEFINIR" || t === "A_DEFINIR";
  };
  return blank(patient.municipality) || blank(patient.emergencyContactName) || blank(patient.emergencyContactPhone);
}
