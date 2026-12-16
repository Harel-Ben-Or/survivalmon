// The Spirit Shrine: small upgrades that work for every survivalmon at once, and research that
// improves the odds of good skill tiers. Research runs on a real-time timer, even with the game closed.
import { Meta } from './meta.js';
import { BASE_ODDS } from '../content/skills.js';
import { Profiles } from './profiles.js';
import { rushCost } from '../content/shop.js';
import { ECON, SHRINE_FROM, ladder } from '../content/economy.js';

const KEY = Profiles.key('shrine'); // this player's save
// (a share as a percent: whole, or with one decimal when a level adds less than 1%)
const pct = (v) => { const p = v * 100; return `${Math.abs(p - Math.round(p)) < 0.05 ? Math.round(p) : Math.round(p * 10) / 10}%`; };
// ladder: no top level once the Shrine is at Lv 5 (1.57: Team Armor too; every level adds the same, content/economy.js)
// Team attack speed: each level takes 0.02 off the time between attacks, so Lv 25 attacks twice as often
export const SHRINE_NODES = [
  // (1.34) the new stats: Attack +6% a level, Attack speed +1 point, Crit chance +0.5 points, Max HP and Regen +2%,
  // Armor +1% (was: damage 3%, attack speed 2% off the wait, crit 1%, HP 5%, 2% less damage taken)
  { id: 'dmg', branch: 'Attack', name: 'Team Attack', icon: 'team_power', per: 0.06, max: 25, base: 20, ladder: true, desc: (v) => `+${pct(v)} Attack for every survivalmon` },
  { id: 'haste', branch: 'Attack', name: 'Team Attack speed', icon: 'team_haste', per: 0.01, max: 25, base: 25, desc: (v) => `+${Math.round(v * 100)} Attack speed for every survivalmon` },
  { id: 'crit', branch: 'Attack', name: 'Team crits', icon: 'team_focus', per: 0.005, max: 20, base: 30, desc: (v) => `+${pct(v)} Crit chance for every survivalmon` },
  { id: 'hp', branch: 'Guard', name: 'Team HP', icon: 'team_vigor', per: 0.02, max: 25, base: 20, ladder: true, desc: (v) => `+${pct(v)} Max HP and Regen for every survivalmon` },
  { id: 'def', branch: 'Guard', name: 'Team Armor', icon: 'team_guard', per: 0.01, max: 20, base: 25, ladder: true, desc: (v) => `+${pct(v)} Armor for every survivalmon` },
  { id: 'rest', branch: 'Guard', name: 'Restful Ranch', icon: 'berry', per: 0.05, max: 10, base: 30, desc: (v) => `Resting survivalmons heal ${pct(v)} more per run` },
  { id: 'wild', branch: 'Wild', name: 'Call of the wild', icon: 'up_wild', per: 0.05, max: 20, base: 30, desc: (v) => `Wild survivalmons appear ${pct(v)} more often` },
  { id: 'hatch', branch: 'Wild', name: 'Warm nests', icon: 'egg', per: 0.05, max: 20, base: 25, desc: (v) => `Eggs hatch ${pct(v)} faster` },
];
// Skill tier odds (% for D, C, B, A, S) at each research level
export const RESEARCH_ODDS = [BASE_ODDS, [60, 22, 11, 5, 2], [55, 23, 13, 6, 3], [50, 24, 15, 7, 4], [45, 25, 17, 8, 5], [40, 25, 19, 10, 6]];
// Research costs Spirit, like the upgrades
export const RESEARCH = [null, { spirit: 50, mins: 10 }, { spirit: 150, mins: 30 }, { spirit: 400, mins: 60 }, { spirit: 1000, mins: 120 }, { spirit: 2500, mins: 240 }];
const empty = () => ({ v: 1, nodes: {}, research: 0, researching: null });

export const Shrine = {
  data: empty(),
  load() {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1) this.data = { ...empty(), ...d, nodes: { ...d.nodes } }; } catch { /* fresh */ }
    this.loaded = true;
    return this;
  },
  save() { if (!this.loaded) return; try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* storage unavailable */ } }, // never before load(): see Meta.save

  level(id) { return this.data.nodes[id] || 0; },
  node(id) { return SHRINE_NODES.find((n) => n.id === id); },
  value(id, L = this.level(id)) { const n = this.node(id); return n.ladder ? ladder(L, n.per, SHRINE_FROM, ECON.shrine.K) : n.per * L; },
  maxLevel(n) { return n.ladder && Meta.buildingLevel('shrine') >= 5 ? Infinity : Math.min(n.max, Meta.buildingBonus('shrine', 'cap')); },
  // 1.35x a level up to Lv 15; past it (only the ladder upgrades go that far after Lv 25) ECON.shrine.rate
  cost(id, L = this.level(id)) { // (1.28: any level, for the x5 / x10 buttons' totals)
    const n = this.node(id);
    if (L >= this.maxLevel(n)) return null;
    const late = n.ladder ? ECON.shrine.rate : 1.35;
    return Math.round(n.base * Math.pow(1.35, Math.min(L, SHRINE_FROM)) * Math.pow(late, Math.max(0, L - SHRINE_FROM)));
  },
  buy(id) {
    const c = this.cost(id);
    if (c === null || c > Meta.spirit) return false;
    Meta.data.spirit -= c; Meta.count('shrine'); Meta.save();
    this.data.nodes[id] = this.level(id) + 1;
    this.save();
    return true;
  },
  // (1.34) haste and def are the mons' own stats now: as (Attack speed points / 100) and arm (an Armor multiplier);
  // the team's haste and def are left for this run's cards and the hero's boost
  teamBonus() { return { dmg: this.value('dmg'), hp: this.value('hp'), haste: 0, def: 0, crit: this.value('crit'), as: this.value('haste'), arm: this.value('def') }; },
  bonus(id) { return this.value(id); },

  // ---------------------------------------------------------- tier research
  odds() { return RESEARCH_ODDS[this.data.research]; },
  researchCap() { return Meta.buildingBonus('shrine', 'research'); },
  nextResearch() { const L = this.data.research + 1; return L > 5 || L > this.researchCap() ? null : { level: L, ...RESEARCH[L] }; },
  startResearch() {
    const r = this.nextResearch();
    if (!r || this.data.researching || Meta.spirit < r.spirit) return false;
    Meta.data.spirit -= r.spirit; Meta.save();
    this.data.researching = { level: r.level, done: Date.now() + r.mins * 60000 };
    this.save();
    return true;
  },
  // Finishes research whose time is up. Returns the level reached, or 0.
  settle(now = Date.now()) {
    const r = this.data.researching;
    if (!r || now < r.done) return 0;
    this.data.research = r.level;
    this.data.researching = null;
    this.save();
    return r.level;
  },
  // Skyfall Shards finish research at once
  rushCost(now = Date.now()) { const r = this.data.researching; return r ? rushCost(r.done - now) : null; },
  rush(now = Date.now()) {
    const c = this.rushCost(now);
    if (c === null || !Meta.spendShards(c)) return 0;
    this.data.researching.done = now;
    return this.settle(now);
  },
};
