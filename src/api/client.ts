export type ApiEnvelope<T> = { success: boolean; statusCode: number; message: string; data: T; meta?: unknown };
export type SessionPayload = { token: string; expiresAt: string };
export type LinkedPatient = {
  patient_ref: string;
  relationship_type: 'self' | 'guardian';
  first_name: string;
  last_name: string;
};

export type PatientProfile = {
  patient_ref: string;
  relationship: 'self' | 'guardian';
  profile: { first_name: string; last_name: string; street_address: string | null; town: string | null; city: string | null };
};
export type InsuranceSummary = {
  insurer_name: string | null;
  provider_information_status: 'unverified_name' | 'catalog_reference';
  coverage_priority: number;
  active: boolean;
  effective_date: string | null;
  expiry_date: string | null;
  verification: { outcome: string; checked_at: string } | null;
};
export type PatientConsent = {
  purpose: 'transactional' | 'clinical' | 'general';
  scope: 'appointments' | 'billing' | 'payment_receipts' | 'follow_up' | 'non_essential';
  channel: 'in_app' | 'email' | 'sms';
  status: 'granted' | 'declined' | 'withdrawn' | 'revoked';
  version: number;
  text_version: string;
  captured_at: string | null;
};
export type PatientAppointment = {
  appointment_id: number;
  starts_at: string;
  ends_at: string;
  duration_minutes: number;
  status: string;
  practitioner: { name: string } | null;
  service: string | null;
};
export type PatientPractitioner = { practitioner_id: number; name: string; specialization: string | null };
export type PatientAppointmentRequest = { request_ref: string; kind: 'booking' | 'cancellation' | 'reschedule'; status: 'pending' | 'approved' | 'declined' | 'cancelled'; requested_at: string | null; created_at: string };
export type PatientConversationThread = {
  thread_id: number;
  subject: string;
  use_case: string;
  status: string;
  staff: { name: string }[];
  created_at: string | null;
  last_activity_at: string | null;
};
export type PatientConversationMessage = {
  message_id: number;
  from: 'clinic' | 'you';
  body: string | null;
  kind: string;
  reason: string | null;
  redacted: boolean;
  created_at: string | null;
};
export type PatientInvoice = {
  invoice_ref: number;
  invoice_number: string;
  amount_due: string;
  amount_paid: string;
  balance: string;
  currency: string;
  status: 'issued' | 'partially_paid' | 'paid';
  issued_at: string | null;
  due_date: string | null;
  items: { description: string; quantity: number; unit_price: string; line_total: string }[];
};
export type PatientReceipt = { receipt_number: string; invoice_number: string | null; amount: string; currency: string; paid_at: string | null };
export type PatientTreatmentPlan = { publication_ref: string; version: number; published_at: string | null; title: string; status: string; items: { treatment: string; tooth_context: string | null; estimated_price: string | null; sequence: number; priority: string; status: string }[] };
export type PatientIntakeForm = { form_version: string; consent_version: string; consent_text: string; fields: { name: string; type: string; required: boolean; max_length?: number; max_items?: number; item_max_length?: number }[] };
export type PatientIntakeSubmission = { submission_ref: string; form_version: string; consent_version: string; consented_at: string | null; submitted_at: string | null; responses: Record<string, unknown> };
export type PatientDocumentGrant = { document_ref: string; file_name: string; mime_type: string; size_bytes: number; expires_at: string };

const API_BASE_URL = process.env.EXPO_PUBLIC_PATIENT_API_URL?.replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); this.name = 'ApiError'; }
}

export async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  if (!API_BASE_URL) throw new Error('Patient API is not configured.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: 'omit',
      signal: init.signal ?? controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
    const body = await response.json().catch(() => null) as ApiEnvelope<T> | null;
    if (!response.ok) {
      const message = response.status === 401 ? 'Your credentials are invalid or your session has expired.' : 'We could not complete that request.';
      throw new ApiError(message, response.status);
    }
    if (!body || body.success !== true || !('data' in body)) throw new ApiError('The server response was invalid.', response.status);
    return body.data;
  } finally { clearTimeout(timeout); }
}

async function requestSession(path: string, init: RequestInit, token?: string): Promise<SessionPayload> {
  const data = await request<{ access_token?: unknown; expires_at?: unknown }>(path, init, token);
  if (typeof data?.access_token !== 'string' || !data.access_token.trim() ||
      typeof data.expires_at !== 'string' || !Number.isFinite(Date.parse(data.expires_at))) {
    throw new Error('The server returned an invalid session.');
  }
  return { token: data.access_token, expiresAt: data.expires_at };
}

