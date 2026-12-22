// (1.30) Rewards that bring you back every day (the owner's ask, Dec 9: "prizes and a login mechanic to keep
// people coming every day ... big prizes like a lot of Skyfall Shards and Legendary and Mythic gear"):
// - Login calendar: 28 days. Each day you open the game you claim the next day's prize. Missing a day loses
//   nothing: the calendar just waits. Day 7, 14, 21 and 28 are the big ones (Legendary, then Mythic gear).
// - Daily missions: 3 a day, new at midnight; each pays shards, and all 3 a bonus (shards and packs).
// - Weekly missions: 5 a week, new on Monday; each pays more, and all 5 a Legendary piece.
// - Big gifts: one-time prizes for milestones (gates won, Infiniwild Depths, the Survilection, levels, cards).
// Missions count from what the save already keeps (runs, monsters defeated, catches...): a mission's progress
// is that count now minus what it was when the mission came. Saved in Meta.data.login, .missions, .bigGifts.
// Every number here is a first guess, to tune.
import { Meta } from './meta.js';
import { Box, rollSkills } from './collection.js';
import { SPECIES, STONES, BASE_IDS, DEX_IDS } from '../content/species.js';
import { HERO_SETS, GEAR_SETS, SLOTS, gearIcon, TIERS as GEAR_TIERS } from '../content/gear.js';
import { MEDAL_IDS } from './achievements.js';
import { CARD_MONS } from '../content/cards.js';
import { PACKS, SERIES, giftPack, packOwnedCount } from './cardpacks.js';
import { dayKey } from '../content/shop.js';
import { Profiles } from './profiles.js';
import { Analytics } from './analytics.js';
import { Artifacts } from './artifacts.js';
import { ART } from '../content/chests.js';

// ---------------------------------------------------------------- what the save counts
const how = (k) => Object.values(Box.data.dex || {}).reduce((s, r) => s + (r.how?.[k] || 0), 0);
const kills = () => Object.values(Box.data.foes || {}).reduce((s, r) => s + (r.kills || 0), 0);
const wins = () => { try { return JSON.parse(localStorage.getItem(Profiles.key('best')))?.wins || 0; } catch { return 0; } };
// achievement cards: a medal won by one of the basic mons with cards (content/cards.js)
const medals = () => CARD_MONS.reduce((s, id) => s + MEDAL_IDS.filter((k) => Box.data.dex?.[id]?.medals?.[k]).length, 0);
const topLevel = () => Box.mons.reduce((m, x) => Math.max(m, x.level || 0), 0);
const known = () => DEX_IDS.filter((id) => Box.known(id)).length;
const COUNT = {
  runs: () => Meta.data.runs || 0,
  wins,
  kills,
  bosses: () => Meta.data.bossKills || 0,
  elites: () => Meta.counted('elites'),
  catch: () => how('wild'),
  hatch: () => how('egg'),
  bred: () => how('bred'),
  evolved: () => how('evolved'),
  play: () => Math.floor(Meta.data.played || 0),
  packs: () => Box.data.packsOpened || 0,
  chests: () => Meta.counted('chests'),
  gearUp: () => Meta.counted('gearUp'),
  train: () => Meta.counted('train'),
  shrine: () => Meta.counted('shrine'),
  td: () => Meta.data.tdRuns || 0,
};
const can = {
  workshop: () => Meta.isUnlocked('workshop'),
  shrine: () => Meta.isUnlocked('shrine'),
  merchant: () => Meta.isUnlocked('merchant'),
  td: () => Meta.isUnlocked('watchtower'),
  hatched: () => how('egg') > 0,
  bred: () => how('bred') > 0,
  evolved: () => how('evolved') > 0,
};

