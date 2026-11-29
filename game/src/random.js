// Seeded random numbers (mulberry32) so a staged screenshot scene and a
// scripted test always replay the same fight from the same seed.

export class Rng {
  constructor(seed) {
    this.state = (seed >>> 0) || 0x9e3779b9;
  }

  // Next float in [0, 1).
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Next float in [min, max).
  range(min, max) {
    return min + (max - min) * this.next();
  }

  // Next integer in [min, max] (both ends included).
  int(min, max) {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  // True with probability p (0..1).
  chance(p) {
    return this.next() < p;
  }

  // One element of a non-empty array.
  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }
}

// A fixed-seed sequence of decisions for the autopilot, so two runs of the
// same scene never diverge.
export function makeSeededPlan(seed) {
  const rng = new Rng(seed);
  const plan = [];
  for (let i = 0; i < 4096; i++) plan.push(rng.next());
  return plan;
}
