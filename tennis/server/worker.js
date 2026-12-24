const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const codeOK = code => /^[A-HJ-NP-Z2-9]{6}$/.test(code);
const tokenOK = token => typeof token === 'string' && /^[a-f0-9-]{36}$/.test(token);
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) return json({ error: 'Open this site directly to connect.' }, 403);
    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      for (let i = 0; i < 4; i++) {
        const bytes = crypto.getRandomValues(new Uint8Array(6));
        const code = Array.from(bytes, n => alphabet[n % alphabet.length]).join('');
        const room = env.ROOMS.get(env.ROOMS.idFromName(code));
        const result = await room.fetch(new Request('https://room/init', { method: 'POST' }));
        if (result.ok) return json({ code, ...await result.json() });
      }
      return json({ error: 'Could not create a room. Try again.' }, 503);
    }
    const match = url.pathname.match(/^\/api\/rooms\/([^/]+)\/(join|socket)$/);
    if (!match || !codeOK(match[1])) return json({ error: 'Check the six-character room code.' }, 404);
    if (match[2] === 'join' && request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
    if (match[2] === 'socket' && request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return json({ error: 'Use a WebSocket.' }, 426);
    const room = env.ROOMS.get(env.ROOMS.idFromName(match[1]));
    return room.fetch(new Request('https://room/' + match[2] + url.search, request));
  }
};

export class Room {
  constructor(state) { this.state = state; }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/init') {
      // Serialize creation and controller reservation across concurrent requests.
      return this.state.blockConcurrencyWhile(async () => {
        if (await this.state.storage.get('room')) return json({ error: 'Room exists.' }, 409);
        const room = { host: crypto.randomUUID(), controller: null, expires: Date.now() + 4 * 60 * 60 * 1000 };
        await this.state.storage.put('room', room);
        await this.state.storage.setAlarm(room.expires);
        return json({ token: room.host, expires: room.expires });
      });
    }
    if (url.pathname === '/join') {
      if (Number(request.headers.get('Content-Length') || 0) > 256) return json({ error: 'Request too large.' }, 413);
      const raw = await request.text();
      if (raw.length > 256) return json({ error: 'Request too large.' }, 413);
      let input;
      try { input = JSON.parse(raw); } catch { return json({ error: 'Invalid request.' }, 400); }
      if (!input || typeof input !== 'object' || Array.isArray(input)) return json({ error: 'Invalid request.' }, 400);
      return this.state.blockConcurrencyWhile(async () => {
        const room = await this.state.storage.get('room');
        if (!room || room.expires <= Date.now()) return json({ error: 'Room expired or not found. Create a new room on the TV.' }, 404);
        if (room.controller && input.token !== room.controller) return json({ error: 'A phone already owns this room. Create a new room on the TV to use another phone.' }, 409);
        if (!room.controller) { room.controller = crypto.randomUUID(); await this.state.storage.put('room', room); }
        return json({ token: room.controller, expires: room.expires });
      });
    }
    const room = await this.state.storage.get('room');
    if (!room || room.expires <= Date.now()) return json({ error: 'Room expired.' }, 404);
    const role = url.searchParams.get('role');
    const token = url.searchParams.get('token');
    if (!['host', 'controller'].includes(role) || !tokenOK(token) || room[role] !== token) return json({ error: 'Pair this device again.' }, 403);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    for (const ws of this.state.getWebSockets(role)) ws.close(4000, 'Replaced by a new connection.');
    this.state.acceptWebSocket(server, [role]);
    server.serializeAttachment({ role, window: Date.now(), count: 0 });
    this.broadcastPresence();
    return new Response(null, { status: 101, webSocket: client });
  }
  send(ws, message) { try { ws.send(JSON.stringify(message)); } catch { /* Close event updates presence. */ } }
  broadcastPresence() {
    const active = this.state.getWebSockets().filter(ws => ws.readyState === 1);
    const roles = active.map(ws => ws.deserializeAttachment().role);
    for (const ws of active) this.send(ws, { type: 'presence', host: roles.includes('host'), controller: roles.includes('controller') });
  }
  webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 10000) return ws.close(1009, 'Message too large.');
    const meta = ws.deserializeAttachment();
    if (Date.now() - meta.window >= 1000) { meta.window = Date.now(); meta.count = 0; }
    meta.count++;
    ws.serializeAttachment(meta);
    if (meta.count > 80) return ws.close(1008, 'Too many messages.');
    let data;
    try { data = JSON.parse(raw); } catch { return; }
    if (!data || typeof data !== 'object') return;
    if (data.type === 'keepalive') return this.send(ws, { type: 'alive' });
    if (!['signal', 'event'].includes(data.type)) return;
    const other = meta.role === 'host' ? 'controller' : 'host';
    for (const peer of this.state.getWebSockets(other)) this.send(peer, data);
  }
  webSocketClose(ws, code, reason) { try { ws.close(code, reason); } catch {} this.broadcastPresence(); }
  webSocketError(ws) { try { ws.close(1011, 'Reconnect.'); } catch {} this.broadcastPresence(); }
  async alarm() {
    for (const ws of this.state.getWebSockets()) ws.close(4001, 'Room expired. Create a new room.');
    await this.state.storage.deleteAll();
  }
}