// ---------------------------------------------------------------- prizes
// shards, coins, spirit, seeds (Starseeds: eggs instead before Infiniwild opens), evo (evolution stones),
// egg (eggs for the Hatchery), mats { wood, ... }, packs { basic, premium } (opened at once),
// gear: a list of tiers ('e' Epic, 'l' Legendary, 'm' Mythic; 'M' = Mythic once Infiniwild is open, two
// Legendary pieces before), for the hero you play.
const L = (n) => Array(n).fill('l');
// The login calendar: day 1 ... 28, then round again
export const LOGIN = [
  { shards: 100 }, { packs: { basic: 3 }, art: 'sprout' }, // (1.72) day 2: your first artifact (once; who was past it already gets it with the next claim)
  { shards: 150 }, { evo: 2, egg: 1 }, { shards: 200 }, { packs: { premium: 2 } },
  { gear: ['l'], shards: 300 }, // day 7
  { shards: 150 }, { packs: { basic: 3 } }, { shards: 200 }, { seeds: 20 }, { shards: 250 }, { packs: { premium: 3 } },
  { gear: L(2), shards: 500 }, // day 14
  { shards: 200 }, { packs: { basic: 5 } }, { shards: 250 }, { evo: 3, egg: 2 }, { shards: 300 }, { packs: { premium: 4 } },
  { gear: ['l'], shards: 800 }, // day 21
  { shards: 250 }, { packs: { basic: 5 } }, { shards: 300 }, { seeds: 30 }, { shards: 400 }, { packs: { premium: 5 } },
  { gear: ['M'], shards: 1500 }, // day 28
];
const GIFT_ART = 'sprout';
export const BIG_DAYS = [7, 14, 21, 28];

// Missions: a pool each; a day's 3 (a week's 5) are picked from the ones you can do, the same for everyone
// on that day. unit 'play': seconds shown as minutes / hours.
export const DAILY = [
  { id: 'd_runs', text: 'Go on 2 runs', c: 'runs', need: 2 },
  { id: 'd_win', text: 'Win a run', c: 'wins', need: 1 },
  { id: 'd_kills', text: 'Defeat 1,500 monsters', c: 'kills', need: 1500 },
  { id: 'd_boss', text: 'Defeat 3 bosses', c: 'bosses', need: 3 },
  { id: 'd_elite', text: 'Defeat 10 elites', c: 'elites', need: 10 },
  { id: 'd_catch', text: 'Catch a wild survivalmon', c: 'catch', need: 1 },
  { id: 'd_chests', text: 'Open 4 treasure chests', c: 'chests', need: 4 },
  { id: 'd_play', text: 'Play for 20 minutes', c: 'play', need: 1200, unit: 'play' },
  { id: 'd_train', text: 'Buy 3 Training Hall levels', c: 'train', need: 3 },
  { id: 'd_gear', text: 'Level up gear 3 times', c: 'gearUp', need: 3, ok: can.workshop },
  { id: 'd_shrine', text: 'Buy 2 Spirit Shrine levels', c: 'shrine', need: 2, ok: can.shrine },
  { id: 'd_hatch', text: 'Hatch an egg', c: 'hatch', need: 1, ok: can.hatched },
  { id: 'd_td', text: 'Play a Tower Defense game', c: 'td', need: 1, ok: can.td },
];
export const WEEKLY = [
  { id: 'w_runs', text: 'Go on 15 runs', c: 'runs', need: 15 },
  { id: 'w_wins', text: 'Win 7 runs', c: 'wins', need: 7 },
  { id: 'w_kills', text: 'Defeat 15,000 monsters', c: 'kills', need: 15000 },
  { id: 'w_boss', text: 'Defeat 25 bosses', c: 'bosses', need: 25 },
  { id: 'w_catch', text: 'Catch 8 wild survivalmons', c: 'catch', need: 8 },
  { id: 'w_chests', text: 'Open 25 treasure chests', c: 'chests', need: 25 },
  { id: 'w_play', text: 'Play for 3 hours', c: 'play', need: 3 * 3600, unit: 'play' },
  { id: 'w_gear', text: 'Level up gear 25 times', c: 'gearUp', need: 25, ok: can.workshop },
  { id: 'w_hatch', text: 'Hatch 5 eggs', c: 'hatch', need: 5, ok: can.hatched },
  { id: 'w_bred', text: 'Hatch 3 bred eggs', c: 'bred', need: 3, ok: can.bred },
  { id: 'w_evolve', text: 'Evolve 2 survivalmons', c: 'evolved', need: 2, ok: can.evolved },
  { id: 'w_packs', text: 'Open 10 card packs', c: 'packs', need: 10, ok: can.merchant },
  { id: 'w_td', text: 'Play 5 Tower Defense games', c: 'td', need: 5, ok: can.td },
];
export const DAILY_N = 3, WEEKLY_N = 5;
export const DAILY_REW = { shards: 30 }, DAILY_BONUS = { shards: 100, packs: { basic: 2 } };
export const WEEKLY_REW = { shards: 120 }, WEEKLY_BONUS = { shards: 400, gear: ['l'] };

