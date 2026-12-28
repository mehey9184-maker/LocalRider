import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { requestRiderPayload, validateRiderOrder, validateRiderOrders } from '../src/services/riderApiContract.ts';

const fixture = (overrides = {}) => ({
  id: 'order-a', shop_id: 'shop-a', rider_id: 'rider-a', delivery_status: 'picked_up',
  delivery_type: 'delivery', ...overrides,
});
const user = { uid: 'firebase-a', getIdToken: async () => 'test-token' };
const other = { uid: 'firebase-b', getIdToken: async () => 'test-token-b' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const request = (getCurrentUser, fetcher, init = {}) => requestRiderPayload(
  { getCurrentUser, fetcher, apiUrl: 'https://example.invalid/api' },
  { path: '/orders/order-a/picked-up', method: 'POST', body: {}, ...init }
);

test('normal request binds bearer, rejects redirects and avoids cookie/cache reuse', async () => {
  const payload = await request(() => user, async (url, init) => {
    assert.equal(url, 'https://example.invalid/api/api/v1/rider/orders/order-a/picked-up');
    assert.equal(init.headers.Authorization, 'Bearer fb-test-token');
    assert.equal(init.redirect, 'error');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.cache, 'no-store');
    assert.equal(init.method, 'POST');
    assert.equal(init.body, '{}');
    return json({ success: true, order: fixture() });
  });
  assert.equal(payload.order.id, 'order-a');
});

test('signout or account replacement during token acquisition prevents network action', async () => {
  let current;
  const old = { uid: 'firebase-a', getIdToken: async () => {
    current = other;
    return 'old-token';
  } };
  current = old;
  let calls = 0;
  await assert.rejects(request(() => current, async () => { calls++; return json({ success:true }); }), { code: 'SESSION_CHANGED' });
  assert.equal(calls, 0);
});

test('late success and late denial after session switch both fail closed', async () => {
  for (const status of [200, 401]) {
    let current = user;
    await assert.rejects(request(() => current, async () => {
      current = other;
      return json({ success: status === 200, order: fixture() }, status);
    }), { code: 'SESSION_CHANGED' });
  }
});

test('switch while parsing JSON and same UID replacement do not expose an old response', async () => {
  let current = user;
  await assert.rejects(request(() => current, async () => ({
    ok:true, status:200, headers:new Headers({ 'content-type':'application/json' }),
    json:async () => {
      current = { ...user };
      return { success: true, order: fixture() };
    },
  })), { code: 'SESSION_CHANGED' });
});

test('unauthenticated session never issues requests; malformed and unsuccessful responses reject', async () => {
  await assert.rejects(request(() => null, () => { throw Error('unexpected'); }), { code:'UNAUTHENTICATED' });
  await assert.rejects(request(() => user, async () => new Response('<html>')), { code:'INVALID_RESPONSE' });
  await assert.rejects(request(() => user, async () => json([])), { code:'INVALID_RESPONSE' });
  await assert.rejects(request(() => user, async () => json({ success:false, code:'DELIVERY_WRITES_DISABLED', error:'disabled' }, 503)), { code:'DELIVERY_WRITES_DISABLED', status:503 });
});

test('network errors are sanitized and not automatically replayed', async () => {
  let calls = 0;
  await assert.rejects(request(() => user, async () => {
    calls++;
    throw Error('token=secret-param');
  }), e => e.code === 'UNAVAILABLE' && !e.message.includes('secret-param'));
  assert.equal(calls, 1);
});

test('command requires matching order, delivery type, rider and exact confirmed transition', () => {
  assert.deepEqual(validateRiderOrder(fixture(), 'order-a', ['picked_up']), fixture());
  for (const candidate of [
    fixture({ id:'order-b' }), fixture({ delivery_status:'delivering' }),
    fixture({ rider_id:null }), fixture({ rider_id:'' }), fixture({ delivery_type:'collection' }), {},
  ]) assert.throws(() => validateRiderOrder(candidate, 'order-a', ['picked_up']), { code:'INVALID_RESPONSE' });
});

test('available and active/history lists enforce scope, unique IDs and assigned ownership shape', () => {
  assert.deepEqual(validateRiderOrders([fixture()], 'active'), [fixture()]);
  const open = fixture({ rider_id:undefined, delivery_status:'finding_rider' });
  assert.deepEqual(validateRiderOrders([open], 'available'), [open]);
  assert.deepEqual(validateRiderOrders([fixture({delivery_status:'delivered'})], 'history'), [fixture({delivery_status:'delivered'})]);
  for (const [rows,scope] of [
    [[fixture(), fixture()], 'active'], [[fixture({delivery_status:'delivered'})], 'active'],
    [[fixture({delivery_status:'finding_rider'})], 'available'], [[fixture()], 'history'], [[null], 'active'], [{}, 'active'],
  ]) assert.throws(() => validateRiderOrders(rows, scope), { code:'INVALID_RESPONSE' });
});

test('both active rider services use the same fenced transport and chat never touches legacy channels or storage', () => {
  for (const path of ['src/services/riderAccessBackend.ts', 'src/services/riderDeliveryBackend.ts']) {
    const source = readFileSync(new URL('../' + path, import.meta.url), 'utf8');
    assert.match(source, /requestRiderPayload/);
    assert.doesNotMatch(source, /await fetch\(/);
  }
  const chat = readFileSync(new URL('../src/components/OrderChatModal.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(chat, /localStorage|sessionStorage|getSupabase|getFreshChannel|\.from\(|\.broadcast\(|setInterval\(/);
  assert.match(chat, /temporarily unavailable/i);
  assert.doesNotMatch(chat, /Secure Direct Link Established|Delivered'|rider-1|cust-1/);
});
