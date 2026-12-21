import { afterEach, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

process.env.EXPO_PUBLIC_PATIENT_API_URL = 'https://patient-api.example.test';
let api: typeof import('../src/api/client');
before(async () => { api = await import('../src/api/client'); });
const originalFetch = globalThis.fetch;

describe('patient API auth contract', () => {
  afterEach(() => { globalThis.fetch = originalFetch; });

  it('signs in through the patient bearer endpoint without staff CSRF cookies', async () => {
    let url = ''; let init: RequestInit | undefined;
    globalThis.fetch = (async (input, options) => { url=String(input); init=options; return new Response(JSON.stringify({success:true,statusCode:201,message:'ok',data:{access_token:'opaque-token',expires_at:'2030-01-01T00:00:00Z'}}),{status:201}); }) as typeof fetch;
    const result=await api.signIn('person@example.test','synthetic-password','Patient app');
    assert.equal(url,'https://patient-api.example.test/api/patient/v1/auth/sessions');
    assert.equal(result.token,'opaque-token');
    assert.equal(result.expiresAt,'2030-01-01T00:00:00Z');
    assert.equal(init?.credentials,'omit');
    const headers=init?.headers as Record<string,string>;
    assert.equal(headers.Authorization,undefined);
    assert.equal(headers['X-XSRF-TOKEN'],undefined);
  });

  it('rotates a restored session using only patient bearer authentication', async () => {
    let init: RequestInit | undefined;
    globalThis.fetch=(async(_input,options)=>{init=options;return new Response(JSON.stringify({success:true,statusCode:200,message:'ok',data:{access_token:'rotated-token',expires_at:'2030-01-01T00:00:00Z'}}),{status:200});}) as typeof fetch;
    const result=await api.rotateSession('previous-token');
    assert.equal(result.token,'rotated-token');
    assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer previous-token');
  });

  it('normalizes failed auth without exposing backend identity details', async () => {
    globalThis.fetch=(async()=>new Response(JSON.stringify({success:false,statusCode:401,message:'backend detail'}),{status:401})) as typeof fetch;
    await assert.rejects(api.signIn('missing@example.test','synthetic-password','Patient app'),(error:unknown)=>{
      assert.ok(error instanceof api.ApiError); assert.equal(error.message,'Your credentials are invalid or your session has expired.'); return true;
    });
  });

  it('rejects a successful response without a backend access token', async () => {
    globalThis.fetch = async () => new Response(JSON.stringify({
      success: true,
      data: { expires_at: '2030-01-01T00:00:00Z' },
    }), { status: 201 });
    await assert.rejects(
      api.signIn('person@example.test', 'synthetic-password', 'Patient app'),
      /invalid session/,
    );
  });
});

describe('patient self-service contract', () => {
  afterEach(() => { globalThis.fetch = originalFetch; });

  it('scopes profile and coverage requests to the selected clinic and patient relationship', async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    globalThis.fetch = (async (input, init) => {
      calls.push({ url: String(input), init });
      const data = calls.length === 1 ? { patient: { patient_ref: 'ref/encoded', relationship: 'self', profile: { first_name: 'Test', last_name: 'Patient', street_address: null, town: null, city: null } } } : { insurance: [] };
      return new Response(JSON.stringify({ success: true, statusCode: 200, message: 'ok', data }), { status: 200 });
    }) as typeof fetch;

    await api.getPatientProfile('patient-token', 23, 'ref/encoded');
    await api.getInsurance('patient-token', 23, 'ref/encoded');

    assert.equal(calls[0].url, 'https://patient-api.example.test/api/patient/v1/patients/ref%2Fencoded/profile');
    assert.equal(calls[1].url, 'https://patient-api.example.test/api/patient/v1/patients/ref%2Fencoded/insurance');
    for (const call of calls) {
      const headers = call.init?.headers as Record<string, string>;
      assert.equal(headers.Authorization, 'Bearer patient-token');
      assert.equal(headers['X-Tenant-Id'], '23');
      assert.equal(call.init?.credentials, 'omit');
    }
  });

  it('limits profile writes to the allowed fields and records explicit consent text', async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    globalThis.fetch = (async (input, init) => {
      calls.push({ url: String(input), init });
      const data = calls.length === 1 ? { patient: { patient_ref: 'patient-ref', relationship: 'guardian', profile: { first_name: 'Test', last_name: 'Dependent', street_address: '1 Main St', town: 'Town', city: 'City' } } } : { consent: { purpose: 'general', scope: 'non_essential', channel: 'email', status: 'granted', version: 1, text_version: 'patient-preferences-v1', captured_at: '2030-01-01T00:00:00Z' } };
      return new Response(JSON.stringify({ success: true, statusCode: 200, message: 'ok', data }), { status: 200 });
    }) as typeof fetch;

    await api.updatePatientProfile('patient-token', 23, 'patient-ref', { street_address: '1 Main St', town: 'Town', city: 'City' });
    await api.recordConsent('patient-token', 23, 'patient-ref', { purpose: 'general', scope: 'non_essential', channel: 'email', status: 'granted', text_version: 'patient-preferences-v1', acknowledged_text: 'Optional email updates.' });

    assert.equal(calls[0].init?.method, 'PATCH');
    assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { street_address: '1 Main St', town: 'Town', city: 'City' });
    assert.equal(calls[1].init?.method, 'POST');
    assert.equal(JSON.parse(String(calls[1].init?.body)).acknowledged_text, 'Optional email updates.');
  });

  it('requests verification with only the disclosed appointment contact events', async () => {
    let sent: unknown;
    globalThis.fetch = (async (_input, init) => {
      sent = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({ success: true, statusCode: 202, message: 'pending', data: { contact: { id: 7, channel: 'email', status: 'pending_verification' } } }), { status: 202 });
    }) as typeof fetch;
    const result = await api.requestContactVerification('patient-token', 23, 'patient-ref', 'email', 'person@example.test');
    assert.deepEqual(sent, { channel: 'email', address: 'person@example.test', authorized_events: ['appointment.confirmed', 'appointment.reminder'] });
    assert.equal(result.contact.status, 'pending_verification');
  });

  it('submits patient-scoped appointment requests without treating them as confirmed bookings', async () => {
    let sent: unknown; let requestInit: RequestInit | undefined;
    globalThis.fetch = (async (_input, init) => {
      requestInit = init; sent = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({ success: true, statusCode: 202, message: 'pending', data: { request: { request_ref: 'synthetic-request', kind: 'booking', status: 'pending', requested_at: '2030-01-01T17:30:00.000Z' } } }), { status: 202 });
    }) as typeof fetch;
    const result = await api.submitAppointmentRequest('patient-token', 23, 'patient-ref', { kind: 'booking', preferred_dentist_id: 5, requested_at: '2030-01-01T17:30:00.000Z' });
    assert.deepEqual(sent, { kind: 'booking', preferred_dentist_id: 5, requested_at: '2030-01-01T17:30:00.000Z' });
    assert.equal((requestInit?.headers as Record<string,string>)['X-Tenant-Id'], '23');
    assert.equal(result.request.status, 'pending');
  });

  it('reads patient billing under tenant scope and starts checkout without a client-selected amount', async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    globalThis.fetch = (async (input, init) => {
      calls.push({ url: String(input), init });
      const data = calls.length === 1 ? { invoices: [{ invoice_ref: 73, invoice_number: 'INV-73', amount_due: '85.00', amount_paid: '0.00', balance: '85.00', currency: 'USD', status: 'issued', issued_at: null, due_date: null, items: [] }] }
        : calls.length === 2 ? { receipts: [] }
          : { checkout: { checkout_url: 'https://payments.example.test/session', expires_at: '2030-01-01T01:00:00Z', status: 'active', amount: '85.00', currency: 'USD' } };
      return new Response(JSON.stringify({ success: true, statusCode: 200, message: 'ok', data }), { status: 200 });
    }) as typeof fetch;
    const invoiceData = await api.getPatientInvoices('patient-token', 23, 'patient-ref');
    await api.getPatientReceipts('patient-token', 23, 'patient-ref');
    const checkout = await api.createPatientCheckout('patient-token', 23, 'patient-ref', invoiceData.invoices[0].invoice_ref, 'checkout-73-1');
    assert.equal(calls[0].url, 'https://patient-api.example.test/api/patient/v1/patients/patient-ref/invoices');
    assert.equal(calls[1].url, 'https://patient-api.example.test/api/patient/v1/patients/patient-ref/receipts');
    assert.equal(calls[2].url, 'https://patient-api.example.test/api/patient/v1/patients/patient-ref/invoices/73/checkout');
    assert.deepEqual(JSON.parse(String(calls[2].init?.body)), { idempotency_key: 'checkout-73-1' });
    assert.equal((calls[2].init?.headers as Record<string,string>)['X-Tenant-Id'], '23');
    assert.equal(checkout.checkout.status, 'active');
  });
});

