// Tower Defense (TD): the maps, the waves, the prices and each basic mon's TD effect.
// Design: the "Survivalmon Tower Defense design" doc (Nov 2026). You bring 5 basic mons, summon them as
// towers beside the road for berries (one price for every summon, +5 each time, never capped), and merge
// two towers into a breed: basic + basic = level 1 breed, two of the same level 1 = its level 2 breed,
// two of the same level 2 = its level 3 breed, only for breeds you've owned in the main game. Towers
// can't be sold. 30 waves (the first levels fewer: levelWaves), 20 lives, nothing gives lives back.
import { T } from '../world/world.js';

export const TD_COLS = 28, TD_ROWS = 14;      // the board, in tiles (16 px)
export const TD_LIVES = 20;
export const TD_WAVES = 30;
// (1.87) The first levels are shorter: 30 waves is a long and hard first game. A step from one level to the next is then about as hard each time.
export const LEVEL_WAVES = [10, 15, 20, 25];
export const levelWaves = (L) => LEVEL_WAVES[L - 1] || TD_WAVES;
export const START_BERRIES = 60;
// The numbers a level sets (and the bots try): summon price base and rise, berries per creature (x) and per wave
// cleared, creature health (x, and its rise per wave) and how many come (x). startTD sets them from the level.
// (1.48, the user: 'too easy, enemies more powerful, more money so you can put a lot more mons'): summons 15 +2
// (were 20 +5), 3x berries a creature, a berry bonus for each wave, 1.5x creatures, Level 1 3x health, +25% a level.
// (1.63, the user: 'too much berries... lets go from 9 to 8', 'and towers +3 each'): a creature pays 8/3 of its base
// (was 3x): 9 -> 8, a big one 18 -> 16, a boss 90 -> 80, an Ink Drop still 3; each summon costs 3 more (was 2).
export const LEVEL_TUNE = { base: 15, step: 3, kill: 8 / 3, waveBonus: 15, hpGrow: 1.16, count: 1.5 };
export const TUNE = { ...LEVEL_TUNE, hpMul: 3 };
export const levelHp = (L) => 3 * Math.pow(1.25, L - 1) * (TD_LINE.live ? TD_LINE.hp : 1);
export const tuneFor = (L) => ({ ...LEVEL_TUNE, hpMul: levelHp(L) });
export const summonPrice = (n) => TUNE.base + TUNE.step * n; // n = summons made so far this run
export const BREAK_TIME = 5;  // seconds between waves
export const EARLY_BONUS = 10; // berries for starting the next wave early
export const NEED_BASICS = 5;  // different basic mons you need before the Watchtower opens

// A tower's strength by what it is: a basic mon, a level 1, 2 or 3 breed (the doc: each step about 2.5x)
// (4: only a Legendary breed's last form, made of 16 Legendaries)
export const TD_POWER = { 0: 1, 1: 2.5, 2: 6.25, 3: 15.6, 4: 39 };
// how much further each step reaches: one more foe, a bigger area, a longer effect
export const TD_STEP = { 0: 0, 1: 0, 2: 1, 3: 2, 4: 3 };

