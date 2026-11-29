// Browser bootstrap: canvas, fixed-step loop, keyboard wiring, sound
// effects drained from the match event list, and the ?shot= staging mode
// the screenshot tool uses.

import { KEYS, MATCH, VIEW } from './config.js';
import { GameInput } from './input.js';
import { Match } from './game.js';
import { render } from './render.js';
import { SoundBank } from './audio.js';
import { stageScene } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number.parseInt(params.get('seed') || '0', 10) || undefined;

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const input = new GameInput();
const sounds = new SoundBank();
const match = new Match(shotSeed || 11);

function playEvent(event) {
  switch (event.type) {
    case 'punch':
      sounds.punch();
      break;
    case 'kick':
      sounds.kick();
      break;
    case 'block':
      sounds.block();
      break;
    case 'whiff':
      sounds.whiff();
      break;
    case 'fireball':
      sounds.fireball();
      break;
    case 'fireHit':
      sounds.fireHit();
      break;
    case 'jump':
      sounds.jump();
      break;
    case 'bell':
      sounds.bell();
      break;
    case 'ko':
      sounds.ko();
      break;
    case 'select':
      sounds.select();
      break;
    default:
      break;
  }
}

function drainEvents() {
  while (match.events.length > 0) playEvent(match.events.shift());
}

window.addEventListener('keydown', (event) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
    event.preventDefault();
  }
  sounds.unlock();
  sounds.resume();
  input.press(event.code);
  if (event.code === KEYS.mute) {
    const muted = sounds.toggleMute();
    document.getElementById('mute-state').textContent = muted ? 'Suara: mati (M)' : 'Suara: hidup (M)';
  }
});
window.addEventListener('keyup', (event) => input.release(event.code));
window.addEventListener('blur', () => {
  input.p1.held.clear();
  input.p2.held.clear();
});

// Screenshot staging: run the scene, freeze it, render once and signal readiness.
if (shotName) {
  try {
    const staged = stageScene(match, input, shotName);
    render(ctx, match);
    drainEvents();
    window.__rimbaShot = { ready: true, ...staged };
    document.title = `Rimba Rumble — shot ${shotName}`;
  } catch (error) {
    window.__rimbaShot = { ready: false, error: String(error) };
    throw error;
  }
} else {
  let last = performance.now();
  let accumulator = 0;
  const step = MATCH.stepSeconds * 1000;

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(250, now - last);
    last = now;
    accumulator += elapsed;
    let guard = 0;
    while (accumulator >= step && guard < 5) {
      match.handleMenu(input);
      match.update(MATCH.stepSeconds, input);
      input.endTick();
      accumulator -= step;
      guard++;
    }
    if (guard === 5) accumulator = 0;
    drainEvents();
    render(ctx, match);
  }
  requestAnimationFrame(frame);
}
