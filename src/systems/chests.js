// (1.72, the owner, Dec 21) Treasure chests. A run collects them (g.chests): you start with a Wood one, elites and freed
// wild survivalmons sometimes leave one, the Night Lord always does, and after every other boss one of three cards can roll
// a new one or upgrade your best one (ui/chest_ui.js). When the run is over, however it ended, they move into the save
// (Meta.data.chests) and are opened there one by one; the ones you leave wait in the Treasure Vault.
// Numbers: content/chests.js. All gear in a run comes from them (1.79: nothing inside a building holds a piece).
// A chest in a run: { t: tier 0-4, land: a land's id or null, from: 'start'|'elite'|'wild'|'roll'|'lord'|'drum'|'map'|'geode'|'moon'|'house'|'shop'|'cards' }
// In the save it also carries what the run was worth: g gate tier, c coins and m materials multipliers, h hero, d Depth, r run no.
import { CHESTS, WOOD, SILVER, STAR, MYTHIC, OTHER, ROLL, UPGRADE, UP_FAIL, UPGRADE_WILD, DROP, mythicChest, MYTHIC_GEAR, ART_TIER, LAND_SHARE, LANDS, SHOP_CHESTS, PLAIN_MATS, ARTS, artValue } from '../content/chests.js';
import { Artifacts, artOn, artK } from './artifacts.js';
import { Meta } from './meta.js';
import { Box, rollSkills } from './collection.js';
import { Shrine } from './shrine.js';
import { rollStone, levelUpOptions, applyLevelCard } from './loot.js';
import { anyPack, takeLandGift } from './cardpacks.js';
import { Analytics } from './analytics.js';
import { epicChance, legendChance, GEAR_SETS, HERO_SETS, SETS, SLOTS, SALVAGE } from '../content/gear.js';
import { SPECIES, BASE_IDS } from '../content/species.js';
import { tierMult } from '../content/gates.js';
import { ZONES } from '../world/world.js';
import { choice, rand, TAU } from '../core/util.js';
import { Audio } from '../core/audio.js';

const pick = (w) => { let x = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; } return w.length - 1; };
const pct = (p) => Math.random() * 100 < p;
const between = (a, b) => a + Math.random() * (b - a);
export const MIMIC_FOR = 30;
const OWN_GEAR = 0.7; // a piece is for the hero you played 7 times in 10, else for another hero you have

export const chestName = (c) => `${CHESTS[c.t].name} chest`;
export const landName = (c) => (c.land ? LANDS[c.land]?.name || '' : '');

