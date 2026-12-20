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