// Maps: a road of waypoints (tile coordinates; the first and last lie just off the board) and the
// land it runs through. (1.48) One map for each of the six zones, with that zone's ground and its own creature
// mixed into the waves (native).
export const TD_MAPS = {
  meadow: {
    name: 'Leafy Meadow', zone: 'grass', ground: T.GRASS, road: T.DIRT, native: 'thornling',
    path: [[-1, 3], [6, 3], [6, 10], [13, 10], [13, 4], [20, 4], [20, 10], [28, 10]],
    props: ['bush_0', 'bush_0', 'bush_1', 'rock', 'stump'],
  },
  lake: {
    name: 'Lakelands', zone: 'water', ground: T.SAND, road: T.DIRT, native: 'bogcrab',
    path: [[-1, 6], [4, 6], [4, 2], [11, 2], [11, 11], [17, 11], [17, 2], [24, 2], [24, 7], [28, 7]],
    props: ['bush_0', 'bush_1', 'rock', 'rock'],
  },
  quarry: {
    name: 'Stony Quarry', zone: 'rock', ground: T.GRAVEL, road: T.DIRT, native: 'sawbeetle',
    path: [[-1, 11], [5, 11], [5, 2], [10, 2], [10, 11], [15, 11], [15, 2], [20, 2], [20, 11], [25, 11], [25, 5], [28, 5]],
    props: ['rock', 'rock', 'rock_big', 'stump'],
  },
  ember: {
    name: 'Ember Fields', zone: 'fire', ground: T.ASH, road: T.DIRT, native: 'cinderimp',
    path: [[-1, 2], [23, 2], [23, 7], [4, 7], [4, 11], [28, 11]],
    props: ['stump', 'stump', 'rock', 'bush_1'],
  },
  highlands: {
    name: 'Windy Highlands', zone: 'storm', ground: T.FROST, road: T.DIRT, native: 'snowgolem',
    path: [[3, -1], [3, 9], [10, 9], [10, 3], [17, 3], [17, 9], [24, 9], [24, 14]],
    props: ['rock', 'rock_big', 'bush_0', 'stump'],
  },
  glades: {
    name: 'Blossom Glades', zone: 'fairy', ground: T.BLOSSOM, road: T.DIRT, native: 'wiltsprite',
    path: [[-1, 1], [5, 1], [5, 4], [10, 4], [10, 7], [15, 7], [15, 10], [20, 10], [20, 12], [28, 12]],
    props: ['bush_0', 'bush_1', 'bush_1', 'rock'],
  },
};
export const TD_MAP_ORDER = ['meadow', 'lake', 'quarry', 'ember', 'highlands', 'glades'];
// (1.48) Levels go round the six maps like the gates go round, with no end: Level 1 Leafy Meadow Lv 1 ... Level 6
// Blossom Glades Lv 1, Level 7 Leafy Meadow Lv 2, and so on. Win a level to open the next.
export const levelMap = (L) => TD_MAP_ORDER[(L - 1) % TD_MAP_ORDER.length];
export const levelRound = (L) => Math.floor((L - 1) / TD_MAP_ORDER.length) + 1;
export const levelName = (L) => `${TD_MAPS[levelMap(L)].name} Lv ${levelRound(L)}`;
// stars for a level: a win 1, 10 or more lives left 2, 18 or more 3
export const starsFor = (won, lives) => (!won ? 0 : lives >= 18 ? 3 : lives >= 10 ? 2 : 1);
// the creature each map mixes into its waves, as the Watchtower names it
export const NATIVE_NAME = { thornling: 'Thornlings', bogcrab: 'Bog Crabs', sawbeetle: 'Saw Beetles', cinderimp: 'Cinder Imps', snowgolem: 'Snow Golems', wiltsprite: 'Wilted Sprites' };

// (1.48, the user's idea) Tower upgrades, paid with mon coins: each basic mon has a tower level. A tower gets +10%
// Attack for each level of each of its parents (a basic mon counts once, a breed of two counts both, so a breed of two
// upgraded mons gets both; a breed of one mon twice counts it twice). Level L to L+1 costs 5 + 5L coins of that mon.
export const TOWER_UP = { max: 100, bonus: 0.1 };
export const towerUpCost = (L) => (L >= TOWER_UP.max ? null : 5 + 5 * L);

