// Keyboard input, kept free of the DOM so the combat sim can be driven
// from tests and from the screenshot stager with the same code the browser
// uses. main.js wires window key events into press()/release().

import { KEYS } from './config.js';

// One player's view of the keys: which are held, and which went down since
// the last tick (edges are consumed once, so a held punch never repeats).
export class PlayerInput {
  constructor(mapping) {
    this.map = mapping;
    this.held = new Set();
    this.edges = new Set();
  }

  press(code) {
    if (!this.held.has(code)) this.edges.add(code);
    this.held.add(code);
  }

  release(code) {
    this.held.delete(code);
  }

  // True once for the tick in which the key went down.
  pressed(action) {
    const code = this.map[action];
    if (code === undefined) return false;
    if (!this.edges.has(code)) return false;
    this.edges.delete(code);
    return true;
  }

  down(action) {
    const code = this.map[action];
    return code !== undefined && this.held.has(code);
  }

  // -1 / 0 / +1 from the movement keys.
  axis() {
    const left = this.down('left') ? 1 : 0;
    const right = this.down('right') ? 1 : 0;
    return right - left;
  }

  blocking() {
    return this.down('block');
  }

  // Edges live one tick only; call after every fighter update.
  endTick() {
    this.edges.clear();
  }

  // Fill this input from a scripted decision (autopilot / screenshots).
  setScripted({ axis = 0, jump = false, block = false, punch = false, kick = false, fireball = false } = {}) {
    this.held.clear();
    this.edges.clear();
    if (axis < 0) this.held.add(this.map.left);
    if (axis > 0) this.held.add(this.map.right);
    if (jump) this.press(this.map.jump);
    if (block) this.held.add(this.map.block);
    if (punch) this.press(this.map.punch);
    if (kick) this.press(this.map.kick);
    if (fireball) this.press(this.map.fireball);
  }
}

// Both players plus the shared menu keys in one object.
export class GameInput {
  constructor() {
    this.p1 = new PlayerInput(KEYS.player1);
    this.p2 = new PlayerInput(KEYS.player2);
    this.menuEdges = new Set();
    this.menuHeld = new Set();
  }

  press(code) {
    this.p1.press(code);
    this.p2.press(code);
    if (!this.menuHeld.has(code)) this.menuEdges.add(code);
    this.menuHeld.add(code);
  }

  release(code) {
    this.p1.release(code);
    this.p2.release(code);
    this.menuHeld.delete(code);
  }

  menuPressed(code) {
    if (!this.menuEdges.has(code)) return false;
    this.menuEdges.delete(code);
    return true;
  }

  endTick() {
    this.p1.endTick();
    this.p2.endTick();
    this.menuEdges.clear();
  }
}
