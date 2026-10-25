/**
 * Endpoints só para desenvolvimento (Auth Lab / curl).
 * Não usar em telas de produto para cuidador/médico.
 *
 * Audit: GET /api/v1/patients/{id}/audit?from=&to=&entityType=
 * Scan:  POST /api/v1/me/notifications/scan
 */
export const DEV_ONLY_ENDPOINTS = {
  audit: (patientId: string) => `/api/v1/patients/${patientId}/audit`,
  notificationScan: "/api/v1/me/notifications/scan",
} as const;
