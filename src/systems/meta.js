// Progress that lasts between runs: banked coins and Spirit, Training Hall levels, the chosen hero,
// which buildings are open and their levels. Coins are the hero's money; Spirit (earned by what your
// survivalmons do) pays for the Spirit Shrine. Skyfall Shards are the rare currency (content/shop.js).
import { RUN_LENGTH } from './director.js';
import { ECON, TRAIN_FROM, ladder, armorAt } from '../content/economy.js';
import { BUILDINGS, buildingCost, buildMins } from '../content/buildings.js';
import { SLOTS, HERO_BOOST, MILESTONES, slotCost, GEAR_SETS, HERO_SETS, SET_PIECES, TOOLS, toolCost, pieceStat, ROWAN_SETS, STARS, starNeed, TIERS, SALVAGE } from '../content/gear.js';
import { CHANGELOG, giftOpen } from '../content/changelog.js';
import { itemKey, parseKey, STACK_MAX, rushCost } from '../content/shop.js';
import { Profiles } from './profiles.js';
import { armorPct } from './armor.js';
import { HEROES } from '../content/heroes.js';
import { Analytics } from './analytics.js';
import { GATE_SIDES, GATE_LEVELS, GATE_MAX, gateSide, gateLevel, tierOf } from '../content/gates.js';

const KEY = Profiles.key('meta'); // this player's save
export const SPIRIT_START = 100;
export const MAT_KEYS = ['wood', 'stone', 'clay', 'iron'];
// gateWon: the highest level won at each gate, { north, south, east, west } (1.20); gates: how many gate
// levels have been won in all (before 1.20 the gates opened in a line and this was the newest one's tier,
// which is the same number). gateTier: the gate picked for the next run (see content/gates.js); gateNew:
// the gate levels just opened, not yet told in town
// gear[hero][slot] = { own: { set: true }, on: set, lv: { set: level } } (the pieces found for that
// slot, the one worn, and each piece's own level). gearV: 2 once a save has per-piece levels (1.08);
// `slots` held the old per-slot levels and is only read by that migration.
// items: the bag, { "id:grade": count }; builds: upgrades being built, { building: { to, done } }
// tools: Workshop tool levels; shards: Skyfall Shards; bought: Skyfall counter buys, { day, n: { offer: count } }
// guide: the beginner's guide (content/guide.js), { on, seen: { tip: true } }
const empty = () => ({ v: 1, coins: 0, spirit: SPIRIT_START, shards: 0, gates: 0, gateTier: 0, gateNew: 0, training: {}, hero: 'rowan', runs: 0, unlocked: {}, buildings: {}, bestTime: 0,
  mats: { wood: 0, stone: 0, clay: 0, iron: 0 }, gear: {}, slots: {}, heroes: { rowan: true }, items: {}, builds: {}, tools: {}, bought: { day: '', n: {} }, guide: { on: true, seen: {} } });
// The old Merchant's "next run" goods become bag items (grade I); the Time Candle is refunded
const OLD_BUFFS = { snack: 'power', tonic: 'iron', horn: 'horn', pick: 'pick', feather: 'feather', warmer: 'warm' };

export const LUCK_TIME = 24 * 3600 * 1000, LUCK_X = 2; // (1.65) Beginner's Luck

