// The Ranch: every survivalmon you own (copies too), the team, Hatchery eggs, species coins and
// upgrades, Ranch training spots and the Survilection. Saved in this browser.
import { SPECIES, STONES, STONE_OF, BASE_IDS, petXpFor, MAX_PET_LEVEL, LIMIT_LEVEL, seedsFor, evoLevel, breedResult, canBreed, rollSize, rollBuild, weightOf, H5, H95, W5, W95, STAT_SHAPE, LEVEL_HP, LEVEL_ATK, MON_DMG, atkType } from '../content/species.js';
import { BASE_ODDS, rollTier, tierOdds, rollPassive, sameSkill, PASSIVES } from '../content/skills.js';
import { LEGEND } from '../content/legendary.js';
import { Meta, cleanName } from './meta.js';
import { Profiles } from './profiles.js';
import { monSheet, monHpK, GROW, armorBlock } from './power.js';
import { Analytics } from './analytics.js';

const KEY = Profiles.key('box'); // this player's save
// (1.31) Nests: only bred eggs (and the opening's first egg) wait in one; how many comes with the
// Hatchery's level (BUILDINGS.hatchery.bonus.nests, 3 up to NEST_MAX). Every other egg hatches at once.
export const NEST_MAX = 6;
// What a survivalmon is called: the name you gave it, or its species
export const monName = (m) => (m && (m.nick || SPECIES[m.species]?.name)) || '';
// A survivalmon's stats out of town (no run cards): HP, Attack (100 = an average Lv 1), Speed (100 =
// normal attack rate), Defense (% less damage taken) and Crit (% double hits). `tiers` can override
// skill tiers (a run's boosts). The Pet uses the same shape and growth.
export function statShape(m) { return STAT_SHAPE[atkType(m.species)] || STAT_SHAPE.shot; }
export function monPassives(m, tierOf = (s) => s.t) {
  const pass = {};
  for (const s of m.skills) if (s.k === 'p' && PASSIVES[s.id]) pass[s.id] = Math.max(pass[s.id] || 0, PASSIVES[s.id].vals[tierOf(s)]);
  return pass;
}
export function monStats(m) {
  // (1.34) the new stats (systems/power.js): HP +12% a level up to Lv 30 then +4%, Attack +9% a level, its own
  // Attack speed, Crit chance and top, Crit damage, Armor and Regen from its sheet (a breed: its parents' average).
  // spd is its attack pace (100 = normal), def the share of a hit it doesn't take (Armor and Thick Hide).
  const sp = SPECIES[m.species], sh = statShape(m), pass = monPassives(m), mul = Box.speciesMul(sp.id) * Box.starMul(m), L = m.level - 1;
  const S = monSheet(sp.lines), hpK = monHpK(m.level) * (1 + (pass.heart || 0)) * mul;
  const as = Math.min(250, S.as + GROW.mon.as * L), armor = (S.ar + S.arG * L) * Box.starMul(m);
  const hp0 = sp.lines.reduce((a, l) => a + (SPECIES[l]?.hp || sp.hp), 0) / sp.lines.length;
  return {
    hp: Math.round(sp.hp * sh.hp * hpK),
    atk: Math.round(100 * MON_DMG * sh.atk * (1 + LEVEL_ATK * L) * mul),
    spd: Math.round((sh.spd * as) / (1 - (pass.swift || 0))),
    def: Math.round(100 * (1 - (1 - armorBlock(armor)) * (1 - (pass.hide || 0)))),
    crit: Math.round(S.cc + GROW.mon.cc * L + 100 * (pass.claw || 0)),
    as: Math.round(as), armor: Math.round(armor), regen: +(S.rg * hpK * (sp.hp / hp0)).toFixed(2),
    critTop: Math.round(S.cap + 100 * (pass.claw || 0)), critDmg: Math.round(S.cd + GROW.mon.cd * L),
    next: { hp: Math.round(sp.hp * sh.hp * (monHpK(m.level + 1) - monHpK(m.level)) * (1 + (pass.heart || 0)) * mul), atk: Math.round(100 * MON_DMG * sh.atk * LEVEL_ATK * mul) },
  };
}
// One number for how strong a survivalmon is (the ranking's Strongest tab): how hard it hits (Attack,
// Speed, Crit) times how much it can take (HP, Defense), square-rooted so both halves count the same.
// An average Lv 1 is about 100.
export function monPower(m, s = monStats(m)) {
  const hit = s.atk * (s.spd / 100) * (1 + s.crit / 100), take = s.hp / Math.max(0.05, 1 - s.def / 100);
  return Math.round(Math.sqrt(hit * take));
}
// Star levels: on top of its level, a survivalmon can earn up to 5 stars, paid for with the coins of
// its kind (what freeing survivalmons gives). Each star: +10% damage and HP. At 3 stars its own attack
// goes up a grade; at 5 it shines gold. Stars stay through evolving; a baby starts with none.
export const STAR_MAX = 5;
export const STAR_COST = [10, 30, 80, 180, 400]; // coins for star 1..5
export const STAR_BONUS = 0.15; // (1.34) +15% a star (was 10%)
export const STAR_GRADE_AT = 3;
export const STARTER_HATCH = 60;     // seconds in the wild before the starter egg hatches
export const FOUND_HATCH = 120;      // eggs found in runs
export const BRED_HATCH = 600;       // eggs from the Hatchery: (1.45, was 3:00 of runs) 10 minutes on the egg clock (Box.eggTick)
// (1.45, the owner) the egg clock: how fast a bred egg warms for each real second, with the game open, in a run (pauses,
// houses and menus too) and while the game is closed or hidden
export const EGG_RATE = { open: 1, run: 2, closed: 0.25 };
const EGG_GAP = 5; // seconds between two ticks that mean the game was closed or hidden in between
// (1.33) A bred egg hatches at its parents' average level (rounded), never above BRED_LV_MAX
export const BRED_LV_MAX = 25;
// (1.65) two Legendaries: always Lv 25
export const bredLevel = (a, b) => (SPECIES[a?.species]?.legend ? LEGEND.hatchLv : Math.max(1, Math.min(BRED_LV_MAX, Math.round(((a?.level || 1) + (b?.level || 1)) / 2))));
// (1.45) the chance a survivalmon passes each of its skills when it breeds: even, unless m.give (0-1, the chance of its
// first skill) says otherwise; nothing sets m.give yet (an item may, later)
// (1.48) Heirloom Charms, earned in Tower Defense (td_data.js): Meta.data.tdCharms[tier] = how many you hold. One on a
// parent makes it pass the skill you pick 60% (I), 70% (II) or 80% (III) of the time instead of 50%. It stays on that
// survivalmon (m.charm = { t, k }: tier, which skill) and sets m.give; only a higher tier can go on one that has one,
// and (1.50) Box.takeCharm takes it off again, back to your charms.
export const charmsHeld = (t) => Meta.data.tdCharms?.[t] || 0;
export const charmSplit = (t) => 0.5 + 0.1 * t;
export function giveOdds(m) {
  const n = m.skills.length;
  if (n === 2 && typeof m.give === 'number') { const g = Math.max(0, Math.min(1, m.give)); return [g, 1 - g]; }
  return Array.from({ length: n }, () => 1 / n);
}
export const TRAIN_XP_PER_MIN = 6;   // Ranch training, offline
export const TRAIN_SKILL_EVERY = 2 * 3600 * 1000;           // a skill roll every 2 hours trained
export const TRAIN_SKILL_CHANCE = { basic: 0.01, other: 0.007 }; // ...for a basic mon, and a breed (1.62: 0.7%, was 1.3%, the user's call)
export const SPECIES_UP_MAX = 100;   // species upgrade levels
// Spirit for what your survivalmons do outside a run (a catch pays 10 and their kills 0.2 each, in the run)
export const SPIRIT_FOR = { hatch: 10, evolve: 25, medal: 25 };
const empty = () => ({
  v: 2, nextId: 1, mons: [], team: [], eggs: [], bag: {}, coins: {}, upgrades: {}, training: [],
  seen: {}, caught: {}, discovered: {}, firstHatch: false, rewards: {},
  dex: {}, // what you've done with each species, for the Survilection (see Box.note)
  foes: {}, // the monsters you've met and defeated, for the Survilection's Monsters tab (see Box.meetFoe)
});

