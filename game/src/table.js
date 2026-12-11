// The physical table: every wall, post, target and sensor the ball can meet.
// Render code reads the same feature list, so what the player sees lit is
// exactly what physics scores.
import { TABLE } from './config.js';

export const BUMPERS = [
  { id: 'bumper-left', x: 500, y: 252, r: 33, label: 'PEARL', hue: 190 },
  { id: 'bumper-top', x: 618, y: 204, r: 35, label: 'ABYSS', hue: 318 },
  { id: 'bumper-right', x: 736, y: 252, r: 33, label: 'CORAL', hue: 28 },
];

export const ROLLOVERS = [
  { id: 'lane-a', letter: 'A', x: 443, y: 112, left: 408, right: 478 },
  { id: 'lane-b', letter: 'B', x: 513, y: 96, left: 478, right: 548 },
  { id: 'lane-y', letter: 'Y', x: 618, y: 86, left: 548, right: 688 },
  { id: 'lane-s1', letter: 'S', x: 723, y: 96, left: 688, right: 758 },
  { id: 'lane-s2', letter: 'S', x: 793, y: 112, left: 758, right: 828 },
];

export const DROP_TARGETS = [
  { id: 'drop-0', x: 416, y: 366, label: 'K' },
  { id: 'drop-1', x: 416, y: 410, label: 'R' },
  { id: 'drop-2', x: 416, y: 454, label: 'A' },
];

export const STANDUPS = [
  { id: 'standup-0', x: 824, y: 432, label: 'TIDE' },
  { id: 'standup-1', x: 824, y: 480, label: 'SURGE' },
];

export const SCOOP = { id: 'kraken-maw', x: 772, y: 332, r: 26, label: 'KRAKEN MAW' };
export const RAMP_ENTRY = { id: 'reef-ramp', x: 474, y: 350, r: 30, label: 'REEF RAMP' };
export const SPINNER = { id: 'spinner', x: 424, y: 198, r: 24, label: 'CURRENT' };

export const RAMP_PATH = [
  { x: 474, y: 350 }, { x: 486, y: 128 }, { x: 664, y: 150 },
  { x: 812, y: 286 }, { x: 762, y: 534 },
];

export const FLIPPERS = [
  { id: 'left', pivotX: 543, pivotY: 650, length: 72, rest: 0.56, active: -0.50, side: 1 },
  { id: 'right', pivotX: 693, pivotY: 650, length: 72, rest: Math.PI - 0.56, active: Math.PI + 0.50, side: -1 },
];

export const POSTS = [
  { x: 434, y: 512, r: 7 }, { x: 802, y: 512, r: 7 },
  { x: 478, y: 132, r: 6 }, { x: 548, y: 116, r: 6 },
  { x: 688, y: 116, r: 6 }, { x: 758, y: 132, r: 6 },
  { x: 452, y: 300, r: 7 }, { x: 800, y: 268, r: 7 },
];

const seg = (x1, y1, x2, y2, kind = 'wall', rest = 0.42, id = '') =>
  ({ x1, y1, x2, y2, kind, rest, id, radius: 5 });

export function buildColliders() {
  const walls = [];
  // Elliptical crown: the orbit the plunger shot travels around.
  let prev = null;
  for (let i = 0; i <= 36; i++) {
    const a = Math.PI - (i / 36) * Math.PI;
    const p = { x: 640 + Math.cos(a) * 252, y: 214 - Math.sin(a) * 190 };
    if (prev) walls.push(seg(prev.x, prev.y, p.x, p.y, 'wall', 0.38));
    prev = p;
  }
  walls.push(
    seg(388, 214, 388, 664), seg(892, 214, 892, 646),
    seg(848, 646, 892, 646, 'floor', 0.1),
    seg(848, 646, 848, 258), seg(848, 258, 814, 232, 'gate', 0.3),
    seg(388, 664, 528, 702, 'apron', 0.25), seg(848, 664, 708, 702, 'apron', 0.25),
    // Outlane dividers and inlane guides.
    seg(434, 512, 434, 602), seg(802, 512, 802, 602),
    seg(466, 592, 534, 640, 'guide', 0.2), seg(770, 592, 702, 640, 'guide', 0.2),
    seg(434, 602, 466, 592, 'guide', 0.2), seg(802, 602, 770, 592, 'guide', 0.2),
    // Rollover lane dividers.
    seg(478, 82, 478, 132), seg(548, 66, 548, 116),
    seg(688, 66, 688, 116), seg(758, 82, 758, 132),
    // Slingshot triangles; the long edge is the kicker.
    seg(466, 505, 522, 552, 'sling-left', 0.55), seg(522, 552, 466, 592),
    seg(466, 592, 466, 505),
    seg(770, 505, 714, 552, 'sling-right', 0.55), seg(714, 552, 770, 592),
    seg(770, 592, 770, 505),
    // Ramp mouth cheeks funnel a clean shot in and shrug off a weak one.
    seg(440, 386, 462, 330, 'ramp-cheek', 0.3), seg(512, 386, 492, 330, 'ramp-cheek', 0.3),
    // Scoop back wall.
    seg(744, 306, 800, 306, 'scoop-wall', 0.25),
  );
  for (const t of DROP_TARGETS) walls.push(seg(t.x, t.y - 18, t.x, t.y + 18, 'drop', 0.35, t.id));
  for (const t of STANDUPS) walls.push(seg(t.x, t.y - 17, t.x, t.y + 17, 'standup', 0.45, t.id));
  return walls;
}

export const COLLIDERS = buildColliders();
export const PLUNGER = { x: (TABLE.plungerLeft + TABLE.plungerRight) / 2, y: 622 };
