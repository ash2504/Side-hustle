import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:8788/?game=1');
  await page.locator('#court-canvas canvas').waitFor();
  await page.waitForFunction(() => /^[A-HJ-NP-Z2-9]{6}$/.test(document.querySelector('#room-code')?.textContent));
  await page.locator('#difficulty').selectOption('hard');
  assert.equal(await page.locator('#difficulty').inputValue(), 'hard');
  assert.deepEqual(errors, []);
  await page.screenshot({ path: 'test-results/court.png', fullPage: true });
  console.log('PASS: 3D court renders, room created, difficulty works, no page errors');
} finally { await browser.close(); }