// (1.48, the user's design) The Heirloom Charm, for the Hatchery: tier I makes a parent pass the skill you pick 60% of
// the time, II 70%, III 80%. Every 30 waves cleared in Tower Defense (all games add up) gives one: tier I on Levels
// 1-6, tier II from Level 7. A won level gives one instead for its 30 waves: tier II on Levels 1-6, III from Level 7.
// (1.87) A short level does that for its first win only: later wins put their waves toward the next one.
export const CHARM_WAVES = 30;
export const CHARM_SPLIT = [0.5, 0.6, 0.7, 0.8];
export const charmTier = (L, won) => (L <= TD_MAP_ORDER.length ? 1 : 2) + (won ? 1 : 0);

// What each basic mon's tower does on top of its own attack from runs (the doc's 14 basic mon skills).
// A breed does both parents' things (its first parent's in full, its second's at half; two of the same
// basic mon: that one at 1.5x). Fields:
//   burn: damage per second for 3 s · root: chance a hit roots for 0.5 s · soak: slow 25% and +10%
//   damage taken for 2 s · finish: extra damage on foes under half health · chill: slow 30% for 1.5 s,
//   freezeChance: chance to freeze 1 s · poison: damage per second for 3 s · big: extra damage on big
//   foes · haste: towers on the 8 spots around attack faster · daze: chance to stop a foe 0.5 s ·
//   knock: pushed back along the road (px) · berry: berries a foe it hit drops when beaten · star:
//   chance a hit leaves a patch of stardust that hurts and slows · pierce / chains: extra foes
export const BASIC_TD = {
  emberpup: { burn: 4 },
  leafkit: { pierce: 2, root: 0.25 },
  voltowl: { chains: 1 }, // (1.48) its breeds: bolts jump to 1 more foe, shots zap 1 (it was 0 and read nowhere)
  puddlit: { soak: 1 },
  pebblet: { knock: 14 },
  glimmoth: { berry: 1 },
  duskit: { finish: 1 },
  snowpip: { chill: 1, freezeChance: 0.1 },
  venewt: { poison: 4 },
  ferrit: { big: 0.5 },
  lumilamb: {}, // its towers' haste: TD_GIFT
  drakling: { knock: 10 },
  psylotl: { daze: 0.35 },
  cometail: { star: 0.25 },
  conchling: { chill: 1 }, // (1.65)
  lilybug: { knock: 10, root: 0.15 },
};

// (1.48) What a support gives the towers on the 8 spots around it, by its level 1 breed (or the basic mon), as its
// skill text says (td_text.js): haste (attack speed), root / daze (a chance on their hits), big (more damage to big
// foes), reach (px), berry (+1 for foes they beat). Its own extras: wave (berries when a wave starts), star (a star
// on the road every few seconds), anyBerry (every foe beaten anywhere +1). A level 2 or 3 form: x1.3 / x1.6.
// Haste from all neighbours adds up, at most +100%.
export const TD_GIFT = {
  lumilamb: { haste: 0.2 },
  flarewool: { haste: 0.1 }, flashwing: { haste: 0.1 }, raingleam: { haste: 0.1 }, twilit: { haste: 0.1 }, glintpip: { haste: 0.1 },
  neonewt: { haste: 0.1 }, gildfleece: { haste: 0.1 }, sundrake: { haste: 0.1 },
  petalwisp: { haste: 0.2, root: 0.12 }, sunpetal: { haste: 0.3, reach: 8 }, zenbun: { haste: 0.2, daze: 0.12 },
  starbud: { haste: 0.2, star: 5 }, mistmoth: { haste: 0.2 }, chromoth: { big: 0.3, berry: 1 }, halomoth: { haste: 0.3, berry: 1 },
  wishmoth: { haste: 0.2, wave: 10 }, haloram: { haste: 0.4 }, dozelamb: { haste: 0.2 }, twinklemoth: { anyBerry: 1 },
  dunebun: { haste: 0.2, reach: 6 }, shellamb: { haste: 0.1 }, lanternlamb: { haste: 0.1 }, // (1.65) the second wave's supports
};
// (Dec 19) Legendaries as towers (content/legendary.js; only while they are in the game). A Legendary merges only with
// Legendaries: two of the same make its next form, two DIFFERENT ones in their 2nd form their breed (4 Legendaries), two of
// the same breed its next form (8, then 16): the user's rules.
// It is LEG_TD times as strong as a tower made of as many summons, its tower level is your best tower level, and it
// keeps its power on the board: bolt = lightning on the toughest foe anywhere on the road, wave = runs up the road,
// pushing foes back and slowing them, prism = it and the towers on the 8 spots around it also burn, chill or poison.
export const LEG_TD = 2;
// (Dec 19, the user's idea) The line: you see the next 5 mons and can
// only use the front one, and towers stay where you put them (they move only to merge). Every mon in it is a plain roll:
// first 'is it a Legendary?' (`legend`), then one of your Legendaries (2 at most in the team of 5), or one of your
// other mons, all with the same chance. hp: creatures have
// 10% less health, as you can't pick your mons any more (bots on Levels 1-8: as hard as before; mockups/td3).
export const TD_LINE = { live: true, see: 5, legend: 0.08, maxLeg: 2, hp: 0.9 };
// (Dec 19 board test) evens them out, so that each one really is LEG_TD times a normal tower, its power counted in
export const LEG_K = { stormgryph: 1.15, astrawhale: 1.15, iriswyrm: 1.9, tidegryph: 0.55, plumewyrm: 0.55, moonfin: 0.85 };
export const LEG_POWER = { bolt: { every: 4, n: [1, 2, 3], dmg: 85, stun: 0.5 }, wave: { every: 7, tiles: [6, 8, 10], dmg: 30, back: 20, slow: 2.5 }, prism: { dps: 7 } };

