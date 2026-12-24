import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { Room } from '../server/worker.js';

function fixture() {
  const entries = new Map(), sockets = [];
  const state = { storage: { get: async k => entries.get(k), put: async (k,v) => entries.set(k,v), setAlarm: async () => {}, deleteAll: async () => entries.clear() },
    blockConcurrencyWhile: async fn => fn(), getWebSockets: role => sockets.filter(s => !role || s.meta.role === role) };
  return { room: new Room(state), entries, sockets };
}
const post = (path, data = {}) => new Request('https://room/' + path, { method: 'POST', body: JSON.stringify(data) });
test('room creation, phone ownership and resume token', async () => {
  const { room } = fixture();
  assert.equal((await room.fetch(post('join'))).status, 404);
  const created = await (await room.fetch(post('init'))).json(); assert.ok(created.token);
  assert.equal((await room.fetch(post('init'))).status, 409);
  const phone = await (await room.fetch(post('join'))).json(); assert.notEqual(phone.token, created.token);
  assert.equal((await room.fetch(post('join'))).status, 409);
  assert.equal((await room.fetch(post('join', { token: phone.token }))).status, 200);
  assert.equal((await room.fetch(new Request('https://room/socket?role=host&token=bad'))).status, 403);
});
test('expired rooms cannot be joined', async () => {
  const { room, entries } = fixture();
  entries.set('room', { expires: Date.now() - 1 });
  assert.equal((await room.fetch(post('join'))).status, 404);
  await room.alarm(); assert.equal(entries.size, 0);
});
test('router rejects cross-origin writes and malformed codes', async () => {
  assert.equal((await worker.fetch(new Request('https://site/api/rooms', { method:'POST', headers:{ Origin:'https://other' } }), {})).status, 403);
  assert.equal((await worker.fetch(post('api/rooms/bad/join'), {})).status, 404);
});
test('relay rejects large payloads and routes only to the other role', () => {
  const { room, sockets } = fixture();
  const make = role => ({ meta: { role, window: Date.now(), count: 0 }, messages: [], closed: null,
    deserializeAttachment() { return this.meta; }, serializeAttachment(m) { this.meta = m; },
    send(m) { this.messages.push(JSON.parse(m)); }, close(code) { this.closed = code; } });
  const host = make('host'), phone = make('controller'); sockets.push(host, phone);
  room.webSocketMessage(phone, JSON.stringify({ type: 'event', data: { type: 'swing' } }));
  assert.equal(host.messages.length, 1); assert.equal(phone.messages.length, 0);
  room.webSocketMessage(phone, '{bad'); room.webSocketMessage(phone, JSON.stringify({ type: 'not-allowed' }));
  assert.equal(host.messages.length, 1);
  room.webSocketMessage(phone, 'x'.repeat(10001)); assert.equal(phone.closed, 1009);
});
