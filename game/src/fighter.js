// Fighter state and combat. Pure logic: no canvas, no audio, no DOM.
// The match object passed as `world` receives hit events, projectiles and
// screen feedback so this file stays testable from plain Node.

import { ARENA, MOVES, PHYSICS } from './config.js';

const HITSTUN = Object.freeze({ punch: 12, kick: 17, fireball: 20 });
const BLOCKSTUN = Object.freeze({ punch: 8, kick: 11, fireball: 14 });

export class Fighter {
  constructor(def, spawnX, facing) {
    this.def = def;
    this.spawnX = spawnX;
    this.x = spawnX;
    this.y = ARENA.groundY;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = 100;
    this.meter = 0;
    this.wins = 0;
    this.state = 'idle';
    this.stateTicks = 0;
    this.stunTicks = 0;
    this.attack = null;
    this.grounded = true;
    this.walkCycle = 0;
    this.idleSeed = 0;
  }

  get width() {
    return this.def.width;
  }

  get height() {
    return this.def.height;
  }

  get alive() {
    return this.hp > 0;
  }

  get busy() {
    return this.state === 'attack' || this.state === 'hit' || this.state === 'ko' || this.state === 'win';
  }

  resetRound() {
    this.x = this.spawnX;
    this.y = ARENA.groundY;
    this.vx = 0;
    this.vy = 0;
    this.hp = 100;
    this.meter = 0;
    this.state = 'idle';
    this.stateTicks = 0;
    this.stunTicks = 0;
    this.attack = null;
    this.grounded = true;
  }

  resetMatch() {
    this.resetRound();
    this.wins = 0;
  }

  setState(next) {
    if (this.state === next) return;
    this.state = next;
    this.stateTicks = 0;
  }

  gainMeter(amount) {
    this.meter = Math.max(0, Math.min(100, this.meter + amount));
  }

  startAttack(name, world) {
    const move = MOVES[name];
    if (name === 'fireball') {
      if (this.meter < move.cost) return false;
      this.meter -= move.cost;
    }
    this.attack = { name, phase: 'startup', ticks: 0, hasHit: false, fired: false };
    this.setState('attack');
    this.vx = 0;
    if (world) world.onAttackStart(this, name);
    return true;
  }

  // One fixed step of combat. `input` is this fighter's PlayerInput,
  // `foe` the other fighter, `world` the match driving effects.
  update(dt, input, foe, world) {
    this.stateTicks++;
    if (this.state === 'ko' || this.state === 'win') {
      this.settle(dt);
      return;
    }

    if (this.state === 'hit') {
      this.stunTicks--;
      this.settle(dt);
      if (this.stunTicks <= 0 && this.alive) this.setState('idle');
      return;
    }

    if (this.state === 'attack') {
      this.advanceAttack(dt, foe, world);
      this.settle(dt);
      return;
    }

    // Face the opponent whenever free to act.
    this.facing = foe.x >= this.x ? 1 : -1;

    if (this.grounded && input.blocking()) {
      this.setState('block');
      this.vx = 0;
      this.settle(dt);
      return;
    }
    if (this.state === 'block' && !input.blocking()) this.setState('idle');

    const axis = input.axis();
    if (this.grounded) {
      if (axis !== 0) {
        this.setState('walk');
        this.walkCycle += dt * 11;
        this.vx = axis * PHYSICS.walkSpeed * this.def.speed;
      } else {
        if (this.state === 'walk') this.setState('idle');
        this.vx = 0;
      }
      if (input.pressed('jump')) {
        this.vy = -PHYSICS.jumpSpeed * this.def.jump;
        this.grounded = false;
        this.setState('jump');
        if (world) world.onJump(this);
      }
    } else {
      this.vx = axis * PHYSICS.walkSpeed * this.def.speed * PHYSICS.airControl;
      if (this.state !== 'jump') this.setState('jump');
    }

    if (this.grounded && !this.busy) {
      if (input.pressed('punch')) this.startAttack('punch', world);
      else if (input.pressed('kick')) this.startAttack('kick', world);
      else if (input.pressed('fireball')) this.startAttack('fireball', world);
    }

    this.settle(dt);
  }

