// All canvas drawing: the two fighters as vector art, projectiles and
// particles, the HUD, banners and the title / pause / champion screens.
// Render-only: nothing here changes match state.

import { ARENA, FIGHTERS, KEYS, MATCH, PALETTE, VIEW } from './config.js';
import { drawArena } from './arena.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  ctx.fill();
}

// Pose parameters derived from a fighter's state, shared by both species.
function poseOf(f) {
  const p = { lean: 0, crouch: 0, armOut: 0, legOut: 0, armUp: 0, lying: 0, bob: 0, guard: 0 };
  const t = f.stateTicks;
  if (f.state === 'idle') p.bob = Math.sin((f.idleSeed + t) * 0.09) * 2;
  if (f.state === 'walk') {
    p.legOut = Math.sin(f.walkCycle) * 0.55;
    p.bob = Math.abs(Math.sin(f.walkCycle)) * -2;
  }
  if (f.state === 'jump') {
    p.legOut = 0.7;
    p.armUp = 0.8;
    p.lean = -0.12;
  }
  if (f.state === 'attack' && f.attack) {
    const move = f.attack.name;
    const phase = f.attack.phase;
    const progress = phase === 'startup' ? f.attack.ticks / 6 : phase === 'active' ? 1 : 1 - f.attack.ticks / 18;
    if (move === 'punch') {
      p.armOut = Math.max(0, progress);
      p.lean = 0.22 * progress;
    } else if (move === 'kick') {
      p.legOut = Math.max(0, progress);
      p.lean = 0.3 * progress;
      p.armUp = 0.5 * progress;
    } else if (move === 'fireball') {
      p.armOut = 0.9;
      p.armUp = 0.4;
      p.lean = 0.18;
      p.crouch = 4;
    }
  }
  if (f.state === 'block') {
    p.guard = 1;
    p.crouch = 7;
    p.lean = -0.08;
  }
  if (f.state === 'hit') {
    p.lean = -0.38;
    p.armUp = 0.6;
  }
  if (f.state === 'ko') p.lying = 1;
  if (f.state === 'win') {
    p.armUp = 1;
    p.bob = -Math.abs(Math.sin(t * 0.16)) * 10;
  }
  return p;
}

function drawShadow(ctx, f) {
  const squash = f.grounded ? 1 : Math.max(0.4, 1 - (ARENA.groundY - f.y) / 420);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, ARENA.groundY + 8, 52 * squash, 9 * squash, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTiger(ctx, f, p) {
  const d = f.def;
  const h = d.height;
  const bob = p.bob - p.crouch;
  // Local origin is the fighter's feet (translate(f.x, f.y) already ran),
  // so the body's top sits at -h in local space.
  const top = -h + bob;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  if (p.lying > 0) {
    ctx.rotate(-Math.PI / 2 * p.lying);
    ctx.translate(0, 26);
  } else {
    ctx.rotate(p.lean);
  }
  // Tail.
  ctx.strokeStyle = d.body;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-24, top + h * 0.52);
  ctx.quadraticCurveTo(-58, top + h * 0.42 + Math.sin(f.stateTicks * 0.12) * 7, -64, top + h * 0.26);
  ctx.stroke();
  ctx.strokeStyle = d.stripe;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-48, top + h * 0.44);
  ctx.lineTo(-44, top + h * 0.5);
  ctx.moveTo(-58, top + h * 0.36);
  ctx.lineTo(-54, top + h * 0.42);
  ctx.stroke();
  // Back leg, front leg.
  ctx.fillStyle = d.dark;
  const legSwing = p.legOut * 26;
  ellipse(ctx, -12, -8 - Math.max(0, legSwing * 0.3), 9, 16);
  ellipse(ctx, 14, -8 - Math.max(0, -legSwing * 0.3), 9, 16);
  if (p.legOut > 0.15) {
    ctx.fillStyle = d.body;
    ctx.save();
    ctx.translate(16, -22);
    ctx.rotate(-0.9 * p.legOut);
    ellipse(ctx, 20, 0, 26, 8);
    ctx.restore();
  }
  // Torso.
  ctx.fillStyle = d.body;
  ellipse(ctx, 0, top + h * 0.52, 30, 44);
  ctx.fillStyle = d.belly;
  ellipse(ctx, 12, top + h * 0.56, 16, 32);
  // Stripes on the torso.
  ctx.strokeStyle = d.stripe;
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-22 + i * 4, top + h * (0.34 + i * 0.12));
    ctx.lineTo(-8 + i * 3, top + h * (0.36 + i * 0.12));
    ctx.stroke();
  }
  // Guard / punch arm.
  const armReach = 26 + p.armOut * 34;
  ctx.strokeStyle = d.body;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(14, top + h * 0.38 - p.armUp * 12);
  ctx.lineTo(14 + armReach * (p.guard ? 0.35 : 1), top + h * 0.38 - p.armUp * 12 - p.armOut * 4);
  ctx.stroke();
  ctx.fillStyle = d.belly;
  ellipse(ctx, 14 + armReach * (p.guard ? 0.35 : 1), top + h * 0.38 - p.armUp * 12 - p.armOut * 4, 7, 7);
  // Head with ears and stripes.
  const hx = 16;
  const hy = top + h * 0.16;
  ctx.fillStyle = d.body;
  ellipse(ctx, hx, hy, 24, 21);
  ctx.fillStyle = d.body;
  ellipse(ctx, hx - 12, hy - 16, 8, 9);
  ellipse(ctx, hx + 10, hy - 17, 8, 9);
  ctx.fillStyle = d.belly;
  ellipse(ctx, hx + 10, hy + 6, 13, 10);
  ctx.fillStyle = d.dark;
  ellipse(ctx, hx + 20, hy - 2, 3.4, 3.4);
  ctx.fillStyle = d.stripe;
  ctx.fillRect(hx - 8, hy - 20, 4, 12);
  ctx.fillRect(hx + 1, hy - 21, 4, 12);
  ctx.strokeStyle = d.stripe;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx + 22, hy + 8);
  ctx.lineTo(hx + 30, hy + 6);
  ctx.stroke();
  ctx.restore();
}

