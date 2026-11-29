// Match state machine: title demo, round intro, the fight itself, round
// end and the champion screen. Pure logic except for the event list the
// browser side drains for sound; the renderer reads only public fields.

import { ARENA, FIGHTERS, KEYS, MATCH, MOVES, VIEW } from './config.js';
import { Fighter } from './fighter.js';
import { Rng } from './random.js';

const CENTER_X = VIEW.width / 2;

export class Match {
  constructor(seed = 1) {
    this.seed = seed;
    this.rng = new Rng(seed);
    this.tick = 0;
    this.phase = 'title';
    this.phaseTicks = 0;
    this.round = 1;
    this.timerTicks = MATCH.roundSeconds * 60;
    this.fighters = [
      new Fighter(FIGHTERS.kala, CENTER_X - ARENA.spawnGap / 2, 1),
      new Fighter(FIGHTERS.bara, CENTER_X + ARENA.spawnGap / 2, -1),
    ];
    this.projectiles = [];
    this.particles = [];
    this.damageTexts = [];
    this.events = [];
    this.hitstop = 0;
    this.shake = 0;
    this.koPause = 0;
    this.winner = null;
    this.roundWinner = null;
    this.drawRound = false;
    this.banner = { text: 'RIMBA RUMBLE', sub: 'Duel Dua Petarung Rimba', ticks: 0 };
    this.paused = false;
    this.frozen = false;
    this.ai = [null, null];
    // Which fighters the autopilot drives (tests and screenshot staging).
    // Human play leaves both false; the title demo always uses the autopilot.
    this.cpu = [false, false];
  }

  get kala() {
    return this.fighters[0];
  }

  get bara() {
    return this.fighters[1];
  }

  get timerSeconds() {
    return Math.max(0, Math.ceil(this.timerTicks / 60));
  }

  startMatch() {
    for (const f of this.fighters) f.resetMatch();
    this.round = 1;
    this.winner = null;
    this.roundWinner = null;
    this.projectiles = [];
    this.particles = [];
    this.damageTexts = [];
    this.cpu = [false, false];
    this.startRound();
  }

  startRound() {
    for (const f of this.fighters) f.resetRound();
    this.projectiles = [];
    this.damageTexts = [];
    this.timerTicks = MATCH.roundSeconds * 60;
    this.phase = 'intro';
    this.phaseTicks = 0;
    this.koPause = 0;
    this.roundWinner = null;
    this.drawRound = false;
    this.banner = { text: `RONDE ${this.round}`, sub: 'Siap…', ticks: MATCH.introTicks };
    this.events.push({ type: 'bell' });
  }

  backToTitle() {
    this.phase = 'title';
    this.phaseTicks = 0;
    this.winner = null;
    for (const f of this.fighters) f.resetMatch();
    this.projectiles = [];
    this.damageTexts = [];
    this.banner = { text: 'RIMBA RUMBLE', sub: 'Duel Dua Petarung Rimba', ticks: 0 };
  }

  // Menu keys: Enter starts / rematches, P pauses. Called once per tick.
  handleMenu(input) {
    if (input.menuPressed(KEYS.start)) {
      if (this.phase === 'title' || this.phase === 'matchEnd') {
        this.startMatch();
        this.events.push({ type: 'select' });
      }
    }
    if (input.menuPressed(KEYS.pause)) {
      if (this.phase === 'fight' || this.phase === 'intro') {
        this.paused = !this.paused;
        this.events.push({ type: 'select' });
      }
    }
  }

  // ---- world callbacks used by Fighter -------------------------------

  onAttackStart(fighter, name) {
    if (name !== 'fireball') this.events.push({ type: 'whiff', fighter });
  }

  onJump(fighter) {
    this.events.push({ type: 'jump', fighter });
    this.spawnDust(fighter.x, ARENA.groundY, 4);
  }

  onStrikeLanded(attacker, defender, moveName, blocked) {
    const move = MOVES[moveName];
    this.hitstop = Math.max(this.hitstop, move.hitstop);
    this.shake = Math.max(this.shake, move.shake);
    const contactX = defender.x - defender.facing * (defender.width / 2 + 6);
    const contactY = defender.y - defender.height * 0.55;
    this.spawnSparks(contactX, contactY, blocked ? 6 : 12, blocked ? '#cfe8ff' : '#ffd23e');
    this.events.push({ type: blocked ? 'block' : moveName === 'fireball' ? 'fireHit' : moveName, attacker, defender });
  }

  onDamageNumber(fighter, damage, blocked) {
    this.damageTexts.push({
      x: fighter.x + (this.rng.next() - 0.5) * 30,
      y: fighter.y - fighter.height - 8,
      text: blocked ? `-${damage}` : `-${damage}`,
      life: 42,
      maxLife: 42,
      color: blocked ? '#bcd8ff' : '#ffe9a8',
    });
  }