// Big gifts: once each, for milestones
const GATES = (n) => () => Meta.gates >= n ? n : Meta.gates;
export const BIG_GIFTS = [
  { id: 'b_win1', text: 'Win your first run', need: 1, have: wins, rew: { shards: 200, packs: { basic: 3 } } },
  { id: 'b_gates4', text: 'Win every gate at Lv 1', need: 4, have: GATES(4), unit: 'gate', rew: { shards: 500, gear: ['e', 'e'] } },
  { id: 'b_gates8', text: 'Win every gate at Lv 2', need: 8, have: GATES(8), unit: 'gate', rew: { shards: 1000, gear: ['l'] } },
  { id: 'b_gates12', text: 'Win every gate at Lv 3', need: 12, have: GATES(12), unit: 'gate', rew: { shards: 1500, gear: L(2) } },
  { id: 'b_gates16', text: 'Win every gate at Lv 4', need: 16, have: GATES(16), unit: 'gate', rew: { shards: 3000, gear: L(3), packs: { premium: 5 } } },
  { id: 'b_lv50', text: 'Raise a survivalmon to Lv 50', need: 50, have: topLevel, unit: 'lv', rew: { shards: 500, evo: 3 } },
  { id: 'b_lv70', text: 'Raise a survivalmon to Lv 70', need: 70, have: topLevel, unit: 'lv', rew: { shards: 1000, gear: ['l'] } },
  { id: 'b_lv100', text: 'Raise a survivalmon to Lv 100', need: 100, have: topLevel, unit: 'lv', rew: { shards: 3000, gear: ['M'] } },
  { id: 'b_dex50', text: 'Find 50 different survivalmons', need: 50, have: known, rew: { shards: 500, egg: 3 } },
  { id: 'b_dex150', text: 'Find 150 different survivalmons', need: 150, have: known, rew: { shards: 1500, gear: ['l'] } },
  { id: 'b_dexAll', text: 'Find every survivalmon there is', need: DEX_IDS.length, have: known, rew: { shards: 5000, gear: ['M'] } },
  { id: 'b_cards50', text: 'Collect 50 Collection cards', need: 50, have: () => packOwnedCount(), rew: { shards: 800, packs: { premium: 3 } } },
  // (1.44) one for each series (the Hearthvale one was 'every Collection card' before the Wild set came)
  { id: 'b_cardsAll', text: 'Collect every Hearthvale card', need: SERIES[1].cards.length, have: () => packOwnedCount(1), rew: { shards: 3000, gear: L(2) } },
  { id: 'b_wildAll', text: 'Collect every Wild card', need: SERIES[2].cards.length, have: () => packOwnedCount(2), rew: { shards: 3000, gear: L(2) } },
  { id: 'b_treasureAll', text: 'Collect every Treasure card', need: SERIES[3].cards.length, have: () => packOwnedCount(3), rew: { shards: 3000, gear: L(2) } }, // (1.74)
  { id: 'b_medals42', text: 'Win 42 achievement cards', need: 42, have: medals, rew: { shards: 1000, gear: ['l'] } },
  { id: 'b_medalsAll', text: 'Win every achievement card', need: CARD_MONS.length * MEDAL_IDS.length, have: medals, rew: { shards: 4000, gear: ['M'] } },
  { id: 'b_depth10', text: 'Win Depth 3 in Infiniwild', need: 3, have: () => Meta.data.inf?.best || 0, unit: 'depth', rew: { shards: 1000, seeds: 50 } },
  { id: 'b_depth25', text: 'Win Depth 6 in Infiniwild', need: 6, have: () => Meta.data.inf?.best || 0, unit: 'depth', rew: { shards: 2000, gear: ['m'] } },
  { id: 'b_depth50', text: 'Win Depth 12 in Infiniwild', need: 12, have: () => Meta.data.inf?.best || 0, unit: 'depth', rew: { shards: 4000, gear: ['m', 'm'] } },
  { id: 'b_depth100', text: 'Win Depth 25 in Infiniwild', need: 25, have: () => Meta.data.inf?.best || 0, unit: 'depth', rew: { shards: 8000, gear: ['m', 'm', 'm'] } },
];

