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
  weak.swing({ shot: 'serve', strength: 0.2 }); strong.swing({ shot: 'serve', strength: 1 });
  assert.ok(Math.abs(strong.ball.vz) > Math.abs(weak.ball.vz));
  const before = { ...strong.ball };
  assert.equal(strong.swing({ strength: 1 }).hit, false);
  assert.deepEqual(strong.ball, before);
});
test('difficulty choices and rally reset work', () => {
  const r = new Rally(); r.setDifficulty('hard'); assert.equal(r.difficulty, 'hard');
  r.setDifficulty('unknown'); assert.equal(r.difficulty, 'hard');
  r.swing({ shot: 'serve' }); r.finish('Out'); assert.equal(r.phase, 'over');
  assert.equal(r.swing({ shot: 'serve' }).hit, true); assert.equal(r.phase, 'rally');
});
test('one game uses tennis points, deuce, and advantage', () => {
  const r = new Rally();
  for (const side of ['player','cpu','player','cpu','player','cpu']) {
    r.swing({ shot: 'serve' }); r.point(side, 'Test');
  }
  assert.deepEqual(r.score, { you: '40', cpu: '40', label: 'Deuce' });
  r.swing({ shot: 'serve' }); r.point('player', 'Test');
  assert.equal(r.score.you, 'AD');
  r.swing({ shot: 'serve' }); r.point('player', 'Test');
  assert.equal(r.phase, 'gameover');
  assert.equal(r.winner, 'player');
});
test('shot side follows the playing hand and a volley is legal', () => {
  const r = new Rally();
  r.swing({ shot: 'serve' });
  Object.assign(r.ball, { x: 1.4, y: 1.2, z: 3.8, vx: 0, vy: -1, vz: 5 });
  r.lastHitter = 'cpu'; r.playerX = 0; r.bounces = 0;
  assert.equal(r.expectedShot(), 'forehand');
  assert.equal(r.swing({ shot: 'backhand' }).hit, false);
  assert.equal(r.swing({ shot: 'forehand' }).hit, true);
  r.setHand('left');
  Object.assign(r.ball, { x: 1.4, y: 1.2, z: 3.8, vx: 0, vy: -1, vz: 5 });
  r.lastHitter = 'cpu'; r.playerX = 0;
  assert.equal(r.expectedShot(), 'backhand');
  assert.equal(r.swing({ shot: 'backhand' }).hit, true);
});