  onKnockout(loser, winner) {
    this.roundWinner = winner;
    this.koPause = MATCH.koSlowTicks;
    this.hitstop = Math.max(this.hitstop, 10);
    this.shake = 14;
    this.banner = { text: 'K.O.!', sub: `${winner.def.name} memenangkan ronde ${this.round}`, ticks: 0 };
    this.spawnSparks(loser.x, loser.y - 70, 26, '#ff5a3c');
    this.events.push({ type: 'ko', loser, winner });
  }

  spawnFireball(owner) {
    const move = MOVES.fireball;
    const x = owner.x + owner.facing * (owner.width / 2 + 20);
    this.projectiles.push({
      x,
      y: owner.y - owner.height * 0.62,
      dir: owner.facing,
      speed: move.speed,
      radius: move.radius,
      owner,
      dead: false,
    });
    this.events.push({ type: 'fireball', owner });
  }

  spawnSparks(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const angle = this.rng.range(0, Math.PI * 2);
      const speed = this.rng.range(60, 320);
      this.particles.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: this.rng.int(10, 20),
        maxLife: 20,
        size: this.rng.range(2, 4.5),
        color,
      });
    }
  }

  spawnDust(x, y, count) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        kind: 'dust',
        x: x + this.rng.range(-22, 22),
        y: y - this.rng.range(0, 6),
        vx: this.rng.range(-70, 70),
        vy: this.rng.range(-70, -10),
        life: this.rng.int(14, 26),
        maxLife: 26,
        size: this.rng.range(4, 9),
        color: 'rgba(190, 160, 110, 0.55)',
      });
    }
  }

  // ---- autopilot ------------------------------------------------------

  think(fighter, foe, slot) {
    const gap = Math.abs(foe.x - fighter.x) - (fighter.width + foe.width) / 2;
    const foeAttacking = foe.state === 'attack';
    const roll = this.rng.next();
    let axis = 0;
    let block = false;
    let act = null;
    if (foeAttacking && gap < 150 && roll < 0.4) {
      block = true;
    } else if (gap > 120) {
      axis = foe.x > fighter.x ? 1 : -1;
      if (roll < 0.06) act = 'jump';
      else if (roll < 0.25 && fighter.meter >= MOVES.fireball.cost) act = 'fireball';
    } else if (gap > 40) {
      axis = foe.x > fighter.x ? 1 : -1;
      if (roll < 0.5) act = this.rng.next() < 0.55 ? 'punch' : 'kick';
      else if (roll < 0.58 && fighter.meter >= MOVES.fireball.cost) act = 'fireball';
    } else {
      if (roll < 0.42) act = this.rng.next() < 0.5 ? 'punch' : 'kick';
      else if (roll < 0.52 && fighter.meter >= MOVES.fireball.cost) act = 'fireball';
      else if (roll < 0.62) axis = foe.x > fighter.x ? -1 : 1;
      else if (roll < 0.68) act = 'jump';
    }
    this.ai[slot] = { axis, block, act, startTick: this.tick, hold: act === null ? this.rng.int(8, 16) : 1 };
  }

  autopilotInput(fighter, foe, slot) {
    const plan = this.ai[slot];
    if (!plan || this.tick >= plan.startTick + plan.hold) this.think(fighter, foe, slot);
    const current = this.ai[slot];
    const fresh = this.tick === current.startTick;
    return {
      axis: current.axis,
      block: current.block,
      jump: fresh && current.act === 'jump',
      punch: fresh && current.act === 'punch',
      kick: fresh && current.act === 'kick',
      fireball: fresh && current.act === 'fireball',
    };
  }

  // ---- main step ------------------------------------------------------

  update(dt, input) {
    if (this.frozen || this.paused) return;
    this.tick++;
    this.phaseTicks++;
    if (this.banner.ticks > 0) this.banner.ticks--;

    if (this.hitstop > 0) {
      this.hitstop--;
      if (this.shake > 0) this.shake *= 0.86;
      return;
    }
    if (this.shake > 0) this.shake *= 0.88;

    if (this.phase === 'title') {
      this.stepFight(dt, input, true);
      if (!this.kala.alive || !this.bara.alive) {
        // Demo spar never ends: quietly reset the clearing.
        for (const f of this.fighters) f.resetRound();
        this.projectiles = [];
      }
      return;
    }

    if (this.phase === 'intro') {
      this.stepFightersIdle(dt);
      if (this.phaseTicks >= MATCH.introTicks) {
        this.phase = 'fight';
        this.phaseTicks = 0;
        this.banner = { text: 'FIGHT!', sub: '', ticks: 50 };
        this.events.push({ type: 'bell' });
      }
      this.stepEffects(dt);
      return;
    }

    if (this.phase === 'fight') {
      this.stepFight(dt, input, false);
      if (this.koPause > 0) {
        this.koPause--;
        this.stepEffects(dt);
        if (this.koPause === 0) this.endRound();
        return;
      }
      if (this.timerTicks > 0) {
        this.timerTicks--;
        if (this.timerTicks === 0) this.onTimeout();
      }
      return;
    }

    if (this.phase === 'roundEnd') {
      this.stepFightersIdle(dt);
      this.stepEffects(dt);
      if (this.phaseTicks >= MATCH.roundEndTicks) {
        if (this.winner) {
          this.phase = 'matchEnd';
          this.phaseTicks = 0;
        } else if (this.drawRound) {
          this.startRound();
        } else {
          this.round++;
          this.startRound();
        }
      }
      return;
    }

    if (this.phase === 'matchEnd') {
      this.stepFightersIdle(dt);
      this.stepEffects(dt);
    }
  }

  stepFightersIdle(dt) {
    const [a, b] = this.fighters;
    a.settle(dt);
    b.settle(dt);
    this.separate();
  }

  stepFight(dt, input, demo) {
    const [a, b] = this.fighters;
    if (demo || this.cpu[0]) input.p1.setScripted(this.autopilotInput(a, b, 0));
    if (demo || this.cpu[1]) input.p2.setScripted(this.autopilotInput(b, a, 1));
    a.update(dt, input.p1, b, this);
    b.update(dt, input.p2, a, this);
    this.separate();
    this.stepProjectiles(dt);
    this.stepEffects(dt);
  }

  separate() {
    const [a, b] = this.fighters;
    const minGap = (a.width + b.width) / 2 + 6;
    const gap = b.x - a.x;
    if (Math.abs(gap) >= minGap) return;
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    if (a.grounded && b.grounded) {
      a.x -= dir * push;
      b.x += dir * push;
    } else if (a.grounded) {
      b.x += dir * push * 2;
    } else if (b.grounded) {
      a.x -= dir * push * 2;
    } else {
      a.x -= dir * push;
      b.x += dir * push;
    }
    a.x = Math.max(ARENA.left, Math.min(ARENA.right, a.x));
    b.x = Math.max(ARENA.left, Math.min(ARENA.right, b.x));
  }

  stepProjectiles(dt) {
    for (const p of this.projectiles) {
      if (p.dead) continue;
      p.x += p.dir * p.speed * dt;
      if (this.rng.next() < 0.6) {
        this.particles.push({
          kind: 'spark',
          x: p.x - p.dir * 14,
          y: p.y + this.rng.range(-10, 10),
          vx: -p.dir * 40,
          vy: this.rng.range(-20, 20),
          life: 12,
          maxLife: 12,
          size: 3,
          color: '#ff9d2e',
        });
      }
      const foe = p.owner === this.kala ? this.bara : this.kala;
      if (!foe.alive) continue;
      const overlapX = Math.abs(foe.x - p.x) < foe.width / 2 + p.radius;
      const overlapY = Math.abs(foe.y - foe.height / 2 - p.y) < foe.height / 2 + p.radius;
      if (overlapX && overlapY) {
        p.dead = true;
        foe.takeProjectile(p, this);
        this.spawnSparks(p.x, p.y, 10, '#ff7a2e');
      } else if (p.x < ARENA.left - 40 || p.x > ARENA.right + 40) {
        p.dead = true;
        this.spawnSparks(p.x, p.y, 5, '#ff9d2e');
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  stepEffects(dt) {
    for (const p of this.particles) {
      p.life--;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') p.vy += 500 * dt;
      if (p.kind === 'dust') {
        p.vy += 160 * dt;
        p.vx *= 0.96;
      }
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const d of this.damageTexts) {
      d.life--;
      d.y -= 0.7;
    }
    this.damageTexts = this.damageTexts.filter((d) => d.life > 0);
  }

  onTimeout() {
    const [a, b] = this.fighters;
    if (a.hp === b.hp) {
      this.drawRound = true;
      this.roundWinner = null;
      this.banner = { text: 'SERI!', sub: 'Ronde diulang', ticks: 0 };
    } else {
      this.roundWinner = a.hp > b.hp ? a : b;
      const loser = this.roundWinner === a ? b : a;
      loser.hp = Math.max(0, loser.hp);
      this.banner = { text: 'WAKTU HABIS!', sub: `${this.roundWinner.def.name} unggul poin`, ticks: 0 };
    }
    this.events.push({ type: 'bell' });
    this.endRound();
  }

  endRound() {
    if (!this.drawRound && this.roundWinner) {
      this.roundWinner.wins++;
      if (this.roundWinner.wins >= MATCH.roundsToWin) {
        this.winner = this.roundWinner;
        this.winner.setState('win');
        const loser = this.winner === this.kala ? this.bara : this.kala;
        if (loser.alive) loser.setState('idle');
        this.banner = {
          text: `${this.winner.def.name} MENANG!`,
          sub: `${this.winner.def.title} — Juara Rimba Rumble`,
          ticks: 0,
        };
      }
    }
    this.phase = 'roundEnd';
    this.phaseTicks = 0;
  }

  // Short hash of the sim state, for determinism tests.
  stateHash() {
    const parts = [this.tick, this.phase, this.round, this.timerTicks];
    for (const f of this.fighters) {
      parts.push(f.x.toFixed(2), f.y.toFixed(2), f.hp, f.meter.toFixed(1), f.state, f.wins);
    }
    parts.push(this.projectiles.length, this.particles.length);
    const text = parts.join('|');
    let hash = 5381;
    for (let i = 0; i < text.length; i++) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
    return hash.toString(16);
  }
}
