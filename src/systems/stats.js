// (1.30) All your stats, and where each one comes from (the owner, Dec 9: "a stats system you can enter any time
// that shows all your stats, so you can see if different gear or mons change your stats and how, and choose
// smartly"). The Stats screen (ui/stats_ui.js) and the Workshop's "if you equip it" use it.
// A source is { id, mods (the hero's stat mods), team (team bonuses: dmg, hp, haste, def, crit) }. The stats are
// worked out by adding the sources one by one, with the same formula as a run (Player: statsFromMods), so a
// stat's part from each source is how much it moved when that source was added.
import { Meta } from './meta.js';
import { Shrine } from './shrine.js';
import { Box, monStats, monPower } from './collection.js';
import { HEROES } from '../content/heroes.js';
import { statsFromMods } from '../entities/player.js';
import { armorCut } from './armor.js';
import { heroPower } from './ranking.js';
import { HERO_ZONE } from '../content/economy.js';
import { Ranger } from './ranger.js';
import { treeFor, treeHeroMods } from './treefx.js';
import { tierMult } from '../content/gates.js';
import { Infini, depthMult } from './infini.js';
import { cardMods } from './cardpacks.js';

// (1.32) The danger bonus in town: for the next run, at the gate picked (or Infiniwild's starting Depth, where it
// grows as the run goes deeper). In a run: Game.heroZoneK.
export function heroZoneTown() {
  const hp = Infini.on ? depthMult(Infini.start()).hp : tierMult(Meta.pickedTier()).hp;
  return Math.max(1, HERO_ZONE * hp);
}

export const SOURCES = {
  base: { name: 'Base', color: '#9aa7ad' },
  rank: { name: 'Ranger Rank', color: '#e6c86a' },
  tree: { name: 'Skill tree', color: '#74c95a' },
  hero: { name: 'Hero', color: '#8fd0ff' },
  training: { name: 'Training Hall', color: '#ffb35c' },
  shrine: { name: 'Spirit Shrine', color: '#7fe6d6' },
  cards: { name: 'Cards', color: '#f59ac0' },
  gear: { name: 'Gear', color: '#9fb6ff' },
  sets: { name: 'Set bonuses', color: '#ffd84a' },
  levels: { name: 'Gear levels', color: '#9af08a' },
  skills: { name: 'Team skills', color: '#ff9ad5' },
  run: { name: 'This run', color: '#c99cff' },
};
const TEAM0 = () => ({ dmg: 0, hp: 0, haste: 0, def: 0, crit: 0, as: 0, arm: 0 });
// (1.34) which part a source's mods multiply in (Player.statsWith): the Training Hall, gear and sets, the skill tree,
// and everything else (the hero, the team's skills, the run's cards)
const PART = { training: 'train', cards: 'cards', gear: 'gear', sets: 'gear', tree: 'tree' };
const addTo = (a, b, k = 1) => { for (const [key, v] of Object.entries(b || {})) a[key] = (a[key] || 0) + v * k; return a; };

// Where the stats come from in town, as a run would start now (the hero you name, with the gear they have on)
export function townSources(hero = Meta.hero) {
  const H = Meta.heroTeamBonus(hero), P = H.parts || {};
  return [
    { id: 'hero', hero, mods: { ...(HEROES.find((h) => h.id === hero)?.mods || {}) }, team: { ...P.boost } },
    { id: 'training', mods: Meta.heroMods() },
    { id: 'tree', mods: treeHeroMods(treeFor(hero)) },
    { id: 'shrine', team: Shrine.teamBonus() },
    (() => { const c = cardMods(); return { id: 'cards', mods: c.hero, team: c.team }; })(), // (Dec 12)
    { id: 'gear', mods: Meta.gearMods(hero) },
    { id: 'sets', mods: { ...H.hero }, team: { ...P.sets } },
    { id: 'levels', team: { ...P.levels } },
  ];
}
// ...and in a run: as it started, plus the team's skills and what the run itself added (cards, the berry bar)
export function runSources(g) {
  const P = g.player, out = (g.statSrc || townSources(P.hero.id)).map((s) => ({ ...s }));
  const skills = {};
  for (const p of P.pets) if (!p.fainted) addTo(skills, p.passives());
  out.push({ id: 'skills', mods: skills });
  const run = {}, team = {};
  for (const [k, v] of Object.entries(P.bonus || {})) { const d = v - (P.baseBonus?.[k] || 0); if (Math.abs(d) > 1e-9) run[k] = d; }
  for (const [k, v] of Object.entries(g.team || {})) { const d = v - (g.teamStart?.[k] || 0); if (Math.abs(d) > 1e-9) team[k] = d; }
  out.push({ id: 'run', mods: run, team });
  return out;
}