// (1.48) Each attack kind's damage on the board (bots: auras and lobbers did ~4x what rollers and zappers did; the road
// walks every creature through an area). Set from the bench (mockups/td2/bench.mjs search).
export const TD_ARCH = { shooter: 1.1, zapper: 1.8, lobber: 0.6, roller: 1.35, slam: 0.8, aura: 0.5, support: 0.95 };

// (1.48) A few breeds' damage on the board on top of TD_ARCH, by level 1 breed (all its forms), from the bench: each one
// alone vs the same creatures (mockups/td2 search_v2). Over 1 = it was weak, under 1 = strong.
export const TD_TUNE = { vinegear: 1.61, cinderdrake: 1.37, gustleaf: 1.34, rustail: 1.29, smogpup: 1.27, fogwing: 1.25, axomind: 0.82, anchorfin: 0.8, rockit: 0.8, glintpip: 0.77, nebufrog: 0.76, starbud: 0.73, flashwing: 0.72, gemmoth: 0.62, lunamoth: 0.69, tidetoad: 0.67, starpaw: 0.61, mistmoth: 0.55 };

// Mix two basic mons' TD effects: a's in full, b's at half (the same mon twice: 1.5x)
export function mixTD(a, b) {
  const A = BASIC_TD[a] || {}, B = BASIC_TD[b] || {};
  const k = a === b ? 1.5 : 1;
  const out = {};
  for (const [f, v] of Object.entries(A)) out[f] = v * k;
  if (a !== b) for (const [f, v] of Object.entries(B)) out[f] = (out[f] || 0) + v * 0.5;
  // chances stay chances
  for (const f of ['root', 'freezeChance', 'daze', 'star']) if (out[f]) out[f] = Math.min(0.6, out[f]);
  return out;
}

