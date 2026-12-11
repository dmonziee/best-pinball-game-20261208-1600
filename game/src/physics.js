// Ball physics: fixed-substep integration, capsule flippers with surface
// velocity, segment walls, round bumpers and posts. Events are reported to
// the rules layer, which owns all scoring.
import { BALL_RADIUS, GRAVITY, MAX_BALL_SPEED, clamp } from './config.js';
import { BUMPERS, COLLIDERS, FLIPPERS, POSTS } from './table.js';

export function makeBall(x, y, vx = 0, vy = 0) {
  return {
    x, y, vx, vy, r: BALL_RADIUS, state: 'play',
    spin: 0, trail: [], sensorCooldowns: new Map(), stuckTime: 0,
  };
}

export function makeFlippers() {
  return FLIPPERS.map((def) => ({ ...def, angle: def.rest, omega: 0, pressed: false }));
}

export function flipperTip(f) {
  return { x: f.pivotX + Math.cos(f.angle) * f.length, y: f.pivotY + Math.sin(f.angle) * f.length };
}

export function updateFlippers(flippers, input, dt) {
  for (const f of flippers) {
    f.pressed = f.id === 'left' ? input.left : input.right;
    const target = f.pressed ? f.active : f.rest;
    const speed = f.pressed ? 26 : 15; // radians per second: snap up, settle down
    const before = f.angle;
    const delta = clamp(target - f.angle, -speed * dt, speed * dt);
    f.angle += delta;
    f.omega = dt > 0 ? (f.angle - before) / dt : 0;
  }
}

function closestOnSegment(px, py, s) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - s.x1) * dx + (py - s.y1) * dy) / len2, 0, 1);
  return { x: s.x1 + dx * t, y: s.y1 + dy * t, t };
}

function collideSegment(ball, s, events) {
  const c = closestOnSegment(ball.x, ball.y, s);
  let nx = ball.x - c.x, ny = ball.y - c.y;
  const dist = Math.hypot(nx, ny);
  const minDist = ball.r + s.radius;
  if (dist >= minDist || dist === 0) return;
  nx /= dist; ny /= dist;
  ball.x = c.x + nx * minDist;
  ball.y = c.y + ny * minDist;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + s.rest) * vn * nx;
    ball.vy -= (1 + s.rest) * vn * ny;
    // A whisper of tangential friction so rails feel like polished steel.
    const tx = -ny, ty = nx;
    const vt = ball.vx * tx + ball.vy * ty;
    ball.vx -= vt * 0.012 * tx;
    ball.vy -= vt * 0.012 * ty;
    if (s.kind.startsWith('sling') && vn < -60) {
      ball.vx += nx * 430; ball.vy += ny * 430 - 120;
      events.push({ kind: s.kind, id: s.id, ball, impact: -vn });
    } else if (s.kind === 'drop' || s.kind === 'standup') {
      events.push({ kind: s.kind, id: s.id, ball, impact: -vn });
    } else if (vn < -260) {
      events.push({ kind: 'wall', id: s.id, ball, impact: -vn });
    }
  }
}

function collideCircle(ball, c, rest, events, kind) {
  let nx = ball.x - c.x, ny = ball.y - c.y;
  const dist = Math.hypot(nx, ny);
  const minDist = ball.r + c.r;
  if (dist >= minDist || dist === 0) return;
  nx /= dist; ny /= dist;
  ball.x = c.x + nx * minDist;
  ball.y = c.y + ny * minDist;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn >= 0) return;
  if (kind === 'bumper') {
    const kick = Math.max(640, -vn * 1.25);
    ball.vx = ball.vx - vn * nx + nx * kick;
    ball.vy = ball.vy - vn * ny + ny * kick;
    events.push({ kind, id: c.id, ball, impact: -vn });
  } else {
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
    if (vn < -220) events.push({ kind: 'post', id: '', ball, impact: -vn });
  }
}

function collideFlipper(ball, f, events) {
  const tip = flipperTip(f);
  const seg = { x1: f.pivotX, y1: f.pivotY, x2: tip.x, y2: tip.y, radius: 12 };
  const c = closestOnSegment(ball.x, ball.y, seg);
  let nx = ball.x - c.x, ny = ball.y - c.y;
  const dist = Math.hypot(nx, ny);
  const minDist = ball.r + seg.radius;
  if (dist >= minDist || dist === 0) return;
  nx /= dist; ny /= dist;
  ball.x = c.x + nx * minDist;
  ball.y = c.y + ny * minDist;
  // Surface velocity of the bat at the contact point: omega crossed with the
  // radius from the pivot. This is what throws the ball up the table.
  const rx = c.x - f.pivotX, ry = c.y - f.pivotY;
  const svx = -f.omega * ry, svy = f.omega * rx;
  const rvx = ball.vx - svx, rvy = ball.vy - svy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const rest = Math.abs(f.omega) > 2 ? 0.32 : 0.18;
    ball.vx = svx + rvx - (1 + rest) * vn * nx;
    ball.vy = svy + rvy - (1 + rest) * vn * ny;
    if (Math.abs(f.omega) > 4) events.push({ kind: 'flipper', id: f.id, ball, impact: Math.abs(f.omega) * 30 });
  } else if (Math.abs(f.omega) > 2) {
    // Bat sweeping into a resting ball still launches it.
    ball.vx += svx * 0.55; ball.vy += svy * 0.55;
  }
}

export function stepBall(ball, dt, flippers, activeDrops, events) {
  ball.vy += GRAVITY * dt;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > MAX_BALL_SPEED) {
    ball.vx *= MAX_BALL_SPEED / speed;
    ball.vy *= MAX_BALL_SPEED / speed;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += ball.vx * dt * 0.02;
  for (const s of COLLIDERS) {
    if (s.kind === 'drop' && !activeDrops.has(s.id)) continue;
    collideSegment(ball, s, events);
  }
  for (const b of BUMPERS) collideCircle(ball, b, 0.9, events, 'bumper');
  for (const p of POSTS) collideCircle(ball, p, 0.55, events, 'post');
  for (const f of flippers) collideFlipper(ball, f, events);
}

export function collideBalls(a, b) {
  let nx = b.x - a.x, ny = b.y - a.y;
  const dist = Math.hypot(nx, ny);
  const minDist = a.r + b.r;
  if (dist >= minDist || dist === 0) return;
  nx /= dist; ny /= dist;
  const push = (minDist - dist) / 2;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return;
  const impulse = -vn * 0.92;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
}