export async function signIn(email: string, password: string, deviceName: string) {
  return requestSession('/api/patient/v1/auth/sessions', { method: 'POST', body: JSON.stringify({ email, password, device_name: deviceName }) });
}

export async function claimInvitation(token: string, password: string, confirmation: string) {
  return requestSession('/api/patient/v1/auth/enrollment/claim', {
    method: 'POST', body: JSON.stringify({ token, password, password_confirmation: confirmation, device_name: 'Patient app' }),
  });
}

export async function rotateSession(token: string) {
  return requestSession('/api/patient/v1/auth/sessions/rotate', { method: 'POST', body: '{}' }, token);
}

export async function revokeCurrentSession(token: string) {
  return request<unknown>('/api/patient/v1/auth/sessions/current', { method: 'DELETE' }, token);
}

export async function listClinics(token: string) {
  return request<{ clinics: { id: number; name: string }[] }>('/api/patient/v1/clinics', {}, token);
}

export async function listPatients(token: string, clinicId: number) {
  return request<{ patients: LinkedPatient[] }>('/api/patient/v1/patients', { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function requestRecovery(email: string) {
  return request<unknown>('/api/patient/v1/auth/password-reset', { method: 'POST', body: JSON.stringify({ email }) });
}

function patientPath(patientRef: string, resource: string) {
  return `/api/patient/v1/patients/${encodeURIComponent(patientRef)}/${resource}`;
}

export async function getPatientProfile(token: string, clinicId: number, patientRef: string) {
  return request<{ patient: PatientProfile }>(patientPath(patientRef, 'profile'), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function updatePatientProfile(token: string, clinicId: number, patientRef: string, fields: Partial<Pick<PatientProfile['profile'], 'street_address' | 'town' | 'city'>>) {
  return request<{ patient: PatientProfile }>(patientPath(patientRef, 'profile'), { method: 'PATCH', headers: { 'X-Tenant-Id': String(clinicId) }, body: JSON.stringify(fields) }, token);
}

export async function getInsurance(token: string, clinicId: number, patientRef: string) {
  return request<{ insurance: InsuranceSummary[] }>(patientPath(patientRef, 'insurance'), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function getConsents(token: string, clinicId: number, patientRef: string) {
  return request<{ consents: PatientConsent[] }>(patientPath(patientRef, 'consents'), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function recordConsent(token: string, clinicId: number, patientRef: string, consent: Pick<PatientConsent, 'purpose' | 'scope' | 'channel' | 'status'> & { text_version: string; acknowledged_text: string }) {
  return request<{ consent: PatientConsent }>(patientPath(patientRef, 'consents'), { method: 'POST', headers: { 'X-Tenant-Id': String(clinicId) }, body: JSON.stringify(consent) }, token);
}

export async function requestContactVerification(token: string, clinicId: number, patientRef: string, channel: 'email' | 'sms', address: string) {
  return request<{ contact: { id: number; channel: 'email' | 'sms'; status: 'pending_verification' } }>(patientPath(patientRef, 'contact-verification-requests'), {
    method: 'POST', headers: { 'X-Tenant-Id': String(clinicId) },
    body: JSON.stringify({ channel, address: address.trim(), authorized_events: ['appointment.confirmed', 'appointment.reminder'] }),
  }, token);
}

export async function getPatientAppointments(token: string, clinicId: number, patientRef: string) {
  return request<{ appointments: PatientAppointment[] }>(patientPath(patientRef, 'appointments'), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function getPatientAppointment(token: string, clinicId: number, patientRef: string, appointmentId: number) {
  return request<{ appointment: PatientAppointment }>(patientPath(patientRef, `appointments/${appointmentId}`), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function getPatientAppointmentRequests(token: string, clinicId: number, patientRef: string) {
  return request<{ requests: PatientAppointmentRequest[] }>(patientPath(patientRef, 'appointment-requests'), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function getPatientPractitioners(token: string, clinicId: number, patientRef: string) {
  return request<{ practitioners: PatientPractitioner[] }>(patientPath(patientRef, 'practitioners'), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export type AppointmentRequestInput =
  | { kind: 'booking'; preferred_dentist_id: number; requested_at: string; patient_note?: string }
  | { kind: 'cancellation'; appointment_id: number; patient_note?: string }
  | { kind: 'reschedule'; appointment_id: number; requested_at: string; patient_note?: string };

export async function submitAppointmentRequest(token: string, clinicId: number, patientRef: string, input: AppointmentRequestInput) {
  return request<{ request: { request_ref: string; kind: AppointmentRequestInput['kind']; status: 'pending'; requested_at: string | null } }>(patientPath(patientRef, 'appointment-requests'), {
    method: 'POST', headers: { 'X-Tenant-Id': String(clinicId) }, body: JSON.stringify(input),
  }, token);
}

export async function getPatientThreads(token: string, clinicId: number, patientRef: string) {
  return request<{ threads: PatientConversationThread[] }>(patientPath(patientRef, 'conversations'), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function getPatientThread(token: string, clinicId: number, patientRef: string, threadId: number) {
  return request<{ thread: PatientConversationThread }>(patientPath(patientRef, `conversations/${threadId}`), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function getPatientMessages(token: string, clinicId: number, patientRef: string, threadId: number) {
  return request<{ messages: PatientConversationMessage[] }>(patientPath(patientRef, `conversations/${threadId}/messages`), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function sendPatientMessage(token: string, clinicId: number, patientRef: string, threadId: number, body: string, idempotencyKey: string) {
  return request<{ message: PatientConversationMessage }>(patientPath(patientRef, `conversations/${threadId}/messages`), {
    method: 'POST', headers: { 'X-Tenant-Id': String(clinicId) }, body: JSON.stringify({ body: body.trim(), idempotency_key: idempotencyKey }),
  }, token);
}

export async function getPatientInvoices(token: string, clinicId: number, patientRef: string) {
  return request<{ invoices: PatientInvoice[] }>(patientPath(patientRef, 'invoices'), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function getPatientReceipts(token: string, clinicId: number, patientRef: string) {
  return request<{ receipts: PatientReceipt[] }>(patientPath(patientRef, 'receipts'), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function createPatientCheckout(token: string, clinicId: number, patientRef: string, invoiceId: number, idempotencyKey: string) {
  return request<{ checkout: { checkout_url: string | null; expires_at: string | null; status: string; amount: string; currency: string } }>(patientPath(patientRef, `invoices/${invoiceId}/checkout`), {
    method: 'POST', headers: { 'X-Tenant-Id': String(clinicId) }, body: JSON.stringify({ idempotency_key: idempotencyKey }),
  }, token);
}

export async function getPatientTreatmentPlans(token: string, clinicId: number, patientRef: string) {
  return request<{ treatment_plans: PatientTreatmentPlan[] }>(patientPath(patientRef, 'treatment-plans'), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function getPatientIntakeForm(token: string, clinicId: number, patientRef: string) {
  return request<{ form: PatientIntakeForm }>(patientPath(patientRef, 'intake/form'), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function getPatientIntakeHistory(token: string, clinicId: number, patientRef: string) {
  return request<{ intake_submissions: PatientIntakeSubmission[] }>(patientPath(patientRef, 'intake/submissions'), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function submitPatientIntake(token: string, clinicId: number, patientRef: string, input: { consent_version: string; consent_acknowledged: true; idempotency_key: string; responses: Record<string, unknown> }) {
  return request<{ submission: PatientIntakeSubmission }>(patientPath(patientRef, 'intake/submissions'), { method: 'POST', headers: { 'X-Tenant-Id': String(clinicId) }, body: JSON.stringify(input) }, token);
}

export async function getPatientDocuments(token: string, clinicId: number, patientRef: string) {
  return request<{ documents: PatientDocumentGrant[] }>(patientPath(patientRef, 'documents'), { headers: { 'X-Tenant-Id': String(clinicId) } }, token);
}

export async function downloadPatientDocument(token: string, clinicId: number, patientRef: string, grantRef: string) {
  const linked = await request<{ download: { url: string; expires_at: string } }>(patientPath(patientRef, `documents/${encodeURIComponent(grantRef)}/download-link`), { method: 'POST', headers: { 'X-Tenant-Id': String(clinicId) }, body: '{}' }, token);
  if (!API_BASE_URL) throw new Error('Patient API is not configured.');
  let url: URL;
  try { url = new URL(linked.download.url); } catch { throw new Error('The download link is invalid.'); }
  if (url.origin !== new URL(API_BASE_URL).origin) throw new Error('The download link does not match the configured patient API.');
  const response = await fetch(url.toString(), { headers: { Accept: 'application/pdf, image/*', Authorization: `Bearer ${token}`, 'X-Tenant-Id': String(clinicId) }, credentials: 'omit' });
  if (!response.ok) throw new ApiError('The document link is expired or unavailable.', response.status);
  const mimeType = response.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!['application/pdf', 'image/jpeg', 'image/png'].includes(mimeType)) throw new Error('This document format cannot be opened securely in the app.');
  return { bytes: new Uint8Array(await response.arrayBuffer()), mimeType };
}
