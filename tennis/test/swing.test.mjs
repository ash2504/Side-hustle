import test from 'node:test';
import assert from 'node:assert/strict';
import { SwingDetector, validSwing } from '../src/swing.js';

const sample = (at, a = 0, z = 0, x = 0, g = { x: 0, y: -9.8, z: 0 }) => ({ at, acceleration: { x: a, y: 0, z: 0 }, rotation: { x, y: 0, z }, gravity: g });
const pulse = (d, start, z = 220, a = 12, x = 0, g) => {
  let result;
  for (let t = 0; t <= 240; t += 20) {
    const active = t < 100;
    result = d.sample(sample(start + t, active ? a : 0, active ? z : 0, active ? x : 0, g)) || result;
  }
  return result;
};
test('small movements and a lone sensor spike do not count', () => {
  const d = new SwingDetector();
  for (let t = 0; t < 2000; t += 20) assert.equal(d.sample(sample(t, 1, 20)), null);
  assert.equal(pulse(d, 3000, 0, 30), undefined);
});
test('one long swing counts once until quiet and cooldown', () => {
  const d = new SwingDetector(); let n = 0;
  for (let t = 0; t < 2000; t += 20) if (d.sample(sample(t, 12, 220))) n++;
  assert.equal(n, 1);
  for (let t = 2000; t < 2600; t += 20) d.sample(sample(t));
  assert.ok(pulse(d, 2600));
});
test('forehand reference learns grip and backhand sign', () => {
  const d = new SwingDetector(); d.calibrate({ x: 0, y: -9.8, z: 0 }, 'left');
  const forehand = pulse(d, 0, -240);
  assert.equal(forehand.shot, 'forehand'); d.learn(forehand);
  for (let t = 300; t < 800; t += 20) d.sample(sample(t));
  assert.equal(pulse(d, 800, 240).shot, 'backhand');
});
test('strength scales, peak time is preserved, overhead is classified', () => {
  const light = pulse(new SwingDetector(), 1000, 180, 9);
  const strong = pulse(new SwingDetector(), 1000, 600, 30);
  assert.ok(strong.strength > light.strength); assert.equal(strong.strength, 1);
  assert.equal(light.at, 1000); assert.equal(light.detectedAt, 1100);
  assert.equal(pulse(new SwingDetector(), 0, 40, 14, 240, { x: 0, y: 0, z: 9.8 }).shot, 'serve');
});
test('bad input cannot become a TV swing', () => {
  const e = { type: 'swing', id: 'test-1', at: 100, shot: 'forehand', strength: 0.5, source: 'touch' };
  assert.equal(validSwing(e), true);
  for (const strength of [-1, 2, NaN, Infinity, '1']) assert.equal(validSwing({ ...e, strength }), false);
  assert.equal(validSwing({ ...e, shot: '<script>' }), false);
});
