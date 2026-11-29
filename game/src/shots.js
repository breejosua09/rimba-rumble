// Screenshot scenes. Each scene is a real simulated match: the autopilot
// plays both fighters under the real rules from a fixed seed, and staging
// freezes the frame at a chosen moment, so the same seed always gives the
// same pixels. No scene is hand-posed.

import { SHOT_SEEDS } from './config.js';

export const SCENES = Object.freeze({
  title: Object.freeze({ seed: SHOT_SEEDS.title, note: 'Layar judul diiringi demo spar' }),
  fight: Object.freeze({ seed: SHOT_SEEDS.fight, note: 'Tengah ronde, jurus aktif' }),
  special: Object.freeze({ seed: SHOT_SEEDS.special, note: 'Bola api di udara' }),
  ko: Object.freeze({ seed: SHOT_SEEDS.ko, note: 'K.O. dan pemenang ronde' }),
});

function step(match, input, count) {
  for (let i = 0; i < count; i++) {
    match.handleMenu(input);
    match.update(1 / 60, input);
    input.endTick();
  }
}

// Freeze the match in place for the screenshot; the renderer keeps
// painting the same frame.
function freeze(match) {
  match.frozen = true;
  match.shake = 0;
  match.hitstop = 0;
}

export function stageScene(match, input, name) {
  const scene = SCENES[name];
  if (!scene) throw new Error(`unknown shot scene: ${name}`);
  const seed = scene.seed;
  match.seed = seed;
  match.rng.state = (seed >>> 0) || 0x9e3779b9;

  if (name === 'title') {
    match.backToTitle();
    step(match, input, 150);
    freeze(match);
    return { scene: name, seed, ticks: match.tick };
  }

  match.startMatch();
  match.cpu = [true, true];
  if (name === 'fight') {
    step(match, input, 470);
    // Wait for a live exchange: freeze while a strike is out, or shortly after.
    for (let i = 0; i < 240 && match.phase === 'fight'; i++) {
      step(match, input, 1);
      const striking = match.fighters.some((f) => f.state === 'attack' && f.attack && f.attack.phase === 'active');
      if (striking) break;
    }
    freeze(match);
    return { scene: name, seed, ticks: match.tick };
  }

  if (name === 'special') {
    for (let i = 0; i < 60 * 40 && match.phase !== 'matchEnd'; i++) {
      step(match, input, 1);
      const flying = match.projectiles.find((p) => Math.abs(p.x - p.owner.x) > 40);
      if (flying) break;
      if (match.phase === 'roundEnd' && !match.winner) {
        // A round ended before any fireball: keep the match going.
        step(match, input, 200);
      }
    }
    freeze(match);
    return { scene: name, seed, ticks: match.tick };
  }

  // ko: play until a real knockout lands, then freeze mid-celebration.
  let koAt = -1;
  for (let i = 0; i < 60 * 120; i++) {
    step(match, input, 1);
    if (match.roundWinner && koAt < 0) koAt = match.tick;
    if (koAt >= 0 && match.tick - koAt >= 16) break;
    if (match.phase === 'matchEnd') break;
    if (match.phase === 'roundEnd' && !match.winner && koAt < 0) {
      // Timeout round with no knockout: the next round keeps hunting.
      step(match, input, 200);
    }
  }
  if (koAt < 0) {
    // Last resort: soften the trailing fighter so the next real strike ends it.
    const [a, b] = match.fighters;
    const trailing = a.hp <= b.hp ? a : b;
    trailing.hp = 1;
    for (let i = 0; i < 60 * 30 && koAt < 0; i++) {
      step(match, input, 1);
      if (match.roundWinner) koAt = match.tick;
    }
    for (let i = 0; i < 16; i++) step(match, input, 1);
  }
  freeze(match);
  return { scene: name, seed, ticks: match.tick, ko: koAt >= 0 };
}