// Training Hall upgrades. `mods` turns a level into hero stat mods (same keys as Player.recompute).
// ladder: no top level once the Training Hall is at Lv 5, each level adding a little less past Lv 20
// (content/economy.js). (1.25: Run time is gone, every run lasts 8:00; Meta.migrate refunds it.)
const TL = (L, per) => ladder(L, per, TRAIN_FROM, ECON.train.K);
// (1.34) The new stat system (systems/power.js): the Training Hall is the hero's alone now, and its levels multiply the
// hero's own stats (with gear and run cards each multiplying again): Attack +5% a level, Max HP +3%, Armor +1%, Regen +3%;
// Attack speed +1 and Crit damage +2 points a level. (Before: +5% hero and +3% team damage, +10 HP, flat Armor, 3% speed.)
export const TRAINING = [
  { id: 'maxHp', name: 'Max HP', icon: 'up_hp', max: 30, base: 6, ladder: true, desc: (L) => `+${num(TL(L, 3))}% Max HP`, mods: (L) => ({ hpPct: TL(L, 0.03) }) },
  { id: 'might', name: 'Attack', icon: 'up_damage', max: 30, base: 8, ladder: true, desc: (L) => `+${num(TL(L, 5))}% Attack for your hero`, mods: (L) => ({ might: TL(L, 0.05) }) },
  { id: 'speed', name: 'Move speed', icon: 'up_speed', max: 15, base: 8, desc: (L) => `+${L * 3}% move speed`, mods: (L) => ({ speed: L * 0.03 }) },
  { id: 'haste', name: 'Attack speed', icon: 'up_haste', max: 40, base: 10, desc: (L) => `+${L} Attack speed`, mods: (L) => ({ haste: L * 0.01 }) },
  { id: 'critMult', name: 'Crit damage', icon: 'up_critdmg', max: 40, base: 10, desc: (L) => `+${L * 2}% Crit damage`, mods: (L) => ({ critMult: L * 0.02 }) },
  { id: 'regen', name: 'Regen', icon: 'up_regen', max: 30, base: 8, ladder: true, desc: (L) => `+${num(TL(L, 3))}% Regen`, mods: (L) => ({ regenPct: TL(L, 0.03) }) },
  { id: 'magnet', name: 'Pickup range', icon: 'up_magnet', max: 15, base: 6, desc: (L) => `+${L * 10}% pickup range`, mods: (L) => ({ magnet: L * 0.1 }) },
  { id: 'armor', name: 'Armor', icon: 'up_armor', max: 30, base: 12, ladder: true, desc: (L) => `+${num(TL(L, 1))}% Armor`, mods: (L) => ({ armorPct: TL(L, 0.01) }) },
  { id: 'coins', name: 'Coin gain', icon: 'up_coins', max: 30, base: 10, desc: (L) => `+${L * 10}% coins per kill` },
  { id: 'wild', name: 'Wild survivalmons', icon: 'up_wild', max: 10, base: 15, desc: (L) => `Wild survivalmons appear ${L * 10}% more often` },
];
// a number for the upgrade lists: whole, or with one decimal when a level adds less than 1
const num = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString();