// The creatures of a wave: [type, how many] groups, walked in one after another. Big foes are the
// heavy ones Ferrit's blades hit harder.
export const BIG_FOES = new Set(['beetle', 'golem', 'shardooze']);
// (1.87) a short level's last wave has a boss too (Levels 1 and 3 end on waves 10 and 20, which have one already)
const LAST = { 15: [['treant', 1], ['hound', 8], ['blob', 8]], 25: [['night_lord', 1], ['hound', 10], ['shardooze', 2]] };
const W = (n, last) => {
  if (n === last && LAST[n]) return LAST[n];
  if (n === 10) return [['king_slime', 1], ['blob', 10]];
  if (n === 20) return [['treant', 1], ['hound', 10], ['blob', 8]];
  if (n === 30) return [['night_lord', 1], ['hound', 12], ['shardooze', 3]];
  const base = 7 + Math.round(n * 0.7);
  if (n <= 2) return [['blob', base]];
  if (n === 3) return [['blob', base], ['droplet', 10]];
  if (n === 4) return [['droplet', 24]];
  if (n === 5) return [['blob', base], ['hound', 4]];
  if (n === 6) return [['beetle', 4], ['blob', base]];
  if (n === 7) return [['bloater', 6], ['blob', base]];
  if (n === 8) return [['hound', 12]];
  if (n === 9) return [['blob', base], ['witch', 1], ['beetle', 3]];
  const mix = [['blob', base], ['hound', Math.round(n / 3)], ['beetle', Math.round(n / 5)]];
  if (n >= 12) mix.push(['bloater', Math.round(n / 4)]);
  if (n >= 14) mix.push(['golem', Math.round(n / 8)]);
  if (n % 4 === 1 && n > 10) mix.push(['witch', 1 + Math.floor(n / 15)]);
  if (n >= 22) mix.push(['moonfang', Math.round(n / 4)]);
  if (n >= 24) mix.push(['shardooze', Math.round(n / 8)]);
  if (n % 5 === 3) mix.push(['droplet', 20 + n]);
  return mix;
};
export function tdWave(n, mapId, last = TD_WAVES) {
  // a third of the Ink Blobs are the map's own creature
  const nat = TD_MAPS[mapId]?.native, out = [];
  for (const [t, c] of W(n, last)) {
    const k = c > 1 ? Math.round(c * TUNE.count) : c;
    if (nat && t === 'blob' && k >= 3) { const m = Math.round(k / 3); out.push([t, k - m], [nat, m]); } else out.push([t, k]);
  }
  return out;
}
// How tough a wave's creatures are: their run health times this (bosses: their own scale)
export const waveHp = (n) => 0.9 * TUNE.hpMul * Math.pow(TUNE.hpGrow, n - 1);
// a boss: its own scale, grown from wave 10
export const bossHp = (type, n) => (BOSS_HP[type] || 0.4) * 3 * TUNE.hpMul * Math.pow(TUNE.hpGrow, n - 10);
export const BOSS_HP = { king_slime: 0.32, treant: 0.55, night_lord: 0.06 }; // (1.48) the Night Lord was 0.32: it walked through every board (bots: 22% of it taken off)
// seconds between creatures in a group
export const waveGap = (n) => Math.max(0.35, 0.9 - n * 0.018) / TUNE.count; // more creatures come closer together, so a wave lasts as long
// berries a beaten creature drops
export const berriesFor = (type, boss) => Math.round((boss ? 30 : BIG_FOES.has(type) ? 6 : type === 'droplet' ? 1 : 3) * TUNE.kill);
// creatures that get through cost lives: a boss 5, the rest 1
export const livesFor = (boss) => (boss ? 5 : 1);

// Rewards (1.48): a win pays about one 8:00 run at your furthest gate (or Depth), +10% for each level above 1; a
// loss pays its share of the waves. The first win of a level also gives an egg and 10 + level Skyfall Shards.
// (1.87) A short level pays that for its first win; later wins pay for its waves (10 of 30: a third), so playing Level 1
// over and over isn't worth more than before.
export const tdPay = (won, first, cleared, waves) => (won && first ? 1 : (won ? 1 : Math.min(1, cleared / waves) ** 2) * Math.min(1, waves / TD_WAVES)); // (a loss: its share squared, early waves are easy)
export const TD_REWARD = { perLevel: 0.1, firstWinShards: 10 };