// ---------------------------------------------------------------- days and weeks (local time)
export const weekKey = (d = new Date()) => { const m = new Date(d); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return dayKey(m); };
// seconds until the next midnight / the next Monday
export const untilTomorrow = (d = new Date()) => { const t = new Date(d); t.setHours(24, 0, 0, 0); return Math.max(0, (t - d) / 1000); };
export const untilMonday = (d = new Date()) => { const t = new Date(d); t.setHours(24, 0, 0, 0); while (t.getDay() !== 1) t.setDate(t.getDate() + 1); return Math.max(0, (t - d) / 1000); };
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
// n of the pool, picked by the day's (week's) key, the same for everyone that day
function pick(pool, n, key) {
  const list = pool.filter((m) => !m.ok || m.ok());
  let h = hash(key);
  const out = [];
  while (out.length < n && list.length) { h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0; out.push(list.splice(h % list.length, 1)[0]); }
  return out;
}

export const Daily = {
  // ------------------------------------------------ login calendar
  get login() { return (Meta.data.login ||= { n: 0, last: null }); },
  loginReady() { return this.login.last !== dayKey(); },
  // the calendar day (1-28) to claim next (or, once claimed today, the one claimed)
  loginDay() { const n = this.login.n - (this.loginReady() ? 0 : 1); return (Math.max(0, n) % LOGIN.length) + 1; },
  loginRound() { return Math.floor(Math.max(0, this.login.n - (this.loginReady() ? 0 : 1)) / LOGIN.length) + 1; },
  // a day's prize as it would be paid now: the gift artifact goes to everyone from their second claim on, once
  loginPrize(day) {
    const { art, ...r } = LOGIN[day - 1], own = Artifacts.lv(GIFT_ART) > 0, next = day === (this.login.n % LOGIN.length) + 1;
    return !own && (next ? this.login.n >= 1 : art) ? { ...r, art: GIFT_ART } : r;
  },
  claimLogin() {
    if (!this.loginReady()) return null;
    const day = (this.login.n % LOGIN.length) + 1;
    const got = this.pay(this.loginPrize(day));
    this.login.n++; this.login.last = dayKey();
    Meta.save();
    Analytics.track('login_claim', { day, total: this.login.n });
    return got;
  },

  // ------------------------------------------------ missions
  get state() {
    const s = (Meta.data.missions ||= {}), day = dayKey(), week = weekKey();
    if (s.day !== day) { s.day = day; s.d = pick(DAILY, DAILY_N, 'd' + day).map((m) => ({ id: m.id, base: COUNT[m.c]() })); s.dc = []; s.db = false; }
    if (s.week !== week) { s.week = week; s.w = pick(WEEKLY, WEEKLY_N, 'w' + week).map((m) => ({ id: m.id, base: COUNT[m.c]() })); s.wc = []; s.wb = false; }
    return s;
  },
  // [{ m, have, done, claimed }] for 'd' (today's) or 'w' (this week's)
  missions(kind) {
    const s = this.state, pool = kind === 'd' ? DAILY : WEEKLY, claimed = new Set(s[kind + 'c']);
    return (s[kind] || []).map(({ id, base }) => {
      const m = pool.find((x) => x.id === id);
      if (!m) return null;
      const have = Math.max(0, COUNT[m.c]() - base);
      return { m, have: Math.min(have, m.need), done: have >= m.need, claimed: claimed.has(id) };
    }).filter(Boolean);
  },
  claimMission(kind, id) {
    const s = this.state, row = this.missions(kind).find((r) => r.m.id === id);
    if (!row || !row.done || row.claimed) return null;
    s[kind + 'c'].push(id);
    const got = this.pay(kind === 'd' ? DAILY_REW : WEEKLY_REW);
    Meta.save();
    Analytics.track('mission_claim', { kind, id });
    return got;
  },
  bonusReady(kind) { const s = this.state; return !s[kind + 'b'] && this.missions(kind).every((r) => r.claimed); },
  bonusClaimed(kind) { return !!this.state[kind + 'b']; },
  claimBonus(kind) {
    if (!this.bonusReady(kind)) return null;
    this.state[kind + 'b'] = true;
    const got = this.pay(kind === 'd' ? DAILY_BONUS : WEEKLY_BONUS);
    Meta.save();
    Analytics.track('mission_bonus', { kind });
    return got;
  },

  // ------------------------------------------------ big gifts
  get gifts() { return (Meta.data.bigGifts ||= []); },
  giftHave(g) { try { return Math.max(0, Math.min(g.need, g.have() || 0)); } catch { return 0; } },
  giftDone(g) { return this.giftHave(g) >= g.need; },
  giftClaimed(g) { return this.gifts.includes(g.id); },
  // the list as shown: ready ones first, then the ones still to do (nearest first), then the claimed ones
  giftList() {
    const rank = (g) => (this.giftClaimed(g) ? 2 : this.giftDone(g) ? 0 : 1);
    return BIG_GIFTS.map((g, i) => ({ g, i })).sort((a, b) => rank(a.g) - rank(b.g) || (rank(a.g) === 1 ? this.giftHave(b.g) / b.g.need - this.giftHave(a.g) / a.g.need : 0) || a.i - b.i).map((x) => x.g);
  },
  claimGift(id) {
    const g = BIG_GIFTS.find((x) => x.id === id);
    if (!g || this.giftClaimed(g) || !this.giftDone(g)) return null;
    this.gifts.push(g.id);
    const got = this.pay(g.rew);
    Meta.save();
    Analytics.track('big_gift', { id });
    return got;
  },

  // how many things are waiting to be claimed (the town button's number)
  ready() {
    let n = this.loginReady() ? 1 : 0;
    for (const k of ['d', 'w']) { n += this.missions(k).filter((r) => r.done && !r.claimed).length; if (this.bonusReady(k)) n++; }
    n += BIG_GIFTS.filter((g) => !this.giftClaimed(g) && this.giftDone(g)).length;
    return n;
  },

  // ------------------------------------------------ paying a prize
  // Gives a prize. Returns { got: [{ ic, gear (tier), n, text }], packs: [kind, [cards per pack]] | null }:
  // got lists what you got (the UI shows it with pictures); packs are the card packs it opened, already in
  // your binder (the UI shows them opening).
  pay(r) {
    const got = [];
    let packs = null;
    const open = this.infiniOpen();
    if (r.shards) { Meta.data.shards = (Meta.data.shards || 0) + r.shards; got.push({ ic: 'shard', n: r.shards.toLocaleString(), text: 'Skyfall Shards' }); }
    if (r.coins) { Meta.data.coins += r.coins; got.push({ ic: 'coin', n: r.coins.toLocaleString(), text: 'coins' }); }
    if (r.spirit) { Meta.data.spirit = (Meta.data.spirit || 0) + r.spirit; got.push({ ic: 'spirit', n: r.spirit.toLocaleString(), text: 'Spirit Drops' }); }
    let eggs = r.egg || 0;
    if (r.seeds) { if (open) { Meta.data.starseeds = (Meta.data.starseeds || 0) + r.seeds; got.push({ ic: 'starseed', n: String(r.seeds), text: 'Starseeds' }); } else eggs += 2; }
    const kinds = Object.keys(STONES);
    for (let i = 0; i < (r.evo || 0); i++) { const s = kinds[Math.floor(Math.random() * kinds.length)]; Box.addItem(s, 1); got.push({ ic: STONES[s].icon, text: STONES[s].name }); }
    for (let i = 0; i < eggs; i++) {
      const species = BASE_IDS[Math.floor(Math.random() * BASE_IDS.length)];
      Box.hatchNow({ species }); // (1.31) it hatches at once
      got.push({ mon: species, text: `${SPECIES[species].name} hatched from an egg` });
    }
    for (const t of this.gearTiers(r)) {
      const sets = (HERO_SETS[Meta.hero] || []).filter((id) => GEAR_SETS[id].tier === t);
      if (!sets.length) continue;
      const set = sets[Math.floor(Math.random() * sets.length)], slot = SLOTS[Math.floor(Math.random() * SLOTS.length)];
      got.push({ ic: gearIcon(set, slot), gear: t, text: Meta.grantGear(Meta.hero, t, slot, set) });
    }
    for (const [kind, n] of Object.entries(r.packs || {})) {
      const list = [];
      for (let i = 0; i < n; i++) { const cards = giftPack(kind); if (cards) list.push(cards); }
      if (list.length) { packs = [kind, list]; got.push({ pack: kind, n: String(list.length), text: `${PACKS[kind].name}${list.length > 1 ? 's' : ''}` }); }
    }
    if (r.art) { // (1.72) an artifact, equipped right away when there's a free slot
      const a = Artifacts.gain(r.art), slot = a.res === 'new' ? Artifacts.freeSlot() : -1;
      if (slot >= 0) Artifacts.equip(r.art, slot);
      got.push({ art: r.art, text: a.res === 'new' ? `${ART[r.art].name}, your ${Artifacts.count === 1 ? 'first ' : ''}artifact` : `${ART[r.art].name}, Lv ${a.lv}` });
    }
    Meta.save(); Box.save();
    return { got, packs };
  },
  infiniOpen() { return !!(Meta.data.allGates || Meta.isUnlocked('portal')); },
  // the gear tiers a prize gives: 'M' is a Mythic piece once Infiniwild is open, two Legendary ones before
  gearTiers(r) { return (r.gear || []).flatMap((t) => (t === 'M' ? (this.infiniOpen() ? ['m'] : ['l', 'l']) : [t])); },
  // ------------------------------------------------ prizes, as data for the UI
  // [{ ic: icon id or null, pack: kind, gear: tier, n: amount text, name }]
  prizeParts(r) {
    const open = this.infiniOpen(), out = [];
    if (r.shards) out.push({ ic: 'shard', n: r.shards.toLocaleString(), name: 'Skyfall Shards' });
    if (r.coins) out.push({ ic: 'coin', n: r.coins.toLocaleString(), name: 'coins' });
    if (r.spirit) out.push({ ic: 'spirit', n: r.spirit.toLocaleString(), name: 'Spirit Drops' });
    if (r.seeds) out.push(open ? { ic: 'starseed', n: String(r.seeds), name: 'Starseeds' } : { ic: 'egg', n: '2', name: 'eggs' });
    if (r.evo) out.push({ ic: 'stone_fire', n: String(r.evo), name: r.evo > 1 ? 'evolution stones' : 'evolution stone' });
    if (r.egg) out.push({ ic: 'egg', n: String(r.egg), name: r.egg > 1 ? 'eggs' : 'egg' });
    for (const [kind, n] of Object.entries(r.packs || {})) out.push({ pack: kind, n: String(n), name: `${PACKS[kind].name}${n > 1 ? 's' : ''}` });
    const tiers = this.gearTiers(r);
    for (const t of ['m', 'l', 'e']) { const n = tiers.filter((x) => x === t).length; if (n) out.push({ gear: t, n: String(n), name: `${GEAR_TIERS[t].name} gear` }); }
    if (r.art) out.push({ art: r.art, n: '', name: ART[r.art].name });
    return out;
  },
  // a gear picture for a tier: a piece of the hero you play from that tier's first set
  gearIconFor(t) {
    const set = (HERO_SETS[Meta.hero] || []).find((id) => GEAR_SETS[id]?.tier === t);
    return set ? gearIcon(set, 'main') : null;
  },
};
