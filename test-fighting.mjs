// Rimba Rumble — headless logic tests (plain Node, no browser).
// Run: node test-fighting.mjs
// Every test drives the real combat sim: seeded RNG, fighters, the match
// state machine and the autopilot.

import assert from 'node:assert/strict';
import { FIGHTERS, MATCH, MOVES } from './game/src/config.js';
import { GameInput } from './game/src/input.js';
import { Match } from './game/src/game.js';
import { Rng } from './game/src/random.js';

const results = [];
function check(name, fn) {
  try {
    fn();
    results.push(`PASS ${name}`);
  } catch (error) {
    results.push(`FAIL ${name}: ${error.message}`);
  }
}

function freshMatch(seed = 11) {
  const match = new Match(seed);
  const input = new GameInput();
  match.startMatch();
  // Skip the intro banner.
  for (let i = 0; i < MATCH.introTicks + 1; i++) {
    match.update(MATCH.stepSeconds, input);
    input.endTick();
  }
  return { match, input };
}

function step(match, input, count) {
  for (let i = 0; i < count; i++) {
    match.update(MATCH.stepSeconds, input);
    input.endTick();
  }
}

check('config: moves sane, fireball costs meter', () => {
  assert.ok(MOVES.punch.range < MOVES.kick.range, 'kick outranges punch');
  assert.ok(MOVES.kick.damage > MOVES.punch.damage, 'kick hits harder');
  assert.ok(MOVES.fireball.cost > 0 && MOVES.fireball.cost <= 100);
  assert.equal(MATCH.roundSeconds, 60);
  assert.equal(MATCH.roundsToWin, 2);
});

check('rng: same seed replays, other seed differs', () => {
  const a = new Rng(7);
  const b = new Rng(7);
  const c = new Rng(8);
  const seqA = [a.next(), a.next(), a.next()];
  const seqB = [b.next(), b.next(), b.next()];
  assert.deepEqual(seqA, seqB);
  assert.notEqual(seqA[0], c.next());
});

check('punch in range damages, out of range misses', () => {
  const { match, input } = freshMatch();
  const [kala, bara] = match.fighters;
  kala.x = 600;
  bara.x = 600 + (kala.width + bara.width) / 2 + 40;
  kala.y = bara.y = 618;
  const hpBefore = bara.hp;
  input.p1.press('KeyF');
  step(match, input, 30);
  assert.ok(bara.hp < hpBefore, `expected damage, hp ${hpBefore} -> ${bara.hp}`);
  const { match: m2, input: i2 } = freshMatch();
  const [k2, b2] = m2.fighters;
  k2.x = 400;
  b2.x = 900;
  const hp2 = b2.hp;
  i2.p1.press('KeyF');
  step(m2, i2, 30);
  assert.equal(b2.hp, hp2, 'far punch must miss');
});

check('block turns a punch into chip damage', () => {
  const { match, input } = freshMatch();
  const [kala, bara] = match.fighters;
  kala.x = 600;
  bara.x = 600 + (kala.width + bara.width) / 2 + 40;
  input.p2.held.add('ArrowDown');
  input.p1.press('KeyF');
  step(match, input, 30);
  assert.equal(bara.hp, 100 - MOVES.punch.chip, `blocked punch chip, hp=${bara.hp}`);
});

check('kick outranges punch and hits harder', () => {
  const { match, input } = freshMatch();
  const [kala, bara] = match.fighters;
  kala.x = 600;
  bara.x = 600 + (kala.width + bara.width) / 2 + MOVES.punch.range + 10;
  input.p1.press('KeyG');
  step(match, input, 40);
  const expected = 100 - Math.round(MOVES.kick.damage * kala.def.power);
  assert.equal(bara.hp, expected, `kick hp=${bara.hp}, expected ${expected}`);
});

check('fireball needs meter, then flies and hits', () => {
  const { match, input } = freshMatch();
  const [kala, bara] = match.fighters;
  kala.x = 500;
  bara.x = 800;
  kala.meter = 0;
  input.p1.press('KeyH');
  step(match, input, 40);
  assert.equal(match.projectiles.length, 0, 'no meter means no fireball');
  kala.meter = 100;
  input.p1.release('KeyH');
  input.p1.press('KeyH');
  step(match, input, 25);
  assert.equal(match.projectiles.length, 1, 'fireball must be flying');
  step(match, input, 60);
  assert.ok(bara.hp < 100, `fireball must land, hp=${bara.hp}`);
});

