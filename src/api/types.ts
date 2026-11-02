export type AccountType = "CAREGIVER" | "PHYSICIAN";
export type PatientSex = "MALE" | "FEMALE" | "INTERSEX" | "NOT_INFORMED";
export type PatientProfileStatus = "PENDING_CAREGIVER" | "COMPLETE";
export type AutismSupportLevel = "LEVEL_1" | "LEVEL_2" | "LEVEL_3" | "NOT_INFORMED";
export type OutcomeCadence = "DAILY" | "WEEKLY" | "MONTHLY" | "ADHOC";
export type DiaryFillStatus =
  | "EMPTY"
  | "PENDING"
  | "PARTIAL"
  | "COMPLETE"
  | "EVENT"
  | "LATE_EMPTY"
  | "LATE_PARTIAL";
export type OutcomeFieldType = "TEXT" | "BOOLEAN" | "NUMBER" | "LIKERT";
export type AdministrationStatus = "AS_PLANNED" | "DIFFERENT" | "SKIPPED" | "ADHOC";

export type UserSummary = {
  id: string;
  fullName: string;
  email: string;
  accountType: AccountType;
};

export type AuthTokensResponse = {
  accessToken?: string | null;
  refreshToken?: string | null;
  tokenType?: string | null;
  expiresIn?: number | null;
  sessionId?: string | null;
  accountType: AccountType;
  user: UserSummary;
  emailVerificationRequired?: boolean | null;
};

export type MessageResponse = {
  message: string;
};

export type AuthSessionInfo = {
  sessionId: string;
  clientId: string;
  clientLabel: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt: string;
  lastActivityAt: string;
  current: boolean;
};

export type LegalTermVersionResponse = {
  termVersionId: string;
  termCode: string;
  termName: string;
  versionLabel: string;
  contentText?: string;
  contentUrl?: string;
};

export type RequiredTermsResponse = {
  roleCode: string;
  moment: string;
  requiredTerms: LegalTermVersionResponse[];
};

export type ClinicalCatalogCategory =
  | "COMORBIDITY"
  | "DEVELOPMENTAL_FEATURE"
  | "STEREOTYPY";

export type AllergyType =
  | "MEDICATION"
  | "FOOD"
  | "ENVIRONMENTAL"
  | "CONTACT"
  | "INSECT"
  | "OTHER";

export type ClinicalCatalogItem = {
  id: string;
  category: ClinicalCatalogCategory;
  code: string;
  name: string;
  description?: string | null;
};

export type ClinicalProfile = {
  diagnosisConfirmed: boolean;
  diagnosisDate?: string | null;
  autismSupportLevel: AutismSupportLevel;
};

export type ClinicalTrait = {
  id?: string;
  catalogCode?: string | null;
  catalogName?: string | null;
  customLabel?: string | null;
  category?: ClinicalCatalogCategory | null;
  notes?: string | null;
  observedFrom?: string | null;
};

export type Allergy = {
  id?: string;
  allergyType: AllergyType;
  substance: string;
  reactionNotes?: string | null;
  observedFrom?: string | null;
};

export type PatientResponse = {
  id: string;
  code: string;
  fullName: string;
  birthDate: string;
  ageYears?: number;
  municipality: string;
  sex: PatientSex;
  profileStatus: PatientProfileStatus;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelation?: string;
  emergencyContactEmail?: string | null;
  notes?: string;
  clinicalProfile?: ClinicalProfile | null;
  clinicalTraits?: ClinicalTrait[];
  allergies?: Allergy[];
  /** Campos ainda vazios/placeholder — cuidador deve preencher. */
  missingFields?: string[];
  /** Campos já preenchidos (ex. pelo médico) — cuidador não pode alterar. */
  lockedFields?: string[];
};

export type ClinicalProfileBody = {
  diagnosisConfirmed: boolean;
  diagnosisDate?: string | null;
  autismSupportLevel: AutismSupportLevel;
};

export type ClinicalTraitBody = {
  catalogCode?: string | null;
  category?: ClinicalCatalogCategory | null;
  customLabel?: string | null;
  notes?: string | null;
  observedFrom?: string | null;
};

export type AllergyBody = {
  allergyType: AllergyType;
  substance: string;
  reactionNotes?: string | null;
  observedFrom?: string | null;
};

export type CreatePatientBody = {
  fullName: string;
  birthDate: string;
  municipality: string;
  sex: PatientSex;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelation?: string;
  emergencyContactEmail?: string;
  notes?: string;
  clinicalProfile: ClinicalProfileBody;
  clinicalTraits?: ClinicalTraitBody[];
  allergies?: AllergyBody[];
};

export type UpdatePatientBody = {
  fullName: string;
  birthDate: string;
  municipality: string;
  sex: PatientSex;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelation?: string;
  emergencyContactEmail?: string;
  notes?: string;
  clinicalProfile: ClinicalProfileBody;
  clinicalTraits?: ClinicalTraitBody[];
  allergies?: AllergyBody[];
};

export type ContinuitySlot = {
  periodStart: string;
  periodEnd: string;
  fillStatus: DiaryFillStatus;
  late: boolean;
  editable: boolean;
  interrupted: boolean;
  cycleId?: string | null;
};

