# P7 M4 patient messaging app coverage

All routes require a restored patient bearer session. Thread and message endpoints also include the selected clinic and opaque patient relationship reference; the backend authorizes the current patient or verified guardian against the patient thread for each operation.

| Screen | Endpoint | Behavior |
| --- | --- | --- |
| Conversation list | `GET /api/patient/v1/patients/{patientRef}/conversations` | Shows only server-authorized threads and an empty state when there are none. |
| Conversation detail | `GET .../conversations/{threadId}` and `GET .../conversations/{threadId}/messages` | Loads a patient-scoped thread and message history; redacted messages show a neutral privacy notice. |
| Reply | `POST .../conversations/{threadId}/messages` | Sends only the message body and idempotency key. The clinic controls recipients and archived threads cannot be replied to. |

Push enrollment is deferred. The current backend returns `delivery_enabled: false` and `push_status: opted_in_delivery_deferred`; the app does not request an Expo push token or register a device. Message text stays in the signed-in app and is never placed in an operating-system notification.

## Verification

Run `npx expo lint`, `npx tsc --noEmit`, and `npm test`. Live thread creation and message-send coverage requires an authorized synthetic conversation and staff recipient in the local backend.
