import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:8788/?game=1');
  await page.locator('#court-canvas canvas').waitFor();
  await page.locator('#score-you').waitFor();
  await page.waitForFunction(() => /^[A-HJ-NP-Z2-9]{6}$/.test(document.querySelector('#room-code')?.textContent));
  await page.locator('#difficulty').selectOption('hard');
  assert.equal(await page.locator('#difficulty').inputValue(), 'hard');
  const phone = await browser.newPage({ viewport: { width: 390, height: 820 } });
  const code = await page.locator('#camera-code').textContent();
  await phone.goto((process.env.TEST_URL || 'http://127.0.0.1:8788') + '?controller=1&room=' + code);
  await phone.locator('#join').click();
  await phone.locator('#controls').waitFor({ state: 'visible' });
  for (const id of ['forehand','backhand','touch-serve']) assert.equal(await phone.locator('#' + id).count(), 1);
  assert.equal(await phone.locator('#swing').count(), 0);
  await phone.locator('#touch-serve').click();
  await page.waitForFunction(() => document.querySelector('#count')?.textContent === '1');
  await page.waitForFunction(() => document.querySelector('#court-message')?.textContent === 'Cross-court serve in play');
  assert.deepEqual(errors, []);
  await phone.screenshot({ path: 'test-results/phone-buttons.png', fullPage: true });
  if (process.env.TEST_CAMERA) {
    await page.locator('#camera-start').click();
    await page.waitForTimeout(12000);
    console.log('Camera state:', await page.locator('#camera-state').textContent());
    console.log('Page errors:', errors);
  }
  assert.deepEqual(errors, []);
  await page.screenshot({ path: 'test-results/court.png', fullPage: true });
  console.log('PASS: 3D court renders, room created, difficulty works, no page errors');
} finally { await browser.close(); }
