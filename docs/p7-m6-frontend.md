# P7 M6 patient clinical content frontend

The treatment plan screen reads only published patient plan snapshots. It renders the approved title, status and items; it does not request staff drafts or notes.

The intake screen obtains the active backend form and consent versions, submits only the allowlisted response fields with explicit consent and a random idempotency key, and reads versioned submission history. Responses are held in screen memory and are not stored in app persistence.

The document screen lists only grants shared with the selected patient. Opening a document first requests a short-lived signed link, then fetches it with the patient bearer token and clinic tenant header. It requires the link to match the configured API origin, accepts only PDF/JPEG/PNG, caps preview downloads at 20 MB and uses Expo FileSystem native preview. A temporary cache file is removed when the preview returns, when the screen loses focus, or when the screen unmounts after a patient or clinic switch. Expired or revoked grants show a recoverable message.

Backend access checks still resolve the active patient or authorized guardian relationship for every read, submission and download. The app never treats a patient or document ID as authorization.

Synthetic API contract tests cover patient-scoped reads, consent/versioned intake submission and bearer-protected download. Device testing needs a development build containing Expo FileSystem; no synthetic shared document is currently available for a full viewer smoke test.