// Skills a newly caught or hatched survivalmon of this species rolls.
// (1.45) A breed's egg bought or won (not bred): its own skill and one from each of its two parents, like one bred at
// the Hatchery from fresh parents of the two basic mons it comes from. The same skill twice: one, a tier higher, and
// (1.50, like the Hatchery since 1.45) the other skill of one of the two parents, so it always has 3 skills.
export function breedEggSkills(sp, odds = BASE_ODDS) {
  const r2 = () => (Math.random() < 0.5 ? 0 : 1);
  const [pa, pb] = SPECIES[sp].pair.map((ps) => rollSkills(ps, { odds })), i = r2(), j = r2();
  const ia = { ...pa[i] }, ib = { ...pb[j] };
  const own = { k: 'u', sp, t: rollSkills(sp, { odds })[0].t };
  if (!sameSkill(ia, ib)) return [own, ia, ib];
  return [own, { ...ia, t: Math.min(4, Math.max(ia.t, ib.t) + 1) }, { ...(r2() ? pa[1 - i] : pb[1 - j]) }];
}
export function rollSkills(species, { minTier = 0, maxTier = 4, odds = BASE_ODDS } = {}) {
  const t = () => Math.max(minTier, Math.min(maxTier, rollTier(odds)));
  return [{ k: 'u', sp: species, t: t() }, { k: 'p', id: rollPassive(), t: t() }];
}

