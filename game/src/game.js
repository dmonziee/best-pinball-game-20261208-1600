// Rules and state for Neon Abyss: balls, scoring, modes, locks, multiball,
// jackpot, ball save, tilt and the end-of-ball bonus. Physics reports hits;
// this layer decides what they are worth.
import { TABLE, clamp, pointOnQuadratic } from './config.js';
import { RAMP_ENTRY, RAMP_PATH, ROLLOVERS, SCOOP, SPINNER, PLUNGER } from './table.js';
import { makeBall, makeFlippers, updateFlippers, stepBall, collideBalls } from './physics.js';

const LETTERS = ['A', 'B', 'Y', 'S', 'S'];

export class Game {
  constructor(sound) {
    this.sound = sound;
    this.high = 0;
    try { this.high = Number(localStorage.getItem('neon-abyss-high') || 0); } catch { /* hosted copy may block storage */ }
    this.reset(true);
  }

  reset(attract = false) {
    this.state = attract ? 'attract' : 'ready';
    this.score = 0;
    this.ballNumber = 1;
    this.balls = [];
    this.flippers = makeFlippers();
    this.letters = new Set();
    this.multiplier = 1;
    this.bonusUnits = 0;
    this.activeDrops = new Set(['drop-0', 'drop-1', 'drop-2']);
    this.standupsHit = new Set();
    this.locks = 0;
    this.lockLit = false;
    this.multiball = false;
    this.jackpotLit = false;
    this.jackpotOnRamp = true;
    this.combo = 0;
    this.comboUntil = 0;
    this.message = attract ? 'PRESS ENTER OR CLICK TO PLAY' : 'HOLD SPACE, RELEASE TO LAUNCH';
    this.messageUntil = 0;
    this.popups = [];
    this.particles = [];
    this.flashes = new Map();
    this.time = 0;
    this.plungerPower = 0;
    this.charging = false;
    this.ballSaveUntil = 0;
    this.ballSaveUsed = false;
    this.tiltWarnings = 0;
    this.tiltUntil = 0;
    this.tilted = false;
    this.extraBallLit = false;
    this.extraBalls = 0;
    this.skillLane = 2;
    this.drainTimer = 0;
    this.frozen = false;
    this.prevInput = { left: false, right: false, plunger: false };
    if (!attract) this.serveBall();
  }

  start() {
    this.sound.unlock();
    this.reset(false);
    this.say('BALL 1 — LIGHT A-B-Y-S-S', 3);
  }

  serveBall() {
    this.balls = [makeBall(PLUNGER.x, PLUNGER.y)];
    this.balls[0].state = 'plunger';
    this.state = 'ready';
    this.plungerPower = 0;
    this.charging = false;
    this.skillLane = (this.ballNumber + this.locks) % ROLLOVERS.length;
    this.ballSaveUsed = false;
  }

  say(text, seconds = 2.4) {
    this.message = text;
    this.messageUntil = this.time + seconds;
  }

  addScore(points, x, y, label = '') {
    const total = Math.round(points * this.multiplier);
    this.score += total;
    if (x !== undefined) {
      this.popups.push({ x, y, text: label || `+${total.toLocaleString('en-US')}`, born: this.time, life: 1.15 });
    }
    return total;
  }