describe('patient clinical content contract', () => {
  afterEach(() => { globalThis.fetch = originalFetch; });
  it('uses patient scoped APIs and sends versioned consent with intake responses only', async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    globalThis.fetch = (async (input, init) => {
      calls.push({ url: String(input), init });
      const data = calls.length === 1 ? { treatment_plans: [] } : calls.length === 2 ? { form: { form_version: 'patient-intake-v1', consent_version: 'patient-intake-consent-v1', consent_text: 'Consent text', fields: [] } } : calls.length === 3 ? { intake_submissions: [] } : { submission: { submission_ref: 'synthetic-submission', form_version: 'patient-intake-v1', consent_version: 'patient-intake-consent-v1', consented_at: null, submitted_at: null, responses: { allergies: ['synthetic'] } } };
      return new Response(JSON.stringify({ success: true, statusCode: 200, message: 'ok', data }), { status: 200 });
    }) as typeof fetch;
    await api.getPatientTreatmentPlans('patient-token', 23, 'patient-ref');
    await api.getPatientIntakeForm('patient-token', 23, 'patient-ref');
    await api.getPatientIntakeHistory('patient-token', 23, 'patient-ref');
    await api.submitPatientIntake('patient-token', 23, 'patient-ref', { consent_version: 'patient-intake-consent-v1', consent_acknowledged: true, idempotency_key: 'intake-1', responses: { allergies: ['synthetic'] } });
    assert.match(calls[0].url, /patient-ref\/treatment-plans$/);
    assert.match(calls[1].url, /patient-ref\/intake\/form$/);
    assert.match(calls[2].url, /patient-ref\/intake\/submissions$/);
    assert.equal(calls[3].init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(calls[3].init?.body)), { consent_version: 'patient-intake-consent-v1', consent_acknowledged: true, idempotency_key: 'intake-1', responses: { allergies: ['synthetic'] } });
    for (const call of calls) assert.equal((call.init?.headers as Record<string,string>)['X-Tenant-Id'], '23');
  });

  it('downloads only short lived same-origin documents with patient bearer and clinic scope', async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    globalThis.fetch = (async (input, init) => {
      calls.push({ url: String(input), init });
      if (calls.length === 1) return new Response(JSON.stringify({ success: true, statusCode: 200, message: 'ok', data: { download: { url: 'https://patient-api.example.test/signed/file?signature=synthetic', expires_at: '2030-01-01T00:00:00Z' } } }), { status: 200 });
      return new Response(new Uint8Array([37, 80, 68, 70]), { status: 200, headers: { 'Content-Type': 'application/pdf' } });
    }) as typeof fetch;
    const downloaded = await api.downloadPatientDocument('patient-token', 23, 'patient-ref', 'grant-ref');
    assert.equal(calls[0].url, 'https://patient-api.example.test/api/patient/v1/patients/patient-ref/documents/grant-ref/download-link');
    assert.match(calls[1].url, /\/signed\/file\?signature=synthetic$/);
    assert.equal((calls[1].init?.headers as Record<string,string>).Authorization, 'Bearer patient-token');
    assert.equal((calls[1].init?.headers as Record<string,string>)['X-Tenant-Id'], '23');
    assert.equal(downloaded.mimeType, 'application/pdf');
    assert.deepEqual([...downloaded.bytes], [37, 80, 68, 70]);
  });

  it('does not forward patient credentials to a document URL on another origin', async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response(JSON.stringify({ success: true, statusCode: 200, message: 'ok', data: { download: { url: 'https://untrusted.example.test/file?signature=synthetic', expires_at: '2030-01-01T00:00:00Z' } } }), { status: 200 });
    }) as typeof fetch;
    await assert.rejects(api.downloadPatientDocument('patient-token', 23, 'patient-ref', 'grant-ref'), /does not match/);
    assert.equal(calls, 1);
  });
});

