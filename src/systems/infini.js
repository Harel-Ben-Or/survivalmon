// Infiniwild (1.23): the endless road past every gate, to the Scar where the star fell. It opens once every
// gate is won at Lv 4 (Meta.data.allGates). Always night. Design doc: "Survivalmon Endgame: Infiniwild" (Claude Docs).
// (1.32, the owner's plan) Every run starts fresh: hero Lv 1, weapon Lv 1, no cards, whatever Depth it starts at.
// Everything a run found stays. The hero's level tops out at 80 (entities/player.js).
// (1.36, the owner's plan of Dec 10) A Depth is a full 8:00 run, the same as a gate: bosses at 2, 4 and 6 minutes
// and the Night Lord at the end. Beat him and the Depth is won: the next one opens. It used to be one endless run
// that grew a Depth stronger every 2 minutes; one Depth now grows as much as 4 of those did (DEPTH_STEPS), and an
// old record counts one Depth for every 4 (Meta.migrate).
// Save: Meta.data.inf = { on, start, best, bestT, runs, v } (best: the deepest Depth won; bestT: that run's time)
import { Meta } from './meta.js';
import { tierMult, GATE_MAX } from '../content/gates.js';
import { ECON } from '../content/economy.js';

export const INF_TIER = GATE_MAX; // the gate a Depth is built on: West Gate Lv 4's monsters and pay, then the Depth's own
export const DEPTH_STEPS = 4; // (1.36) how many of the old 2-minute Depths one Depth is worth
// per Depth (they compound): health, damage; speed adds up to SPEED_MAX; spawns add; rewards add PAY a Depth.
// (1.25: the economy option sets how fast; content/economy.js `inf`, given per old 2-minute Depth)
const STEP = { hp: ECON.inf?.hp || 1.15, dmg: ECON.inf?.dmg || 1.08 };
export const PER = { hp: STEP.hp ** DEPTH_STEPS, dmg: STEP.dmg ** DEPTH_STEPS, speed: 0.02 * DEPTH_STEPS, spawns: 0.05 * DEPTH_STEPS, pay: 0.1 * DEPTH_STEPS };
const SPEED_MAX = 0.4;
// (1.57) Past Depth `from` (10) each Depth grows by `deep`'s own numbers (+12% health, +6% damage) and brings no more
// monsters. Test tools may set SURVIVALMON_DEEP = { hp, dmg }.
export const DEEP = { from: 10, ...(ECON.deep || {}), ...(globalThis.SURVIVALMON_DEEP || {}) };
// Starseeds a boss leaves in Infiniwild (only bosses drop them): the three bosses 1 plus half the Depth, the
// Night Lord 4 plus two a Depth (Depth 1: 3 x 1 + 6 = 9 a won run; Depth 5: 3 x 3 + 14 = 23; Depth 10: 42)
export const seedDrop = (d, nightLord) => (nightLord ? 4 + 2 * d : 1 + Math.floor(d / 2));

// What a Depth does to the run: West Gate Lv 4's numbers, then the Depth's own on top (Depth 1 is one step past it)
export function depthMult(d) {
  const m = tierMult(INF_TIER), k = Math.max(0, d), pay = 1 + PER.pay * k;
  const k1 = DEEP.hp ? Math.min(k, DEEP.from) : k, k2 = k - k1; // (1.57) Depths up to 10, and the ones past it
  m.hp *= Math.pow(PER.hp, k1) * Math.pow(DEEP.hp || 1, k2);
  m.dmg *= Math.pow(PER.dmg, k1) * Math.pow(DEEP.dmg || 1, k2);
  m.speed = 1 + Math.min(SPEED_MAX, PER.speed * k);
  m.spawns = 1 + PER.spawns * k1;
  m.coins *= pay; m.mats *= pay; m.spirit *= pay; m.petXp *= pay;
  m.haze = 0.6;
  return m;
}

const D = () => {
  const d = (Meta.data.inf ||= { on: false, start: 1, best: 0, bestT: 0, runs: 0, v: 2 });
  if (d.builds) { delete d.builds; Meta.save(); } // (1.32) saved builds are gone
  return d;
};
export const Infini = {
  get open() { return !!Meta.data.allGates; },
  get on() { return this.open && !!D().on; },
  set on(v) { D().on = !!v; Meta.save(); },
  get best() { return Meta.data.inf?.best || 0; },
  get bestT() { return Meta.data.inf?.bestT || 0; },
  // where a run can start: any Depth from 1 to one past the record (the same for every hero)
  get deepest() { return (Meta.data.inf?.best || 0) + 1; },
  starts() { return Array.from({ length: this.deepest }, (_, i) => i + 1); },
  start() { return Math.max(1, Math.min(this.deepest, D().start || 1)); },
  pick(d) { D().start = Math.max(1, Math.min(this.deepest, d)); Meta.save(); },
  // a Depth is won (its Night Lord is down): a new record opens the next Depth as a start (the picker stays where you put it)
  beat(depth, time) {
    const S = D();
    if (depth > S.best) { S.best = depth; S.bestT = Math.round(time); }
    Meta.save();
  },
};