check('jump leaves the ground and lands back', () => {
  const { match, input } = freshMatch();
  const [kala] = match.fighters;
  input.p1.press('KeyW');
  step(match, input, 5);
  assert.ok(kala.y < 618, 'must be airborne');
  step(match, input, 60);
  assert.equal(kala.y, 618, 'must land');
  assert.equal(kala.grounded, true);
});

check('KO ends the round and awards the win', () => {
  const { match, input } = freshMatch();
  const [kala, bara] = match.fighters;
  bara.hp = 1;
  kala.x = 600;
  bara.x = 600 + (kala.width + bara.width) / 2 + 20;
  input.p1.press('KeyF');
  step(match, input, 200);
  assert.equal(kala.wins, 1, `kala wins=${kala.wins}`);
  assert.equal(match.phase, 'roundEnd');
});

check('two rounds won ends the match with a champion', () => {
  const { match, input } = freshMatch();
  const [kala, bara] = match.fighters;
  for (let round = 0; round < 2; round++) {
    // Wait until the round is actually being fought.
    for (let i = 0; i < 600 && match.phase !== 'fight'; i++) {
      match.update(MATCH.stepSeconds, input);
      input.endTick();
    }
    assert.equal(match.phase, 'fight', 'round must reach fight phase');
    bara.hp = 1;
    kala.x = 600;
    bara.x = 600 + (kala.width + bara.width) / 2 + 20;
    input.p1.release('KeyF');
    input.p1.press('KeyF');
    step(match, input, 400);
  }
  assert.equal(match.winner, kala, 'kala must be champion');
  assert.equal(match.phase, 'matchEnd');
});

check('timeout gives the round to the healthier fighter', () => {
  const { match, input } = freshMatch();
  const [kala, bara] = match.fighters;
  kala.hp = 80;
  bara.hp = 30;
  match.timerTicks = 3;
  step(match, input, 300);
  assert.equal(kala.wins, 1, `kala wins=${kala.wins} after timeout`);
});

check('autopilot fight is deterministic from its seed', () => {
  const run = (seed) => {
    const m = new Match(seed);
    const input = new GameInput();
    m.startMatch();
    m.cpu = [true, true];
    for (let i = 0; i < 600; i++) {
      m.update(MATCH.stepSeconds, input);
      input.endTick();
    }
    return m.stateHash();
  };
  assert.equal(run(23), run(23), 'same seed must hash equal');
  assert.notEqual(run(23), run(24), 'other seed must differ');
});

check('fighters never leave the arena or overlap', () => {
  const m = new Match(37);
  const input = new GameInput();
  m.startMatch();
  m.cpu = [true, true];
  for (let i = 0; i < 3600; i++) {
    m.update(MATCH.stepSeconds, input);
    input.endTick();
    for (const f of m.fighters) {
      assert.ok(f.x >= 96 && f.x <= 1184, `x=${f.x} out of arena`);
    }
    const gap = Math.abs(m.fighters[0].x - m.fighters[1].x);
    const min = (m.fighters[0].width + m.fighters[1].width) / 2;
    assert.ok(gap >= min - 1, `fighters overlap, gap=${gap}`);
  }
});

check('fighters are distinct: kala the tiger, bara the hornbill', () => {
  assert.notEqual(FIGHTERS.kala.body, FIGHTERS.bara.body);
  assert.equal(FIGHTERS.kala.name, 'KALA');
  assert.equal(FIGHTERS.bara.name, 'BARA');
  assert.ok(FIGHTERS.kala.height !== FIGHTERS.bara.height || FIGHTERS.kala.width !== FIGHTERS.bara.width);
});

const failed = results.filter((r) => r.startsWith('FAIL'));
for (const line of results) console.log(line);
console.log(`${results.length - failed.length}/${results.length} tests passed`);
if (failed.length > 0) process.exit(1);