// Training Hall prices: each level costs more than the one before, 1.4x for level 2, and the rate
// climbs 0.005 every level after that (1.405x, 1.41x, ...), up to level 20 (about 1.5x). So Attack Lv 10
// costs 188 coins and Lv 20 about 8,700. Past Lv 20 each level costs ECON.train.rate times the one
// before (1.25; it was 1.5x, which made Lv 30 cost about 500,000). `every` is how many levels share a rate
// (the player's call: 1, after trying 3).
export const TRAIN_RATE = { start: 1.4, step: 0.005, every: 1, max: 1.5 };
export function trainCost(base, L) {
  const R = TRAIN_RATE;
  let c = base;
  for (let i = 1; i <= Math.min(L, TRAIN_FROM); i++) c *= Math.min(R.max, R.start + R.step * Math.floor((i - 1) / R.every));
  if (L > TRAIN_FROM) c *= Math.pow(ECON.train.rate, L - TRAIN_FROM);
  return Math.round(c);
}
// What the old Run time levels cost in all (1.25 refunds them): its base price was 5
const runtimePaid = (L) => { let c = 0; for (let i = 0; i < L; i++) c += trainCost(5, i); return c; };
// A name typed by the player: trimmed, single spaces, at most 14 characters
export const cleanName = (n) => String(n || '').replace(/[<>"&]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);

export const Meta = {
  data: empty(),

  load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && d.v === 1) {
        const e = empty();
        this.data = { ...e, ...d, spirit: d.spirit ?? SPIRIT_START, training: { ...d.training }, unlocked: { ...d.unlocked }, buildings: { ...d.buildings }, mats: { ...e.mats, ...d.mats }, heroes: { ...e.heroes, ...d.heroes },
          items: { ...d.items }, builds: { ...d.builds }, tools: { ...d.tools }, bought: d.bought || e.bought, guide: d.guide || e.guide };
        this.migrate(!d.guide);
        // the last version whose changes this player has read (What's new). A save from before the
        // page gets the updates since numbered versions began (0.72)
        if (!this.data.seenVersion) this.data.seenVersion = '0.71';
      }
    } catch { /* storage unavailable: start fresh */ }
    if (!this.data.seenVersion) this.data.seenVersion = globalThis.SURVIVALMON_VERSION || '0.71'; // a new player: nothing is "new" to them yet
    this.data.gearV = 2; // (an older save was brought up to it in migrate, a new one starts there)
    this.loaded = true;
    return this;
  },
  // Older saves: a gear slot was just `true` (the hero's own set's piece); Merchant buffs were for the next run
  // A save from before the beginner's guide keeps playing without it (unless it never finished a run)
  migrate(noGuide = false) {
    const D = this.data;
    if (noGuide) D.guide = { on: !(D.runs > 0 || D.named), seen: {} };
    // 1.65: everyone who already lives in Hearthvale gets the 24-hour wild gift once too (a new player's comes after the first talks)
    if (D.luck === undefined && (D.metWren || D.runs > 2)) { D.luck = 'wait'; D.luckOld = true; }
    // 1.65: the town's new way for new players (ui/flow_ui.js). Someone in the middle of the old one (its Training Hall and
    // Ranch stops still to come) goes on with the new one's stops, with nothing closed; everyone further on has none of it
    if (D.intro >= 1 && D.intro <= 3 && !D.flow && D.metWren) D.flow = D.intro === 1 ? { at: D.introAt || 0, seen: {}, went: { gate: 1 }, heal: true, old: true } : { at: D.introAt || 0, open: true, seen: {}, went: {} };
    if (D.intro) D.intro = 4;
    // 1.20: each gate keeps its own level. Before, the gates opened in a line (North Lv 1, South Lv 1, ...
    // West Lv 1, North Lv 2 ...) and `gates` was the newest one's tier, so every tier below it was won
    if (!D.gateWon) {
      const g = D.allGates ? GATE_MAX + 1 : D.gates || 0;
      D.gateWon = Object.fromEntries(['north', 'south', 'east', 'west'].map((s, i) => [s, g - 1 >= i ? Math.min(GATE_LEVELS, Math.floor((g - 1 - i) / 4) + 1) : 0])); // (that line's order)
      D.gates = GATE_SIDES.reduce((n, s) => n + D.gateWon[s], 0);
      if (typeof D.gateNew === 'number') D.gateNew = D.gateNew ? [D.gateNew] : 0;
    }
    // 1.20: the Survidex was renamed the Survilection, and so was its id ('survidex' -> 'survilection'):
    // the opened building, the town arrow's stops and Moss's seen tip move over to the new name
    if (D.unlocked?.survidex) { D.unlocked.survilection = true; delete D.unlocked.survidex; }
    for (const k of ['tour', 'newPlaces']) if (Array.isArray(D[k])) D[k] = D[k].map((x) => (x === 'survidex' ? 'survilection' : x));
    if (D.guide?.seen?.b_survidex) { D.guide.seen.b_survilection = true; delete D.guide.seen.b_survidex; }
    for (const [hero, slots] of Object.entries(D.gear || {})) {
      for (const s of SLOTS) if (slots[s] === true) slots[s] = { own: { [HERO_SETS[hero]?.[0]]: true }, on: HERO_SETS[hero]?.[0] };
    }
    // 1.08, the gear rework. Rowan used to share your four sets: their pieces become the matching
    // Rowan sets. And a level now belongs to the piece, not the slot: every piece found so far for a
    // slot keeps that slot's level, so nobody loses a level by swapping to a piece they already had.
    if ((D.gearV || 1) < 2) {
      for (const [hero, slots] of Object.entries(D.gear || {})) {
        const sets = HERO_SETS[hero] || [];
        for (const s of SLOTS) {
          const g = slots[s];
          if (!g || typeof g !== 'object') continue;
          const ren = (k) => (hero === 'rowanf' ? ROWAN_SETS[k] || k : k);
          g.own = Object.fromEntries(Object.entries(g.own || {}).map(([k, v]) => [ren(k), v]).filter(([k]) => sets.includes(k)));
          g.on = sets.includes(ren(g.on)) ? ren(g.on) : Object.keys(g.own)[0] || null;
          const L = D.slots?.[hero]?.[s] || 0;
          g.lv = Object.fromEntries(Object.keys(g.own).map((k) => [k, L]));
        }
      }
      D.gearV = 2;
    }
    if (D.buffs) {
      for (const b of D.buffs) { if (OLD_BUFFS[b]) this.addItem(OLD_BUFFS[b], 1, 1, false); else if (b === 'candle') D.coins += 30; }
      delete D.buffs;
    }
    // 1.25: Run time is gone (every run lasts 8:00). Its levels come back as the coins paid for them;
    // runtimeBack is told once in town (TownUI)
    if (D.training?.runtime) {
      const back = runtimePaid(D.training.runtime);
      D.coins += back;
      D.runtimeBack = back;
      delete D.training.runtime;
    }
    // 1.36: an Infiniwild Depth is a full 8:00 run (it was 2 minutes of one endless run), worth 4 old Depths
    // (systems/infini.js DEPTH_STEPS): an old record counts one Depth for every 4 (oldBest is kept for the
    // town's note), and the start goes back to one the new record opens
    if (D.inf && (D.inf.v || 1) < 2) {
      const b = D.inf.best || 0;
      if (b) { D.inf.oldBest = b; D.inf.best = Math.floor(b / 4); D.inf.bestT = 0; }
      D.inf.start = Math.max(1, Math.min(D.inf.start || 1, D.inf.best + 1));
      D.inf.v = 2;
    }
  },
  // Never before load(): until then this.data is a blank new save, and writing it would erase the real
  // one (the game reads its save only after loading all its art; leaving during that used to save).
  save() { if (!this.loaded) return; try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* storage unavailable */ } },

  // ---------------------------------------------------------- the beginner's guide
  get guideOn() { return !!this.data.guide?.on; },
  tipSeen(id) { return !!this.data.guide?.seen?.[id]; },
  markTip(id) { const G = (this.data.guide ||= { on: true, seen: {} }); (G.seen ||= {})[id] = true; this.save(); },
  setGuide(on) { (this.data.guide ||= { seen: {} }).on = !!on; this.save(); },

  // The main character: a name and a look (boy or girl), asked when a new game starts
  get playerName() { return this.data.name || 'Ranger'; },
  get gender() { return this.data.gender || null; },
  setGender(gd) { this.data.gender = gd === 'girl' ? 'girl' : 'boy'; this.save(); },
  get named() { return !!this.data.named; },
  setName(n) {
    this.data.name = cleanName(n) || 'Ranger';
    this.data.named = true;
    this.save();
    return this.data.name;
  },
  // A hero's name as shown everywhere: the main character (Rowan's place) goes by the player's name
  heroName(id) { return id === 'rowan' ? this.playerName : HEROES.find((h) => h.id === id)?.name || id; },
  get coins() { return this.data.coins; },
  get gates() { return this.data.gates || 0; },
  gateWon(side) { return this.data.gateWon?.[side] || 0; },
  // (1.26) The gates open in a circle (content/gates.js): North, East, South, West, then North a level up.
  // A gate level is open once you've won it, and so is the next one in the circle after all the ones before
  // it are won (saves from 1.20-1.25, which may have won gates out of turn, keep everything they won).
  tierWon(t) { return gateLevel(t) <= this.gateWon(gateSide(t)); },
  nextTier() { for (let t = 0; t <= GATE_MAX; t++) if (!this.tierWon(t)) return t; return GATE_MAX + 1; }, // the newest gate in the circle (16: all won)
  tierOpen(t) { return t >= 0 && t <= GATE_MAX && (this.tierWon(t) || t === this.nextTier()); },
  // The highest level you can take a gate at (0: its guard won't let you through yet)
  gateOpen(side) {
    const n = this.nextTier();
    return Math.max(this.gateWon(side), n <= GATE_MAX && gateSide(n) === side ? gateLevel(n) : 0);
  },
  openTiers() { return Array.from({ length: GATE_MAX + 1 }, (_, t) => t).filter((t) => this.tierOpen(t)); },
  topTier() { return Math.max(0, ...this.openTiers()); }, // the hardest gate you can take (the Hall of Fame's "furthest gate")
  // the gate picked for the next run; one that isn't open becomes that gate's newest level (or North Lv 1)
  pickedTier() {
    const t = this.data.gateTier || 0;
    if (this.tierOpen(t)) return t;
    const lv = this.gateOpen(gateSide(t));
    return lv ? tierOf(gateSide(t), lv) : 0;
  },
  // A full run won through a gate: if it was the newest one in the circle, the next one opens. Returns the
  // gate levels that just opened.
  winGate(t) {
    const side = gateSide(t), lv = gateLevel(t);
    if (lv <= this.gateWon(side)) return [];
    const before = new Set(this.openTiers());
    (this.data.gateWon ||= {})[side] = lv;
    this.data.gates = GATE_SIDES.reduce((n, s) => n + this.gateWon(s), 0);
    const opened = this.openTiers().filter((x) => !before.has(x));
    if (opened.length) this.data.gateNew = opened;
    this.save();
    return opened;
  },
  allGatesWon() { return GATE_SIDES.every((s) => this.gateWon(s) >= GATE_LEVELS); },
  get spirit() { return Math.floor(this.data.spirit || 0); },
  addSpirit(n) { this.data.spirit = (this.data.spirit || 0) + n; this.save(); },
  // Starseeds (1.23): Infiniwild's bosses drop them; they buy survivalmon levels past 70 (Box.breakLimit)
  get starseeds() { return Math.floor(this.data.starseeds || 0); },
  addStarseeds(n) { this.data.starseeds = Math.max(0, (this.data.starseeds || 0) + Math.floor(n)); this.save(); },
  get shards() { return Math.floor(this.data.shards || 0); },
  // (1.30) running counts of things done, for the daily and weekly missions (daily.js): train, gearUp, toolUp,
  // shrine, chests, elites. Kept in data.counts; saved by whoever calls (the buy that just happened saves).
  count(k, n = 1) { const c = (this.data.counts ||= {}); c[k] = (c[k] || 0) + n; },
  counted(k) { return this.data.counts?.[k] || 0; },
  addShards(n) { this.data.shards = (this.data.shards || 0) + Math.max(0, Math.floor(n)); this.save(); },
  spendShards(n) { if (n > this.shards) return false; this.data.shards -= n; this.save(); return true; },
  get hero() { return this.data.hero; },
  setHero(id) { this.data.hero = id; this.save(); },
  bank(n) { this.data.coins += Math.max(0, Math.floor(n)); this.data.runs++; this.save(); },

  level(id) { return this.data.training[id] || 0; },
  // Training Hall upgrades stop at the hall's level cap; at Lv 5 the ladder ones have no top (1.25)
  maxLevel(u) { return u.ladder && this.buildingLevel('training') >= 5 ? Infinity : Math.min(u.max, this.buildingBonus('training', 'cap')); },
  cost(id, L = this.level(id)) { // (1.28: any level, for the x5 / x10 buttons' totals: ui/bulk.js)
    const u = TRAINING.find((x) => x.id === id);
    return L >= this.maxLevel(u) ? null : trainCost(u.base, L);
  },
  buy(id) {
    const c = this.cost(id);
    if (c === null || c > this.data.coins) return false;
    this.data.coins -= c;
    this.data.training[id] = this.level(id) + 1;
    this.count('train');
    this.save();
    Analytics.track('train', { id, level: this.data.training[id], cost: c });
    return true;
  },

  // ---------------------------------------------------------- buildings
  isUnlocked(id) { return !!this.data.unlocked[id]; },
  // The arrow in town: the next stop of a new player's tour (tour: building ids, 'gate' = Ollie at the
  // North Gate), else a building that just opened. visitPlace ticks one off.
  // (1.65) a new player's way through the town is still going on (ui/flow_ui.js)
  get flowOn() { return !!this.data.flow && !this.data.flow.done; },
  nextPlace() { return this.data.tour?.[0] || this.data.newPlaces?.[0] || null; },
  visitPlace(id) {
    let changed = false;
    if (this.flowOn && !this.data.flow.went[id]) { this.data.flow.went[id] = 1; changed = true; }
    for (const k of ['tour', 'newPlaces']) if (this.data[k]?.includes(id)) { this.data[k] = this.data[k].filter((x) => x !== id); changed = true; }
    if (changed) this.save();
  },
  // Returns true the first time a building opens.
  unlock(id) {
    if (this.data.unlocked[id]) return false;
    this.data.unlocked[id] = true;
    if (!this.flowOn || id === 'portal') (this.data.newPlaces ||= []).push(id); // the arrow in town points at it until you go in (1.65: a new player's way has its own order)
    this.save();
    return true;
  },
  buildingLevel(id) { return this.data.buildings[id] || 1; },
  buildingBonus(id, key) { return BUILDINGS[id].bonus[key][this.buildingLevel(id) - 1]; },

  // Pays a cost { coins, wood, stone, clay, iron, shards } if there's enough of everything.
  canAfford(c) { return !!c && this.data.coins >= (c.coins || 0) && this.shards >= (c.shards || 0) && MAT_KEYS.every((k) => this.data.mats[k] >= (c[k] || 0)); },
  pay(c) {
    if (!this.canAfford(c)) return false;
    this.data.coins -= c.coins || 0;
    this.data.shards -= c.shards || 0;
    for (const k of MAT_KEYS) this.data.mats[k] -= c[k] || 0;
    this.save();
    return true;
  },
  // An upgrade is paid when it starts and takes buildMins to build; the building works at its old
  // level meanwhile. building(id) = { to, done } while it's being built, else null.
  building(id) { return this.data.builds[id] || null; },
  upgradeBuilding(id, now = Date.now()) {
    const L = this.buildingLevel(id), c = buildingCost(id, L);
    if (this.building(id) || !this.pay(c)) return false;
    this.data.builds[id] = { to: L + 1, done: now + buildMins(L) * 60000 };
    this.save();
    Analytics.track('build', { id, to: L + 1 });
    return true;
  },
  // Finishes upgrades whose time is up. Returns the ids finished.
  settleBuildings(now = Date.now()) {
    const out = [];
    for (const [id, b] of Object.entries(this.data.builds)) {
      if (now < b.done) continue;
      this.data.buildings[id] = Math.max(this.buildingLevel(id), b.to);
      delete this.data.builds[id];
      out.push(id);
    }
    if (out.length) this.save();
    return out;
  },
  // Skyfall Shards to finish a build now (null if nothing's being built)
  rushCost(id, now = Date.now()) { const b = this.building(id); return b ? rushCost(b.done - now) : null; },
  rushBuilding(id, now = Date.now()) {
    const c = this.rushCost(id, now);
    if (c === null || !this.spendShards(c)) return false;
    this.data.builds[id].done = now;
    this.settleBuildings(now);
    return true;
  },
  bankMats(m) { for (const k of Object.keys(m)) this.data.mats[k] = (this.data.mats[k] || 0) + Math.floor(m[k]); this.save(); },

  // ---------------------------------------------------------- heroes and gear
  isHeroUnlocked(id) { return !!this.data.heroes[id]; },
  unlockHero(id) { if (this.data.heroes[id]) return false; this.data.heroes[id] = true; this.save(); return true; },
  // A slot has gear once any piece for it was found; it wears one piece (one set's) at a time.
  hasGear(hero, slot) { return !!this.worn(hero, slot); },
  ownsPiece(hero, slot, set) { return !!this.data.gear[hero]?.[slot]?.own?.[set]; },
  worn(hero, slot) { return this.data.gear[hero]?.[slot]?.on || null; },
  // Returns true for a new piece, false for a duplicate (salvaged by the caller). A slot with nothing
  // worn puts the new piece on.
  addGear(hero, slot, set = HERO_SETS[hero][0]) {
    const g = this.data.gear[hero] || (this.data.gear[hero] = {});
    const s = g[slot] || (g[slot] = { own: {}, on: null });
    if (s.own[set]) return false;
    s.own[set] = true;
    if (!s.on) s.on = set;
    this.save();
    return true;
  },
  wear(hero, slot, set) {
    if (!this.ownsPiece(hero, slot, set)) return false;
    this.data.gear[hero][slot].on = set;
    this.save();
    return true;
  },
  piecesOwned(hero) { return SLOTS.reduce((n, s) => n + Object.keys(this.data.gear[hero]?.[s]?.own || {}).length, 0); },
  setWorn(hero, set) { return SLOTS.filter((s) => this.worn(hero, s) === set).length; },
  gearCount(hero) { return SLOTS.filter((s) => this.hasGear(hero, s)).length; },
  // A piece's own level (it stays with the piece: another piece in the same slot has its own)
  pieceLevel(hero, slot, set = this.worn(hero, slot)) { return (set && this.data.gear[hero]?.[slot]?.lv?.[set]) || 0; },
  slotLevel(hero, slot) { return this.pieceLevel(hero, slot); }, // the level of the piece worn there
  slotCap() { return this.buildingBonus('workshop', 'cap'); },
  pieceUpCost(hero, slot, set = this.worn(hero, slot), L = this.pieceLevel(hero, slot, set)) { return !set || L >= this.slotCap() ? null : slotCost(L, slot); },
  pieceUp(hero, slot, set = this.worn(hero, slot)) {
    if (!this.ownsPiece(hero, slot, set) || !this.pay(this.pieceUpCost(hero, slot, set))) return false;
    const g = this.data.gear[hero][slot];
    (g.lv ||= {})[set] = (g.lv[set] || 0) + 1;
    this.count('gearUp');
    this.save();
    return true;
  },
  // A piece's stars (0-5) and the blueprints saved up toward its next star. Both stay with the piece,
  // like its level: gear[hero][slot].st[set] and .bp[set].
  pieceStars(hero, slot, set = this.worn(hero, slot)) { return (set && this.data.gear[hero]?.[slot]?.st?.[set]) || 0; },
  pieceBlueprints(hero, slot, set = this.worn(hero, slot)) { return (set && this.data.gear[hero]?.[slot]?.bp?.[set]) || 0; },
  // Finding a piece you already have: one blueprint of it. When there are enough, the piece gets a star
  // and the count starts over. Returns { stars, bp, need, up } (up: a star was just added; need: for the
  // next star, null at 5 stars), or null when the piece already had every star.
  addBlueprint(hero, slot, set) {
    if (!this.ownsPiece(hero, slot, set)) return null;
    const g = this.data.gear[hero][slot], stars = g.st?.[set] || 0;
    if (stars >= STARS.max) return null;
    const bp = (g.bp?.[set] || 0) + 1, up = bp >= starNeed(stars);
    (g.bp ||= {})[set] = up ? bp - starNeed(stars) : bp;
    if (up) (g.st ||= {})[set] = stars + 1;
    this.save();
    return { stars: stars + (up ? 1 : 0), bp: g.bp[set], need: starNeed(stars + (up ? 1 : 0)), up };
  },
  slotUpCost(hero, slot) { return this.pieceUpCost(hero, slot); },
  // ---------------------------------------------------------- gifts that come with an update
  // (content/changelog.js: an entry's `gift`). Each save claims a gift once, on the What's new page;
  // data.gifts[version] keeps the lines of what it got.
  giftClaimed(v) { return !!this.data.gifts?.[v]; },
  giftWaiting() { return CHANGELOG.some((e) => giftOpen(e) && !this.giftClaimed(e.v)); },
  claimGift(v) {
    const e = CHANGELOG.find((x) => x.v === v), G = e?.gift;
    if (!G || !giftOpen(e) || this.giftClaimed(v)) return null;
    const got = [];
    if (G.coins) { this.data.coins = (this.data.coins || 0) + G.coins; got.push(`${G.coins} coins`); }
    if (G.shards) { this.data.shards = (this.data.shards || 0) + G.shards; got.push(`${G.shards} Skyfall Shards`); }
    if (G.spirit) { this.data.spirit = (this.data.spirit || 0) + G.spirit; got.push(`${G.spirit} Spirit Drops`); }
    for (const [k, n] of Object.entries(G.mats || {})) { this.data.mats[k] = (this.data.mats[k] || 0) + n; got.push(`${n} ${k}`); }
    if (G.gear) got.push(this.giftGear(this.hero, G.gear));
    (this.data.gifts ||= {})[v] = got;
    this.save();
    return got;
  },
  giftGear(hero, tier) { return this.grantGear(hero, tier); },
  // A piece of a tier for a hero, outside a run (a gift, the Skyfall counter): a random one, or the
  // slot (and set) asked for. It lands the way a drop does: a new piece, else a blueprint of it, else
  // (it has 5 stars) materials. Returns the line that says which.
  grantGear(hero, tier, slot = SLOTS[(Math.random() * SLOTS.length) | 0], set = null) {
    const sets = HERO_SETS[hero].filter((id) => GEAR_SETS[id].tier === tier);
    set ||= sets[(Math.random() * sets.length) | 0];
    const name = GEAR_SETS[set].pieces[slot];
    this.unlock('workshop');
    if (this.addGear(hero, slot, set)) return `${TIERS[tier].name} gear: ${name}`;
    const r = this.addBlueprint(hero, slot, set);
    if (r) return r.up ? `${name} now has ${r.stars} star${r.stars > 1 ? 's' : ''}` : `a blueprint of ${name} (${r.bp}/${r.need})`;
    for (const [k, n] of Object.entries(SALVAGE[tier])) this.data.mats[k] = (this.data.mats[k] || 0) + n;
    this.save();
    return `materials (${name} already has 5 stars)`;
  },
  slotUp(hero, slot) { return this.pieceUp(hero, slot); },
  minSlotLevel(hero) { return Math.min(...SLOTS.map((s) => (this.hasGear(hero, s) ? this.slotLevel(hero, s) : 0))); },
  // The set the hero wears in all 6 slots (their outfit changes to it), or null
  fullSet(hero) { const a = this.worn(hero, SLOTS[0]); return a && SLOTS.every((s) => this.worn(hero, s) === a) ? a : null; },
  // (1.75) costumes (content/costumes.js): the ones you have, and which one each hero has on over their gear
  ownsCostume(id) { return !!this.data.costumes?.own?.includes(id); },
  giveCostume(id) { const C = (this.data.costumes ||= { own: [], on: {}, fresh: 0 }); if (C.own.includes(id)) return false; C.own.push(id); C.fresh = 1; this.save(); return true; },
  costumeOn(hero) { const id = this.data.costumes?.on?.[hero]; return id && this.ownsCostume(id) ? id : null; },
  wearCostume(hero, id) { const C = (this.data.costumes ||= { own: [], on: {}, fresh: 0 }); if (id && !C.own.includes(id)) return; if (id) C.on[hero] = id; else delete C.on[hero]; this.save(); },
  // what the hero looks like: a costume, a full set, or null (their own look)
  heroLook(hero) { return this.costumeOn(hero) || this.fullSet(hero); },
  // Hero stat mods from the pieces the hero wears
  gearMods(hero) {
    const m = {};
    for (const s of SLOTS) {
      const set = this.worn(hero, s);
      if (!set) continue;
      for (const [k, v] of Object.entries(pieceStat(set, s, this.pieceLevel(hero, s, set), this.pieceStars(hero, s, set)).mods)) m[k] = (m[k] || 0) + v;
    }
    return m;
  },
  // Everything the hero brings to a run besides the slots' own stats: their survivalmon boost, the
  // bonuses of the sets worn (4 and 6 pieces) and the slot-level milestones.
  // Returns { team, hero, types, petXp, wild, coins, mats, shards, power }; power = the name of a
  // Legendary set's charged attack when all 6 of its pieces are worn.
  heroTeamBonus(hero) {
    const out = { team: { dmg: 0, hp: 0, haste: 0, def: 0, crit: 0 }, hero: {}, types: {}, petXp: 0, wild: 0, coins: 0, mats: 0, shards: 0, power: null };
    // (1.30) where the team bonuses come from, for the Stats screen: the hero's own boost, the sets, the gear levels
    const parts = out.parts = { boost: {}, sets: {}, levels: {} };
    const add = (t, k = 1, part) => { for (const [key, v] of Object.entries(t || {})) { out.team[key] += v * k; if (part) part[key] = (part[key] || 0) + v * k; } };
    const bonuses = [];
    for (const set of HERO_SETS[hero]) {
      const n = this.setWorn(hero, set);
      GEAR_SETS[set].bonus.forEach((b, i) => { if (n >= SET_PIECES[i]) bonuses.push(b); });
    }
    const b = HERO_BOOST[hero], boost = 1 + bonuses.reduce((s, x) => s + (x.boost || 0), 0);
    add(b.team, 1, parts.boost); if (boost !== 1) add(b.team, boost - 1, parts.sets); // (a set that raises the boost: its share is the set's)
    out.petXp += (b.petXp || 0) * boost; out.wild += (b.wild || 0) * boost;
    for (const x of bonuses) {
      add(x.team, 1, parts.sets);
      for (const [k, v] of Object.entries(x.hero || {})) out.hero[k] = (out.hero[k] || 0) + v;
      for (const [k, v] of Object.entries(x.types || {})) out.types[k] = (out.types[k] || 0) + v;
      for (const k of ['petXp', 'wild', 'coins', 'mats', 'shards']) out[k] += x[k] || 0;
      if (x.power && (!out.power || x.every)) { out.power = x.power; out.powerEvery = x.every || 0; out.powerMult = x.mult || 0; } // (a Mythic power wins over a Legendary one)
    }
    const minL = this.gearCount(hero) === SLOTS.length ? this.minSlotLevel(hero) : 0;
    for (const ms of MILESTONES) if (minL >= ms.level) { add(ms.team, 1, parts.levels); out.coins += ms.coins || 0; }
    return out;
  },

  // ---------------------------------------------------------- Workshop tools (better gathering)
  toolLevel(id) { return this.data.tools[id] || 0; },
  toolCap(t) { return Math.min(t.max, this.buildingBonus('workshop', 'tools')); },
  toolUpCost(id, L = this.toolLevel(id)) { const t = TOOLS.find((x) => x.id === id); return L >= this.toolCap(t) ? null : toolCost(id, L); },
  toolUp(id) {
    if (!this.pay(this.toolUpCost(id))) return false;
    this.data.tools[id] = this.toolLevel(id) + 1;
    this.count('toolUp');
    this.save();
    return true;
  },
  // How much more of a material gathering spots give, and how much faster gathering is
  gatherMult(mat) { return 1 + TOOLS.reduce((s, t) => s + (t.mats.includes(mat) ? t.per * this.toolLevel(t.id) : 0), 0); },
  gatherSpeed() { const t = TOOLS.find((x) => x.id === 'hands'); return 1 - t.per * this.toolLevel('hands'); },

  // ---------------------------------------------------------- the bag (Merchant goods, used in runs)
  itemCount(key) { return this.data.items[key] || 0; },
  addItem(id, g = 1, n = 1, save = true) {
    const k = itemKey(id, g), have = this.itemCount(k);
    if (have + n > STACK_MAX) return false;
    this.data.items[k] = have + n;
    if (save) this.save();
    return true;
  },
  takeItem(key) {
    if (!this.itemCount(key)) return false;
    if (--this.data.items[key] <= 0) delete this.data.items[key];
    this.save();
    return true;
  },
  // The bag's contents as [{ key, id, g, item, n }], in the Merchant's order, best grade first
  bagList() {
    return Object.entries(this.data.items).filter(([, n]) => n > 0).map(([key, n]) => ({ key, n, ...parseKey(key) }))
      .filter((x) => x.item).sort((a, b) => a.item.order - b.item.order || b.g - a.g);
  },
  bagSize() { return Object.values(this.data.items).reduce((s, n) => s + n, 0); },

  runLength() { return RUN_LENGTH; }, // (1.25: every run lasts 8:00; it was trained up at the Training Hall)
  coinMult() { return 1 + 0.1 * this.level('coins'); },
  wildMult() { return 1 + 0.1 * this.level('wild'); },
  // (1.65) Beginner's Luck, a new player's welcome gift: wild survivalmons appear twice as often for 24 real hours from the
  // moment the gift pops up in town (ui/luck_ui.js). data.luck: 'wait' = on its way, a time = when it began, 'over' = done.
  // Players from before 1.65 get the same gift once, called a Lucky Day (data.luckOld, see migrate).
  // (1.79) data.xmasLuck: until when the big Christmas present's luck lasts (it holds what was left of the other one too).
  luckName() { return this.data.xmasLuck > Date.now() ? 'Christmas Luck' : this.data.luckOld ? 'Lucky Day' : "Beginner's Luck"; },
  luckLeft() {
    const at = this.data.luck;
    const first = typeof at === 'number' ? Math.max(0, Math.min(LUCK_TIME, at + LUCK_TIME - Date.now())) : 0;
    return Math.max(first, Math.min(3 * LUCK_TIME, (this.data.xmasLuck || 0) - Date.now()));
  },
  luckMult() { return this.luckLeft() > 0 ? LUCK_X : 1; },
  // Stat mods for the hero at the start of a run
  heroMods() {
    const m = {};
    for (const u of TRAINING) {
      if (!u.mods) continue;
      for (const [k, v] of Object.entries(u.mods(this.level(u.id)))) m[k] = (m[k] || 0) + v;
    }
    return m;
  },
};