// Adds the sources one by one: { stats, team, steps: [{ id, stats, team }] } (steps[0] is the base, nothing added)
export function evaluate(sources) {
  const mods = {}, team = TEAM0(), hero = sources[0]?.hero || Meta.hero, rank = Ranger.rank(hero);
  const parts = { train: {}, gear: {}, tree: {}, cards: {}, run: {} }, ctx = { hero, rank, parts: [parts.train, parts.gear, parts.tree, parts.cards, parts.run] };
  const steps = [{ id: 'base', stats: statsFromMods({}, { hero, rank: 1 }), team: TEAM0() }];
  if (rank > 1) steps.push({ id: 'rank', stats: statsFromMods({}, { hero, rank }), team: TEAM0() });
  for (const s of sources) {
    addTo(mods, s.mods); addTo(team, s.team); addTo(parts[PART[s.id] || 'run'], s.mods);
    steps.push({ id: s.id, stats: statsFromMods(mods, ctx), team: { ...team } });
  }
  const last = steps[steps.length - 1];
  return { stats: last.stats, team: last.team, mods, steps };
}

// A stat's number as shown, and its part from each source: { total, parts: [{ id, v }] } (parts that add nothing are left out)
export function breakdown(ev, get) {
  const parts = [];
  let prev = null;
  for (const st of ev.steps) {
    const v = get(st.stats, st.team);
    if (prev === null) parts.push({ id: 'base', v });
    else if (Math.abs(v - prev) > 1e-6) parts.push({ id: st.id, v: v - prev });
    prev = v;
  }
  return { total: prev, parts };
}

// A survivalmon in your team with the team's bonuses on (as in a run): hp, atk, spd, def, crit and power
export function teamMonStats(m, stats, team) {
  const s = monStats(m), T = team;
  const out = {
    hp: Math.round(s.hp * (1 + T.hp)),
    atk: Math.round(s.atk * (1 + T.dmg) * stats.petPower),
    // (1.34) each survivalmon's own Attack speed, Armor and crits (with the Shrine's), no longer the hero's
    spd: Math.round(((s.spd * (s.as + 100 * (T.as || 0))) / Math.max(1, s.as)) / (1 - Math.min(0.75, T.haste))),
    def: Math.round(100 * (1 - (1 - s.def / 100) * (1 - T.def) * (armorCut(s.armor * (1 + (T.arm || 0))) / armorCut(s.armor)))),
    crit: Math.round(s.crit + 100 * T.crit),
    armor: Math.round(s.armor * (1 + (T.arm || 0))),
  };
  out.power = monPower(m, out);
  return out;
}
// Power: the hero's (as the Hall of Fame counts it) and the team's, with the team bonuses on
export function powers(ev, team = Box.team()) {
  const hero = heroPower(ev.stats);
  const mons = team.reduce((n, m) => n + teamMonStats(m, ev.stats, ev.team).power, 0);
  return { hero, team: mons, total: hero + mons };
}

// The stats as they would be with other gear on: changes = [[slot, set], ...]. The gear goes back as it was.
export function withGear(hero, changes, fn) {
  const G = Meta.data.gear[hero] || {}, back = [];
  for (const [slot, set] of changes) { const g = G[slot]; if (g && Meta.ownsPiece(hero, slot, set)) { back.push([g, g.on]); g.on = set; } }
  try { return fn(); } finally { for (const [g, on] of back) g.on = on; }
}
export const evalTown = (hero = Meta.hero) => evaluate(townSources(hero));