  advanceAttack(dt, foe, world) {
    const atk = this.attack;
    const move = MOVES[atk.name];
    atk.ticks++;
    const phaseTicks = atk.phase === 'startup' ? move.startup : atk.phase === 'active' ? move.active : move.recover;
    if (atk.phase === 'startup' && atk.ticks >= move.startup) {
      atk.phase = 'active';
      atk.ticks = 0;
      if (atk.name === 'fireball' && !atk.fired) {
        atk.fired = true;
        if (world) world.spawnFireball(this);
      }
    } else if (atk.phase === 'active') {
      if (atk.name !== 'fireball' && !atk.hasHit) this.tryStrike(foe, world);
      if (atk.ticks >= move.active) {
        atk.phase = 'recover';
        atk.ticks = 0;
      }
    } else if (atk.ticks >= move.recover) {
      this.attack = null;
      this.setState('idle');
    }
  }

  // Strike check for punch/kick during the active window.
  tryStrike(foe, world) {
    const atk = this.attack;
    const move = MOVES[atk.name];
    if (!foe.alive) return;
    const gap = Math.abs(foe.x - this.x) - (this.width + foe.width) / 2;
    const vertical = Math.abs(foe.y - this.y);
    if (gap > move.range || vertical > move.reachHeight) return;
    atk.hasHit = true;
    const blocked = foe.state === 'block' && foe.facing === -this.facing;
    foe.takeHit(this, atk.name, blocked, world);
    if (world) world.onStrikeLanded(this, foe, atk.name, blocked);
  }

  takeHit(attacker, moveName, blocked, world) {
    const move = MOVES[moveName];
    const power = attacker ? attacker.def.power : 1;
    const raw = Math.round(move.damage * power);
    const damage = blocked ? move.chip : raw;
    this.hp = Math.max(0, this.hp - damage);
    this.gainMeter(blocked ? 4 : 7);
    if (attacker) attacker.gainMeter(move.meterGain);
    const direction = attacker ? Math.sign(this.x - attacker.x) || 1 : 1;
    const push = blocked ? move.knockback * 0.35 : move.knockback;
    this.vx = direction * push;
    if (!this.grounded) this.vy = Math.min(this.vy, -140);
    if (world) world.onDamageNumber(this, damage, blocked);
    if (this.hp <= 0) {
      this.attack = null;
      this.setState('ko');
      this.vx = direction * 320;
      this.vy = -260;
      if (world) world.onKnockout(this, attacker);
      return;
    }
    if (blocked) {
      this.stunTicks = BLOCKSTUN[moveName];
      this.setState('hit');
      this.stateTicks = 0;
    } else {
      this.stunTicks = HITSTUN[moveName];
      this.setState('hit');
      this.stateTicks = 0;
    }
  }

  // Fireball impact (called by the match when a projectile touches this fighter).
  takeProjectile(projectile, world) {
    const blocked = this.state === 'block' && this.facing === -projectile.dir;
    this.takeHit(projectile.owner, 'fireball', blocked, world);
    if (world) world.onStrikeLanded(projectile.owner, this, 'fireball', blocked);
  }

  settle(dt) {
    this.vy += PHYSICS.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y >= ARENA.groundY) {
      if (!this.grounded && this.state === 'jump') {
        this.setState('idle');
        this.vx = 0;
      }
      this.y = ARENA.groundY;
      this.vy = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }
    if (this.x < ARENA.left) this.x = ARENA.left;
    if (this.x > ARENA.right) this.x = ARENA.right;
    if (this.grounded && this.state !== 'attack' && this.state !== 'hit') {
      // Ground friction bleeds knockback velocity away.
      const decay = PHYSICS.friction * dt;
      if (Math.abs(this.vx) <= decay) {
        if (this.state !== 'walk') this.vx = 0;
      } else {
        this.vx -= Math.sign(this.vx) * decay;
      }
    }
  }
}
