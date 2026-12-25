export const length = v => Math.hypot(v.x || 0, v.y || 0, v.z || 0);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const unit = v => { const n = length(v) || 1; return { x: v.x / n, y: v.y / n, z: v.z / n }; };
export function validSwing(e) {
  return e && e.type === 'swing' && typeof e.id === 'string' && e.id.length < 100 &&
    ['forehand', 'backhand', 'serve'].includes(e.shot) && ['motion', 'touch', 'camera'].includes(e.source) &&
    Number.isFinite(e.strength) && e.strength >= 0 && e.strength <= 1 && Number.isFinite(e.at);
}
export class SwingDetector {
  constructor() {
    this.hand = 'right'; this.threshold = 1; this.gravity = { x: 0, y: -9.8, z: 0 };
    this.reference = { x: 0, y: 0, z: 1 }; this.reset();
  }
  reset() { this.active = null; this.last = -Infinity; this.quietSince = null; this.armed = true; }
  calibrate(gravity, hand) {
    this.gravity = { ...gravity }; this.hand = hand;
    this.reference = { x: 0, y: 0, z: hand === 'left' ? -1 : 1 }; this.reset();
  }
  learn(swing) { if (length(swing.rotation) > 30) this.reference = unit(swing.rotation); }
  sample(s) {
    const a = length(s.acceleration), r = length(s.rotation);
    const energy = Math.max(a / (8 * this.threshold), r / (150 * this.threshold));
    // Both sensors must show motion. A quiet period rearms the detector.
    if (!this.armed && !this.active) {
      if (energy < 0.4) {
        if (this.quietSince === null) this.quietSince = s.at;
        if (s.at - this.quietSince >= 160 && s.at - this.last >= 420) this.armed = true;
      } else this.quietSince = null;
    }
    if (!this.active && this.armed && energy >= 1 && a > 2 && r > 35) {
      this.active = { start: s.at, peak: energy, at: s.at, acceleration: a, rotation: { ...s.rotation }, gravity: { ...s.gravity } };
      this.armed = false; this.quietSince = null;
    }
    if (!this.active) return null;
    const p = this.active;
    if (energy > p.peak) Object.assign(p, { peak: energy, at: s.at, acceleration: a, rotation: { ...s.rotation }, gravity: { ...s.gravity } });
    if (s.at - p.start < 60 || (energy >= 0.55 && s.at - p.start < 180)) return null;
    this.active = null; this.last = s.at;
    const tilt = dot(unit(p.gravity), unit(this.gravity));
    const overhead = tilt < 0.55 && Math.abs(p.rotation.x) > Math.abs(p.rotation.z) * 1.3 && Math.abs(p.rotation.x) > 100;
    return { at: p.at, detectedAt: s.at, shot: overhead ? 'serve' : dot(p.rotation, this.reference) >= 0 ? 'forehand' : 'backhand',
      strength: Math.min(1, Math.max(0.12, (p.peak - 0.5) / 3)), rotation: p.rotation,
      detectionMs: s.at - p.at, source: 'motion' };
  }
}