  burst(x, y, color, count = 16, speed = 260) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + this.time;
      const v = speed * (0.35 + ((i * 37) % 10) / 14);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, born: this.time, life: 0.55, color });
    }
  }

  flash(id) { this.flashes.set(id, this.time); }

  primaryAction() {
    this.sound.unlock();
    if (this.state === 'attract' || this.state === 'gameover') this.start();
  }

  nudge(direction) {
    if (this.state !== 'play' || this.tilted) return;
    for (const ball of this.balls) {
      if (ball.state === 'play') { ball.vx += direction * 150; ball.vy -= 55; }
    }
    this.tiltWarnings++;
    this.say(this.tiltWarnings >= 3 ? 'TILT!' : `DANGER ${this.tiltWarnings}/3`, 1.4);
    if (this.tiltWarnings >= 3) {
      this.tilted = true;
      this.sound.tilt();
    }
    this.tiltUntil = this.time + 5;
  }

  launch(power) {
    const ball = this.balls[0];
    if (!ball || ball.state !== 'plunger') return;
    ball.state = 'play';
    ball.vy = -(1120 + power * 820);
    ball.vx = -18;
    this.state = 'play';
    this.ballSaveUntil = this.time + 9;
    this.sound.launch(power);
    this.say('SKILL SHOT: ' + LETTERS[this.skillLane] + ' LANE', 2);
  }

  update(dt, input) {
    if (this.frozen) return;
    this.time += dt;
    this.sound.updateMusic(dt, this.state === 'play' || this.state === 'ready');
    if (this.time > this.tiltUntil && !this.tilted) this.tiltWarnings = 0;
    this.popups = this.popups.filter((p) => this.time - p.born < p.life);
    this.particles = this.particles.filter((p) => this.time - p.born < p.life);
    for (const p of this.particles) {
      const age = dt;
      p.x += p.vx * age; p.y += p.vy * age; p.vy += 520 * age;
    }

    const flipInput = this.tilted ? { left: false, right: false } : input;
    if ((input.left && !this.prevInput.left) || (input.right && !this.prevInput.right)) {
      if (this.state === 'play' || this.state === 'ready') this.sound.flipper();
    }
    updateFlippers(this.flippers, flipInput, dt);

    if (this.state === 'ready') {
      if (input.plunger) {
        this.charging = true;
        this.plungerPower = clamp(this.plungerPower + dt / 1.15, 0, 1);
      } else if (this.charging) {
        this.charging = false;
        this.launch(Math.max(0.22, this.plungerPower));
        this.plungerPower = 0;
      }
    }

    if (this.state === 'drain') {
      this.drainTimer -= dt;
      if (this.drainTimer <= 0) this.nextBall();
    }

    if (this.state === 'play' || this.state === 'ready') {
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const sub = dt / steps;
      for (let i = 0; i < steps; i++) this.stepPhysics(sub);
      for (let i = 0; i < this.balls.length; i++) {
        for (let j = i + 1; j < this.balls.length; j++) collideBalls(this.balls[i], this.balls[j]);
      }
      this.checkDrains();
    }
    this.prevInput = { ...input };
  }

  stepPhysics(dt) {
    const events = [];
    for (const ball of this.balls) {
      if (ball.state === 'ramp') { this.updateRampBall(ball, dt); continue; }
      if (ball.state === 'scoop') { this.updateScoopBall(ball, dt); continue; }
      if (ball.state !== 'play') continue;
      const prevY = ball.y;
      stepBall(ball, dt, this.flippers, this.activeDrops, events);
      ball.trail.unshift({ x: ball.x, y: ball.y });
      if (ball.trail.length > 14) ball.trail.pop();
      this.checkSensors(ball, prevY);
      // A weak plunge settles back onto the plunger for another try.
      if (ball.x > TABLE.plungerLeft && ball.y > 600 && Math.abs(ball.vy) < 130 && !this.multiball) {
        ball.state = 'plunger';
        ball.x = PLUNGER.x; ball.y = PLUNGER.y; ball.vx = 0; ball.vy = 0;
        this.state = 'ready';
        this.say('TOO SOFT — PLUNGE AGAIN', 1.8);
      }
      // Anti-stuck: a ball resting somewhere odd gets a gentle reef current.
      if (Math.hypot(ball.vx, ball.vy) < 26 && ball.y < 620) {
        ball.stuckTime += dt;
        if (ball.stuckTime > 1.6) { ball.vx += ball.x < TABLE.centerX ? 190 : -190; ball.vy -= 120; ball.stuckTime = 0; }
      } else ball.stuckTime = 0;
    }
    for (const event of events) this.handleHit(event);
  }

  sensorReady(ball, key, cooldown) {
    const last = ball.sensorCooldowns.get(key) || -99;
    if (this.time - last < cooldown) return false;
    ball.sensorCooldowns.set(key, this.time);
    return true;
  }

  checkSensors(ball, prevY) {
    // Top rollover lanes A-B-Y-S-S.
    if (ball.vy > 40 && prevY < 122 && ball.y >= 122 && ball.x < TABLE.plungerLeft) {
      const lane = ROLLOVERS.find((l) => ball.x >= l.left && ball.x < l.right);
      if (lane && this.sensorReady(ball, lane.id, 1.2)) this.hitRollover(lane, ball);
    }
    // Inlane / outlane rollovers.
    if (ball.vy > 60 && prevY < 578 && ball.y >= 578) {
      if (ball.x > 388 && ball.x < 434 && this.sensorReady(ball, 'out-l', 1.5)) {
        this.addScore(5000, 411, 560, 'OUTLANE +5,000'); this.bonusUnits++;
      } else if (ball.x >= 434 && ball.x < 478 && this.sensorReady(ball, 'in-l', 1.5)) {
        this.addScore(2500, 452, 560, 'INLANE'); this.flash('inlane-left');
      } else if (ball.x > 758 && ball.x <= 802 && this.sensorReady(ball, 'in-r', 1.5)) {
        this.addScore(2500, 784, 560, 'INLANE'); this.flash('inlane-right');
      } else if (ball.x > 802 && ball.x < 848 && this.sensorReady(ball, 'out-r', 1.5)) {
        this.addScore(5000, 825, 560, 'OUTLANE +5,000'); this.bonusUnits++;
      }
    }
    // Spinner in the left orbit.
    if (Math.hypot(ball.x - SPINNER.x, ball.y - SPINNER.y) < SPINNER.r &&
        Math.hypot(ball.vx, ball.vy) > 320 && this.sensorReady(ball, 'spinner', 0.22)) {
      this.addScore(750, SPINNER.x, SPINNER.y - 34);
      this.flash('spinner');
      this.sound.rollover();
    }
    // Reef ramp entrance: only a committed upward shot climbs it.
    if (Math.hypot(ball.x - RAMP_ENTRY.x, ball.y - RAMP_ENTRY.y) < RAMP_ENTRY.r &&
        ball.vy < -240 && this.sensorReady(ball, 'ramp', 1)) {
      ball.state = 'ramp';
      ball.rampT = 0;
      this.collectMajorShot('ramp', ball);
    }
    // Kraken Maw scoop.
    if (Math.hypot(ball.x - SCOOP.x, ball.y - SCOOP.y) < SCOOP.r &&
        Math.hypot(ball.vx, ball.vy) < 980 && this.sensorReady(ball, 'scoop', 1)) {
      ball.state = 'scoop';
      ball.scoopT = 0;
      ball.x = SCOOP.x; ball.y = SCOOP.y; ball.vx = 0; ball.vy = 0;
      this.collectMajorShot('scoop', ball);
    }
  }

  hitRollover(lane, ball) {
    const index = ROLLOVERS.indexOf(lane);
    const skill = index === this.skillLane && this.time < this.ballSaveUntil;
    this.letters.add(index);
    this.flash(lane.id);
    this.sound.rollover();
    this.addScore(skill ? 50000 : 5000, lane.x, lane.y + 34, skill ? 'SKILL SHOT!' : lane.letter + ' LIT');
    this.burst(lane.x, lane.y, '#7df9ff', 12, 180);
    if (this.letters.size >= LETTERS.length) {
      this.letters.clear();
      this.multiplier = Math.min(5, this.multiplier + 1);
      this.bonusUnits += 5;
      this.say(`ABYSS COMPLETE — ${this.multiplier}X MULTIPLIER`, 3);
      this.sound.jackpot();
    }
  }

  majorCombo() {
    this.combo = this.time < this.comboUntil ? this.combo + 1 : 1;
    this.comboUntil = this.time + 6;
    return this.combo;
  }

  collectMajorShot(kind, ball) {
    const combo = this.majorCombo();
    const comboBonus = combo > 1 ? combo * 5000 : 0;
    if (this.multiball && this.jackpotLit &&
        ((kind === 'ramp' && this.jackpotOnRamp) || (kind === 'scoop' && !this.jackpotOnRamp))) {
      this.jackpotLit = false;
      this.jackpotOnRamp = !this.jackpotOnRamp;
      this.addScore(250000 + comboBonus, ball.x, ball.y - 46, 'JACKPOT!');
      this.say(this.jackpotOnRamp ? 'JACKPOT MOVES TO THE RAMP' : 'JACKPOT MOVES TO THE MAW', 3);
      this.burst(ball.x, ball.y, '#ffd166', 42, 420);
      this.sound.jackpot();
      this.jackpotLit = true;
      return;
    }
    if (kind === 'ramp') {
      this.addScore(25000 + comboBonus, ball.x, ball.y - 42, combo > 1 ? `RAMP COMBO x${combo}` : 'REEF RAMP');
      this.bonusUnits += 2;
      this.flash('reef-ramp');
      this.sound.ramp();
      if (this.rampStreak === undefined) this.rampStreak = 0;
      this.rampStreak++;
      if (this.rampStreak >= 3 && !this.extraBallLit) {
        this.extraBallLit = true;
        this.say('EXTRA BALL LIT AT THE MAW', 3);
      }
    } else {
      this.sound.scoop();
      this.flash('kraken-maw');
      if (this.extraBallLit && !this.multiball) {
        this.extraBallLit = false;
        this.extraBalls++;
        this.addScore(50000, ball.x, ball.y - 44, 'EXTRA BALL!');
        this.say('EXTRA BALL AWARDED', 3);
        this.sound.jackpot();
      } else if (this.lockLit && !this.multiball && this.locks < 2) {
        this.locks++;
        this.lockLit = false;
        this.addScore(30000, ball.x, ball.y - 44, `BALL ${this.locks} LOCKED`);
        this.say(this.locks >= 2 ? 'THE KRAKEN WAKES…' : 'ONE MORE LOCK FOR MULTIBALL', 3);
        ball.locked = true;
      } else {
        this.addScore(15000 + comboBonus, ball.x, ball.y - 42, 'KRAKEN MAW');
        this.bonusUnits++;
      }
    }
  }

  updateRampBall(ball, dt) {
    ball.rampT += dt / 0.9;
    const t = clamp(ball.rampT, 0, 1);
    const p = t < 0.5
      ? pointOnQuadratic(RAMP_PATH[0], RAMP_PATH[1], RAMP_PATH[2], t * 2)
      : pointOnQuadratic(RAMP_PATH[2], RAMP_PATH[3], RAMP_PATH[4], (t - 0.5) * 2);
    ball.x = p.x; ball.y = p.y;
    ball.trail.unshift({ x: ball.x, y: ball.y });
    if (ball.trail.length > 14) ball.trail.pop();
    if (t >= 1) {
      ball.state = 'play';
      ball.vx = -70; ball.vy = 240;
    }
  }

  updateScoopBall(ball, dt) {
    ball.scoopT += dt;
    if (ball.scoopT < 0.85) return;
    if (ball.locked) {
      ball.locked = false;
      this.balls = this.balls.filter((b) => b !== ball);
      if (this.locks >= 2) this.startMultiball();
      else this.serveBall();
      return;
    }
    ball.state = 'play';
    ball.vx = -330; ball.vy = -430;
    this.say('THE MAW SPITS IT BACK', 1.4);
  }

  startMultiball() {
    this.multiball = true;
    this.jackpotLit = true;
    this.jackpotOnRamp = true;
    this.locks = 0;
    this.state = 'play';
    this.balls = [
      makeBall(SCOOP.x, SCOOP.y, -360, -520),
      makeBall(PLUNGER.x, PLUNGER.y, 0, -1760),
      makeBall(500, 300, 260, -240),
    ];
    this.say('KRAKEN MULTIBALL — JACKPOT ON THE RAMP', 3.6);
    this.sound.multiball();
    this.burst(SCOOP.x, SCOOP.y, '#ff5da2', 48, 460);
  }

  handleHit(event) {
    const { kind, id, ball } = event;
    if (kind === 'bumper') {
      this.flash(id);
      this.addScore(1000, ball.x, ball.y - 26);
      this.burst(ball.x, ball.y, '#7df9ff', 10, 220);
      this.sound.bumper();
    } else if (kind.startsWith('sling')) {
      this.flash(kind);
      this.addScore(500, ball.x, ball.y - 24);
      this.sound.sling();
    } else if (kind === 'drop') {
      if (this.activeDrops.has(id)) {
        this.activeDrops.delete(id);
        this.flash(id);
        this.addScore(10000, ball.x + 30, ball.y, 'DROP TARGET');
        this.bonusUnits++;
        this.sound.target();
        this.burst(ball.x, ball.y, '#ffd166', 18, 280);
        if (this.activeDrops.size === 0) {
          this.lockLit = true;
          this.say('TARGET BANK DOWN — LOCK IS LIT', 3);
          this.activeDrops = new Set(['drop-0', 'drop-1', 'drop-2']);
        }
      }
    } else if (kind === 'standup') {
      this.flash(id);
      this.standupsHit.add(id);
      this.addScore(7500, ball.x - 34, ball.y, 'STANDUP');
      this.sound.target();
      if (this.standupsHit.size >= 2) {
        this.standupsHit.clear();
        this.ballSaveUntil = Math.max(this.ballSaveUntil, this.time + 10);
        this.say('TIDE SHIELD — BALL SAVE LIT', 2.6);
      }
    } else if (kind === 'wall' || kind === 'post') {
      this.sound.noise(0.03, 0.04, 1200);
    }
  }

  checkDrains() {
    const drained = this.balls.filter((b) => b.state === 'play' && b.y > TABLE.drainY);
    if (!drained.length) return;
    this.balls = this.balls.filter((b) => !drained.includes(b));
    if (this.multiball) {
      if (this.balls.length <= 1) {
        this.multiball = false;
        this.jackpotLit = false;
        this.say('MULTIBALL OVER — SINGLE BALL', 2.6);
      }
      if (this.balls.length) return;
    }
    if (this.balls.length) return;
    if (!this.ballSaveUsed && this.time < this.ballSaveUntil && !this.tilted) {
      this.ballSaveUsed = true;
      this.say('BALL SAVED BY THE TIDE', 2.6);
      this.sound.jackpot();
      this.serveBall();
      return;
    }
    this.sound.drain();
    const bonus = (this.bonusUnits * 1000 + this.letters.size * 2500) * this.multiplier;
    if (bonus > 0 && !this.tilted) {
      this.score += bonus;
      this.say(`END-OF-BALL BONUS ${bonus.toLocaleString('en-US')}`, 2.8);
    } else this.say(this.tilted ? 'TILTED BALL — NO BONUS' : 'BALL DRAINED', 2.4);
    this.state = 'drain';
    this.drainTimer = 1.5;
  }

  nextBall() {
    this.bonusUnits = 0;
    this.multiplier = 1;
    this.combo = 0;
    this.rampStreak = 0;
    this.tilted = false;
    this.tiltWarnings = 0;
    if (this.extraBalls > 0) {
      this.extraBalls--;
      this.say('SHOOT THE EXTRA BALL', 2.6);
      this.serveBall();
      return;
    }
    this.ballNumber++;
    if (this.ballNumber > 3) {
      this.state = 'gameover';
      this.balls = [];
      if (this.score > this.high) {
        this.high = this.score;
        try { localStorage.setItem('neon-abyss-high', String(this.high)); } catch { /* ignore */ }
      }
      this.say('THE REEF KEEPS ITS TREASURE', 4);
      return;
    }
    this.say(`BALL ${this.ballNumber}`, 2.2);
    this.serveBall();
  }

  // Deterministic showcase states for the entry screenshots: real game
  // states, frozen mid-action so each shot reads at a glance.
  applyShot(name) {
    this.reset(false);
    this.frozen = true;
    this.time = 12.5;
    this.score = 4820500;
    this.high = Math.max(this.high, 7250000);
    this.letters = new Set([0, 1, 3]);
    this.multiplier = 3;
    this.lockLit = true;
    this.messageUntil = 99;
    if (name === 'cover') {
      this.state = 'play';
      this.ballNumber = 2;
      this.locks = 1;
      this.balls = [makeBall(618, 292, 240, -420), makeBall(474, 470, -180, 300)];
      this.message = 'LOCK IS LIT — FEED THE KRAKEN MAW';
    } else if (name === 'play') {
      this.state = 'play';
      this.ballNumber = 3;
      this.multiball = true;
      this.jackpotLit = true;
      this.letters = new Set([0, 1, 2, 3]);
      this.balls = [
        makeBall(560, 330, 320, -260), makeBall(742, 430, -280, 180),
        makeBall(618, 560, 120, -520),
      ];
      this.message = 'KRAKEN MULTIBALL — JACKPOT ON THE RAMP';
      this.popups = [{ x: 618, y: 250, text: 'JACKPOT LIT', born: 12.1, life: 2 }];
    } else if (name === 'ramp') {
      this.state = 'play';
      this.ballNumber = 2;
      this.multiball = true;
      this.jackpotLit = true;
      const ball = makeBall(0, 0);
      ball.state = 'ramp';
      ball.rampT = 0.42;
      const p = pointOnQuadratic(RAMP_PATH[0], RAMP_PATH[1], RAMP_PATH[2], 0.84);
      ball.x = p.x; ball.y = p.y;
      this.balls = [ball, makeBall(700, 560, -160, -300)];
      this.message = 'REEF RAMP — JACKPOT 250,000';
      this.popups = [{ x: p.x, y: p.y - 44, text: 'JACKPOT!', born: 12.1, life: 2 }];
    } else if (name === 'end') {
      this.state = 'gameover';
      this.ballNumber = 3;
      this.balls = [];
      this.score = 9842750;
      this.message = 'THE REEF KEEPS ITS TREASURE';
    }
    for (const ball of this.balls) {
      ball.trail = Array.from({ length: 10 }, (_, i) => ({
        x: ball.x - ball.vx * i * 0.012, y: ball.y - ball.vy * i * 0.012,
      }));
    }
  }
}
