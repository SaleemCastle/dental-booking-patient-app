# P7 M5 patient billing frontend

The billing screen reads invoices from `GET /api/patient/v1/patients/{patientRef}/invoices` and verified receipts from `GET /receipts`. Both requests use the selected clinic tenant header and patient bearer token. The backend enforces current patient relationship and verified guardian financial authority.

Invoice amounts, currency, balance, line items and payment status come from the backend. The app does not choose an amount or record a payment. Checkout posts only an idempotency key to the invoice-specific checkout route; the backend computes the amount and returns a short-lived HTTPS provider URL. The app opens that URL using Expo Linking. It refreshes invoices and receipts when the app returns to the foreground and only displays payment as complete when the backend reflects provider-confirmed settlement.

The invoice list exposes `invoice_ref` as a checkout locator. It is not an authorization credential: the backend rechecks tenant, patient ownership, active relationship and guardian financial authority on checkout. The route does not return database patient IDs or accept a client amount.

No real payment was initiated. Emulator data currently has no synthetic invoice or receipt suitable for exercising hosted checkout. Tests cover tenant-scoped billing routes and the amount-free checkout request.
