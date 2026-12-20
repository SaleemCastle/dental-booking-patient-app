# P7 M2 patient app coverage

The M2 screens send the signed-in bearer token and selected clinic header to patient self-service routes. The backend resolves the opaque `patient_ref` against the principal, tenant, active link, and verified guardian authority on every request. App navigation parameters do not grant access.

| Screen | Endpoint | App behavior |
| --- | --- | --- |
| Patient profile | `GET/PATCH /api/patient/v1/patients/{patientRef}/profile` | Shows patient name and relationship; edits only street address, town, and city. Backend keeps names and clinical fields read-only. |
| Contact change request | `POST /api/patient/v1/patients/{patientRef}/contact-verification-requests` | Submits email or phone as a new unverified contact and clearly tells the patient clinic verification is still required. |
| Insurance | `GET /api/patient/v1/patients/{patientRef}/insurance` | Shows read-only association, catalog-reference status, dates, and latest available verification outcome. Does not infer payment or guaranteed benefits. |
| Consent | `GET/POST /api/patient/v1/patients/{patientRef}/consents` | Shows consent history and records a new version for optional non-essential email updates. |

The API currently has no patient-facing read endpoint for existing contact addresses or their verified/unverified state. The app therefore does not display or infer that state; it only reports that a submitted contact needs clinic verification. The current consent screen offers the general/non-essential/email preference; other purposes and channels remain visible in history but are not editable here.

## Checks

Run `npx expo lint` and `npx tsc --noEmit` from the repository root. Existing automated tests remain in `tests/`.
