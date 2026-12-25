import QRCode from 'qrcode';
import { Link } from './link.js';
import { SwingDetector, validSwing, length } from './swing.js';
import { Rally } from './physics.js';
import { createCourt } from './court.js';
import { startCamera } from './camera.js';

const $ = id => document.getElementById(id);
const app = $('app');
// Some TV browsers have WebSocket but lack this newer DOM helper.
if (!Element.prototype.replaceChildren) Element.prototype.replaceChildren = function (...nodes) {
  while (this.firstChild) this.removeChild(this.firstChild);
  for (const node of nodes) this.appendChild(node);
};
const params = new URLSearchParams(location.search);
let link, wakeLock;
const saved = {
  get(key) { try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; } },
  set(key, value) { try { sessionStorage.setItem(key, JSON.stringify(value)); } catch {} }
};
async function api(path, body = {}) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const result = await r.json();
  if (!r.ok) throw new Error(result.error || 'Connection failed. Try again.');
  return result;
}
function setText(id, text) { if ($(id)) $(id).textContent = text; }
function statusView(s) {
  const paired = s.socket && s.peer;
  setText('connection', paired ? 'Phone paired' : s.socket ? 'Waiting for the other screen' : 'Connecting…');
  $('connection-pill')?.classList.toggle('online', paired);
  setText('route', paired ? s.route : '—');
}
async function keepAwake() {
  if (document.visibilityState !== 'visible') return;
  if (!navigator.wakeLock) { setText('wake', 'Keep this page open. Screen wake lock is not supported.'); return; }
  try {
    if (wakeLock && !wakeLock.released) return;
    wakeLock = await navigator.wakeLock.request('screen');
    setText('wake', 'Screen wake lock is on.');
    wakeLock.addEventListener('release', () => setText('wake', 'Screen wake lock is off. Tap Keep screen awake.'));
  } catch { setText('wake', 'Screen wake lock is off. Keep this page open.'); }
}
window.addEventListener('online', () => link?.resume());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { link?.resume(); keepAwake(); }
});
window.addEventListener('pagehide', () => link?.stop());
window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