export const Box = {
  data: empty(),
  dirty: false,

  load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && d.v === 2) this.data = { ...empty(), ...d };
      else if (d && d.v === 1) this.migrate(d);
    } catch { /* storage unavailable: start empty */ }
    // (1.31) found and bought eggs don't wait in nests any more: any still there hatch on the next town visit
    for (const e of this.data.eggs || []) if (e.kind === 'found' || e.kind === 'shop') e.progress = e.need;
    this.loaded = true;
    this.fillDex();
    return this;
  },
  // Saves from before sizes and the Survilection records: every survivalmon gets its size, and each
  // species' record starts from the ones you have (and how many you'd found).
  fillDex() {
    const d = this.data;
    if (d.dexFilled && (d.dexV || 0) >= 2) return;
    if (d.dexFilled) { // version 2 adds builds (weight), weight records and medals
      for (const m of d.mons) { if (!m.sz) m.sz = rollSize(); if (!m.wz) m.wz = rollBuild(); this.noteSize(this.dexRec(m.species), m); }
      d.dexV = 2;
      this.save();
      return;
    }
    for (const m of d.mons) {
      if (!m.sz) m.sz = rollSize();
      if (!m.wz) m.wz = rollBuild();
      const r = this.dexRec(m.species);
      r.n = Math.max(r.n, d.caught[m.species] || 0);
      r.how[m.origin === 'bred' ? 'bred' : m.origin === 'wild' ? 'wild' : 'egg'] = (r.how[m.origin === 'bred' ? 'bred' : m.origin === 'wild' ? 'wild' : 'egg'] || 0) + 1;
      this.noteSize(r, m);
      if (m.caughtAt && (!r.first || m.caughtAt < r.first)) r.first = m.caughtAt;
    }
    for (const [sp, n] of Object.entries(d.caught)) if (SPECIES[sp]) { const r = this.dexRec(sp); r.n = Math.max(r.n, n); }
    d.dexFilled = true;
    d.dexV = 2;
    this.save();
  },
  // ---------------------------------------------------------- Survilection records
  // For each species, only what you've done: how many you've had (and how: caught, hatched, bred,
  // evolved), the smallest and biggest, the highest level, when you first had one, where you caught
  // them and where you've seen them.
  // min/max: shortest and tallest (height factor sz); minW/maxW: lightest and heaviest (weight factor);
  // medals: see systems/achievements.js
  dexRec(sp) { return (this.data.dex[sp] ||= { n: 0, how: {}, first: 0, min: null, max: null, minW: null, maxW: null, maxLv: 0, where: {}, seenIn: {}, medals: {} }); },
  news: [], // medals just won, for the game to announce
  noteSize(r, m) {
    const wf = weightOf(m);
    if (r.min == null || m.sz < r.min) r.min = m.sz;
    if (r.max == null || m.sz > r.max) r.max = m.sz;
    if (r.minW == null || wf < r.minW) r.minW = wf;
    if (r.maxW == null || wf > r.maxW) r.maxW = wf;
    r.maxLv = Math.max(r.maxLv, m.level);
    const med = (r.medals ||= {});
    const win = (k) => { if (!med[k]) { med[k] = Date.now(); this.news.push({ medal: k, species: m.species }); Meta.addSpirit(SPIRIT_FOR.medal); } };
    if (m.sz >= H95) win('giant');
    if (m.sz <= H5) win('mini');
    if (wf >= W95) win('heavy');
    if (wf <= W5) win('feather');
    if (m.skills.some((k) => k.k === 'u' && k.t === 4)) win('star');
    if (m.level >= MAX_PET_LEVEL) win('master');
    if (m.level >= LIMIT_LEVEL && !r.gold) r.gold = Date.now(); // its Master achievement card turns gold
  },
  note(m, how, where) {
    const r = this.dexRec(m.species);
    r.n++;
    r.how[how] = (r.how[how] || 0) + 1;
    if (!r.first) r.first = Date.now();
    if (where) r.where[where] = (r.where[where] || 0) + 1;
    this.noteSize(r, m);
  },
  // Saves from before the town: survivalmons keep their level and get skills; monsters you'd
  // caught (slimes, bats…) are no longer survivalmons, so they're traded for coins.
  migrate(old) {
    const d = empty();
    let coins = 0;
    for (const m of old.mons || []) {
      if (!SPECIES[m.species]) { coins += 10 + 5 * (m.level || 1); continue; }
      d.mons.push({ id: m.id, species: m.species, level: m.level || 1, xp: m.xp || 0, hp: 1, skills: rollSkills(m.species), caughtAt: m.caughtAt || Date.now(), origin: 'old' });
    }
    d.nextId = (old.nextId || d.mons.length + 1);
    d.team = (old.team || []).filter((id) => d.mons.some((m) => m.id === id));
    d.bag = { ...(old.bag || {}) };
    for (const m of d.mons) { d.seen[m.species] = true; d.caught[m.species] = (d.caught[m.species] || 0) + 1; }
    d.firstHatch = d.mons.length > 0;
    this.data = d;
    if (coins) { Meta.data.coins += coins; Meta.save(); this.migratedCoins = coins; }
    this.save();
  },
  save() {
    if (!this.loaded) return; // never before load(): see Meta.save
    this.dirty = false;
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* storage unavailable */ }
  },
  saveIfDirty() { if (this.dirty) this.save(); },

  // ---------------------------------------------------------- survivalmons and the team
  get mons() { return this.data.mons; },
  get isEmpty() { return this.data.mons.length === 0; },
  get(id) { return this.data.mons.find((m) => m.id === id); },
  teamSize() { return 3 + Meta.buildingBonus('gate', 'team'); },
  team() { return this.data.team.map((id) => this.get(id)).filter(Boolean); },
  inTeam(id) { return this.data.team.includes(id); },
  toggleTeam(id) {
    const t = this.data.team;
    const i = t.indexOf(id);
    if (i >= 0) t.splice(i, 1);
    else if (t.length < this.teamSize()) { t.push(id); this.leaveTraining(id); }
    else return false;
    this.save();
    return true;
  },
  // Put a survivalmon into team slot i (moving it if it's already in another slot).
  setTeamSlot(i, id) {
    const t = this.data.team.filter((x) => x !== id);
    if (i >= t.length) t.push(id); else t[i] = id;
    this.data.team = t.slice(0, this.teamSize());
    this.leaveTraining(id);
    this.save();
  },

  // where: the zone a wild one was caught in; sz: its size (rolled if not given)
  add(species, { skills = rollSkills(species), joinTeam = true, origin = 'wild', level = 1, where = null, sz = rollSize(), wz = rollBuild() } = {}) {
    const mon = { id: this.data.nextId++, species, level, xp: 0, hp: 1, skills, caughtAt: Date.now(), origin, sz, wz };
    if (SPECIES[species].legend) mon.locked = true; // (1.65) a Legendary comes locked, so it can't be freed by accident
    this.note(mon, origin === 'bred' ? 'bred' : origin === 'wild' ? 'wild' : 'egg', where);
    this.data.mons.push(mon);
    this.data.caught[species] = (this.data.caught[species] || 0) + 1;
    this.data.seen[species] = true;
    if (SPECIES[species].stage > 1) this.data.discovered[species] = true;
    if (joinTeam && this.data.team.length < this.teamSize()) this.data.team.push(mon.id);
    this.save();
    return mon;
  },
  // Give a survivalmon its own name (an empty name, or its species' name, takes it away again)
  rename(id, name) {
    const m = this.get(id);
    if (!m) return;
    const n = cleanName(name);
    if (n && n !== SPECIES[m.species].name) m.nick = n; else delete m.nick;
    this.save();
  },
  remove(id) {
    this.data.mons = this.data.mons.filter((m) => m.id !== id);
    this.data.team = this.data.team.filter((x) => x !== id);
    this.data.training = this.data.training.filter((t) => t.id !== id);
  },
  // A wild survivalmon turned up (zone: where)
  markSeen(species, zone) {
    if (!SPECIES[species]) return;
    if (!this.data.seen[species]) { this.data.seen[species] = true; this.dirty = true; }
    if (zone) { const r = this.dexRec(species); if (!r.seenIn[zone]) { r.seenIn[zone] = true; this.dirty = true; } }
  },
  // Monsters: how many you've met and defeated, when you first met one, where, and the darkest gate you
  // met / defeated one past. Monsters come by the hundred, so only a first meeting or first defeat
  // saves at once; the counts go with the next save (end of the run, or the app going to the background).
  foeRec(type) { return ((this.data.foes ||= {})[type] ||= { seen: 0, kills: 0, first: 0, where: {}, gate: 0, gateKill: -1 }); },
  meetFoe(type, zone, tier = 0) {
    const r = this.foeRec(type);
    if (!r.seen) { r.first = Date.now(); this.dirty = true; }
    r.seen++;
    if (zone) r.where[zone] = (r.where[zone] || 0) + 1;
    if (tier > r.gate) { r.gate = tier; this.dirty = true; }
  },
  foeKilled(type, tier = 0) {
    const r = this.foeRec(type);
    if (!r.kills) this.dirty = true;
    r.kills++;
    if (tier > r.gateKill) { r.gateKill = tier; this.dirty = true; }
  },
  maxHpOf(mon) { return SPECIES[mon.species].hp; },

  // Returns the new levels reached
  addXp(mon, n) {
    const levels = [];
    if (mon.level >= MAX_PET_LEVEL) return levels;
    mon.xp += n;
    while (mon.level < MAX_PET_LEVEL && mon.xp >= petXpFor(mon.level)) {
      mon.xp -= petXpFor(mon.level);
      mon.level++;
      levels.push(mon.level);
    }
    if (levels.length) this.noteSize(this.dexRec(mon.species), mon); // its highest level, and maybe the Master medal
    if (levels.length) this.save(); else this.dirty = true;
    return levels;
  },

  // Break the limit (1.23): n levels past 70 for Starseeds. How many it can take now, and buying them.
  limitMax(mon) {
    if (mon.level < MAX_PET_LEVEL || mon.level >= LIMIT_LEVEL) return 0;
    let n = 0;
    while (mon.level + n < LIMIT_LEVEL && seedsFor(mon.level, n + 1) <= Meta.starseeds) n++;
    return n;
  },
  breakLimit(mon, n) {
    if (n < 1 || mon.level < MAX_PET_LEVEL || mon.level + n > LIMIT_LEVEL) return false;
    const cost = seedsFor(mon.level, n);
    if (cost > Meta.starseeds) return false;
    Meta.addStarseeds(-cost);
    mon.level += n; mon.xp = 0;
    this.noteSize(this.dexRec(mon.species), mon);
    this.save();
    return true;
  },

  // ---------------------------------------------------------- after a run
  // Team members bring their HP home; everyone who stayed behind rests and heals.
  afterRun(pets, restHeal) {
    const went = new Set();
    for (const p of pets) { p.mon.hp = Math.max(0, Math.min(1, p.hp / p.maxHp)); went.add(p.mon.id); }
    for (const m of this.data.mons) if (!went.has(m.id)) m.hp = Math.min(1, m.hp + restHeal);
    this.save();
    return pets.some((p) => p.mon.hp < 1);
  },
  hurtMons() { return this.data.mons.filter((m) => m.hp < 1); },
  heal(mon, frac = 1) { mon.hp = Math.min(1, mon.hp + frac); this.save(); },

  // ---------------------------------------------------------- Hatchery eggs
  // egg: { species, skills, need (s on the egg clock), progress, kind: 'starter' | 'bred' } ('found' and 'shop'
  // eggs from before 1.31 hatch on the next town visit: see load)
  get eggs() { return this.data.eggs; },
  eggSlots() { return Meta.buildingBonus('hatchery', 'nests') || 3; },
  nestsFull() { return this.data.eggs.length >= this.eggSlots(); },
  addEgg(egg) {
    if (this.nestsFull()) return false;
    this.data.eggs.push({ progress: 0, ...egg });
    this.save();
    return true;
  },
  // (1.31) Every egg that isn't bred (found in a run, a prize, a mission, a goal, a daily gift, bought)
  // hatches at once, without a nest. Returns the new survivalmon (joinTeam: it joins the team if there's
  // room); hatchedNew marks it if it's a kind you never had.
  hatchNow({ species, skills = rollSkills(species), sz, joinTeam = true }) {
    const fresh = !this.known(species);
    const mon = this.add(species, { skills, joinTeam, origin: 'egg', ...(sz ? { sz } : {}) });
    (this.hatchedNew ||= new Set());
    if (fresh) this.hatchedNew.add(mon.id);
    Meta.addSpirit(SPIRIT_FOR.hatch);
    this.data.firstHatch = true;
    this.data.newHatch = true; // town news: the Merchant opens once an egg has hatched (town.js townArrival)
    this.save();
    return mon;
  },
  // (1.45) The egg clock, once a second while the game runs (game.js tickEggs): every bred egg warms by the real time since
  // the last tick, twice as fast in a run, and at a quarter of the speed for a gap when the game was closed or hidden (the
  // time is kept in the save, so it counts from the last save). mult: the Hatchery's and the Shrine's hatch speed.
  // Returns true when an egg just got ready. It doesn't save: the game saves it every 15 seconds and when it's hidden.
  eggTick(inRun, mult = 1, now = Date.now()) {
    if (!this.loaded) return false;
    const last = this.data.eggAt || now, gap = Math.max(0, (now - last) / 1000);
    this.data.eggAt = now;
    const rate = (gap > EGG_GAP ? EGG_RATE.closed : inRun ? EGG_RATE.run : EGG_RATE.open) * mult;
    let ready = false;
    for (const e of this.data.eggs) {
      if (e.kind !== 'bred' || e.progress >= e.need) continue;
      e.progress = Math.min(e.need, e.progress + gap * rate);
      if (e.progress >= e.need) ready = true;
    }
    return ready;
  },
  // the seconds an egg still needs with the game open (in town), for the nests
  eggLeft(e, mult = 1) { return Math.max(0, (e.need - e.progress) / (EGG_RATE.open * mult)); },
  eggsReady() { return this.data.eggs.some((e) => e.progress >= e.need); },
  warmEggs(seconds) {
    for (const e of this.data.eggs) e.progress = Math.min(e.need, e.progress + seconds);
    this.save();
  },
  // Hatches every egg that's ready. Returns the new survivalmons.
  // hatchedNew: ids of the hatched ones that are a species you never had before (for a "New!" badge)
  hatchReady() {
    const out = [];
    this.hatchedNew = new Set();
    this.data.eggs = this.data.eggs.filter((e) => {
      if (e.progress < e.need) return true;
      const fresh = !this.known(e.species);
      const mon = this.add(e.species, { skills: e.skills, origin: e.kind === 'bred' ? 'bred' : 'egg', level: e.level || 1, ...(e.sz ? { sz: e.sz } : {}) });
      if (e.kind === 'bred') this.data.discovered[e.species] = true;
      if (fresh) this.hatchedNew.add(mon.id);
      Meta.addSpirit(SPIRIT_FOR.hatch);
      out.push(mon);
      return false;
    });
    if (out.length) { this.data.firstHatch = true; this.save(); }
    return out;
  },

  // ---------------------------------------------------------- breeding
  // Both parents are used up. The breed's own attack rolls a fresh grade, helped by its parents' own attack grades.
  // (1.45) Each parent passes one of its two skills, keeping its grade: 50/50, or what giveOdds says (an item may push
  // a parent toward one skill later). When both pass the same skill, it merges into one a grade above the better (top S),
  // and the egg also gets the other skill of one of the two parents (50/50), so a breed always has 3 skills: its own
  // attack and two from its parents. Every way it can go, with its chance (0-1); a merged skill has up: true.
  // (1.50, the user's find) The same skills at the same grades are ONE outcome, however they came (which parent, in
  // which order, or both giving one): their chances add up. Each line lists attacks first. ▲ only when a merged skill
  // really went a grade higher (a merge at S stays S: no ▲, and it joins the line that gives the same).
  breedCombos(a, b, species) {
    const wa = giveOdds(a), wb = giveOdds(b), out = new Map();
    const id = (s) => `${s.k}:${s.sp || s.id}:${s.t}`;
    const add = (skills, p) => {
      skills = skills.filter((s) => !(s.k === 'u' && s.sp === species)) // a parent passing the breed's own attack (never for basic mons)
        .sort((x, y) => (x.k === 'u' ? 0 : 1) - (y.k === 'u' ? 0 : 1) || id(x).localeCompare(id(y)));
      const key = skills.map(id).join('|');
      const c = out.get(key);
      if (c) c.p += p; else out.set(key, { skills, p });
    };
    // (1.65) an evolved Legendary passes its first form's attack
    const pass = (m) => m.skills.map((s) => (s.k === 'u' && SPECIES[s.sp]?.legend ? { ...s, sp: SPECIES[s.sp].root } : s)), as = pass(a), bs = pass(b);
    as.forEach((ia, i) => bs.forEach((ib, j) => {
      const p = wa[i] * wb[j];
      if (!p) return;
      if (!sameSkill(ia, ib)) { add([ia, ib], p); return; }
      const top = Math.max(ia.t, ib.t), t = Math.min(4, top + 1);
      const merged = { ...ia, t, ...(t > top ? { up: true } : {}) };
      // the other skill of one parent fills the third place: each parent 50/50 (by its own odds if it has more than one left)
      const sides = [[as, wa, i], [bs, wb, j]].map(([sk, w, n]) => ({ sk: sk.filter((_, k) => k !== n), w: w.filter((_, k) => k !== n) })).filter((x) => x.sk.length);
      if (!sides.length) { add([merged], p); return; }
      for (const { sk, w } of sides) {
        const tot = w.reduce((x, y) => x + y, 0);
        sk.forEach((x, k) => add([merged, x], (p / sides.length) * (tot ? w[k] / tot : 1 / sk.length)));
      }
    }));
    return [...out.values()].sort((x, y) => y.p - x.p);
  },
  // What two parents could give, for the Hatchery before breeding (the same rules as breed below): the species, its own
  // attack's grade odds (%), every skill pair it can get with its chance (%), and the level it hatches at.
  breedPreview(aId, bId, odds = BASE_ODDS) {
    const a = this.get(aId), b = this.get(bId);
    const species = a && b && aId !== bId ? breedResult(a.species, b.species) : null;
    if (!species) return null;
    const own = tierOdds(odds, ((a.skills[0].t + b.skills[0].t) / 2) * 12);
    const combos = this.breedCombos(a, b, species).map((c) => ({ skills: c.skills, p: c.p * 100 }));
    return { species, own, combos, level: bredLevel(a, b) };
  },
  breed(aId, bId, odds = BASE_ODDS) {
    const a = this.get(aId), b = this.get(bId);
    // only basic mons breed (two different survivalmons, either of the same basic mon or of two), and (1.65) two
    // different Legendaries
    const species = a && b && aId !== bId && canBreed(a) && canBreed(b) ? breedResult(a.species, b.species) : null;
    const sz = rollSize(((a?.sz || 1) + (b?.sz || 1)) / 2); // big parents, bigger babies
    if (!species || this.nestsFull()) return null;
    const combos = this.breedCombos(a, b, species);
    let r = Math.random(), got = combos[combos.length - 1];
    for (const c of combos) { r -= c.p; if (r < 0) { got = c; break; } }
    const parentTier = (a.skills[0].t + b.skills[0].t) / 2;
    const own = { k: 'u', sp: species, t: rollTier(odds, parentTier * 12) };
    const skills = [own, ...(got?.skills || []).map(({ up, ...k }) => ({ ...k }))];
    const level = bredLevel(a, b);
    if (SPECIES[species].legend) for (const m of [a, b]) { m.bred = (m.bred || 0) + 1; delete m.charm; delete m.give; } // Legendary parents stay: one of their 2 times is gone
    else { this.remove(aId); this.remove(bId); }
    this.data.eggs.push({ species, skills, need: BRED_HATCH, progress: 0, kind: 'bred', sz, level });
    this.save();
    return species;
  },

  // ---------------------------------------------------------- evolving
  // Every breed evolves at Lv 30 and again at Lv 55 (a Legendary at Lv 55 and 80, its breed at Lv 65 and 85), each time with a stone of its type (a mixed breed and
  // its evolutions: a stone of either parent's type). The 10 species never evolve.
  evoInfo(mon) {
    const sp = SPECIES[mon.species];
    if (!sp?.evo) return null;
    const items = [...new Set(sp.types.map((t) => STONE_OF[t]))];
    const have = items.find((s) => this.itemCount(s) > 0), level = evoLevel(sp);
    return { into: sp.evo, items, item: have || items[0], level, hasItem: !!have, levelOk: mon.level >= level };
  },
  canEvolve(mon) { const e = this.evoInfo(mon); return !!e && e.hasItem && e.levelOk; },
  evolve(mon) {
    const e = this.evoInfo(mon);
    if (!e || !e.hasItem || !e.levelOk) return false;
    this.data.bag[e.item]--;
    Analytics.track('evolve', { from: mon.species, into: e.into, level: mon.level });
    mon.species = e.into;
    mon.skills[0] = { k: 'u', sp: e.into, t: Math.min(4, mon.skills[0].t + 1) };
    this.note(mon, 'evolved'); // it keeps its size: a big one grows into a big evolution
    Meta.addSpirit(SPIRIT_FOR.evolve);
    this.data.discovered[e.into] = true;
    this.data.seen[e.into] = true;
    this.save();
    return true;
  },
  addItem(id, n = 1) { if (!STONES[id]) return; this.data.bag[id] = (this.data.bag[id] || 0) + n; this.save(); },
  itemCount(id) { return this.data.bag[id] || 0; },

  // ---------------------------------------------------------- species coins and upgrades
  // Freeing a survivalmon pays coins of the species it's made of (more for grown-up forms and levels).
  freeValue(mon) {
    const sp = SPECIES[mon.species], each = ([0, 2, 3, 5, 7][sp.stage] + Math.floor(mon.level / 3)) * (sp.legend ? LEGEND.coins : 1);
    const out = {};
    for (const l of sp.lines) out[l] = (out[l] || 0) + each;
    return out;
  },
  free(id) {
    const mon = this.get(id);
    if (!mon || mon.locked) return null; // locked: kept safe
    const got = this.freeValue(mon);
    for (const [l, n] of Object.entries(got)) this.data.coins[l] = (this.data.coins[l] || 0) + n;
    this.data.freed = (this.data.freed || 0) + 1; // for the goals
    this.remove(id);
    this.save();
    return got;
  },
  speciesCoins(line) { return this.data.coins[line] || 0; },
  upLevel(line) { return this.data.upgrades[line] || 0; },
  upCost(line) { const L = this.upLevel(line); return L >= SPECIES_UP_MAX ? null : 4 + L * 3; },
  // +8% damage and HP a level up to Lv 20, then +3% a level up to Lv 100
  upBonus(line) { const L = this.upLevel(line); return 0.08 * Math.min(L, 20) + 0.03 * Math.max(0, L - 20); },
  buyUpgrade(line) {
    const c = this.upCost(line);
    if (c === null || this.speciesCoins(line) < c) return false;
    this.data.coins[line] -= c;
    this.data.upgrades[line] = this.upLevel(line) + 1;
    this.save();
    return true;
  },
  // The species upgrades of what a survivalmon is made of, as damage and HP (averaged for mixes)
  speciesMul(species) {
    const ls = SPECIES[species].lines;
    return 1 + ls.reduce((s, l) => s + this.upBonus(l), 0) / ls.length;
  },
  // The coins a survivalmon's stars are paid with: its own kind's (a mix: either parent's)
  coinsFor(mon) { return [...new Set(SPECIES[mon.species].lines)].reduce((s, l) => s + this.speciesCoins(l), 0); },
  // ---------------------------------------------------------- star levels (STAR_COST above)
  stars(mon) { return mon.stars || 0; },
  starCost(mon) { const s = this.stars(mon); return s >= STAR_MAX ? null : STAR_COST[s]; },
  starMul(mon) { return 1 + STAR_BONUS * this.stars(mon); },
  // One star up: paid from the kind you have most of first. Returns the new star level, or 0.
  starUp(mon) {
    const c = this.starCost(mon);
    if (c === null || this.coinsFor(mon) < c) return 0;
    const ls = [...new Set(SPECIES[mon.species].lines)];
    let left = c;
    while (left > 0) {
      const line = ls.reduce((a, b) => (this.speciesCoins(b) > this.speciesCoins(a) ? b : a));
      const take = Math.min(left, this.speciesCoins(line));
      this.data.coins[line] -= take; left -= take;
    }
    mon.stars = this.stars(mon) + 1;
    const u = mon.skills.find((k) => k.k === 'u');
    if (mon.stars === STAR_GRADE_AT && u && u.t < 4) u.t++; // its own attack, a grade higher
    this.data.starUps = (this.data.starUps || 0) + 1;
    this.save();
    return mon.stars;
  },

  // (1.48) put an Heirloom Charm of tier t on survivalmon `mon`, pushing its skill k (0 or 1); true if it went on
  useCharm(mon, k, t) {
    if (!mon || mon.skills?.length !== 2 || !(k === 0 || k === 1) || !charmsHeld(t) || (mon.charm?.t || 0) >= t) return false;
    Meta.data.tdCharms[t]--;
    if (mon.charm?.t) Meta.data.tdCharms[mon.charm.t] = charmsHeld(mon.charm.t) + 1; // (1.50) a higher one on top: the old one comes back
    mon.charm = { t, k };
    mon.give = k === 0 ? charmSplit(t) : 1 - charmSplit(t);
    this.save(); Meta.save();
    return true;
  },
  // (1.50, the user's ask) take a charm off again before it breeds: it goes back to your charms, the parent passes 50/50
  takeCharm(mon) {
    const t = mon?.charm?.t;
    if (!t) return 0;
    (Meta.data.tdCharms ||= [0, 0, 0, 0])[t] = charmsHeld(t) + 1;
    delete mon.charm; delete mon.give;
    this.save(); Meta.save();
    return t;
  },

  // ---------------------------------------------------------- Ranch training (offline)
  trainSpots() { return 2 + Meta.buildingBonus('ranch', 'spots'); },
  isTraining(id) { return this.data.training.some((t) => t.id === id); },
  trainingMons() { return this.data.training.map((t) => this.get(t.id)).filter(Boolean); },
  // (1.45) Can it start training? 'ok', or why not: 'run' (it's in the run you left open), 'full' (every spot taken) or
  // 'done' (Lv 70 with every skill at S: nothing left to train). Lv 70 ones still train for the skill chance.
  // (1.55) a team member can train too: it leaves the team (toggleTraining), since it can't train and fight at once
  trainCheck(m) {
    if (this.inWaitingRun(m.id)) return 'run';
    if (m.level >= MAX_PET_LEVEL && m.skills.every((k) => k.t >= 4)) return 'done';
    if (this.data.training.length >= this.trainSpots()) return 'full';
    return 'ok';
  },
  // Start or stop. Returns true, or why it can't start (see trainCheck).
  toggleTraining(id) {
    const i = this.data.training.findIndex((t) => t.id === id);
    if (i >= 0) { this.settleTraining(); this.settleTrainingSkills(); this.data.training.splice(i, 1); }
    else {
      const m = this.get(id), why = m ? this.trainCheck(m) : 'gone';
      if (why !== 'ok') return why;
      const t = this.data.team.indexOf(id); if (t >= 0) this.data.team.splice(t, 1); // (1.55) off the team while it trains
      this.data.training.push({ id, since: Date.now(), rollAt: Date.now() + TRAIN_SKILL_EVERY, got: 0, ups: 0 }); // (1.62) got/ups: EXP and grades from this stay
    }
    this.save();
    return true;
  },
  // (1.55) is it in a run you left open? (systems/runsave.js sets this; it comes back with that run)
  inWaitingRun() { return false; },
  // (1.45) Training is for survivalmons that stay home: one that joins the team stops (what it trained so far is paid first).
  // Also clears team members still training from before this rule.
  leaveTraining(id) {
    const i = this.data.training.findIndex((t) => t.id === id);
    if (i < 0) return false;
    this.settleTraining(); this.settleTrainingSkills();
    this.data.training = this.data.training.filter((t) => t.id !== id);
    this.save();
    return true;
  },
  trainRate() { return TRAIN_XP_PER_MIN * (1 + Meta.buildingBonus('ranch', 'rate')); },
  // Every 2 hours in a training spot, a small chance (1% for the basic mons, 0.7% for breeds
  // and evolutions) that one of its skills goes up a grade: a random one that isn't S yet.
  // Each one is put in Box.news for the game to announce. Returns them too.
  trainSkillChance(mon) { return BASE_IDS.includes(mon.species) ? TRAIN_SKILL_CHANCE.basic : TRAIN_SKILL_CHANCE.other; },
  settleTrainingSkills(now = Date.now(), rnd = Math.random) {
    const out = [];
    let changed = false;
    for (const t of this.data.training) {
      const mon = this.get(t.id);
      if (!mon) continue;
      if (!t.rollAt) { t.rollAt = (t.since || now) + TRAIN_SKILL_EVERY; changed = true; } // trained before this rule
      while (now >= t.rollAt) {
        t.rollAt += TRAIN_SKILL_EVERY; changed = true;
        const open = mon.skills.filter((k) => k.t < 4);
        if (!open.length || rnd() >= this.trainSkillChance(mon)) continue;
        const k = open[Math.floor(rnd() * open.length)];
        k.t++; if ('ups' in t) t.ups++;
        const up = { kind: 'trainSkill', monId: mon.id, skill: k, to: k.t };
        this.news.push(up); out.push(up);
        this.noteSize(this.dexRec(mon.species), mon); // an S attack can win the Star medal
      }
    }
    if (changed) this.save();
    return out;
  },
  // (1.62) the numbers training shows (the card, the Ranch's spots, How training works): EXP a minute, minutes to the next
  // level and to Lv 70 (counting EXP earned but not paid yet), ms to the next grade try and its chance (0 with every skill
  // at S), and what this stay gave so far. For one that isn't training: what it would get (the first try 2 hours away).
  trainInfo(mon, now = Date.now()) {
    const t = this.data.training.find((x) => x.id === mon.id), rate = this.trainRate();
    const xp = mon.xp + (t ? Math.max(0, (now - t.since) / 60000) * rate : 0);
    let toNext = null, toMax = null;
    if (mon.level < MAX_PET_LEVEL) {
      let need = -xp;
      for (let L = mon.level; L < MAX_PET_LEVEL; L++) need += petXpFor(L);
      toNext = Math.max(0, petXpFor(mon.level) - xp) / rate; toMax = Math.max(0, need) / rate;
    }
    const open = mon.skills.filter((k) => k.t < 4).length;
    return { on: !!t, rate, toNext, toMax, open, chance: open ? this.trainSkillChance(mon) : 0,
      nextTry: t ? Math.max(0, (t.rollAt || now) - now) : TRAIN_SKILL_EVERY, got: t && 'got' in t ? Math.floor(t.got) : null, ups: t?.ups || 0 };
  },
  // Pays out the EXP trained since last time. Returns [{ mon, xp, levels }].
  settleTraining(now = Date.now()) {
    const rate = this.trainRate();
    const out = [];
    for (const t of this.data.training) {
      const mon = this.get(t.id);
      const mins = Math.max(0, (now - t.since) / 60000);
      const xp = Math.floor(mins * rate);
      if (!mon || xp < 1) continue;
      t.since += (xp / rate) * 60000;
      if ('got' in t && mon.level < MAX_PET_LEVEL) t.got += xp; // (1.62) shown on How training works (stays started before 1.62 have none)
      out.push({ mon, xp, levels: this.addXp(mon, xp) });
    }
    if (out.length) this.save();
    return out;
  },

  // ---------------------------------------------------------- Survilection
  linesCaught() { return BASE_IDS.filter((id) => this.data.caught[id]).length; },
  ownedCount(species) { return this.data.mons.filter((m) => m.species === species).length; },
  known(species) { return !!(this.data.caught[species] || this.data.discovered[species]); },
};