export const Chests = {
  // ---------------------------------------------------------- in a run
  startRun(g) {
    g.chests = g.storyRun ? [] : [{ t: WOOD, land: null, from: 'start' }];
    g.upBonus = 0;    // failed upgrades add up until one works
    g.bossSeen = 0;   // bosses that gave their three cards so far (the later ones roll better)
    g.bossPick = null; // the cards on offer: { i: boss, left: cards you may still take, used: [] }
    g.artUsed = {};   // artifacts that work once a run
  },
  // Which land's chest falls here (the rare land's is a plain one: it's never named)
  landAt(g, x, y) { const z = g.world.zoneAtPx(x, y); return LANDS[z] ? z : null; },
  drop(g, t, x, y, from) { g.spawnPickup('tchest', x, y, { t, land: this.landAt(g, x, y), from }); },
  take(g, c) { g.chests.push({ t: c.t, land: c.land || null, from: c.from || 'elite' }); g.runStats.chests++; },

  // (1.79) one from inside a building: a small chest's now and then, a shrine's altar's always
  house(g, t) { const h = g.house, c = { t, land: h ? this.landAt(g, h.px, h.py) : null, from: 'house' }; this.take(g, c); return c; },
  // what an elite, a freed wild survivalmon and the Night Lord leave
  elite(g, e) { if (!g.storyRun && (g.moonEnd || pct(artOn(g, 'lantern') ? artK(g, 'lantern') * 100 : DROP.elite))) this.drop(g, pick(DROP.tiers), e.x, e.y - 4, g.moonEnd ? 'moon' : 'elite'); },
  wild(g, e) { if (!g.storyRun && pct(DROP.wild)) this.drop(g, pick(DROP.tiers), e.x + 10, e.y, 'wild'); },
  lord(g, e) { this.drop(g, g.infini && pct(mythicChest(g.infini.depth)) ? MYTHIC : pick(DROP.lord), e.x - 10, e.y, 'lord'); },
  mine(g, o) { if (artOn(g, 'geode') && Math.random() < artK(g, 'geode')) this.drop(g, pick(DROP.tiers), o.x, o.y + 2, 'geode'); },

  // The Torn Map: a chest buried 450 to 800 px away; it's dug up by walking over the X (pickups.js 'buried')
  bury(g) {
    if (!artOn(g, 'map') || g.storyRun) return;
    const P = g.player;
    for (let i = 0; i < 60; i++) {
      const a = rand(0, TAU), d = between(450, 800), x = P.x + Math.cos(a) * d, y = P.y + Math.sin(a) * d;
      if (!g.world.walkable(x, y)) continue;
      g.spawnPickup('buried', x, y, { t: Math.random() < artK(g, 'map') ? SILVER : WOOD, land: this.landAt(g, x, y), from: 'map' });
      const k = g.pickups[g.pickups.length - 1];
      k.vx = k.vy = 0; k.settled = true;
      return;
    }
  },

  // The Mimic Tooth: once a run your best chest jumps out as a Mimic (artifacts.js says when). Beat it and the chest goes up a
  // tier or two; after MIMIC_FOR seconds it hops away, and the chest stays as it was.
  mimic(g) {
    const c = this.targets(g)[0], p = g.player;
    if (!c || !g.world) return false;
    let at = null;
    for (let i = 0; i < 24 && !at; i++) { const a = rand(0, TAU), x = p.x + Math.cos(a) * 62, y = p.y + Math.sin(a) * 50; if (g.world.walkable(x, y)) at = { x, y }; }
    if (!at) return false;
    const e = g.spawnEnemy('mimic', at.x, at.y);
    e.mimic = c; e.mimicT = MIMIC_FOR; e.stun = 0.9;
    g.particles.burst(at.x, at.y - 8, { n: 24, colors: ['#ffd84a', '#ffffff', '#c99a6b'], speed: 90, life: 0.5, up: 30 });
    g.banner('One of your chests is a Mimic!', '#ffd84a', false, `Beat it in ${MIMIC_FOR} seconds and your ${chestName(c)} goes up a tier`);
    g.shake(3, 0.25);
    Audio.play('boss');
    return true;
  },
  mimicDown(g, e) {
    const c = e.mimic, was = c.t;
    if (!g.chests.includes(c)) return;
    c.t = Math.min(STAR, c.t + (Math.random() < artK(g, 'tooth') ? 2 : 1));
    g.feed(`The Mimic spat out a better chest: ${CHESTS[was].name} to ${CHESTS[c.t].name}!`, CHESTS[c.t].c);
    g.particles.burst(e.x, e.y - 8, { n: 30, colors: [CHESTS[c.t].c, '#ffffff'], speed: 100, life: 0.6, up: 30 });
    Audio.play('chest');
    g.ui.chestBump?.();
  },

  // ---------------------------------------------------------- the three cards
  bossIndex(g) { return Math.max(0, Math.min(ROLL.length - 1, (g.bossSeen || 1) - (g.player.skillPicks || 1))); },
  rollOdds(i) { return ROLL[Math.min(ROLL.length - 1, i)]; },
  roll(g, i) { const c = { t: pick(this.rollOdds(i)), land: null, from: 'roll' }; g.chests.push(c); return c; },
  // the one an upgrade works on: your best that isn't a Star chest yet (and the Twin Key's second one)
  targets(g) { return g.chests.filter((c) => c.t < STAR).sort((a, b) => b.t - a.t).slice(0, artOn(g, 'twinkey') ? 2 : 1); },
  // The odds of an upgrade now, in %: { fail, up: [one, two, three tiers], drop } (drop: the Gambler's Coin's, a part of fail)
  upOdds(g) {
    const coin = artOn(g, 'coin'), base = coin ? UPGRADE_WILD : UPGRADE.slice(1), sum = base.reduce((a, b) => a + b, 0);
    const fail = Math.max(0, 100 - sum - (g.upBonus || 0)), k = (100 - fail) / sum;
    return { fail, up: base.map((v) => v * k), drop: coin ? Math.min(fail, artK(g, 'coin') * 100) : 0 };
  },
  // Each tier a chest could end up as: [{ t, p }], the best last; `same`: it stays; `down`: the coin drops it a tier
  upChances(g, c = this.targets(g)[0]) {
    if (!c) return null;
    const O = this.upOdds(g), to = {};
    O.up.forEach((p, i) => { const t = Math.min(STAR, c.t + i + 1); to[t] = (to[t] || 0) + p; });
    const down = c.t > WOOD ? O.drop : 0;
    return { to: Object.entries(to).map(([t, p]) => ({ t: +t, p })), same: O.fail - down, down };
  },
  // Tries it: [{ c, was, now, retry }] for each chest it worked on. A failed one is never lost, and makes the next try likelier
  upgrade(g) {
    const out = [], O = this.upOdds(g), twin = artK(g, 'twinkey');
    let up = false;
    this.targets(g).forEach((c, i) => {
      const k = i ? twin : 1, was = c.t, go = () => { const n = pick([100 - (100 - O.fail) * k, ...O.up.map((p) => p * k)]); return n || (c.t > WOOD && Math.random() * O.fail < O.drop && !i ? -1 : 0); };
      let n = go(), retry = false;
      if (n <= 0 && artOn(g, 'latch') && Math.random() < artK(g, 'latch')) { retry = true; n = go(); }
      c.t = Math.max(WOOD, Math.min(STAR, c.t + n));
      if (n > 0) up = true;
      out.push({ c, was, now: c.t, retry });
    });
    g.upBonus = up ? 0 : (g.upBonus || 0) + UP_FAIL;
    return out;
  },
  // the Dog-Eared Book: a second, random skill goes up too. Returns its card, or null
  book(g) {
    if (!artOn(g, 'book') || Math.random() >= artK(g, 'book')) return null;
    const L = levelUpOptions(g.player, 'skill').filter((c) => c.kind === 'skill');
    if (!L.length) return null;
    const c = choice(L);
    applyLevelCard(g.player, c);
    return c;
  },

  // ---------------------------------------------------------- the save
  get list() { return (Meta.data.chests ||= []); },
  get waiting() { return Meta.data.chests?.length || 0; },
  // The run is over: its chests go into the save, with what the run was worth
  bank(g, coinK = 1) {
    const n = g.chests?.length || 0;
    if (!n) return 0;
    this.keep(g.chests, { g: g.tier || 0, c: (g.tierMult?.coins || 1) * coinK, m: g.matMult || 1, h: g.player.hero.id, ...(g.infini ? { d: g.infini.depth } : {}) }, artOn(g, 'hammer') ? artValue('hammer', g.art.hammer) : 0);
    g.chests = [];
    return n;
  },
  keep(chests, worth, melts = 0) {
    const r = (Meta.data.chestRun = (Meta.data.chestRun || 0) + 1);
    for (const c of chests) this.list.push({ t: c.t, land: c.land || null, from: c.from, ...worth, r });
    Meta.data.melt = melts ? { r, n: melts } : null;
    Meta.save();
  },
  // Bought at the Merchant: worth what a run at your hardest gate is, for the hero you play. They wait with the others until opened
  buy(t, n, land) {
    const g = Meta.topTier(), m = tierMult(g);
    let k = 0;
    while (k < n && SHOP_CHESTS[t] && Meta.spendShards(SHOP_CHESTS[t])) { this.list.push({ t, land, from: 'shop', g, c: m.coins, m: m.mats, h: Meta.hero }); k++; }
    if (k) { Analytics.track('chest_buy', { tier: CHESTS[t].id, land, n: k }); Meta.save(); }
    return k;
  },
  // (1.74) a land page of the Treasure cards: a chest from that land, worth what a bought one is. It waits with the others
  cardGift(land) {
    const t = takeLandGift(land);
    if (t == null) return null;
    const g = Meta.topTier(), m = tierMult(g), c = { t, land, from: 'cards', g, c: m.coins, m: m.mats, h: Meta.hero };
    this.list.push(c);
    Analytics.track('land_gift', { land, tier: CHESTS[t].id });
    Meta.save();
    return c;
  },
  // (1.76) the chest in a day's present at Christmas (systems/presents.js), worth what a bought one is
  present(t, land) {
    const g = Meta.topTier(), m = tierMult(g), c = { t, land, from: 'present', g, c: m.coins, m: m.mats, h: Meta.hero };
    this.list.push(c);
    return c;
  },
  bought() { return this.list.filter((c) => c.from === 'shop').sort((a, b) => a.t - b.t); },
  // What a run still open is worth, for one that's banked without being ended (Game.saveOnHide / bankClosedRun)
  worth(g) { return { g: g.tier || 0, c: g.tierMult?.coins || 1, m: g.matMult || 1, h: g.player.hero.id, ...(g.infini ? { d: g.infini.depth } : {}) }; },
  // the run just ended: its chests still to open, the best last
  lastRun() { const r = Meta.data.chestRun; return this.list.filter((c) => c.r === r).sort((a, b) => a.t - b.t); },

  // The Melting Hammer: two chests of one tier from the last run become one of the next tier (up to Star)
  get melts() { return Meta.data.melt?.r === Meta.data.chestRun ? Meta.data.melt.n : 0; },
  meltTier() { // the tier it would melt: the lowest one with two chests
    if (!this.melts) return -1;
    const L = this.lastRun();
    for (let t = WOOD; t < STAR; t++) if (L.filter((c) => c.t === t).length >= 2) return t;
    return -1;
  },
  melt() {
    const t = this.meltTier();
    if (t < 0) return null;
    const [a, b] = this.lastRun().filter((c) => c.t === t).sort((x, y) => (x.from === 'lord') - (y.from === 'lord'));
    this.list.splice(this.list.indexOf(a), 1);
    b.t++;
    if (!b.land) b.land = a.land;
    Meta.data.melt.n--;
    Meta.save();
    return b;
  },

  // ---------------------------------------------------------- opening one
  // Everything inside goes straight into the save before the show starts, so closing the app in the middle loses nothing.
  // Returns the prizes from the plainest to the best (an artifact comes last): [{ k, v, ... }]
  open(c) {
    const i = this.list.indexOf(c);
    if (i >= 0) this.list.splice(i, 1);
    const out = this.roll2(c);
    for (const p of out) this.give(p, c);
    Meta.count('chests');
    Analytics.track('chest_open', { tier: CHESTS[c.t].id, land: c.land || 'plain', from: c.from, gate: c.g, ...(c.d ? { depth: c.d } : {}), artifact: out.find((p) => p.k === 'art')?.id || '' });
    Meta.save(); Box.save();
    return out;
  },
  gearTier(c, i) {
    const T = CHESTS[c.t], leg = legendChance(c.g) > 0;
    if (i === 0 && c.t === MYTHIC) return pct(MYTHIC_GEAR) ? 'm' : 'l'; // a Mythic chest: one piece is Legendary or better
    if (i === 0 && c.from === 'lord' && Math.random() < legendChance(c.g)) return 'l'; // the Night Lord's: always from the North Gate Lv 2 on, sometimes before
    const t = leg && pct(T.leg) ? 'l' : Math.random() < epicChance(c.g) ? 'e' : 'r';
    return i === 0 && c.t === STAR && t === 'r' ? 'e' : t;              // a Star chest: one piece is Epic or better
  },
  // (what the show's whirling pictures use too: the same rolls, given to nobody)
  roll2(c) {
    const T = CHESTS[c.t], n = T.gear < 1 ? (Math.random() < T.gear ? 1 : 0) : T.gear, out = [];
    for (let i = 0; i < n; i++) {
      const t = this.gearTier(c, i), others = Object.keys(SETS).filter((x) => x !== c.h && Meta.isHeroUnlocked(x));
      const hero = 'lm'.includes(t) || !others.length || Math.random() < OWN_GEAR ? c.h : choice(others);
      out.push({ k: 'gear', t, v: { r: 2, e: 4, l: 6, m: 7 }[t], hero, slot: choice(SLOTS), set: choice(HERO_SETS[hero].filter((id) => GEAR_SETS[id].tier === t)) });
    }
    const K = Object.keys(OTHER), w = K.map((k) => (k === 'shard' && c.from === 'shop' ? 0 : OTHER[k][c.t])); // (no shards back from a chest bought with them)
    for (let i = n; i < T.prizes; i++) {
      const k = K[pick(w)];
      if (k === 'coins') out.push({ k, v: 0, n: Math.max(10, Math.round((between(...T.coins) * c.c) / 10) * 10) });
      else if (k === 'mats') out.push({ k, v: 0, mat: choice(c.land ? LANDS[c.land].mats : PLAIN_MATS), n: Math.max(1, Math.round(T.mats * c.m)) });
      else if (k === 'shard') out.push({ k, v: 1, n: T.shards });
      else if (k === 'stone') out.push({ k, v: 1, id: rollStone({ pets: Box.team().map((m) => ({ sp: SPECIES[m.species] })) }) });
      else if (k === 'egg') out.push({ k, v: 3, sp: choice(c.land ? ZONES[c.land].mons : BASE_IDS) });
      else out.push({ k, v: 3, id: anyPack() });
    }
    out.sort((a, b) => a.v - b.v);
    if (pct(T.art)) {
      const own = c.land && Math.random() < LAND_SHARE, t = 'relm'[pick(ART_TIER[c.t])];
      const pool = ARTS.filter((a) => (!a.gift || Artifacts.lv(a.id)) && (own ? a.land === c.land : a.t === t && !a.land)); // (a land's own only comes from its chests)
      out.push({ k: 'art', v: 9, id: choice(pool).id });
    }
    return out;
  },
  give(p, c) {
    const D = Meta.data;
    if (p.k === 'coins') D.coins = (D.coins || 0) + p.n;
    else if (p.k === 'mats') D.mats[p.mat] = (D.mats[p.mat] || 0) + p.n;
    else if (p.k === 'shard') D.shards = (D.shards || 0) + p.n;
    else if (p.k === 'stone') Box.addItem(p.id);
    else if (p.k === 'pack') { const H = (Box.data.packsHeld ||= {}); H[p.id] = (H[p.id] || 0) + 1; }
    else if (p.k === 'egg') { const mon = Box.hatchNow({ species: p.sp, skills: rollSkills(p.sp, { odds: Shrine.odds() }) }); p.mon = mon.id; p.fresh = !!Box.hatchedNew?.has(mon.id); }
    else if (p.k === 'art') Object.assign(p, Artifacts.gain(p.id));
    else if (p.k === 'gear') {
      if (Meta.addGear(p.hero, p.slot, p.set)) p.res = 'new';
      else {
        const r = Meta.addBlueprint(p.hero, p.slot, p.set);
        p.res = r ? (r.up ? 'star' : 'bp') : 'mats';
        if (r) { p.stars = r.stars; p.bp = r.bp; p.need = r.need; }
        else { p.mats = Object.fromEntries(Object.entries(SALVAGE[p.t]).map(([k, n]) => [k, Math.max(1, Math.round(n * (c.m || 1)))])); for (const [k, n] of Object.entries(p.mats)) D.mats[k] = (D.mats[k] || 0) + n; }
      }
      if (!Meta.isUnlocked('workshop')) Meta.unlock('workshop');
    }
  },
};
