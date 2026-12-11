// Canvas rendering for Neon Abyss: cabinet art, the reef table, lit inserts,
// HUD panels and overlays. Everything is drawn from code — no image assets.
import { VIEW, TABLE, formatScore, seededRandom, pointOnQuadratic } from './config.js';
import { BUMPERS, DROP_TARGETS, RAMP_ENTRY, RAMP_PATH, ROLLOVERS, SCOOP, SPINNER, STANDUPS } from './table.js';
import { flipperTip } from './physics.js';

const INK = '#e8fbff';
const DIM = '#8fd8e8';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color = INK, align = 'center', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function glowCircle(ctx, x, y, r, color, alpha = 0.5) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBackdrop(ctx, game) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#062a52'); g.addColorStop(0.55, '#03162f'); g.addColorStop(1, '#01040d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // God-rays through deep water.
  ctx.save();
  ctx.globalAlpha = 0.10;
  ctx.fillStyle = '#7df9ff';
  for (let i = 0; i < 5; i++) {
    const x = 120 + i * 260 + Math.sin(game.time * 0.3 + i) * 18;
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 70, 0); ctx.lineTo(x + 190, 720); ctx.lineTo(x + 40, 720);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Seeded bubbles drifting up both side panels.
  const rand = seededRandom(4242);
  ctx.save();
  for (let i = 0; i < 70; i++) {
    const side = rand() < 0.5 ? rand() * 330 : 950 + rand() * 320;
    const speed = 14 + rand() * 30;
    const y = 720 - ((rand() * 760 + game.time * speed) % 760);
    const r = 1.5 + rand() * 4.5;
    ctx.globalAlpha = 0.16 + rand() * 0.3;
    ctx.strokeStyle = '#bffbff';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(side, y, r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  drawCoral(ctx, 10, 724, 0.72, '#ff5da2');
  drawCoral(ctx, 96, 724, 0.5, '#ff9f43');
  drawCoral(ctx, 1270, 724, -0.7, '#2ee6a8');
  drawCoral(ctx, 1172, 724, -0.48, '#ff5da2');
}

function drawCoral(ctx, x, baseY, scale, color) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  const branches = [[0, 0, -8, -90, 13], [-6, -52, -42, -104, 9], [-4, -70, 30, -122, 9], [2, -30, 44, -66, 8]];
  for (const [x1, y1, x2, y2, w] of branches) {
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(x1 + (x2 - x1) * 0.3, y1 + (y2 - y1) * 0.6, x2, y2); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x2, y2, w * 0.62, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawTentacle(ctx, points, width, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  ctx.bezierCurveTo(points[1][0], points[1][1], points[2][0], points[2][1], points[3][0], points[3][1]);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,210,235,.75)';
  for (let i = 1; i <= 6; i++) {
    const t = i / 7;
    const p = pointOnQuadratic(
      { x: points[0][0], y: points[0][1] },
      { x: (points[1][0] + points[2][0]) / 2, y: (points[1][1] + points[2][1]) / 2 },
      { x: points[3][0], y: points[3][1] }, t);
    ctx.beginPath(); ctx.arc(p.x, p.y, width * 0.20 * (1 - t * 0.5), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function tablePath(ctx, inset = 0) {
  const left = TABLE.left + inset, right = TABLE.right - inset;
  ctx.beginPath();
  ctx.moveTo(left, 704 - inset);
  ctx.lineTo(left, 214);
  ctx.ellipse(640, 214, 260 - inset, 198 - inset, 0, Math.PI, 0, false);
  ctx.lineTo(right, 704 - inset);
  ctx.closePath();
}

function drawTable(ctx, game) {
  // Cabinet rails.
  tablePath(ctx, -10);
  const rail = ctx.createLinearGradient(370, 0, 910, 720);
  rail.addColorStop(0, '#8a5a2b'); rail.addColorStop(0.5, '#d9a441'); rail.addColorStop(1, '#6e421c');
  ctx.fillStyle = rail; ctx.fill();
  tablePath(ctx, 0);
  const felt = ctx.createRadialGradient(618, 300, 80, 618, 420, 560);
  felt.addColorStop(0, '#0b5f7a'); felt.addColorStop(0.55, '#073a63'); felt.addColorStop(1, '#041a38');
  ctx.fillStyle = felt; ctx.fill();
  ctx.save();
  tablePath(ctx, 2);
  ctx.clip();
  // Kraken silhouette brooding behind the bumpers.
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#2a0a4a';
  ctx.beginPath(); ctx.ellipse(618, 330, 150, 118, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  drawTentacle(ctx, [[500, 400], [414, 470], [452, 560], [398, 648]], 24, 'rgba(122,44,191,.42)');
  drawTentacle(ctx, [[736, 400], [822, 470], [784, 560], [838, 648]], 24, 'rgba(122,44,191,.42)');
  drawTentacle(ctx, [[560, 430], [516, 530], [574, 596], [536, 676]], 17, 'rgba(255,93,162,.30)');
  drawTentacle(ctx, [[676, 430], [720, 530], [662, 596], [700, 676]], 17, 'rgba(255,93,162,.30)');
  // Kraken eyes.
  for (const ex of [566, 670]) {
    glowCircle(ctx, ex, 318, 34, '#ffd166', 0.55);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.ellipse(ex, 318, 17, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a0533';
    ctx.beginPath(); ctx.ellipse(ex, 318, 4, 9, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Treasure glow at the bottom of the reef.
  glowCircle(ctx, 618, 690, 190, '#ffd166', 0.20);
  // Lane art chevrons pointing at the money shots.
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#7df9ff';
  for (const [x, y, a] of [[474, 420, -0.4], [618, 500, 0], [762, 420, 0.4]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(15, 8); ctx.lineTo(0, 0); ctx.lineTo(-15, 8);
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  ctx.restore();
  ctx.restore();
  // Inner wall line.
  tablePath(ctx, 8);
  ctx.strokeStyle = 'rgba(125,249,255,.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawRails(ctx, game) {
  ctx.save();
  ctx.lineCap = 'round';
  const railLine = (x1, y1, x2, y2, color = '#cfe9f5', width = 7) => {
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = width + 4;
    ctx.beginPath(); ctx.moveTo(x1, y1 + 3); ctx.lineTo(x2, y2 + 3); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  railLine(848, 646, 848, 258, '#9fb6c9');
  railLine(848, 258, 814, 232, '#ffd166');
  railLine(434, 512, 434, 602); railLine(802, 512, 802, 602);
  railLine(466, 592, 534, 640, '#7df9ff'); railLine(770, 592, 702, 640, '#7df9ff');
  for (const x of [478, 548, 688, 758]) railLine(x, x === 548 || x === 688 ? 66 : 82, x, x === 548 || x === 688 ? 116 : 132, '#9fb6c9', 5);
  // Slingshot bodies.
  for (const [pts, id] of [
    [[[466, 505], [522, 552], [466, 592]], 'sling-left'],
    [[[770, 505], [714, 552], [770, 592]], 'sling-right'],
  ]) {
    const lit = game.time - (game.flashes.get(id) || -9) < 0.22;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.closePath();
    ctx.fillStyle = lit ? '#ffe66d' : '#7a2cbf';
    ctx.fill();
    ctx.strokeStyle = '#ffd6f2'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, '⚡', (pts[0][0] + pts[1][0] + pts[2][0]) / 3, (pts[0][1] + pts[1][1] + pts[2][1]) / 3, 24, '#fff');
  }
  ctx.restore();
}

function drawRamp(ctx, game) {
  const lit = game.jackpotLit && game.jackpotOnRamp;
  const pulse = 0.55 + Math.sin(game.time * 6) * 0.25;
  ctx.save();
  ctx.lineCap = 'round';
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(RAMP_PATH[0].x, RAMP_PATH[0].y);
    ctx.quadraticCurveTo(RAMP_PATH[1].x, RAMP_PATH[1].y, RAMP_PATH[2].x, RAMP_PATH[2].y);
    ctx.quadraticCurveTo(RAMP_PATH[3].x, RAMP_PATH[3].y, RAMP_PATH[4].x, RAMP_PATH[4].y);
  };
  ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 40;
  ctx.save(); ctx.translate(0, 8); path(); ctx.stroke(); ctx.restore();
  ctx.strokeStyle = lit ? `rgba(255,209,102,${pulse})` : 'rgba(64,196,255,.62)';
  ctx.lineWidth = 34; path(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 12; path(); ctx.stroke();
  // Support posts sell the elevation: the ramp floats above the playfield.
  ctx.fillStyle = 'rgba(207,233,245,.8)';
  for (const [sx, sy] of [[520, 196], [664, 164], [782, 330], [762, 500]]) {
    ctx.fillRect(sx - 3, sy, 6, 34);
    ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(232,251,255,.85)'; ctx.lineWidth = 3;
  ctx.save(); ctx.translate(-16, 0); path(); ctx.stroke(); ctx.restore();
  ctx.save(); ctx.translate(16, 0); path(); ctx.stroke(); ctx.restore();
  // Entry arch.
  ctx.strokeStyle = lit ? '#ffd166' : '#7df9ff';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(RAMP_ENTRY.x, RAMP_ENTRY.y + 6, 34, Math.PI, 0); ctx.stroke();
  text(ctx, 'REEF RAMP', RAMP_ENTRY.x, RAMP_ENTRY.y + 52, 15, lit ? '#ffd166' : INK);
  if (lit) text(ctx, 'JACKPOT', RAMP_ENTRY.x, RAMP_ENTRY.y + 72, 16, '#ffd166');
  ctx.restore();
}

function drawFeatures(ctx, game) {
  // Rollover letters.
  ROLLOVERS.forEach((lane, i) => {
    const lit = game.letters.has(i);
    const skill = i === game.skillLane && game.state === 'ready';
    if (lit || skill) glowCircle(ctx, lane.x, lane.y, 40, skill ? '#ffd166' : '#7df9ff', 0.65);
    ctx.beginPath(); ctx.arc(lane.x, lane.y, 21, 0, Math.PI * 2);
    ctx.fillStyle = lit ? '#ffe66d' : skill ? '#ff9f43' : 'rgba(6,42,82,.9)';
    ctx.fill();
    ctx.strokeStyle = '#bffbff'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, lane.letter, lane.x, lane.y + 1, 24, lit ? '#5a3200' : INK);
  });
  // Pop bumpers.
  for (const b of BUMPERS) {
    const flash = game.time - (game.flashes.get(b.id) || -9) < 0.2;
    glowCircle(ctx, b.x, b.y, flash ? 92 : 62, `hsl(${b.hue} 100% 65%)`, flash ? 0.8 : 0.4);
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 7, 0, Math.PI * 2);
    ctx.fillStyle = '#10283f'; ctx.fill();
    ctx.strokeStyle = `hsl(${b.hue} 100% 72%)`; ctx.lineWidth = 4; ctx.stroke();
    const cap = ctx.createRadialGradient(b.x - 10, b.y - 12, 4, b.x, b.y, b.r);
    cap.addColorStop(0, '#ffffff');
    cap.addColorStop(0.45, `hsl(${b.hue} 100% ${flash ? 82 : 64}%)`);
    cap.addColorStop(1, `hsl(${b.hue} 90% 34%)`);
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = cap; ctx.fill();
    ctx.beginPath(); ctx.arc(b.x, b.y, 13, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fill();
    text(ctx, b.label, b.x + (b.id === 'bumper-right' ? -6 : b.id === 'bumper-left' ? 6 : 0), b.y + b.r + 17, 13, INK);
  }
  // Drop targets: standing slabs, flat and dim once dropped.
  for (const t of DROP_TARGETS) {
    const up = game.activeDrops.has(t.id);
    ctx.save();
    ctx.translate(t.x, t.y);
    if (!up) ctx.scale(1, 0.22);
    roundRect(ctx, -9, -19, 18, 38, 5);
    ctx.fillStyle = up ? '#ffd166' : '#33506b'; ctx.fill();
    ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2; ctx.stroke();
    if (up) text(ctx, t.label, 0, 1, 19, '#5a3200');
    ctx.restore();
  }
  text(ctx, 'DROP BANK', 438, 492, 12, DIM);
  // Standup targets.
  for (const t of STANDUPS) {
    const flash = game.time - (game.flashes.get(t.id) || -9) < 0.25;
    roundRect(ctx, t.x - 8, t.y - 18, 16, 36, 6);
    ctx.fillStyle = flash ? '#ffe66d' : '#ff5da2'; ctx.fill();
    ctx.strokeStyle = '#ffd6f2'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, t.label, t.x - 30, t.y, 11, INK, 'right');
  }
  // Spinner.
  ctx.save();
  ctx.translate(SPINNER.x, SPINNER.y);
  ctx.strokeStyle = 'rgba(255,230,109,.85)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.stroke();
  ctx.rotate(game.time * 2.2);
  ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(17, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(0, 17); ctx.stroke();
  ctx.restore();
  text(ctx, 'CURRENT', SPINNER.x + 4, SPINNER.y + 36, 11, DIM);
  // Kraken Maw scoop with teeth.
  const mawLit = game.lockLit || (game.jackpotLit && !game.jackpotOnRamp) || game.extraBallLit;
  if (mawLit) glowCircle(ctx, SCOOP.x, SCOOP.y, 74, '#ffd166', 0.55 + Math.sin(game.time * 6) * 0.2);
  ctx.beginPath(); ctx.arc(SCOOP.x, SCOOP.y, SCOOP.r + 8, 0, Math.PI * 2);
  ctx.fillStyle = '#3d0a5e'; ctx.fill();
  ctx.strokeStyle = mawLit ? '#ffd166' : '#c77dff'; ctx.lineWidth = 4; ctx.stroke();
  ctx.beginPath(); ctx.arc(SCOOP.x, SCOOP.y, SCOOP.r - 4, 0, Math.PI * 2);
  ctx.fillStyle = '#12021f'; ctx.fill();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = SCOOP.x + Math.cos(a) * (SCOOP.r - 2);
    const y = SCOOP.y + Math.sin(a) * (SCOOP.r - 2);
    ctx.beginPath();
    ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y);
    ctx.lineTo(SCOOP.x + Math.cos(a) * (SCOOP.r - 13), SCOOP.y + Math.sin(a) * (SCOOP.r - 13));
    ctx.closePath(); ctx.fill();
  }
  text(ctx, 'KRAKEN MAW', SCOOP.x, SCOOP.y + 52, 14, mawLit ? '#ffd166' : INK);
  text(ctx, game.extraBallLit ? 'EXTRA BALL' : game.lockLit ? 'LOCK LIT' : `${game.locks}/2 LOCKED`,
    SCOOP.x, SCOOP.y + 70, 13, mawLit ? '#ffd166' : DIM);
  // Center inserts.
  const inserts = [
    { x: 618, y: 452, label: game.jackpotLit ? 'JACKPOT' : 'MULTIBALL', lit: game.jackpotLit || game.multiball },
    { x: 618, y: 500, label: `${game.multiplier}X BONUS`, lit: game.multiplier > 1 },
    { x: 618, y: 548, label: game.time < game.ballSaveUntil ? 'BALL SAVE' : 'TIDE SHIELD', lit: game.time < game.ballSaveUntil },
  ];
  for (const ins of inserts) {
    if (ins.lit) glowCircle(ctx, ins.x, ins.y, 52, '#ffd166', 0.5);
    ctx.beginPath(); ctx.ellipse(ins.x, ins.y, 62, 19, 0, 0, Math.PI * 2);
    ctx.fillStyle = ins.lit ? 'rgba(255,209,102,.92)' : 'rgba(6,42,82,.88)';
    ctx.fill();
    ctx.strokeStyle = '#bffbff'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, ins.label, ins.x, ins.y + 1, 15, ins.lit ? '#5a3200' : INK);
  }
}

function drawFlippersAndPlunger(ctx, game) {
  for (const f of game.flippers) {
    const tip = flipperTip(f);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 27;
    ctx.beginPath(); ctx.moveTo(f.pivotX, f.pivotY + 4); ctx.lineTo(tip.x, tip.y + 4); ctx.stroke();
    const grad = ctx.createLinearGradient(f.pivotX, f.pivotY, tip.x, tip.y);
    grad.addColorStop(0, '#ffe66d'); grad.addColorStop(1, '#ff7b00');
    ctx.strokeStyle = grad; ctx.lineWidth = 23;
    ctx.beginPath(); ctx.moveTo(f.pivotX, f.pivotY); ctx.lineTo(tip.x, tip.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(f.pivotX, f.pivotY - 5); ctx.lineTo(tip.x, tip.y - 5); ctx.stroke();
    ctx.beginPath(); ctx.arc(f.pivotX, f.pivotY, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#e8fbff'; ctx.fill();
    ctx.beginPath(); ctx.arc(f.pivotX, f.pivotY, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#073a63'; ctx.fill();
    ctx.restore();
  }
  // Plunger lane, spring and power meter.
  ctx.save();
  ctx.fillStyle = 'rgba(3,22,47,.72)';
  ctx.fillRect(850, 250, 40, 396);
  const compress = game.charging ? game.plungerPower * 34 : 0;
  ctx.strokeStyle = '#cfe9f5'; ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i <= 8; i++) {
    const y = 646 - compress - i * 7;
    const x = 870 + (i % 2 ? 11 : -11);
    if (i === 0) ctx.moveTo(870, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.beginPath(); ctx.arc(870, 646 - compress - 62, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#ff5da2'; ctx.fill();
  ctx.strokeStyle = '#ffd6f2'; ctx.lineWidth = 3; ctx.stroke();
  if (game.state === 'ready') {
    roundRect(ctx, 856, 330, 28, 220, 8);
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fill();
    const h = 212 * game.plungerPower;
    const grad = ctx.createLinearGradient(0, 546, 0, 334);
    grad.addColorStop(0, '#2ee6a8'); grad.addColorStop(0.65, '#ffe66d'); grad.addColorStop(1, '#ff3860');
    ctx.fillStyle = grad;
    ctx.fillRect(860, 546 - h, 20, h);
    text(ctx, 'POWER', 870, 316, 11, INK);
  }
  ctx.restore();
}

function drawBalls(ctx, game) {
  for (const ball of game.balls) {
    ball.trail.forEach((p, i) => {
      ctx.save();
      ctx.globalAlpha = 0.20 * (1 - i / ball.trail.length);
      ctx.fillStyle = '#7df9ff';
      ctx.beginPath(); ctx.arc(p.x, p.y, ball.r * (1 - i / 22), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath(); ctx.ellipse(ball.x + 3, ball.y + 6, ball.r, ball.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    const grad = ctx.createRadialGradient(ball.x - 4, ball.y - 5, 1, ball.x, ball.y, ball.r + 2);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.45, '#c9d6e2'); grad.addColorStop(1, '#5b6b7d');
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(ball.x - 4, ball.y - 5, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.restore();
  }
  for (const p of game.particles) {
    const age = (game.time - p.born) / p.life;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - age);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4 * (1 - age) + 1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const p of game.popups) {
    const age = game.time - p.born;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - age / p.life);
    text(ctx, p.text, p.x, p.y - age * 46, 21, '#ffe66d');
    ctx.restore();
  }
}

function panel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = 'rgba(3,22,47,.78)'; ctx.fill();
  ctx.strokeStyle = 'rgba(125,249,255,.4)'; ctx.lineWidth = 2; ctx.stroke();
}

function drawHud(ctx, game) {
  panel(ctx, 24, 24, 322, 672);
  panel(ctx, 934, 24, 322, 672);
  text(ctx, 'NEON', 185, 74, 54, '#7df9ff');
  text(ctx, 'ABYSS', 185, 128, 54, '#ff5da2');
  text(ctx, 'KRAKEN REEF PINBALL', 185, 168, 17, '#ffe66d');
  text(ctx, 'SCORE', 185, 222, 17, DIM);
  text(ctx, formatScore(game.score), 185, 264, 43, '#ffffff');
  text(ctx, 'HIGH ' + formatScore(Math.max(game.high, game.score)), 185, 306, 19, DIM);
  text(ctx, `BALL ${Math.min(game.ballNumber, 3)} / 3`, 112, 356, 22, INK);
  text(ctx, `${game.multiplier}X`, 258, 356, 30, '#ffd166');
  text(ctx, 'MULTIPLIER', 258, 382, 12, DIM);
  // ABYSS letter boxes.
  'ABYSS'.split('').forEach((letter, i) => {
    const x = 72 + i * 57;
    const lit = game.letters.has(i);
    roundRect(ctx, x - 24, 420, 48, 54, 10);
    ctx.fillStyle = lit ? '#ffe66d' : 'rgba(6,42,82,.9)'; ctx.fill();
    ctx.strokeStyle = '#7df9ff'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, letter, x, 448, 30, lit ? '#5a3200' : DIM);
  });
  text(ctx, game.time < game.ballSaveUntil ? '● BALL SAVE LIT' : '○ BALL SAVE', 185, 512, 19,
    game.time < game.ballSaveUntil ? '#2ee6a8' : DIM);
  text(ctx, game.multiball ? 'KRAKEN MULTIBALL!' : game.lockLit ? 'LOCK IS LIT' : `${game.locks} BALL${game.locks === 1 ? '' : 'S'} LOCKED`,
    185, 552, 20, game.multiball || game.lockLit ? '#ffd166' : INK);
  if (game.combo > 1 && game.time < game.comboUntil) {
    text(ctx, `COMBO x${game.combo}`, 185, 592, 24, '#ff9f43');
  }
  text(ctx, 'Z / ←  LEFT FLIPPER', 185, 632, 16, DIM);
  text(ctx, '/ / →  RIGHT FLIPPER', 185, 658, 16, DIM);

  text(ctx, 'MISSIONS', 1095, 66, 28, '#7df9ff');
  const missions = [
    ['Light A-B-Y-S-S', game.letters.size >= 4],
    ['Drop the target bank', game.lockLit || game.locks > 0 || game.multiball],
    ['Lock 2 balls in the Maw', game.multiball],
    ['Ramp jackpot', game.jackpotLit && game.jackpotOnRamp],
    ['Maw jackpot', game.jackpotLit && !game.jackpotOnRamp],
    ['Extra ball lit', game.extraBallLit],
  ];
  missions.forEach(([label, done], i) => {
    const y = 112 + i * 42;
    text(ctx, done ? '◆' : '◇', 978, y, 20, done ? '#ffd166' : DIM, 'left');
    text(ctx, label, 1010, y, 18, done ? '#ffffff' : DIM, 'left', done ? 800 : 600);
  });
  text(ctx, 'LOCKED PEARLS', 1095, 392, 16, DIM);
  for (let i = 0; i < 2; i++) {
    const x = 1048 + i * 94;
    const grad = ctx.createRadialGradient(x - 8, 424, 2, x, 434, 30);
    grad.addColorStop(0, '#fff');
    grad.addColorStop(1, game.locks > i || game.multiball ? '#ff5da2' : '#33506b');
    ctx.beginPath(); ctx.arc(x, 434, 27, 0, Math.PI * 2);
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = '#bffbff'; ctx.lineWidth = 2; ctx.stroke();
  }
  text(ctx, 'CONTROLS', 1095, 500, 20, '#7df9ff');
  const controls = [
    'SPACE hold + release — plunge', 'Z / / or ← / → — flippers',
    'Click / tap a side — flip', 'X — nudge (3 = tilt)',
    'P pause · M mute · R restart',
  ];
  controls.forEach((line, i) => text(ctx, line, 1095, 534 + i * 29, 16, DIM));
}

function drawBannerAndOverlays(ctx, game) {
  if (game.time < game.messageUntil && game.state !== 'attract' && game.state !== 'gameover') {
    ctx.save();
    roundRect(ctx, 430, 592, 420, 40, 20);
    ctx.fillStyle = 'rgba(2,12,28,.82)'; ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, game.message, 640, 613, 19, '#ffe66d');
    ctx.restore();
  }
  if (game.state === 'attract' || game.state === 'gameover' || game.paused) {
    ctx.save();
    ctx.fillStyle = 'rgba(1,6,18,.62)';
    ctx.fillRect(380, 16, 520, 688);
    panel(ctx, 442, 196, 396, 330);
    if (game.paused) {
      text(ctx, 'PAUSED', 640, 300, 52, '#7df9ff');
      text(ctx, 'Press P to dive back in', 640, 362, 20, INK);
    } else if (game.state === 'attract') {
      text(ctx, 'NEON ABYSS', 640, 258, 46, '#7df9ff');
      text(ctx, 'Feed the Kraken. Chase the jackpot.', 640, 308, 19, INK);
      text(ctx, 'Light A-B-Y-S-S · drop the bank', 640, 348, 17, DIM);
      text(ctx, 'Lock 2 balls · wake the Kraken', 640, 378, 17, DIM);
      text(ctx, 'PRESS ENTER OR CLICK', 640, 442, 24, '#ffe66d');
      text(ctx, 'SPACE plunge · Z and / flip', 640, 482, 16, DIM);
    } else {
      text(ctx, 'GAME OVER', 640, 258, 48, '#ff5da2');
      text(ctx, formatScore(game.score), 640, 326, 44, '#ffffff');
      text(ctx, 'HIGH ' + formatScore(Math.max(game.high, game.score)), 640, 374, 20, DIM);
      text(ctx, 'PRESS ENTER TO PLAY AGAIN', 640, 446, 22, '#ffe66d');
    }
    ctx.restore();
  }
}

export function drawGame(ctx, game) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawBackdrop(ctx, game);
  drawTable(ctx, game);
  drawRails(ctx, game);
  drawRamp(ctx, game);
  drawFeatures(ctx, game);
  drawFlippersAndPlunger(ctx, game);
  drawBalls(ctx, game);
  drawHud(ctx, game);
  drawBannerAndOverlays(ctx, game);
}
