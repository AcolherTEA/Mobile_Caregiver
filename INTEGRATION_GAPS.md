# Integração cuidador × backend (versão final)

Atualizado após o ciclo de integração completa.

## Fonte de dados

| Área | Fonte |
|------|--------|
| Auth / Google / LGPD | API |
| Pacientes + `missingFields` / `lockedFields` | API |
| Tracking (outcome-monitors) | API |
| Diário board / fill dinâmico (LIKERT/TEXT/BOOLEAN) | API |
| Avulsos CRISIS / INTERCURRENCE | API (ADHOC) |
| Contatos de crise por paciente | API |
| Alerta de crise (e-mail/SMS/push) | API |
| Medicações / administrações | API |
| Lembretes tipados (consulta/terapia/custom por conta) | API |
| Anexos (S3 ou disco local) | API |
| Minha semana (`week-summary`) | API |
| Preferências / push token / inbox | API |
| Guia rápido | Conteúdo estático no app |

## Novos endpoints (V13+)

- `GET/POST/PUT/DELETE /api/v1/patients/{id}/care-contacts`
- `POST /api/v1/patients/{id}/crisis-alerts`
- `GET/POST /api/v1/care-reminder-types`
- `GET/POST/PUT/DELETE /api/v1/patients/{id}/care-reminders`
- `GET/POST/DELETE /api/v1/patients/{id}/attachments` (+ download)
- `GET /api/v1/patients/{id}/week-summary`
- `GET /api/v1/outcomes/{code}`

## Removido do produto (não usar AsyncStorage para domínio)

Registros guiados locais, contatos hardcoded, lembretes locais, FFQ/weekly local, toggle “Administrado” local.
