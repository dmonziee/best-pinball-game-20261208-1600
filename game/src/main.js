// Boot, input and the frame loop. Keyboard, mouse and touch all feed the
// same three switches the rules layer reads: left flipper, right flipper,
// plunger.
import { Game } from './game.js';
import { SoundEngine } from './audio.js';
import { drawGame } from './render.js';

const canvas = document.getElementById('table');
const ctx = canvas.getContext('2d');
const sound = new SoundEngine();
const game = new Game(sound);
const input = { left: false, right: false, plunger: false };

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) game.applyShot(shot);

const LEFT_KEYS = new Set(['KeyZ', 'ArrowLeft', 'ShiftLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['Slash', 'ArrowRight', 'ShiftRight', 'KeyL', 'Quote']);

window.addEventListener('keydown', (event) => {
  if (LEFT_KEYS.has(event.code)) { input.left = true; event.preventDefault(); }
  if (RIGHT_KEYS.has(event.code)) { input.right = true; event.preventDefault(); }
  if (event.code === 'Space' || event.code === 'ArrowDown' || event.code === 'Enter') {
    if (game.state === 'attract' || game.state === 'gameover') game.primaryAction();
    else input.plunger = true;
    event.preventDefault();
  }
  if (event.code === 'KeyX') game.nudge(game.balls[0] && game.balls[0].x < 618 ? 1 : -1);
  if (event.code === 'KeyP' && (game.state === 'play' || game.state === 'ready')) game.paused = !game.paused;
  if (event.code === 'KeyM') { sound.muted = !sound.muted; game.say(sound.muted ? 'SOUND OFF' : 'SOUND ON', 1.2); }
  if (event.code === 'KeyR') game.start();
});
window.addEventListener('keyup', (event) => {
  if (LEFT_KEYS.has(event.code)) input.left = false;
  if (RIGHT_KEYS.has(event.code)) input.right = false;
  if (event.code === 'Space' || event.code === 'ArrowDown' || event.code === 'Enter') input.plunger = false;
});

function pointerSide(event) {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  return { x, y };
}
canvas.addEventListener('pointerdown', (event) => {
  sound.unlock();
  if (game.state === 'attract' || game.state === 'gameover') { game.primaryAction(); return; }
  const { x, y } = pointerSide(event);
  if (game.state === 'ready' && x > 0.62) input.plunger = true;
  else if (x < 0.5) input.left = true;
  else input.right = true;
  if (y < 0.12) game.nudge(x < 0.5 ? 1 : -1);
  canvas.setPointerCapture(event.pointerId);
});
const releasePointer = () => { input.left = false; input.right = false; input.plunger = false; };
canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.paused) game.update(dt, input);
  drawGame(ctx, game);
  requestAnimationFrame(frame);
}
drawGame(ctx, game);
requestAnimationFrame(frame);