export type ContinuityResponse = {
  outcomeCode: string;
  outcomeName: string;
  cadence: OutcomeCadence;
  from: string;
  to: string;
  slots: ContinuitySlot[];
};

export type AdhocOutcome = {
  outcomeCode: string;
  outcomeName: string;
  description?: string | null;
  uiColor?: string | null;
  questions: DiaryCard["questions"];
  events: Array<{
    cycleId: string;
    date: string;
    fillStatus: DiaryFillStatus;
    savedAt: string;
    questions: DiaryCard["questions"];
  }>;
};

export type DiaryHistoryItem = {
  cycleId: string;
  outcomeCode: string;
  outcomeName: string;
  uiColor?: string | null;
  cadence: OutcomeCadence;
  periodStart: string;
  periodEnd: string;
  fillStatus: DiaryFillStatus;
  late: boolean;
  savedAt?: string | null;
};

export type DiaryCalendarDay = {
  date: string;
  fillStatus: DiaryFillStatus;
  late: boolean;
  expectedDaily: number;
  completeDaily: number;
  partialDaily: number;
  adhocEvents: number;
};

export type DiaryCalendar = {
  from: string;
  to: string;
  patientSince: string;
  days: DiaryCalendarDay[];
};

export type OutcomeCatalogItem = {
  code: string;
  name: string;
  description?: string;
  uiColor?: string | null;
  mandatory?: boolean;
  defaultCadence: OutcomeCadence;
  defaultWeekday?: number | null;
  defaultDueDay?: number | null;
  defaultDueTime?: string | null;
  questions: Array<{
    code: string;
    prompt: string;
    required: boolean;
    uiExamples?: UiExample[] | null;
    fields: Array<{
      code: string;
      label: string;
      fieldType: OutcomeFieldType;
      required: boolean;
      likertMin?: number | null;
      likertMax?: number | null;
      likertMinLabel?: string | null;
      likertMaxLabel?: string | null;
    }>;
  }>;
};

export type UiExample = {
  label: string;
  icon: string;
};

export type OutcomeMonitor = {
  outcomeCode: string;
  outcomeName?: string;
  cadence: OutcomeCadence;
  weekday?: number | null;
  dueDayOfMonth?: number | null;
  dueTime?: string | null;
  active: boolean;
  mandatory?: boolean;
};

export type DiaryField = {
  code: string;
  label: string;
  fieldType: OutcomeFieldType;
  required: boolean;
  likertMin?: number | null;
  likertMax?: number | null;
  likertMinLabel?: string | null;
  likertMaxLabel?: string | null;
  text?: string | null;
  boolValue?: boolean | null;
  numberValue?: number | null;
};

export type DiaryCard = {
  outcomeCode: string;
  outcomeName: string;
  uiColor?: string | null;
  cadence: OutcomeCadence;
  fillStatus: DiaryFillStatus;
  late: boolean;
  editable: boolean;
  cycleId?: string | null;
  questions: Array<{
    code: string;
    prompt: string;
    required: boolean;
    uiExamples?: UiExample[] | null;
    fields: DiaryField[];
  }>;
};

export type DiaryBoard = {
  date: string;
  items: DiaryCard[];
};

export type MedicationScheduleMode =
  | "FIXED_TIMES"
  | "TIMES_PER_DAY"
  | "EVERY_N_HOURS"
  | "PERIODS_OF_DAY";

export type PeriodOfDay = "MORNING" | "AFTERNOON" | "EVENING" | "NIGHT";

export type DoseUnit =
  | "ML"
  | "MG"
  | "G"
  | "MCG"
  | "DROP"
  | "CAPSULE"
  | "TABLET"
  | "SACHET"
  | "IU"
  | "PUFF"
  | "OTHER";

export type MedicationTime = {
  id: string;
  time?: string;
  dueTime?: string;
  periodOfDay?: PeriodOfDay | null;
};

export type MedicationCourseType = "CONTINUOUS" | "FIXED_DAYS";

export type Medication = {
  id: string;
  name: string;
  dose?: string | null;
  doseUnit?: DoseUnit | null;
  notes?: string | null;
  active: boolean;
  courseType?: MedicationCourseType | null;
  durationDays?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  scheduleMode?: MedicationScheduleMode;
  timesPerDay?: number | null;
  intervalHours?: number | null;
  anchorTime?: string | null;
  nextDueAt?: string | null;
  periods?: PeriodOfDay[];
  times: string[];
  schedule: MedicationTime[];
};

export type Administration = {
  id: string;
  medicationId?: string | null;
  plannedTimeId?: string | null;
  plannedAt?: string | null;
  administeredAt: string;
  status: AdministrationStatus;
  varianceFlags?: string[];
  actualDose?: string | null;
  actualNotes?: string | null;
  medicationName?: string | null;
  medicationDose?: string | null;
};

export type NotificationPreference = {
  emailEnabled: boolean;
  pushEnabled: boolean;
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
};

export type NotificationItem = {
  id: string;
  type: string;
  channel: string;
  status: string;
  createdAt: string;
  /** JSON string from API or already-parsed object. */
  payload?: string | Record<string, unknown> | null;
};

export type ApiErrorBody = {
  message?: string;
  detail?: string;
  error?: string;
  code?: string;
  details?: string[];
  requiredTerms?: LegalTermVersionResponse[];
};