describe('Jamaica appointment timezone', () => {
  it('converts the requested Jamaica wall time to the matching UTC instant', async () => {
    const time = await import('../src/utils/jamaicaTime');
    assert.equal(time.toJamaicaIso('2030-01-01', '12:30'), '2030-01-01T17:30:00.000Z');
    assert.match(time.formatJamaicaDateTime('2030-01-01T17:30:00.000Z'), /12:30/);
  });

  it('rejects malformed local date or time values', async () => {
    const time = await import('../src/utils/jamaicaTime');
    assert.throws(() => time.toJamaicaIso('2030-02-30', '10:00'), /valid date and time/);
    assert.throws(() => time.toJamaicaIso('2030-02-01', '25:00'), /valid date and time/);
  });
});

describe('patient conversation contract', () => {
  afterEach(() => { globalThis.fetch = originalFetch; });

  it('uses patient-scoped thread and message read routes', async () => {
    const urls: string[] = [];
    globalThis.fetch = (async (input) => {
      urls.push(String(input));
      const data = urls.length === 1 ? { threads: [] } : { messages: [] };
      return new Response(JSON.stringify({ success: true, statusCode: 200, message: 'ok', data }), { status: 200 });
    }) as typeof fetch;
    await api.getPatientThreads('patient-token', 23, 'patient-ref');
    await api.getPatientMessages('patient-token', 23, 'patient-ref', 7);
    assert.equal(urls[0], 'https://patient-api.example.test/api/patient/v1/patients/patient-ref/conversations');
    assert.equal(urls[1], 'https://patient-api.example.test/api/patient/v1/patients/patient-ref/conversations/7/messages');
  });

  it('sends only a message body and idempotency key to the authorized thread', async () => {
    let sent: unknown; let requestInit: RequestInit | undefined; let url = '';
    globalThis.fetch = (async (input, init) => {
      url = String(input); requestInit = init; sent = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({ success: true, statusCode: 201, message: 'sent', data: { message: { message_id: 8, from: 'you', body: 'Hello clinic', kind: 'message', reason: null, redacted: false, created_at: '2030-01-01T17:30:00Z' } } }), { status: 201 });
    }) as typeof fetch;
    const result = await api.sendPatientMessage('patient-token', 23, 'patient-ref', 7, ' Hello clinic ', 'patient-app-test-1');
    assert.equal(url, 'https://patient-api.example.test/api/patient/v1/patients/patient-ref/conversations/7/messages');
    assert.deepEqual(sent, { body: 'Hello clinic', idempotency_key: 'patient-app-test-1' });
    assert.equal((requestInit?.headers as Record<string,string>).Authorization, 'Bearer patient-token');
    assert.equal((requestInit?.headers as Record<string,string>)['X-Tenant-Id'], '23');
    assert.equal(result.message.from, 'you');
  });
});