function tv() {
  const gameMode = params.has('game');
  const rally = gameMode ? new Rally() : null;
  app.innerHTML = `<section class="intro"><div><p class="eyebrow">Your phone is the racket</p><h1>Ready. Pair. Swing.</h1><p>Connect your phone. Try a few easy swings.<br>Let’s get the feel right before we hit the court.</p></div><div class="pill" id="connection-pill"><span class="dot"></span><span id="connection">Create a room to begin</span></div></section>
  <div class="grid"><section class="card pair-card"><h2><span class="step">1</span> Join the room</h2><p class="small">Scan this code with your phone camera.</p><div class="qr-wrap" id="qr-wrap"><span class="small muted">Your QR code will appear here</span></div><div id="room-code" class="room-code">— — —</div><p class="small center">Or open this link and enter the code.</p><a id="join-url" class="join-url center" href="/?controller=1">Controller page</a><p id="error" class="error" role="alert"></p><button class="btn" id="create">Create room</button></section>
  <section class="card lab"><div class="lab-top"><p class="eyebrow">Swing check</p><span id="lab-state">WAITING FOR YOUR PHONE</span></div><div class="swing-zone" id="swing-zone"><div class="orbit"><div class="tennis-ball"></div></div><div class="swing-title" id="swing-title" aria-live="polite">Your first swing starts here.</div><div class="swing-sub" id="swing-sub">Pair your phone to bring this screen to life.</div></div><div class="lab-stats"><div class="lab-stat"><span class="label">Swings received</span><span class="value" id="count">0</span></div><div class="lab-stat"><span class="label">Last strength</span><span class="value" id="strength">—</span></div><div class="lab-stat"><span class="label">Round-trip delay</span><span class="value" id="latency">—</span><span class="value"><small> ms</small></span></div></div></section></div>
  <div class="below"><section class="card note-card"><span class="note-icon">↗</span><div><h3>Start with small swings</h3><p>Hold your phone firmly. Keep clear of people and objects. One swing should add one count.</p></div></section><section class="card note-card"><span class="note-icon">◎</span><div><h3>This is the connection test</h3><p>The court comes next. For now, check swing type, strength, and delay.</p></div></section></div>
  <details class="debug" id="debug"><summary>Connection & sensor details</summary><div class="debug-content"><div><p>Connection: <strong id="route">—</strong> · Sensor processing: <strong id="detect-delay">—</strong></p><label><input type="checkbox" id="relay"> Force WebSocket for a fallback test</label><label><input type="checkbox" id="telemetry"> Show phone sensor readings</label><p class="small">Delay is a round trip from TV to phone and back. It does not include sensor processing or TV display delay.</p><button class="btn light small-btn" id="reset-count">Reset count</button> <button class="btn light small-btn" id="full">Full screen</button><pre id="sensor-data">Sensor readings are off.</pre></div><div><p><strong>Recent swings</strong></p><div class="log" id="log">No swings yet.</div><p class="small" id="wake">Tap Full screen to keep the TV awake where supported.</p></div></div></details>`;
  setText('join-url', location.origin + '/?controller=1');
  if (gameMode) {
    document.querySelector('.intro .eyebrow').textContent = 'Your camera is the racket';
    document.querySelector('.intro h1').textContent = 'Your rally starts here.';
    setText('connection', 'Camera is ready to start');
    document.querySelector('.stage').innerHTML = '02 <span>/</span> COURT TEST';
    document.querySelector('footer span:last-child').textContent = 'Court & computer test · Step 2 of 3';
    document.querySelector('.intro p:not(.eyebrow)').textContent = 'Swing to serve. Your character moves on its own.';
    document.querySelector('.lab-top .eyebrow').textContent = 'Court test · Step 2';
    $('swing-zone').innerHTML = '<div id="court-canvas" aria-label="3D tennis court"></div><div class="court-overlay"><strong id="court-message">Serve to start</strong><span>One tennis game per match</span></div>';
    $('swing-zone').insertAdjacentHTML('afterbegin', '<div class="scoreboard" aria-label="Tennis score"><div class="score-title">GRASS COURT · ONE GAME MATCH</div><div class="score-row"><span>● YOU</span><strong id="score-you">0</strong></div><div class="score-row"><span>COMPUTER</span><strong id="score-cpu">0</strong></div><div class="score-call" id="score-call">One game match</div></div>');
    $('lab-state').insertAdjacentHTML('beforebegin', '<label class="difficulty-label">Computer <select id="difficulty"><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>');
    $('difficulty').onchange = () => rally.setDifficulty($('difficulty').value);
    setText('lab-state', 'READY FOR CAMERA');
    createCourt($('court-canvas'), rally);
    setInterval(() => { setText('court-message', rally.message); const s = rally.score; setText('score-you', s.you); setText('score-cpu', s.cpu); setText('score-call', s.label); }, 100);
    document.querySelector('.pair-card').innerHTML = '<h2><span class="step">1</span> Play with your camera</h2><p class="small">Stand back so the laptop webcam sees your upper body. Raise one hand to serve. Swing that arm across your body to return the ball.</p><video id="camera-preview" autoplay muted playsinline></video><label class="field" for="camera-hand">Playing hand</label><select id="camera-hand"><option value="right">Right</option><option value="left">Left</option></select><button class="btn" id="camera-start">Start camera play</button><button class="btn light hidden" id="camera-stop">Stop camera</button><p class="small" id="camera-state" role="status">Camera stays on this laptop. Allow access after you tap Start.</p><details><summary>Use a phone instead</summary><div class="qr-wrap" id="camera-qr"></div><div class="room-code" id="camera-code"></div><p class="small">Scan this code with your phone for touch buttons.</p></details><button class="hidden" id="create"></button><span class="hidden" id="room-code"></span><span id="error" class="error"></span>';
    $('camera-start').onclick = async () => {
      $('camera-start').disabled = true;
      setText('camera-state', 'Loading camera model…');
      try {
        const stop = await startCamera($('camera-preview'), () => $('camera-hand').value, swing => {
          if (rally.phase === 'rally' && swing.shot === 'serve') swing.shot = rally.expectedShot() || 'forehand';
          receive({ type: 'swing', id: 'camera-' + Date.now() + '-' + Math.random(), source: 'camera', hand: $('camera-hand').value, at: performance.now(), ...swing }, 'Camera');
        }, state => setText('camera-state', state));
        setText('connection', 'Camera playing'); setText('lab-state', 'CAMERA PLAYING');
        $('camera-stop').classList.remove('hidden'); $('camera-stop').onclick = () => { stop(); $('camera-stop').classList.add('hidden'); $('camera-start').disabled = false; setText('camera-state', 'Camera stopped.'); setText('connection', 'Camera is ready to start'); setText('lab-state', 'READY FOR CAMERA'); };
      } catch (e) { setText('camera-state', 'Camera could not start: ' + e.message); setText('connection', 'Camera needs attention'); $('camera-start').disabled = false; }
    };
    $('camera-hand').onchange = () => rally.setHand($('camera-hand').value);
    document.querySelector('.note-card h3').textContent = 'Swing when the ball is near';
    document.querySelector('.note-card p').textContent = 'Swing to serve. Then swing when the ball comes near your character.';
    document.querySelectorAll('.note-card h3')[1].textContent = 'Rally test';
    document.querySelectorAll('.note-card p')[1].textContent = 'Play one game with tennis scoring. Try easy, medium, and hard.';
  } else {
    document.querySelector('.intro').insertAdjacentHTML('beforeend', '<a class="btn" href="/?game=1">Try the court →</a>');
  }
  if ($('join-url')) $('join-url').href = '/?controller=1';
  let room, count = 0, seen = new Set(), logs = [], pending = new Map(), lastPong = 0;
  const sessionId = Math.random().toString(36).slice(2);
  let pingSeq = 0;
  function receive(e, route) {
    if (e.type === 'pong' && pending.has(e.id)) {
      const delay = Math.round(performance.now() - pending.get(e.id)); pending.delete(e.id);
      lastPong = Date.now(); setText('latency', delay); setText('route', route);
      link.send({ type: 'latency', ms: delay, route }); return;
    }
    if (e.type === 'debug' && $('telemetry').checked) {
      setText('sensor-data', JSON.stringify(e.values, null, 2).slice(0, 1800)); return;
    }
    if (e.type === 'ready') {
      setText('lab-state', 'READY TO SWING'); setText('swing-sub', 'Try a forehand, a backhand, and an overhead swing.'); return;
    }
    if (!validSwing(e) || seen.has(e.id)) return;
    seen.add(e.id); if (seen.size > 256) seen.delete(seen.values().next().value);
    count++; setText('count', count); setText('strength', Math.round(e.strength * 100) + '%');
    const title = e.shot[0].toUpperCase() + e.shot.slice(1);
    if (gameMode) {
      if (e.hand) rally.setHand(e.hand);
      const result = rally.swing(e);
      setText('court-message', result.hit ? (result.kind === 'serve' ? 'Serve!' : title + '!') : 'Too early or out of reach');
    } else {
      setText('swing-title', title + '!'); setText('swing-sub', (e.source === 'touch' ? 'Touch button' : 'Motion sensor') + ' · Received on the TV');
      $('swing-zone').classList.remove('flash'); void $('swing-zone').offsetWidth; $('swing-zone').classList.add('flash');
    }
    setText('detect-delay', e.source === 'motion' ? Math.round(e.detectionMs || 0) + ' ms' : 'Touch input');
    setText('lab-state', 'SWING RECEIVED');
    logs.unshift('#' + count + ' · ' + title + ' · ' + Math.round(e.strength * 100) + '% · ' + route + ' · ' + e.source);
    logs = logs.slice(0, 8); $('log').replaceChildren(...logs.map(t => { const div = document.createElement('div'); div.textContent = t; return div; }));
    // This is receipt feedback, not ball contact. Ball physics belongs to step 2.
    link.send({ type: 'received', id: e.id });
  }
  async function startRoom(fresh) {
    $('create').disabled = true; setText('error', '');
    try {
      room = !fresh && saved.get('rally-host');
      if (!room || room.expires <= Date.now()) { room = await api('/api/rooms'); saved.set('rally-host', room); }
      link?.stop();
      setText('room-code', room.code);
      const canvas = document.createElement('canvas'); (gameMode ? $('camera-qr') : $('qr-wrap')).replaceChildren(canvas);
      await QRCode.toCanvas(canvas, location.origin + '/?controller=1&room=' + room.code, { width: 220, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#173f36', light: '#ffffff' } });
      canvas.setAttribute('aria-label', 'Scan to join room ' + room.code);
      if (gameMode) setText('camera-code', room.code);
      link = new Link({ ...room, role: 'host', onEvent: receive, onStatus: s => {
        if (!gameMode) statusView(s);
        setText('lab-state', s.peer ? 'PHONE CONNECTED' : gameMode ? 'READY FOR CAMERA' : 'WAITING FOR YOUR PHONE');
        if (!s.peer) { lastPong = 0; setText('latency', '—'); }
        else if (!lastPong) lastPong = Date.now();
      }, onEnd: reason => setText('error', reason + ' Use Create new room.') });
      link.setRelay($('relay').checked);
      setText('create', 'Create new room'); keepAwake();
    } catch (e) { setText('error', e.message); }
    finally { $('create').disabled = false; }
  }
  $('create').onclick = () => startRoom(true);
  $('relay').onchange = () => link?.setRelay($('relay').checked);
  $('telemetry').onchange = () => {
    link?.send({ type: 'debug-request', enabled: $('telemetry').checked });
    if (!$('telemetry').checked) setText('sensor-data', 'Sensor readings are off.');
  };
  $('reset-count').onclick = () => { count = 0; logs = []; setText('count', 0); setText('log', 'No swings yet.'); };
  $('full').onclick = () => { keepAwake(); document.documentElement.requestFullscreen?.().catch(() => {}); };
  setInterval(() => {
    if (!link?.peerPresent) return;
    const id = sessionId + '-' + ++pingSeq;
    pending.set(id, performance.now()); link.send({ type: 'ping', id, debug: $('telemetry').checked });
    for (const [key, at] of pending) if (performance.now() - at > 5000) pending.delete(key);
    if (lastPong && Date.now() - lastPong > 4000) { setText('latency', '—'); setText('connection', 'Phone paused · unlock to resume'); link.closeRTC(); }
  }, 1000);
  startRoom(false);
}

function phone() {
  app.innerHTML = `<div class="controller"><p class="eyebrow">Your pocket racket</p><h1>Let’s connect.</h1><p>Open Rally Room on your TV first.</p><section class="card" id="join-card"><h2>Enter the room code</h2><label class="field" for="code">Six characters shown on the TV</label><input id="code" class="code-input" type="text" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC234"><button class="btn" id="join">Join room</button><p id="error" class="error" role="alert"></p><p class="small">No app install. Keep this browser tab open.</p></section>
  <div id="controls" class="hidden"><div class="controller-status"><span class="pill" id="connection-pill"><span class="dot"></span><span id="connection">Connecting…</span></span><span class="small" id="phone-room"></span></div>
  <section class="card"><p class="eyebrow">Motion setup</p><div class="progress"><span class="active" id="p1"></span><span id="p2"></span><span id="p3"></span></div><h2 id="setup-title">Make it your racket.</h2><p id="setup-copy">Hold the phone upright, with the screen toward you. Use a small, firm grip.</p><label class="field" for="hand">Which hand holds your phone?</label><select id="hand"><option value="right">Right hand</option><option value="left">Left hand</option></select><button class="btn" id="motion">Enable motion</button><button class="btn light hidden" id="calibrate">Calibrate grip</button><p id="motion-state" class="small" role="status">Touch controls work without sensor permission.</p><label class="field" for="sensitivity">Motion sensitivity</label><input id="sensitivity" type="range" min="60" max="150" value="100"><p class="small">Left: needs a stronger swing. Right: detects a lighter swing.</p></section>
  <section class="card"><p class="eyebrow">Touch play · always available</p><label class="field" for="power">Touch strength: <span id="power-value">60%</span></label><input id="power" type="range" min="15" max="100" value="60"><div class="touch-shots"><button class="swing-button" id="forehand">Forehand ↗</button><button class="swing-button backhand" id="backhand">Backhand ↖</button></div><button class="serve-button" id="touch-serve">Serve ↑</button><label class="check-label"><input id="serve" type="checkbox"> Make the next motion swing a serve</label><div class="feedback" id="feedback" role="status">Ready for a touch swing.</div><p class="small">You can use these buttons without motion permission.</p></section>
  <details class="debug"><summary>Sensor & connection details</summary><p>Connection: <strong id="route">—</strong> · Round trip: <strong id="latency">—</strong> ms</p><pre id="phone-sensors">No sensor data yet.</pre><p class="small" id="wake"></p><button class="btn light" id="awake">Keep screen awake</button><p class="small">For this test, vibration means the TV received your swing. Some phones do not support vibration.</p></details><p id="session-error" class="error" role="alert"></p><button class="btn light" id="leave">Use another room</button></div></div>`;
  const cards = $('controls').querySelectorAll('.card');
  cards[0].before(cards[1]);
  const handLabel = document.querySelector('label[for="hand"]');
  handLabel.textContent = 'Playing hand';
  cards[1].querySelector('label[for="power"]').before(handLabel, $('hand'));
  const detector = new SwingDetector();
  let calibrated = false, learning = false, listening = false, requested = false, samples = [], calibrating = false;
  let fallbackGravity = { x: 0, y: 0, z: 0 }, lastSample = 0, latest, debug = false, lastDebug = 0, seq = 0, lastTouch = -Infinity;
  const epoch = Math.random().toString(36).slice(2), awaiting = new Map();
  $('code').value = (params.get('room') || '').toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
  function sendSwing(s) {
    const id = epoch + '-' + ++seq;
    const event = { type: 'swing', ...s, hand: $('hand').value, id };
    if (!link?.send(event)) { setText('feedback', 'Not connected. Wait for the TV. This swing was not sent.'); return; }
    awaiting.set(id, performance.now());
    setText('feedback', 'Sent ' + s.shot + ' · ' + Math.round(s.strength * 100) + '%');
  }
  async function join() {
    const code = $('code').value.trim().toUpperCase();
    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) { setText('error', 'Enter the six-character code shown on the TV.'); return; }
    $('join').disabled = true; setText('error', '');
    try {
      const previous = saved.get('rally-phone-' + code);
      const room = await api('/api/rooms/' + code + '/join', { token: previous?.token });
      saved.set('rally-phone-' + code, room);
      link?.stop();
      $('join-card').classList.add('hidden'); $('controls').classList.remove('hidden'); setText('phone-room', code);
      link = new Link({ code, ...room, role: 'controller', onStatus: s => {
        statusView(s); if (s.peer) setText('connection', 'TV connected');
      }, onEnd: reason => setText('session-error', reason), onEvent: (e, route) => {
        if (e.type === 'ping') { debug = !!e.debug; link.send({ type: 'pong', id: e.id }); }
        if (e.type === 'debug-request') debug = !!e.enabled;
        if (e.type === 'latency' && Number.isFinite(e.ms)) { setText('latency', e.ms); setText('route', e.route || route); }
        if (e.type === 'received' && awaiting.has(e.id)) {
          awaiting.delete(e.id); setText('feedback', 'Received on the TV ✓');
          if (navigator.vibrate) navigator.vibrate(30);
        }
      } });
      keepAwake();
    } catch (e) { setText('error', e.message); }
    finally { $('join').disabled = false; }
  }
  $('join').onclick = join;
  $('code').addEventListener('keydown', e => { if (e.key === 'Enter') join(); });
  $('leave').onclick = () => { link?.stop(); location.href = '/?controller=1'; };
  $('awake').onclick = keepAwake;
  $('power').oninput = () => setText('power-value', $('power').value + '%');
  $('sensitivity').oninput = () => { detector.threshold = 2 - Number($('sensitivity').value) / 100; };
  $('hand').onchange = () => { calibrated = false; learning = false; detector.reset(); setText('motion-state', 'Hand changed. Calibrate your grip again.'); };
  function touchSwing(shot) {
    const at = performance.now(); if (at - lastTouch < 420) return; lastTouch = at;
    sendSwing({ at, shot, strength: Number($('power').value) / 100, source: 'touch', detectionMs: 0 });
  }
  $('forehand').onclick = () => touchSwing('forehand');
  $('backhand').onclick = () => touchSwing('backhand');
  $('touch-serve').onclick = () => touchSwing('serve');
  function onMotion(event) {
    const at = performance.now();
    if (!event.accelerationIncludingGravity || !event.rotationRate) return;
    const rawG = event.accelerationIncludingGravity, rawR = event.rotationRate;
    if (![rawG.x, rawG.y, rawG.z, rawR.alpha, rawR.beta, rawR.gamma].every(Number.isFinite)) return;
    const g = { x: rawG.x, y: rawG.y, z: rawG.z };
    const dt = lastSample ? Math.min(100, at - lastSample) : 16;
    const alpha = 1 - Math.exp(-dt / 300);
    if (!lastSample) fallbackGravity = { ...g };
    for (const axis of ['x', 'y', 'z']) fallbackGravity[axis] += alpha * (g[axis] - fallbackGravity[axis]);
    const rawA = event.acceleration;
    const a = rawA && [rawA.x, rawA.y, rawA.z].every(Number.isFinite) ? { x: rawA.x, y: rawA.y, z: rawA.z } : { x: g.x - fallbackGravity.x, y: g.y - fallbackGravity.y, z: g.z - fallbackGravity.z };
    const r = { x: rawR.beta, y: rawR.gamma, z: rawR.alpha };
    latest = { at, acceleration: a, rotation: r, gravity: { ...fallbackGravity } }; lastSample = at;
    if (calibrating) samples.push({ g, a: length(a), r: length(r) });
    if (!requested) return;
    if (!calibrated && !learning && !calibrating) { $('calibrate').classList.remove('hidden'); setText('motion-state', 'Sensors found. Tap Calibrate grip.'); }
    if (calibrated || learning) {
      const swing = detector.sample(latest);
      if (swing) {
        if (learning) {
          detector.learn(swing); learning = false; calibrated = true;
          setText('setup-title', 'You’re ready to swing.'); setText('setup-copy', 'Use the same grip for each swing. Keep the screen toward you.');
          setText('motion-state', 'Motion is on. Try a few easy swings.'); $('p3').classList.add('active');
          link?.send({ type: 'ready' });
        } else {
          if ($('serve').checked) { swing.shot = 'serve'; $('serve').checked = false; }
          const { rotation, ...input } = swing; sendSwing(input);
        }
      }
    }
    if (at - lastDebug > 200) {
      lastDebug = at;
      const round = v => Object.fromEntries(Object.entries(v).map(([k, n]) => [k, Math.round(n * 10) / 10]));
      const values = { acceleration_m_s2: round(a), rotation_deg_s: round(r), gravity_m_s2: round(fallbackGravity), interval_ms: Math.round(dt), calibrated };
      setText('phone-sensors', JSON.stringify(values, null, 2));
      if (debug) link?.send({ type: 'debug', values });
    }
  }
  $('motion').onclick = async () => {
    setText('motion-state', 'Checking motion permission…');
    if (!window.isSecureContext) { setText('motion-state', 'Motion needs HTTPS. Open the deployed HTTPS site. Touch still works.'); return; }
    if (!window.DeviceMotionEvent) { setText('motion-state', 'Motion is not available. Use the Swing button.'); return; }
    try {
      // Call this directly in the tap handler. Do not await other work first.
      const permission = typeof DeviceMotionEvent.requestPermission === 'function' ? await DeviceMotionEvent.requestPermission() : 'granted';
      if (permission !== 'granted') { setText('motion-state', 'Motion permission was not granted. Use touch, or allow Motion and Orientation Access in Safari settings.'); return; }
      requested = true;
      if (!listening) { window.addEventListener('devicemotion', onMotion); listening = true; }
      setText('motion-state', 'Waiting for sensors…'); keepAwake();
      setTimeout(() => { if (!lastSample) setText('motion-state', 'No sensor data. Open this link in Safari or Chrome directly. Touch still works.'); }, 3000);
    } catch { setText('motion-state', 'Motion could not start. Use the Swing button.'); }
  };
  $('calibrate').onclick = () => {
    calibrated = false; learning = false; calibrating = true; samples = []; detector.reset(); $('calibrate').disabled = true;
    setText('setup-title', 'Hold still for 2 seconds.'); setText('motion-state', 'Keep the phone upright, with the screen toward you.');
    setTimeout(() => {
      calibrating = false; $('calibrate').disabled = false;
      if (samples.length < 15 || samples.some(s => s.a > 3 || s.r > 40)) {
        setText('setup-title', 'Let’s try that again.'); setText('motion-state', 'Hold the phone still. Tap Calibrate grip again.'); return;
      }
      const g = { x: 0, y: 0, z: 0 };
      for (const s of samples) for (const axis of ['x', 'y', 'z']) g[axis] += s.g[axis] / samples.length;
      detector.calibrate(g, $('hand').value); learning = true;
      $('p2').classList.add('active'); $('p3').classList.remove('active');
      setText('setup-title', 'Try one forehand.'); setText('setup-copy', 'Use a short forehand swing with your selected hand. This practice swing will not add to the TV count.');
      setText('motion-state', 'Waiting for your practice forehand…');
    }, 2000);
  };
  document.addEventListener('visibilitychange', () => {
    detector.reset();
    if (document.visibilityState !== 'visible') { awaiting.clear(); calibrated = false; learning = false; }
    else if (requested) { setText('motion-state', 'Welcome back. Calibrate your grip again.'); $('calibrate').classList.remove('hidden'); }
  });
  setInterval(() => {
    for (const [id, at] of awaiting) if (performance.now() - at > 2500) { awaiting.delete(id); setText('feedback', 'No TV reply. Check the TV connection.'); }
    if (requested && lastSample && performance.now() - lastSample > 2500) { setText('motion-state', 'Sensors paused. Tap Enable motion or use touch.'); }
  }, 1000);
}

if (!window.WebSocket || !window.fetch) {
  app.innerHTML = '<section class="card"><h1>This browser needs an update.</h1><p>Use a current TV browser, or connect a laptop to the TV with HDMI.</p></section>';
} else if (params.has('controller') || params.has('room')) phone();
else tv();
