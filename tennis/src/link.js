export class Link {
  constructor({ code, token, expires, role, onEvent, onStatus, onEnd }) {
    Object.assign(this, { code, token, expires, role, onEvent, onStatus, onEnd });
    this.peerPresent = false; this.stopped = false; this.forceRelay = false; this.attempt = 0;
    this.lastAlive = Date.now(); this.lastPeer = 0;
    this.timer = setInterval(() => this.tick(), 2000);
    this.connect();
  }
  status() {
    this.onStatus({ socket: this.ws?.readyState === 1, peer: this.peerPresent,
      route: !this.forceRelay && this.channel?.readyState === 'open' ? 'WebRTC' : 'WebSocket' });
  }
  connect() {
    if (this.stopped) return;
    clearTimeout(this.retry);
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(proto + '//' + location.host + '/api/rooms/' + this.code + '/socket?role=' + this.role + '&token=' + encodeURIComponent(this.token));
    this.ws = ws;
    ws.onopen = () => { if (this.ws !== ws) return; this.attempt = 0; this.lastAlive = Date.now(); this.status(); };
    ws.onmessage = e => {
      if (this.ws !== ws) return;
      this.lastAlive = Date.now();
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === 'presence') {
        this.peerPresent = !!m[this.role === 'host' ? 'controller' : 'host'];
        this.closeRTC(); this.status();
        if (this.peerPresent && this.role === 'host') this.offer();
      }
      if (m.type === 'signal') this.signal(m.data).catch(() => this.closeRTC());
      if (m.type === 'event') this.receive(m.data, 'WebSocket');
    };
    ws.onclose = e => {
      if (this.ws !== ws) return;
      this.closeRTC(); this.peerPresent = false; this.status();
      if (e.code === 4001 || e.code === 4000) { this.stop(); this.onEnd(e.reason); return; }
      if (!this.stopped) this.retry = setTimeout(() => this.connect(), Math.min(8000, 500 * 2 ** Math.min(this.attempt++, 4)));
    };
    ws.onerror = () => { /* onclose handles retry. */ };
  }
  relay(type, data) {
    if (this.ws?.readyState !== 1) return false;
    this.ws.send(JSON.stringify({ type, data })); return true;
  }
  send(data) {
    if (!this.peerPresent) return false;
    if (!this.forceRelay && this.channel?.readyState === 'open') {
      try { this.channel.send(JSON.stringify(data)); return true; } catch { this.closeRTC(); }
    }
    return this.relay('event', data);
  }
  receive(data, route) {
    if (!data || typeof data !== 'object') return;
    this.lastPeer = Date.now(); this.onEvent(data, route);
  }
  closeRTC() {
    if (this.pc) { this.pc.onconnectionstatechange = null; this.pc.close(); }
    this.pc = null; this.channel = null; this.pendingICE = []; this.rtcId = null;
    this.status();
  }
  setChannel(ch) {
    this.channel = ch;
    ch.onopen = () => this.status();
    ch.onclose = () => this.status();
    ch.onmessage = e => { if (typeof e.data !== 'string' || e.data.length > 10000) return; try { this.receive(JSON.parse(e.data), 'WebRTC'); } catch {} };
  }
  createRTC(id) {
    if (!window.RTCPeerConnection) return null;
    this.closeRTC(); this.rtcId = id;
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] });
    this.pc = pc; this.lastOffer = Date.now();
    pc.onicecandidate = e => { if (e.candidate) this.relay('signal', { id, candidate: e.candidate.toJSON() }); };
    pc.ondatachannel = e => this.setChannel(e.channel);
    pc.onconnectionstatechange = () => {
      if (pc !== this.pc) return;
      if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) this.closeRTC();
      this.status();
    };
    return pc;
  }
  async offer() {
    if (this.offering || this.forceRelay || !this.peerPresent || this.ws?.readyState !== 1) return;
    this.offering = true;
    try {
      const id = Math.random().toString(36).slice(2);
      const pc = this.createRTC(id); if (!pc) return;
      this.setChannel(pc.createDataChannel('input', { ordered: true }));
      await pc.setLocalDescription(await pc.createOffer());
      if (pc === this.pc) this.relay('signal', { id, description: pc.localDescription.toJSON() });
    } catch { this.closeRTC(); } finally { this.offering = false; }
  }
  async signal(s) {
    if (this.forceRelay || !s || typeof s.id !== 'string') return;
    if (s.description?.type === 'offer' && this.role === 'controller') {
      const pc = this.createRTC(s.id); if (!pc) return;
      await pc.setRemoteDescription(s.description);
      await pc.setLocalDescription(await pc.createAnswer());
      if (pc === this.pc) this.relay('signal', { id: s.id, description: pc.localDescription.toJSON() });
    } else if (s.id === this.rtcId && this.pc) {
      const pc = this.pc;
      if (s.description?.type === 'answer' && this.role === 'host') {
        await pc.setRemoteDescription(s.description);
        for (const c of this.pendingICE) await pc.addIceCandidate(c);
        this.pendingICE = [];
      } else if (s.candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(s.candidate);
        else this.pendingICE.push(s.candidate);
      }
    }
  }
  setRelay(value) {
    this.forceRelay = value; this.closeRTC();
    if (!value && this.role === 'host') this.offer();
  }
  tick() {
    if (this.stopped) return;
    if (this.expires && Date.now() >= this.expires) { this.stop(); this.onEnd('Room expired. Create a new room on the TV.'); return; }
    if (this.ws?.readyState === 1) {
      if (Date.now() - this.lastAlive > 12000) { this.ws.close(); return; }
      this.ws.send(JSON.stringify({ type: 'keepalive' }));
    }
    if (this.role === 'host' && this.peerPresent && this.channel?.readyState !== 'open' && Date.now() - (this.lastOffer || 0) > 10000) this.offer();
  }
  resume() {
    if (this.stopped) return;
    if (this.ws?.readyState === 1 && Date.now() - this.lastAlive < 8000) { this.tick(); return; }
    const previous = this.ws; this.ws = null; previous?.close(); this.closeRTC(); this.connect();
  }
  stop() { this.stopped = true; clearTimeout(this.retry); clearInterval(this.timer); this.closeRTC(); this.ws?.close(); }
}