function drawHornbill(ctx, f, p) {
  const d = f.def;
  const h = d.height;
  const bob = p.bob - p.crouch;
  // Local origin is the fighter's feet (translate(f.x, f.y) already ran),
  // so the body's top sits at -h in local space.
  const top = -h + bob;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  if (p.lying > 0) {
    ctx.rotate(-Math.PI / 2 * p.lying);
    ctx.translate(0, 26);
  } else {
    ctx.rotate(p.lean);
  }
  // Tail feathers.
  ctx.fillStyle = d.dark;
  ctx.save();
  ctx.translate(-26, top + h * 0.55);
  ctx.rotate(0.5 + Math.sin(f.stateTicks * 0.1) * 0.05);
  ellipse(ctx, -16, 0, 26, 8);
  ctx.fillStyle = d.stripe;
  ellipse(ctx, -30, 0, 8, 7);
  ctx.restore();
  // Legs.
  ctx.fillStyle = d.accent;
  const legSwing = p.legOut * 24;
  ellipse(ctx, -10, -8 - Math.max(0, legSwing * 0.3), 6, 14);
  ellipse(ctx, 12, -8 - Math.max(0, -legSwing * 0.3), 6, 14);
  if (p.legOut > 0.15) {
    ctx.fillStyle = d.body;
    ctx.save();
    ctx.translate(12, -20);
    ctx.rotate(-0.95 * p.legOut);
    ellipse(ctx, 18, 0, 24, 7);
    ctx.restore();
  }
  // Body: dark with a white chest.
  ctx.fillStyle = d.body;
  ellipse(ctx, 0, top + h * 0.52, 27, 42);
  ctx.fillStyle = d.belly;
  ellipse(ctx, 13, top + h * 0.58, 14, 30);
  // Wing.
  ctx.fillStyle = '#17171f';
  ctx.save();
  ctx.translate(-6, top + h * 0.46);
  ctx.rotate(-0.25 - p.armUp * 0.7 - p.armOut * 0.4);
  ellipse(ctx, -12, 0, 24, 13);
  ctx.restore();
  ctx.fillStyle = d.stripe;
  ellipse(ctx, -24, top + h * 0.42, 8, 5);
  // Wing / arm reach for attacks.
  if (p.armOut > 0.1) {
    ctx.fillStyle = d.body;
    ctx.save();
    ctx.translate(10, top + h * 0.44);
    ctx.rotate(-0.5 * p.armOut);
    ellipse(ctx, 20 * p.armOut, 0, 26, 9);
    ctx.restore();
  }
  // Head, casque and the great beak.
  const hx = 14;
  const hy = top + h * 0.15;
  ctx.fillStyle = d.body;
  ellipse(ctx, hx, hy, 21, 19);
  ctx.fillStyle = d.stripe;
  ellipse(ctx, hx + 2, hy - 16, 13, 8);
  ctx.fillStyle = d.accent;
  ctx.beginPath();
  ctx.moveTo(hx + 12, hy - 8);
  ctx.quadraticCurveTo(hx + 52, hy - 14, hx + 58, hy + 2);
  ctx.quadraticCurveTo(hx + 40, hy + 12, hx + 12, hy + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c98f1b';
  ctx.beginPath();
  ctx.moveTo(hx + 12, hy + 2);
  ctx.lineTo(hx + 52, hy + 2);
  ctx.lineTo(hx + 14, hy + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, hx + 22, hy - 3, 3.6, 3.6);
  ctx.fillStyle = d.belly;
  ellipse(ctx, hx + 4, hy + 12, 9, 8);
  ctx.restore();
}

function drawFighter(ctx, f) {
  drawShadow(ctx, f);
  const p = poseOf(f);
  if (f.def.id === 'kala') drawTiger(ctx, f, p);
  else drawHornbill(ctx, f, p);
  // Block shimmer.
  if (f.state === 'block') {
    ctx.strokeStyle = 'rgba(180, 220, 255, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(f.x + f.facing * 26, f.y - f.height * 0.55, 44, -1.2, 1.2);
    ctx.stroke();
  }
  // Fireball charge glow in the hands.
  if (f.state === 'attack' && f.attack && f.attack.name === 'fireball' && f.attack.phase !== 'recover') {
    const glow = 0.5 + 0.5 * Math.sin(f.stateTicks * 0.5);
    ctx.fillStyle = `rgba(255, 140, 40, ${0.35 + 0.4 * glow})`;
    ctx.beginPath();
    ctx.arc(f.x + f.facing * 56, f.y - f.height * 0.6, 20 + 8 * glow, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawProjectile(ctx, pr, tick) {
  const flicker = 1 + Math.sin(tick * 0.7) * 0.12;
  const grad = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, pr.radius * 2.2 * flicker);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.4, '#ffb347');
  grad.addColorStop(1, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(pr.x, pr.y, pr.radius * 2.2 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5a1e';
  ctx.beginPath();
  ctx.arc(pr.x, pr.y, pr.radius * 0.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, match) {
  for (const p of match.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    if (p.kind === 'spark') {
      ctx.moveTo(p.x, p.y - p.size * 1.6);
      ctx.lineTo(p.x + p.size * 0.5, p.y + p.size);
      ctx.lineTo(p.x - p.size * 0.5, p.y + p.size);
      ctx.closePath();
    } else {
      ctx.arc(p.x, p.y, p.size * (1.6 - alpha * 0.6), 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawDamageTexts(ctx, match) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  for (const d of match.damageTexts) {
    ctx.globalAlpha = Math.min(1, d.life / 18);
    ctx.fillStyle = d.color;
    ctx.strokeStyle = 'rgba(20, 10, 5, 0.85)';
    ctx.lineWidth = 4;
    ctx.strokeText(d.text, d.x, d.y);
    ctx.fillText(d.text, d.x, d.y);
  }
  ctx.globalAlpha = 1;
}

function healthColor(hp) {
  if (hp > 55) return '#7ddc4a';
  if (hp > 28) return '#ffd23e';
  return '#ff5a3c';
}

function drawHealthBar(ctx, x, y, w, hp, alignRight, def) {
  ctx.fillStyle = PALETTE.hudBack;
  roundRect(ctx, x - 4, y - 4, w + 8, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#241a1a';
  roundRect(ctx, x, y, w, 22, 6);
  ctx.fill();
  const fillW = Math.max(0, (w * hp) / 100);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, healthColor(hp));
  grad.addColorStop(1, '#fff3c4');
  ctx.fillStyle = grad;
  if (alignRight) {
    roundRect(ctx, x + w - fillW, y, fillW, 22, 6);
  } else {
    roundRect(ctx, x, y, fillW, 22, 6);
  }
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 22, 6);
  ctx.stroke();
  // Name tag under the bar, species line under that.
  ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
  ctx.textAlign = alignRight ? 'right' : 'left';
  ctx.fillStyle = '#f5e9c8';
  ctx.fillText(def.name, alignRight ? x + w : x, y + 42);
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillStyle = 'rgba(245, 233, 200, 0.75)';
  ctx.fillText(def.title, alignRight ? x + w : x, y + 60);
}

function drawMeter(ctx, x, y, w, meter, alignRight, def) {
  ctx.fillStyle = 'rgba(12, 10, 22, 0.72)';
  roundRect(ctx, x - 2, y - 2, w + 4, 12, 6);
  ctx.fill();
  const fillW = Math.max(0, (w * meter) / 100);
  ctx.fillStyle = meter >= 50 ? def.glow : 'rgba(255, 210, 62, 0.45)';
  if (alignRight) roundRect(ctx, x + w - fillW, y, fillW, 8, 4);
  else roundRect(ctx, x, y, fillW, 8, 4);
  ctx.fill();
  if (meter >= 50) {
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = alignRight ? 'right' : 'left';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('BOLA API SIAP!', alignRight ? x + w : x, y + 26);
  }
}

function drawPips(ctx, cx, y, wins, def) {
  for (let i = 0; i < MATCH.roundsToWin; i++) {
    ctx.beginPath();
    ctx.arc(cx + (i - 0.5) * 26, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < wins ? def.glow : 'rgba(245, 233, 200, 0.25)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawHud(ctx, match) {
  const [a, b] = match.fighters;
  drawHealthBar(ctx, 36, 26, 470, a.hp, false, a.def);
  drawHealthBar(ctx, 774, 26, 470, b.hp, true, b.def);
  drawMeter(ctx, 36, 92, 470, a.meter, false, a.def);
  drawMeter(ctx, 774, 92, 470, b.meter, true, b.def);
  drawPips(ctx, 596, 40, a.wins, a.def);
  drawPips(ctx, 684, 40, b.wins, b.def);
  // Timer disc.
  ctx.fillStyle = PALETTE.hudBack;
  ctx.beginPath();
  ctx.arc(640, 44, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = match.timerSeconds <= 10 ? '#ff5a3c' : '#f5e9c8';
  ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(match.timerSeconds), 640, 55);
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillStyle = 'rgba(245, 233, 200, 0.8)';
  ctx.fillText(`RONDE ${match.round}`, 640, 96);
}

function drawBanner(ctx, match) {
  const banner = match.banner;
  if (!banner.text) return;
  const show =
    match.phase === 'title' ||
    match.phase === 'matchEnd' ||
    banner.ticks > 0 ||
    match.phase === 'roundEnd';
  if (!show) return;
  const age = match.phaseTicks;
  const scale = age < 10 ? 0.7 + age * 0.035 : 1;
  ctx.save();
  ctx.translate(640, 300);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.font = '900 84px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(20, 8, 4, 0.9)';
  ctx.strokeText(banner.text, 0, 0);
  const grad = ctx.createLinearGradient(0, -60, 0, 10);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.5, '#ffd23e');
  grad.addColorStop(1, '#ff8a3c');
  ctx.fillStyle = grad;
  ctx.fillText(banner.text, 0, 0);
  if (banner.sub) {
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(banner.sub, 0, 46);
    ctx.fillStyle = '#f5e9c8';
    ctx.fillText(banner.sub, 0, 46);
  }
  ctx.restore();
}

function drawTitle(ctx, match) {
  const [a, b] = match.fighters;
  // Showcase poses: fighters idle at the edges, facing inward. Plain
  // objects with explicit size fields (a spread of a Fighter would drop
  // its height/width getters).
  const ghostA = {
    def: a.def, x: 250, y: ARENA.groundY, facing: 1, state: 'idle',
    stateTicks: match.tick, idleSeed: 0, height: a.def.height, width: a.def.width,
    grounded: true, attack: null, walkCycle: 0,
  };
  const ghostB = {
    def: b.def, x: 1030, y: ARENA.groundY, facing: -1, state: 'idle',
    stateTicks: match.tick + 31, idleSeed: 7, height: b.def.height, width: b.def.width,
    grounded: true, attack: null, walkCycle: 0,
  };
  drawShadow(ctx, ghostA);
  drawShadow(ctx, ghostB);
  drawFighter(ctx, ghostA);
  drawFighter(ctx, ghostB);

  ctx.textAlign = 'center';
  const blink = Math.sin(match.tick * 0.09) > -0.2;
  ctx.font = '900 96px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(20, 8, 4, 0.92)';
  ctx.strokeText('RIMBA RUMBLE', 640, 168);
  const grad = ctx.createLinearGradient(0, 90, 0, 175);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.55, '#ffd23e');
  grad.addColorStop(1, '#ff8a3c');
  ctx.fillStyle = grad;
  ctx.fillText('RIMBA RUMBLE', 640, 168);
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#f5e9c8';
  ctx.lineWidth = 5;
  ctx.strokeText('Duel Dua Petarung Rimba', 640, 208);
  ctx.fillText('Duel Dua Petarung Rimba', 640, 208);

  // Versus plate.
  ctx.fillStyle = 'rgba(12, 10, 22, 0.66)';
  roundRect(ctx, 360, 236, 560, 92, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  roundRect(ctx, 360, 236, 560, 92, 12);
  ctx.stroke();
  ctx.font = '900 34px "Trebuchet MS", sans-serif';
  ctx.fillStyle = FIGHTERS.kala.accent;
  ctx.textAlign = 'right';
  ctx.fillText('KALA', 600, 278);
  ctx.fillStyle = '#f5e9c8';
  ctx.textAlign = 'center';
  ctx.font = '900 26px "Trebuchet MS", sans-serif';
  ctx.fillText('VS', 640, 276);
  ctx.fillStyle = FIGHTERS.bara.accent;
  ctx.textAlign = 'left';
  ctx.font = '900 34px "Trebuchet MS", sans-serif';
  ctx.fillText('BARA', 680, 278);
  ctx.font = '15px "Trebuchet MS", sans-serif';
  ctx.fillStyle = 'rgba(245, 233, 200, 0.8)';
  ctx.textAlign = 'center';
  ctx.fillText('Harimau Sumatera  ·  Enggang Gading  ·  Best-of-3  ·  60 detik per ronde', 640, 310);

  if (blink) {
    ctx.font = 'bold 28px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('TEKAN ENTER UNTUK MULAI', 640, 392);
  }
  ctx.font = '16px "Trebuchet MS", sans-serif';
  ctx.fillStyle = 'rgba(245, 233, 200, 0.85)';
  ctx.fillText('P1: A/D gerak · W lompat · S blok · F pukul · G tendang · H bola api', 640, 452);
  ctx.fillText('P2: ←/→ gerak · ↑ lompat · ↓ blok · , pukul · . tendang · / bola api', 640, 478);
  ctx.fillText('P jeda  ·  M suara', 640, 504);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(10, 6, 20, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = '900 64px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#f5e9c8';
  ctx.fillText('JEDA', 640, 340);
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.fillText('Tekan P untuk lanjut', 640, 382);
}

function drawMatchEnd(ctx, match) {
  const winner = match.winner;
  if (!winner) return;
  ctx.textAlign = 'center';
  const blink = Math.sin(match.tick * 0.09) > -0.2;
  ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#f5e9c8';
  ctx.fillText(`${winner.def.name} — ${winner.def.species}`, 640, 372);
  ctx.font = '16px "Trebuchet MS", sans-serif';
  ctx.fillStyle = 'rgba(245, 233, 200, 0.8)';
  ctx.fillText(`Ronde dimenangkan ${winner.wins} – ${winner === match.kala ? match.bara.wins : match.kala.wins}`, 640, 402);
  if (blink) {
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('TEKAN ENTER UNTUK REMATCH', 640, 452);
  }
}

export function render(ctx, match) {
  ctx.save();
  if (match.shake > 0.5) {
    const s = match.shake;
    ctx.translate(Math.sin(match.tick * 1.7) * s * 0.5, Math.cos(match.tick * 2.3) * s * 0.4);
  }
  drawArena(ctx, match.tick);
  if (match.phase === 'title') {
    drawTitle(ctx, match);
    ctx.restore();
    return;
  }
  for (const pr of match.projectiles) drawProjectile(ctx, pr, match.tick);
  // Draw the farther fighter first so the nearer one overlaps correctly.
  const [a, b] = match.fighters;
  const order = a.x <= b.x ? [a, b] : [b, a];
  for (const f of order) drawFighter(ctx, f);
  drawParticles(ctx, match);
  drawDamageTexts(ctx, match);
  ctx.restore();

  drawHud(ctx, match);
  drawBanner(ctx, match);
  if (match.phase === 'matchEnd') drawMatchEnd(ctx, match);
  if (match.paused) drawPause(ctx);
  if (match.phase === 'fight' && match.phaseTicks < 240) {
    ctx.textAlign = 'center';
    ctx.font = '14px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(245, 233, 200, 0.6)';
    ctx.fillText('P1: A D W S F G H      P2: ← → ↑ ↓ , . /      P jeda · M suara', 640, 700);
  }
}
