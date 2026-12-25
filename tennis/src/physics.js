export const GRAVITY = 13.5;
export const NET_HEIGHT = 0.9;
export const COURT = { halfWidth: 4.1, halfLength: 6.4 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Rally {
  constructor() { this.difficulty = 'easy'; this.reset(); }
  reset() {
    this.phase = 'ready'; this.ball = { x: 0, y: 1.1, z: 3.8, vx: 0, vy: 0, vz: 0 };
    this.playerX = 0; this.cpuX = 0; this.bounces = 0; this.lastHitter = null;
    this.message = 'Swing to serve'; this.lastShot = null; this.cpuDelay = 0; this.time = 0;
  }
  setDifficulty(value) { if (['easy','medium','hard'].includes(value)) this.difficulty = value; }
  aim(ball, targetX, targetZ, speed) {
    const dx = targetX - ball.x, dz = targetZ - ball.z;
    const distance = Math.hypot(dx, dz);
    const flight = Math.max(0.58, distance / speed);
    ball.vx = dx / flight; ball.vz = dz / flight;
    ball.vy = (0.18 - ball.y + 0.5 * GRAVITY * flight * flight) / flight;
  }
  swing({ shot = 'forehand', strength = 0.6 } = {}) {
    if (this.phase === 'ready' || this.phase === 'over') {
      this.reset(); this.phase = 'rally'; this.ball = { x: this.playerX, y: 1.35, z: 4.1, vx: 0, vy: 0, vz: 0 };
      this.aim(this.ball, (shot === 'backhand' ? -1 : 1) * 1.1, -3.8, 7 + strength * 3);
      this.lastHitter = 'player'; this.message = 'Serve in play'; this.lastShot = 'serve'; return { hit: true, kind: 'serve' };
    }
    if (shot === 'serve') { this.message = 'Serve after this rally'; return { hit: false }; }
    if (this.phase !== 'rally' || this.ball.vz <= 0 || this.ball.z < 1.2 || this.ball.z > 6.1 || this.ball.y > 3.2 || Math.abs(this.ball.x - this.playerX) > 2.2) {
      this.message = 'Too early or out of reach'; return { hit: false };
    }
    const offset = clamp((this.ball.z - 3.8) / 1.8, -1, 1);
    const side = shot === 'backhand' ? -1 : 1;
    this.aim(this.ball, clamp(side * (1.1 + offset * 2), -3.4, 3.4), -4.1, 7 + strength * 5);
    this.lastHitter = 'player'; this.bounces = 0; this.lastShot = shot;
    this.message = shot + ' return'; return { hit: true, kind: shot };
  }
  finish(text) { this.phase = 'over'; this.message = text + ' · swing to serve again'; this.ball.vx = this.ball.vy = this.ball.vz = 0; }
  step(dt) {
    dt = clamp(dt, 0, 0.035); this.time += dt;
    if (this.phase !== 'rally') return;
    const b = this.ball;
    const target = b.vz > 0 ? clamp(b.x + b.vx * Math.max(0, (4.2 - b.z) / Math.max(1, b.vz)), -3.5, 3.5) : 0;
    this.playerX += clamp(target - this.playerX, -dt * 7.2, dt * 7.2);
    const cpuTarget = b.vz < 0 ? clamp(b.x + b.vx * Math.max(0, (-4.1 - b.z) / Math.min(-1, b.vz)), -3.4, 3.4) : 0;
    const cpuSpeed = { easy: 2.4, medium: 3.7, hard: 5.2 }[this.difficulty];
    this.cpuX += clamp(cpuTarget - this.cpuX, -dt * cpuSpeed, dt * cpuSpeed);
    const oldZ = b.z;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy -= GRAVITY * dt;
    if (oldZ * b.z <= 0 && b.y < NET_HEIGHT) return this.finish('Net');
    if (b.y <= 0.12) {
      if (Math.abs(b.x) > COURT.halfWidth || Math.abs(b.z) > COURT.halfLength) return this.finish('Out');
      b.y = 0.12; this.bounces++;
      if (this.bounces > 1) return this.finish(this.lastHitter === 'player' ? 'Computer missed' : 'You missed');
      b.vy = Math.abs(b.vy) * 0.62;
      this.message = 'Bounce';
    }
    if (this.lastHitter === 'player' && b.vz < 0 && b.z < -2.0 && b.y < 2.6) {
      if (Math.abs(b.x - this.cpuX) < ({ easy: 0.9, medium: 1.25, hard: 1.65 }[this.difficulty])) {
        const chance = { easy: 0.58, medium: 0.83, hard: 0.98 }[this.difficulty];
        if (Math.random() < chance) {
          this.aim(b, clamp(this.playerX + (Math.random() - 0.5) * 3.2, -3.5, 3.5), 4.2, 7 + ({ easy: 0, medium: 1.5, hard: 3 }[this.difficulty]));
          this.lastHitter = 'cpu'; this.bounces = 0; this.message = 'Computer returns';
        } else { this.lastHitter = 'cpu-miss'; }
      }
    }
    if (this.lastHitter === 'cpu' && b.vz > 0 && b.z > 1.2 && b.z < 6.1) this.message = 'Swing now!';
    if (b.z < -7.2 || b.z > 7.2) this.finish(b.z < 0 ? 'Computer missed' : 'You missed');
  }
}
