// Infiniwild (1.23): the endless run past every gate, on the road to the Scar where the star fell. It opens once
// every gate is won at Lv 4 (Meta.data.allGates). Every DEPTH_TIME seconds the monsters grow one Depth
// stronger; each Depth ends with its boss (one boss at a time: the next waits until the current one falls,
// while the monsters keep growing), and every 5th Depth's boss is a Night Lord. Always night. Design doc:
// "Survivalmon Endgame: Infiniwild" (Claude Docs).
// (1.32, the owner's plan) When you die the run's build is gone: every run starts with hero Lv 1 and weapon
// Lv 1, at any Depth from 1 to one past your record (the record is the deepest Depth whose boss you beat).
// Everything a run found stays. The hero's level tops out at 80 (entities/player.js).
// Save: Meta.data.inf = { on, start, best, bestT, runs } (bestT: the record run's time, kept, not shown)
import { Meta } from './meta.js';
import { tierMult, GATE_MAX } from '../content/gates.js';
import { ECON } from '../content/economy.js';

export const DEPTH_TIME = 120; // seconds a Depth lasts
export const INF_TIER = GATE_MAX; // Depth 1 is as hard as West Gate Lv 4, and pays the same
export const STAGE_CAP = 1440; // the content clock stops at the last wave; past it only the Depths grow
// per Depth (they compound): health, damage; speed adds up to SPEED_MAX; spawns add; rewards add PAY a Depth
// (1.25: the economy option may make the Depths climb faster, content/economy.js `inf`)
export const PER = { hp: ECON.inf?.hp || 1.15, dmg: ECON.inf?.dmg || 1.08, speed: 0.02, spawns: 0.05, pay: 0.1 };
const SPEED_MAX = 0.4;
// Night Lord every 5th Depth, the other bosses in turn between
const BOSSES = ['inkking', 'elder', 'colossus', 'snareboss', 'alpha_wolf'];
// Starseeds a Depth's boss leaves (only bosses drop them; first guesses, to tune): 1, plus 1 every 5 Depths;
// a Night Lord 5 plus half its Depth
export const seedDrop = (d, nightLord) => (nightLord ? 5 + Math.floor(d / 2) : 1 + Math.floor(d / 5));
export const bossOf = (d) => (d % 5 === 0 ? 'night_lord' : BOSSES[(d - 1 - Math.floor(d / 5)) % BOSSES.length]);

// What a Depth does to the run: West Gate Lv 4's numbers, then the Depth's own on top
export function depthMult(d) {
  const m = tierMult(INF_TIER), k = d - 1, pay = 1 + PER.pay * k;
  m.hp *= Math.pow(PER.hp, k);
  m.dmg *= Math.pow(PER.dmg, k);
  m.speed = 1 + Math.min(SPEED_MAX, PER.speed * k);
  m.spawns = 1 + PER.spawns * k;
  m.coins *= pay; m.mats *= pay; m.spirit *= pay; m.petXp *= pay;
  m.haze = 0.6;
  return m;
}

const D = () => {
  const d = (Meta.data.inf ||= { on: false, start: 1, best: 0, bestT: 0, runs: 0 });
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
  // a Depth's boss is down: a new record opens the next Depth as a start (the picker stays where you put it)
  beat(depth, time) {
    const S = D();
    if (depth > S.best) { S.best = depth; S.bestT = Math.round(time); }
    Meta.save();
  },
};
