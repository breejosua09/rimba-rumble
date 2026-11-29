// Rimba Rumble — tuning and content constants.
// Every number the combat, the stage and the HUD use lives here so a
// balance pass touches one file and nothing else.

export const VIEW = Object.freeze({ width: 1280, height: 720 });

export const ARENA = Object.freeze({
  left: 96,
  right: 1184,
  groundY: 618,
  // Where the fighters stand when a round opens.
  spawnGap: 340,
});

export const MATCH = Object.freeze({
  roundSeconds: 60,
  roundsToWin: 2,
  maxRounds: 3,
  introTicks: 90,
  roundEndTicks: 150,
  koSlowTicks: 42,
  stepSeconds: 1 / 60,
});

export const PHYSICS = Object.freeze({
  gravity: 2350,
  walkSpeed: 265,
  jumpSpeed: 780,
  airControl: 0.72,
  friction: 2400,
  pushApart: 46,
});

export const MOVES = Object.freeze({
  punch: Object.freeze({
    label: 'Pukulan',
    damage: 6,
    range: 82,
    reachHeight: 96,
    startup: 6,
    active: 4,
    recover: 11,
    knockback: 130,
    hitstop: 4,
    shake: 3,
    meterGain: 9,
    chip: 1,
  }),
  kick: Object.freeze({
    label: 'Tendangan',
    damage: 10,
    range: 106,
    reachHeight: 88,
    startup: 10,
    active: 5,
    recover: 17,
    knockback: 230,
    hitstop: 5,
    shake: 5,
    meterGain: 13,
    chip: 1,
  }),
  fireball: Object.freeze({
    label: 'Bola Api Rimba',
    damage: 13,
    cost: 50,
    startup: 14,
    active: 2,
    recover: 22,
    speed: 470,
    radius: 17,
    knockback: 260,
    hitstop: 6,
    shake: 6,
    meterGain: 0,
    chip: 2,
  }),
});

export const FIGHTERS = Object.freeze({
  kala: Object.freeze({
    id: 'kala',
    name: 'KALA',
    title: 'Si Loreng Rimba',
    species: 'Harimau Sumatera',
    body: '#e8801a',
    belly: '#f7c873',
    dark: '#2b1a10',
    stripe: '#1c1210',
    accent: '#ffb347',
    glow: '#ff9d2e',
    speed: 1.0,
    power: 1.06,
    jump: 1.0,
    height: 128,
    width: 58,
    taunt: 'Rrrraaawr!',
  }),
  bara: Object.freeze({
    id: 'bara',
    name: 'BARA',
    title: 'Si Paruh Api',
    species: 'Enggang Gading',
    body: '#23232e',
    belly: '#e8e2d2',
    dark: '#14141c',
    stripe: '#c62f2f',
    accent: '#ffd23e',
    glow: '#ff5a3c',
    speed: 1.09,
    power: 0.94,
    jump: 1.06,
    height: 122,
    width: 54,
    taunt: 'Kraaak!',
  }),
});

export const KEYS = Object.freeze({
  player1: Object.freeze({
    left: 'KeyA',
    right: 'KeyD',
    jump: 'KeyW',
    block: 'KeyS',
    punch: 'KeyF',
    kick: 'KeyG',
    fireball: 'KeyH',
  }),
  player2: Object.freeze({
    left: 'ArrowLeft',
    right: 'ArrowRight',
    jump: 'ArrowUp',
    block: 'ArrowDown',
    punch: 'Comma',
    kick: 'Period',
    fireball: 'Slash',
  }),
  start: 'Enter',
  pause: 'KeyP',
  mute: 'KeyM',
});

export const SHOT_SEEDS = Object.freeze({
  title: 11,
  fight: 23,
  special: 37,
  ko: 51,
});

// Palette of the dusk clearing, shared by the arena painter and the HUD.
export const PALETTE = Object.freeze({
  skyTop: '#241a3d',
  skyMid: '#6b2d5c',
  skyLow: '#e2683c',
  sunCore: '#ffd98a',
  sunRim: '#ff8a3c',
  farTrees: '#2e2140',
  midTrees: '#1d3320',
  nearTrees: '#12240f',
  ground: '#3a2a16',
  groundTop: '#5d7a2e',
  grass: '#7fae3f',
  hudBack: 'rgba(12, 10, 22, 0.72)',
  hudEdge: '#f5e9c8',
  gold: '#ffd23e',
});
