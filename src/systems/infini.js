// Infiniwild (1.23): the endless run past every gate, on the road to the Scar where the star fell. It opens once
// every gate is won at Lv 4 (Meta.data.allGates). Every DEPTH_TIME seconds the monsters grow one Depth
// stronger; each Depth ends with its boss (one boss at a time: the next waits until the current one falls,
// while the monsters keep growing), and every 5th Depth's boss is a Night Lord. Beating Depth N's boss saves
// the whole build for that Depth (the player's pick, option C: hero level, cards, weapon level and evolves,
// team cards, chest treasures, skill picks), and a later run may start at Depth N+1 with that build loaded,
// today's gear, Training Hall and survivalmon levels counting on top. Always night. Design doc: "Survivalmon
// Endgame: Infiniwild" (Claude Docs).
// Save: Meta.data.inf = { on, start, best, bestT, runs, builds: { hero: { depth: build } } }
import { Meta } from './meta.js';
import { tierMult, GATE_MAX } from '../content/gates.js';
import { xpFor } from '../entities/player.js';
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

const D = () => (Meta.data.inf ||= { on: false, start: 1, best: 0, bestT: 0, runs: 0, builds: {} });
export const Infini = {
  get open() { return !!Meta.data.allGates; },
  get on() { return this.open && !!D().on; },
  set on(v) { D().on = !!v; Meta.save(); },
  get best() { return Meta.data.inf?.best || 0; },
  get bestT() { return Meta.data.inf?.bestT || 0; },
  builds(hero) { return D().builds[hero] || {}; },
  // where a run can start for this hero: Depth 1, or the Depth after any boss it beat (its build is saved there)
  starts(hero) { return [1, ...Object.keys(this.builds(hero)).map((d) => +d + 1)].sort((a, b) => a - b); },
  start(hero) {
    const s = this.starts(hero), want = D().start || 1;
    return s.includes(want) ? want : s[s.length - 1];
  },
  pick(d) { D().start = d; Meta.save(); },
  buildFor(hero, start) { return start > 1 ? this.builds(hero)[start - 1] || null : null; },
  // a Depth's boss is down: the record, and the build saved for that Depth
  beat(hero, depth, time, build) {
    const S = D();
    if (depth >= S.best) S.start = depth + 1; // a new record: the picker opens on the deepest start
    if (depth > S.best || (depth === S.best && time < (S.bestT || Infinity))) { S.best = depth; S.bestT = Math.round(time); }
    (S.builds[hero] ||= {})[depth] = build;
    Meta.save();
  },
};

// ------------------------------------------------------------ the build saved at a Depth boss
// Only what the run added: today's gear and Training Hall are the base the build is loaded on.
const diff = (now, was) => {
  const out = {};
  for (const [k, v] of Object.entries(now || {})) { const d = v - (was?.[k] || 0); if (Math.abs(d) > 1e-9) out[k] = +d.toFixed(4); }
  return out;
};
// what the run starts with, to tell later what the run added (Game.startRun, before a build is loaded)
export function baseOf(g) {
  return { bonus: { ...g.player.bonus }, team: { ...g.team }, type: Object.fromEntries(Object.entries(g.typeUp).map(([t, u]) => [t, u.dmg])) };
}
export function snapshot(g) {
  const P = g.player, b = g.infini.base;
  const type = {};
  for (const [t, u] of Object.entries(g.typeUp)) if (u.n || Math.abs(u.dmg - (b.type[t] || 0)) > 1e-9) type[t] = { dmg: +(u.dmg - (b.type[t] || 0)).toFixed(4), n: u.n };
  const boost = {};
  for (const p of P.pets) {
    const list = p.mon.skills.map((s, i) => [i, p.boost.get(s) || 0]).filter(([, n]) => n);
    if (list.length) boost[p.mon.id] = list;
  }
  return {
    at: Date.now(), time: Math.round(g.time), hero: P.hero.id,
    level: P.level, xp: Math.round(P.xp),
    w: P.main ? { id: P.main.id, level: P.main.level, path: [...P.main.path] } : null,
    bonus: diff(P.bonus, b.bonus), team: diff(g.team, b.team), type, boost,
    teamLevel: P.teamLevel || 0, teamNext: P.teamNext || 5, berries: P.berries || 0,
    // picks still waiting when the boss fell (its skill pick, a level-up...): they open at the start
    picks: { levels: P.pendingLevels || 0, evolve: P.evolvePicks || 0, evolveTier: g.evolveTier || 0, team: P.teamPicks || 0, bonus: P.bonusPicks || 0, skill: P.skillPicks || 0, house: P.houseBonus || 0 },
  };
}
export function loadBuild(g, s) {
  const P = g.player;
  P.level = s.level; P.xp = s.xp || 0; P.xpNext = xpFor(s.level);
  for (const [k, v] of Object.entries(s.bonus || {})) P.bonus[k] = (P.bonus[k] || 0) + v;
  if (P.main && s.w && s.w.id === P.main.id) { P.main.level = s.w.level; P.main.path = [...s.w.path]; }
  for (const [k, v] of Object.entries(s.team || {})) g.team[k] = (g.team[k] || 0) + v;
  for (const [t, u] of Object.entries(s.type || {})) if (g.typeUp[t]) { g.typeUp[t].dmg += u.dmg; g.typeUp[t].n += u.n; }
  P.teamLevel = s.teamLevel || 0; P.teamNext = s.teamNext || 5; P.berries = s.berries || 0;
  for (const p of P.pets) {
    for (const [i, n] of s.boost?.[p.mon.id] || []) { const sk = p.mon.skills[i]; if (sk) p.boost.set(sk, n); }
    p.refresh();
  }
  const k = s.picks || {};
  P.pendingLevels += k.levels || 0; P.evolvePicks = (P.evolvePicks || 0) + (k.evolve || 0); if (k.evolveTier) g.evolveTier = k.evolveTier;
  P.teamPicks += k.team || 0; P.bonusPicks += k.bonus || 0; P.skillPicks += k.skill || 0; P.houseBonus += k.house || 0;
  P.recompute(); g.applyTeamPassives();
  P.hp = P.stats.maxHp;
}
// One line about a saved build, for the Depth picker
export function buildLine(s) {
  if (!s) return 'A fresh start: level 1, weapon level 1';
  const ev = s.w?.path?.length ? ` · ${s.w.path.length} evolve${s.w.path.length > 1 ? 's' : ''}` : '';
  return `Hero Lv ${s.level} · weapon Lv ${s.w?.level || 1}${ev}`;
}
