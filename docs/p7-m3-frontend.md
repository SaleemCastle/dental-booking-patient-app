# P7 M3 appointment app coverage

The app uses the patient bearer session and selected clinic header for all appointment calls. The opaque patient relationship reference and appointment identifier are selectors; the API checks the signed-in patient's active relationship, tenant, appointment ownership, and guardian authority on every call.

| Screen | Endpoint | Behavior |
| --- | --- | --- |
| Appointment list and requests | `GET /api/patient/v1/patients/{patientRef}/appointments` and `GET .../appointment-requests` | Separates upcoming scheduled appointments from past and other statuses. Displays requests independently so pending is never presented as confirmed. |
| Appointment detail | `GET .../appointments/{appointmentId}` | Shows clinic appointment details and Jamaica timezone. Change actions create requests only. |
| Request form | `GET .../practitioners` and `POST .../appointment-requests` | Booking, cancellation, and reschedule requests are explicitly pending clinic review. Server policy and appointment status remain authoritative. |

The current API does not expose a patient-facing availability-slot or scheduling-policy read endpoint. The app therefore accepts a requested Jamaica-local date/time and labels it as a request, not an available slot; backend booking-window and conflict checks decide whether it can be accepted. The app does not create or confirm appointments directly.

## Verification

Run `npx expo lint`, `npx tsc --noEmit`, and `npm test`. Native emulator acceptance also requires a signed-in synthetic patient session with linked clinic data.
