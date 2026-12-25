export const GRAVITY = 13.5;
export const NET_HEIGHT = 0.9;
export const COURT = { halfWidth: 4.1, halfLength: 6.4 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pointName = ['0', '15', '30', '40'];

export class Rally {
  constructor() {
    this.difficulty = 'easy';
    this.hand = 'right';
    this.points = [0, 0];
    this.winner = null;
    this.reset();
  }
  reset() {
    this.phase = 'ready';
    this.playerX = this.serviceSide === 'right' ? 2.05 : -2.05;
    this.playerZ = 6.9;
    this.ball = { x: this.playerX, y: 1.1, z: this.playerZ, vx: 0, vy: 0, vz: 0 };
    this.cpuX = 0; this.bounces = 0; this.lastHitter = null;
    this.message = 'Serve from the ' + this.serviceSide + ' side';
    this.lastShot = null; this.cpuAttempted = false; this.time = 0;
  }
  setDifficulty(value) { if (['easy', 'medium', 'hard'].includes(value)) this.difficulty = value; }
  setHand(value) { if (value === 'left' || value === 'right') this.hand = value; }
  get serviceSide() { return (this.points[0] + this.points[1]) % 2 === 0 ? 'right' : 'left'; }
  get score() {
    const [you, cpu] = this.points;
    if (this.winner) return { you: 'GAME', cpu: 'GAME', label: this.winner === 'player' ? 'You win' : 'Computer wins' };
    if (you >= 3 && cpu >= 3) {
      if (you === cpu) return { you: '40', cpu: '40', label: 'Deuce' };
      return { you: you > cpu ? 'AD' : '40', cpu: cpu > you ? 'AD' : '40', label: 'Advantage ' + (you > cpu ? 'You' : 'Computer') };
    }
    return { you: pointName[Math.min(you, 3)], cpu: pointName[Math.min(cpu, 3)], label: 'One game match' };
  }
  point(side, reason) {
    if (this.phase !== 'rally') return;
    this.points[side === 'player' ? 0 : 1]++;
    const [you, cpu] = this.points;
    if (Math.max(you, cpu) >= 4 && Math.abs(you - cpu) >= 2) {
      this.winner = you > cpu ? 'player' : 'cpu';
      this.phase = 'gameover';
      this.message = (this.winner === 'player' ? 'You win the game!' : 'Computer wins the game') + ' · Serve for a new game';
    } else {
      this.phase = 'over';
      this.message = (side === 'player' ? 'Your point' : 'Computer point') + ' · ' + reason + ' · Serve again';
    }
    this.ball.vx = this.ball.vy = this.ball.vz = 0;
    this.playerX = this.serviceSide === 'right' ? 2.05 : -2.05;
    this.playerZ = 6.9;
  }
  finish(reason) { this.point(this.lastHitter === 'player' ? 'cpu' : 'player', reason); }
  aim(ball, targetX, targetZ, speed) {
    const dx = targetX - ball.x, dz = targetZ - ball.z;
    const flight = Math.max(.75, Math.hypot(dx, dz) / speed);
    ball.vx = dx / flight; ball.vz = dz / flight;
    ball.vy = (.18 - ball.y + .5 * GRAVITY * flight * flight) / flight;
  }
  expectedShot() {
    const side = this.ball.x - this.playerX;
    if (Math.abs(side) < .33) return null;
    return (side > 0) === (this.hand === 'right') ? 'forehand' : 'backhand';
  }
  swing({ shot = 'forehand', strength = .6 } = {}) {
    if (this.phase === 'ready' || this.phase === 'over' || this.phase === 'gameover') {
      if (shot !== 'serve') { this.message = 'Use Serve to start'; return { hit: false, reason: 'serve' }; }
      if (this.phase === 'gameover') this.points = [0, 0];
      this.winner = null; this.reset(); this.phase = 'rally';
      this.ball = { x: this.playerX, y: 1.35, z: this.playerZ, vx: 0, vy: 0, vz: 0 };
      this.aim(this.ball, this.serviceSide === 'right' ? -1.9 : 1.9, -2.6, 6.6 + strength * 1.5);
      this.lastHitter = 'player'; this.message = 'Cross-court serve in play'; this.lastShot = 'serve';
      return { hit: true, kind: 'serve' };
    }
    if (shot === 'serve') { this.message = 'Serve after this point'; return { hit: false }; }
    const b = this.ball;
    if (this.phase !== 'rally' || this.lastHitter !== 'cpu' || b.vz <= 0 || b.z < 1.5 || b.z > 6.1 || b.y > 2.9 || Math.abs(b.x - this.playerX) > 1.8) {
      this.message = 'Wait until the ball is near'; return { hit: false };
    }
    const expected = this.expectedShot();
    if (expected && shot !== expected) {
      this.message = 'Use ' + expected + ' on this side'; return { hit: false, reason: 'side' };
    }
    const offset = clamp((b.z - 3.8) / 2, -1, 1);
    this.aim(b, clamp((shot === 'forehand' ? 1 : -1) * (1.1 + offset), -3.2, 3.2), -3.8, 6.1 + strength * 2.3);
    const bounced = this.bounces > 0;
    this.lastHitter = 'player'; this.bounces = 0; this.cpuAttempted = false; this.lastShot = shot;
    this.message = shot + (bounced ? ' after bounce' : ' volley');
    return { hit: true, kind: shot };
  }
  step(dt) {
    dt = clamp(dt, 0, .035); this.time += dt;
    if (this.phase !== 'rally') return;
    const b = this.ball;
    this.playerZ += clamp(4.55 - this.playerZ, -dt * 3.1, dt * 3.1);
    const landingX = clamp(b.x + b.vx * Math.max(0, (4.4 - b.z) / Math.max(1, b.vz)), -3.2, 3.2);
    const target = b.vz > 0 ? clamp(landingX - Math.sign(landingX || 1) * .7, -3.2, 3.2) : 0;
    this.playerX += clamp(target - this.playerX, -dt * 3.8, dt * 3.8);
    const cpuTarget = b.vz < 0 ? clamp(b.x + b.vx * Math.max(0, (-4 - b.z) / Math.min(-1, b.vz)), -3.2, 3.2) : 0;
    const cpuSpeed = { easy: 1.8, medium: 2.7, hard: 3.7 }[this.difficulty];
    this.cpuX += clamp(cpuTarget - this.cpuX, -dt * cpuSpeed, dt * cpuSpeed);
    const oldZ = b.z;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy -= GRAVITY * dt;
    if (oldZ * b.z <= 0 && b.y < NET_HEIGHT) return this.finish('Net');
    if (b.y <= .12 && b.vy < 0) {
      if (Math.abs(b.x) > COURT.halfWidth || Math.abs(b.z) > COURT.halfLength) return this.finish('Out');
      b.y = .12; this.bounces++;
      if (this.bounces > 1) return this.point(this.lastHitter === 'player' ? 'player' : 'cpu', 'Two bounces');
      b.vy = Math.abs(b.vy) * .66;
      this.message = 'Bounce';
    }
    if (this.lastHitter === 'player' && this.bounces === 1 && !this.cpuAttempted && b.vz < 0 && b.z < -2.2 && b.y < 2.4 && Math.abs(b.x - this.cpuX) < ({ easy: 1, medium: 1.35, hard: 1.7 }[this.difficulty])) {
      this.cpuAttempted = true;
      const chance = { easy: .56, medium: .81, hard: .96 }[this.difficulty];
      if (Math.random() < chance) {
        const x = clamp((Math.random() - .5) * 5.8, -3.3, 3.3);
        this.aim(b, x, 4, 5.8 + ({ easy: 0, medium: .7, hard: 1.4 }[this.difficulty]));
        this.lastHitter = 'cpu'; this.bounces = 0; this.message = 'Computer returns';
      }
    }
    if (this.lastHitter === 'cpu' && b.vz > 0 && b.z > 1.5 && b.z < 6.1 && b.y < 2.9) {
      this.message = (this.bounces ? 'Bounce · ' : 'Volley · ') + (this.expectedShot() || 'Swing') + ' now!';
    }
    if (b.z < -7.2 || b.z > 7.2) this.point(b.z < 0 ? 'player' : 'cpu', 'Missed');
  }
}
