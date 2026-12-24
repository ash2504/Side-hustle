import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const base = process.env.TEST_URL || 'http://127.0.0.1:8787';
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, headless: true } : { headless: true });
const errors = [];
async function context(options = {}) {
  const ctx = await browser.newContext(options);
  ctx.on('page', page => page.on('pageerror', e => errors.push(e.message)));
  return ctx;
}
const hostContext = await context({ viewport: { width: 1440, height: 1000 } });
const phoneContext = await context({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const host = await hostContext.newPage(), phone = await phoneContext.newPage();
const wait = (page, id, text) => page.waitForFunction(({ id, text }) => document.getElementById(id)?.textContent.includes(text), { id, text });
async function sensor(page, active, sign = 1, duration = 280) {
  await page.evaluate(async ({ active, sign, duration }) => {
    const start = performance.now();
    while (performance.now() - start < duration) {
      const burst = active && performance.now() - start < 110;
      const e = new Event('devicemotion');
      e.acceleration = { x: burst ? 14 : 0, y: 0, z: 0 };
      e.accelerationIncludingGravity = { x: 0, y: -9.8, z: 0 };
      e.rotationRate = { alpha: burst ? sign * 240 : 0, beta: 0, gamma: 0 };
      window.dispatchEvent(e);
      await new Promise(r => setTimeout(r, 16));
    }
  }, { active, sign, duration });
}
try {
  await host.goto(base);
  await host.waitForFunction(() => /^[A-HJ-NP-Z2-9]{6}$/.test(document.getElementById('room-code')?.textContent));
  const code = await host.locator('#room-code').textContent();
  assert.equal(await host.locator('#qr-wrap canvas').count(), 1);
  await phone.goto(base + '/?controller=1&room=' + code);
  await phone.locator('#join').click();
  await wait(phone, 'connection', 'TV connected');
  await wait(host, 'connection', 'Phone paired');
  await wait(host, 'route', 'WebRTC');
  await host.waitForFunction(() => /^\d+$/.test(document.getElementById('latency').textContent));
  console.log('PASS: QR room, phone join, WebRTC, round-trip latency');

  await phone.locator('#swing').click(); await wait(host, 'count', '1'); await wait(phone, 'feedback', 'Received');
  await phone.locator('#shot').selectOption('backhand');
  await phone.waitForTimeout(450);
  await phone.locator('#swing').click(); await wait(host, 'count', '2'); await wait(host, 'swing-title', 'Backhand');
  console.log('PASS: touch swings reach TV and receipt returns');

  await host.locator('#debug summary').click();
  await host.locator('#relay').check();
  await wait(host, 'route', 'WebSocket');
  await phone.waitForTimeout(500); await phone.locator('#swing').click(); await wait(host, 'count', '3');
  await wait(host, 'log', 'WebSocket');
  console.log('PASS: forced WebSocket fallback carries swings');

  const stranger = await (await context()).newPage();
  await stranger.goto(base + '/?controller=1&room=' + code); await stranger.locator('#join').click();
  await wait(stranger, 'error', 'already owns'); await stranger.close();
  console.log('PASS: a second phone cannot take over the test room');

  // Simulate a dropped network while keeping the same phone tab and token.
  await phoneContext.setOffline(true);
  await phone.waitForTimeout(800);
  await phoneContext.setOffline(false);
  await phone.evaluate(() => window.dispatchEvent(new Event('online')));
  await wait(phone, 'connection', 'TV connected');
  await phone.waitForTimeout(600); await phone.locator('#swing').click(); await wait(host, 'count', '4');
  console.log('PASS: reconnect after network loss');

  await phone.reload(); await phone.locator('#join').click(); await wait(phone, 'connection', 'TV connected');
  await phone.evaluate(() => { DeviceMotionEvent.requestPermission = async () => 'granted'; });
  await phone.locator('#motion').click();
  await sensor(phone, false);
  await phone.locator('#calibrate').click();
  await sensor(phone, false, 1, 2200);
  await wait(phone, 'setup-title', 'Try one forehand');
  await sensor(phone, true); await wait(phone, 'setup-title', 'ready to swing');
  assert.equal(await host.locator('#count').textContent(), '4', 'Practice must not send a game swing');
  await sensor(phone, false, 1, 600); await sensor(phone, true);
  await wait(host, 'count', '5'); await wait(host, 'swing-title', 'Forehand');
  await sensor(phone, false, 1, 600); await sensor(phone, true, -1);
  await wait(host, 'count', '6'); await wait(host, 'swing-title', 'Backhand');
  console.log('PASS: permission, grip calibration, practice forehand, motion shot types');

  await host.locator('#telemetry').check(); await phone.waitForTimeout(1100); await sensor(phone, false);
  await wait(host, 'sensor-data', 'acceleration_m_s2');
  await phone.locator('#serve').check(); await sensor(phone, false, 1, 600); await sensor(phone, true);
  await wait(host, 'count', '7'); await wait(host, 'swing-title', 'Serve');
  console.log('PASS: debug telemetry and explicit serve input');

  // Reopen TV from its saved host token, then prove fallback still works.
  await host.reload(); await wait(host, 'connection', 'Phone paired');
  assert.equal(await host.locator('#room-code').textContent(), code);
  await phone.waitForTimeout(600); await phone.locator('#swing').click(); await wait(host, 'count', '1');
  console.log('PASS: TV reload resumes the same room');
  await host.waitForFunction(() => /^\d+$/.test(document.getElementById('latency').textContent));

  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'Phone must fit its viewport');
  await mkdir('test-results', { recursive: true });
  await host.screenshot({ path: 'test-results/tv.png', fullPage: true });
  await phone.screenshot({ path: 'test-results/phone.png', fullPage: true });

  // Replay one input twice through the authenticated relay.
  await phone.evaluate(async ({ base, code }) => {
    const token = JSON.parse(sessionStorage.getItem('rally-phone-' + code)).token;
    const ws = new WebSocket(base.replace('http', 'ws') + '/api/rooms/' + code + '/socket?role=controller&token=' + token);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    const data = { type: 'event', data: { type: 'swing', id: 'duplicate-test', source: 'touch', strength: 0.6, shot: 'forehand', at: 1 } };
    ws.send(JSON.stringify(data)); ws.send(JSON.stringify(data));
    ws.send(JSON.stringify({ ...data, data: { ...data.data, id: 'bad-strength', strength: 999 } }));
    await new Promise(r => setTimeout(r, 500)); ws.close();
  }, { base, code });
  assert.equal(await host.locator('#count').textContent(), '2');
  console.log('PASS: duplicate and invalid inputs do not add extra swings');

  const fallbackHost = await (await context({ viewport: { width: 1280, height: 720 } })).newPage();
  await fallbackHost.addInitScript(() => { window.RTCPeerConnection = undefined; });
  await fallbackHost.goto(base);
  await fallbackHost.waitForFunction(() => /^[A-HJ-NP-Z2-9]{6}$/.test(document.getElementById('room-code')?.textContent));
  const fallbackCode = await fallbackHost.locator('#room-code').textContent();
  const fallbackPhone = await (await context({ viewport: { width: 390, height: 844 } })).newPage();
  await fallbackPhone.addInitScript(() => { DeviceMotionEvent.requestPermission = async () => 'denied'; });
  await fallbackPhone.goto(base + '/?controller=1&room=' + fallbackCode); await fallbackPhone.locator('#join').click();
  await wait(fallbackPhone, 'connection', 'TV connected');
  await fallbackPhone.locator('#motion').click(); await wait(fallbackPhone, 'motion-state', 'not granted');
  await fallbackPhone.locator('#swing').click(); await wait(fallbackHost, 'count', '1');
  await wait(fallbackHost, 'route', 'WebSocket');
  await fallbackHost.screenshot({ path: 'test-results/tv-720p.png', fullPage: true });
  console.log('PASS: no WebRTC and denied motion permission still allow touch play');
  assert.deepEqual(errors, []);
  console.log('PASS: mobile layout and no browser exceptions');
} finally { await browser.close(); }
