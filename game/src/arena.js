// The dusk clearing: sky, low sun, layered jungle silhouettes, bamboo and
// fireflies. Everything is drawn from a fixed seed, so the stage looks the
// same on every load and in every screenshot.

import { ARENA, PALETTE, VIEW } from './config.js';
import { Rng } from './random.js';

const seed = new Rng(20261129);

// Pre-rolled scenery so the painter never allocates during a frame.
function scatter(count, minX, maxX, minY, maxY, minR, maxR) {
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push({
      x: seed.range(minX, maxX),
      y: seed.range(minY, maxY),
      r: seed.range(minR, maxR),
      phase: seed.range(0, Math.PI * 2),
      speed: seed.range(0.4, 1.4),
    });
  }
  return out;
}

const FIREFLIES = scatter(46, 60, 1220, 430, 600, 1.2, 2.6);
const GRASS = scatter(90, 40, 1240, 614, 700, 4, 12);
const LEAVES = scatter(70, 0, 1280, 30, 210, 6, 18);

function canopy(ctx, y, color, amp) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, y);
  for (let x = 0; x <= VIEW.width; x += 46) {
    const bump = 26 + amp * Math.sin(x * 0.021 + y);
    ctx.lineTo(x, y - bump);
  }
  ctx.lineTo(VIEW.width, y);
  ctx.closePath();
  ctx.fill();
}

export function drawArena(ctx, tick) {
  const t = tick / 60;
  const { width, height } = VIEW;

  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA.groundY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, ARENA.groundY + 4);

  // Low sun with a soft halo.
  const sunX = 1010;
  const sunY = 470;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255, 217, 138, 0.85)');
  halo.addColorStop(0.45, 'rgba(255, 138, 60, 0.35)');
  halo.addColorStop(1, 'rgba(255, 138, 60, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.sunRim;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI);
  ctx.fill();

  // Drifting dusk clouds.
  ctx.fillStyle = 'rgba(46, 26, 64, 0.55)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + t * 6) % (width + 320)) - 160;
    const cy = 96 + i * 52;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 120, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 60, cy + 8, 80, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Jungle layers, far to near.
  canopy(ctx, 250, PALETTE.farTrees, 14);
  canopy(ctx, 330, PALETTE.midTrees, 20);
  canopy(ctx, 430, PALETTE.nearTrees, 26);

  // Bamboo stalks framing the clearing.
  ctx.strokeStyle = '#1d3a17';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const bx = 28 + i * 22 + (i % 2) * 8;
    const top = 300 + (i % 3) * 40;
    ctx.beginPath();
    ctx.moveTo(bx, ARENA.groundY);
    ctx.quadraticCurveTo(bx + 14, (ARENA.groundY + top) / 2, bx - 6, top);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const bx = 1196 - i * 24 - (i % 2) * 6;
    const top = 320 + (i % 3) * 36;
    ctx.beginPath();
    ctx.moveTo(bx, ARENA.groundY);
    ctx.quadraticCurveTo(bx - 12, (ARENA.groundY + top) / 2, bx + 8, top);
    ctx.stroke();
  }

  // Ground: packed earth with a mossy top edge.
  const groundGrad = ctx.createLinearGradient(0, ARENA.groundY - 8, 0, height);
  groundGrad.addColorStop(0, PALETTE.groundTop);
  groundGrad.addColorStop(0.12, '#6d5a2e');
  groundGrad.addColorStop(1, PALETTE.ground);
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, ARENA.groundY, width, height - ARENA.groundY);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(0, ARENA.groundY, width, 3);

  // Grass tufts and fallen leaves on the floor.
  ctx.strokeStyle = PALETTE.grass;
  ctx.lineWidth = 2;
  for (const g of GRASS) {
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x - g.r * 0.5, g.y - g.r);
    ctx.moveTo(g.x + 3, g.y);
    ctx.lineTo(g.x + 3 + g.r * 0.4, g.y - g.r * 0.9);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(214, 164, 60, 0.5)';
  for (const leaf of LEAVES) {
    ctx.beginPath();
    ctx.ellipse(leaf.x, 640 + ((leaf.y * 7) % 60), leaf.r, leaf.r * 0.4, leaf.phase, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fireflies drifting over the clearing.
  for (const f of FIREFLIES) {
    const glow = 0.35 + 0.65 * Math.abs(Math.sin(t * f.speed + f.phase));
    const fx = f.x + Math.sin(t * 0.5 + f.phase) * 14;
    const fy = f.y + Math.cos(t * 0.7 + f.phase * 2) * 9;
    ctx.fillStyle = `rgba(255, 240, 140, ${0.75 * glow})`;
    ctx.beginPath();
    ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 240, 140, ${0.18 * glow})`;
    ctx.beginPath();
    ctx.arc(fx, fy, f.r * 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft vignette so the fighters read against the stage.
  const vig = ctx.createRadialGradient(640, 360, 300, 640, 360, 760);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(10, 6, 20, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}
