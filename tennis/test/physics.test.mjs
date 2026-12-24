import test from 'node:test';
import assert from 'node:assert/strict';
import { Rally } from '../src/physics.js';

test('serve, flight, and automatic movement work', () => {
  const r = new Rally();
  assert.equal(r.swing({ shot: 'serve', strength: 0.5 }).hit, true);
  assert.equal(r.phase, 'rally');
  const start = r.ball.z;
  for (let i = 0; i < 20; i++) r.step(0.016);
  assert.ok(r.ball.z < start);
  assert.ok(Number.isFinite(r.playerX));
});
test('early swing does not change the ball, and speed follows strength', () => {
  const weak = new Rally(), strong = new Rally();
  weak.swing({ strength: 0.2 }); strong.swing({ strength: 1 });
  assert.ok(Math.abs(strong.ball.vz) > Math.abs(weak.ball.vz));
  const before = { ...strong.ball };
  assert.equal(strong.swing({ strength: 1 }).hit, false);
  assert.deepEqual(strong.ball, before);
});
test('difficulty choices and rally reset work', () => {
  const r = new Rally(); r.setDifficulty('hard'); assert.equal(r.difficulty, 'hard');
  r.setDifficulty('unknown'); assert.equal(r.difficulty, 'hard');
  r.finish('Out'); assert.equal(r.phase, 'over');
  assert.equal(r.swing({ shot: 'serve' }).hit, true); assert.equal(r.phase, 'rally');
});
