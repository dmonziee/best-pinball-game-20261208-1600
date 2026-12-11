// Shared table geometry for Neon Abyss. The playfield is drawn in a fixed
// 1280x720 cabinet space and scaled by CSS, so physics never depends on the
// size of the browser window.
export const VIEW = { width: 1280, height: 720 };
export const TABLE = {
  left: 380, right: 900, top: 16, bottom: 704,
  playLeft: 388, playRight: 848, plungerLeft: 848, plungerRight: 892,
  centerX: 618, drainY: 700,
};
export const BALL_RADIUS = 11;
export const GRAVITY = 1420;
export const MAX_BALL_SPEED = 1780;

export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const distance = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const formatScore = (score) => Math.floor(score).toLocaleString('en-US');

// A tiny deterministic generator keeps decorative bubbles identical between
// screenshot runs while gameplay itself never reads it.
export function seededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function pointOnQuadratic(p0, p1, p2, t) {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}
