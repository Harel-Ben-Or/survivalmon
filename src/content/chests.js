// (1.72, the owner, Dec 21 2026) Treasure chests and artifacts: every number in one place (approved on the review page).
// You collect chests during a run and open them when it's over (systems/chests.js has the logic, ui/chest_ui.js the room).
// Art (PixelLab): assets/sprites/chests/all.png, 64 px cells: a column per look (plain, then the eight lands in LAND_IDS
// order), two rows per tier (closed, open). arts.png: the 27 artifacts in ARTS order, 9 to a row, then the cards' pictures.
// A chest's tier: prizes = how many things come out; gear = pieces of them (Wood: 60% for one); leg = a piece's chance to be
// Legendary, once the gate has any; art = the chance of an artifact on top.
import { T } from '../core/lang.js';
export const CHESTS = [
  { id: 'wood', name: 'Wood', c: '#c99a6b', prizes: 2, gear: 0.6, leg: 0, art: 0, coins: [60, 120], mats: 4, shards: 0 },
  { id: 'silver', name: 'Silver', c: '#cfe6ff', prizes: 3, gear: 1, leg: 1, art: 2, coins: [120, 240], mats: 8, shards: 3 },
  { id: 'gold', name: 'Gold', c: '#ffc83c', prizes: 5, gear: 2, leg: 3, art: 5, coins: [250, 500], mats: 14, shards: 6 },
  { id: 'star', name: 'Star', c: '#8fb0ff', prizes: 7, gear: 3, leg: 8, art: 10, coins: [600, 1200], mats: 24, shards: 15 },
  { id: 'mythic', name: 'Mythic', c: '#ff4f6d', prizes: 9, gear: 4, leg: 0, art: 15, coins: [1500, 3000], mats: 40, shards: 40 },
];
export const WOOD = 0, SILVER = 1, GOLD = 2, STAR = 3, MYTHIC = 4;
// What the prizes that aren't gear are, in %, for each tier
export const OTHER = { coins: [50, 38, 30, 24, 20], mats: [44, 34, 26, 20, 14], stone: [5, 12, 15, 16, 14], egg: [1, 6, 10, 13, 14], shard: [0, 8, 14, 17, 20], pack: [0, 2, 5, 10, 18] };
// The Roll card after the bosses at 2:00, 4:00 and 6:00: the odds of Wood, Silver, Gold and Star
export const ROLL = [[55, 35, 9, 1], [40, 42, 15, 3], [25, 45, 24, 6]];
// The Upgrade card (the owner's 40, 10 and 2%): fails, up 1, 2 or 3 tiers. Every failed upgrade makes the next one 15% likelier
export const UPGRADE = [48, 40, 10, 2], UP_FAIL = 15;
// ...with the Gambler's Coin: up 1, 2 or 3 tiers; the rest fails, and part of that drops the chest a tier
export const UPGRADE_WILD = [30, 20, 10];
// Elites and freed wild survivalmons leave one now and then (%), and which; the Night Lord always leaves a Gold or a Star one
export const DROP = { elite: 8, wild: 12, tiers: [75, 22, 3, 0], lord: [0, 0, 75, 25] };
// (1.79, the owner, Dec 23) Inside buildings no gear lies around any more. Any small chest there has this chance (%) to hold a
// Wood treasure chest, never a better one and whatever your luck. A shrine's altar always gives one, of the tiers elites leave (DROP.tiers)
export const HOUSE_CHEST = 1;
// Infiniwild: from Depth 4 a Night Lord's chest can be Mythic, 5% there and 7.5% more every Depth, 30% at most. 40% of those
// hold one Mythic piece of gear, which is as rare as before the chests (2, 5, 8, 11, 12%)
export const MYTHIC_FROM = 4, mythicChest = (depth) => (depth < MYTHIC_FROM ? 0 : Math.min(30, 5 + 7.5 * (depth - MYTHIC_FROM))), MYTHIC_GEAR = 40;
// An artifact's tier by the chest it came from: Regular, Epic, Legendary, Mythic. A land chest's is that land's own 1 time in 3.
export const ART_TIER = [null, [80, 20, 0, 0], [60, 33, 7, 0], [40, 40, 19, 1], [0, 45, 40, 15]], LAND_SHARE = 1 / 3;
// The lands' chests, in the sheet's column order: the artifact only they hold, and the materials their mines give
export const LANDS = {
  grass: { name: 'Leafy Meadow', art: 'honey', mats: ['wood', 'wood', 'stone'] },
  water: { name: 'Lakelands', art: 'rain', mats: ['clay', 'clay', 'wood'] },
  rock: { name: 'Stony Quarry', art: 'geode', mats: ['stone', 'stone', 'iron'] },
  fire: { name: 'Ember Fields', art: 'coal', mats: ['iron', 'stone', 'wood'] },
  storm: { name: 'Windy Highlands', art: 'vane', mats: ['stone', 'iron', 'wood'] },
  fairy: { name: 'Blossom Glades', art: 'petal', mats: ['wood', 'clay'] },
  hollow: { name: 'Twilight Hollow', art: 'mirror', mats: ['stone', 'iron', 'wood'] },
  shore: { name: 'Seashell Shore', art: 'shell', mats: ['wood', 'stone', 'clay'] },
};
export const LAND_IDS = Object.keys(LANDS);
// The Merchant's chests (the user, Dec 21: "for a lot of shards"): Skyfall Shards for a Silver, a Gold and a Star one, all from one
// land that changes at midnight. No Wood ones (never an artifact) and no Mythic ones (only from Infiniwild). Everything free in a
// day (login, missions) is about 540 shards.
export const SHOP_CHESTS = { 1: 300, 2: 750, 3: 1500 };
export const shopLand = (d = new Date()) => LAND_IDS[Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime() / 86400000) % LAND_IDS.length];
export const PLAIN_MATS = ['wood', 'stone', 'clay', 'iron'];

// ------------------------------------------------------------ artifacts
// {a|b} in a text = at Lv 1 and at Lv 5; the levels between are worked out evenly (artValue), so what you read is what it does.
// t: its tier (the gear tiers' names and colors); land: only that land's chests hold it; gift: the day 2 present, in chests only once you have it.
// An artifact goes up a level only when you find the same one again (the user, Dec 21: never with Skyfall Shards).
export const ARTS = [
  { id: 'sprout', t: 'r', name: 'Sprout Charm', gift: 1, fx: "Survivalmons that aren't fully evolved get {50%|100%} more EXP." },
  { id: 'latch', t: 'r', name: 'Lucky Latch', fx: 'When a chest upgrade fails, it has a {30%|60%} chance to try again by itself.' },
  { id: 'map', t: 'r', name: 'Torn Map', fx: "One chest is buried somewhere in every run, and an X on the minimap shows where. It's Wood, or Silver {10%|60%} of the time." },
  { id: 'candle', t: 'r', name: 'Candle Stub', fx: 'Night falls {30 seconds|90 seconds} later.' },
  { id: 'horseshoe', t: 'r', name: 'Humming Horseshoe', fx: 'Every {45 seconds|25 seconds}, everything lying on the ground flies to you.' },
  { id: 'cup', t: 'r', name: 'Shared Cup', fx: 'Hearts you pick up also heal your whole team, by {10%|30%} of their HP.' },
  { id: 'bell', t: 'r', name: 'Copper Bell', fx: 'When a boss arrives, your team attacks 30% faster for {10 seconds|20 seconds}.' },
  { id: 'twinkey', t: 'e', name: 'Twin Key', fx: 'The Upgrade card also tries a second chest, at {50%|100%} of the normal odds.' },
  { id: 'coin', t: 'e', name: "Gambler's Coin", fx: 'Upgrades go wild: 30% one tier, 20% two, 10% three. But {20%|8%} of the time the chest drops a tier.' },
  { id: 'lantern', t: 'e', name: 'Ink Lantern', fx: 'Twice as many elites come for you, and each has {8%|12%} to drop a chest.' },
  { id: 'hourglass', t: 'e', name: 'Cracked Hourglass', fx: 'Night falls twice as early, but Skyfall Shards drop {2 times|3 times} as often at night.' },
  { id: 'book', t: 'e', name: 'Dog-Eared Book', fx: 'The Skill up card has a {50%|100%} chance to raise a second, random skill too.' },
  { id: 'honey', t: 'e', name: 'Honey Pot', land: 'grass', fx: 'Monsters close to you walk {15%|30%} slower.' },
  { id: 'rain', t: 'e', name: 'Bottled Rain', land: 'water', fx: 'Every 45 seconds it rains for 8 seconds. Rain heals you and your team {1%|3%} HP a second.' },
  { id: 'geode', t: 'e', name: 'Singing Geode', land: 'rock', fx: 'Every mine you empty has a {5%|12%} chance of a chest inside.' },
  { id: 'coal', t: 'e', name: 'Everburning Coal', land: 'fire', fx: 'Monsters your team defeats have a {10%|20%} chance to burst into flames and burn everything around them.' },
  { id: 'vane', t: 'e', name: 'Storm Vane', land: 'storm', fx: 'Every {12 seconds|6 seconds} lightning strikes the strongest monster near you.' },
  { id: 'petal', t: 'e', name: 'Moonpetal', land: 'fairy', fx: 'Fainted survivalmons get back up after {45 seconds|20 seconds}, with half their HP.' },
  { id: 'mirror', t: 'e', name: 'Dusk Mirror', land: 'hollow', fx: "At night, your team's attacks have a {20%|40%} chance to hit a second time." },
  { id: 'shell', t: 'e', name: 'Siren Shell', land: 'shore', fx: '{25%|50%} of wild survivalmons bring a friend. You can free both.' },
  { id: 'tooth', t: 'l', name: 'Mimic Tooth', fx: 'Once a run, one of your chests turns into a Mimic. Beat it and the chest goes up a tier, or two tiers {25%|100%} of the time. Lose it and you still keep the chest.' },
  { id: 'drum', t: 'l', name: 'War Drum', fx: 'Bosses come in pairs. The second one has {100%|60%} of the HP and drops a Silver chest of its own.' },
  { id: 'crown', t: 'l', name: 'Glass Crown', fx: 'Your hero has half the HP, and your team deals {30%|50%} more damage.' },
  { id: 'bear', t: 'l', name: 'Patchwork Bear', fx: 'The first time you fall in a run, the bear falls instead. You get back up with {30%|70%} HP.' },
  { id: 'hammer', t: 'l', name: 'Melting Hammer', fx: 'After a run, melt two chests of the same tier into one of the next tier, {once|five times} a run.' },
  { id: 'moon', t: 'm', name: 'Second Moon', fx: 'The run goes on for {60 seconds|120 seconds} after the Night Lord falls. Every elite drops a chest, and falling costs you nothing.' },
  { id: 'star', t: 'm', name: 'Greedy Star', fx: 'After every boss, take two of the three cards. At Lv 5, take all three.' },
];
export const ART = Object.fromEntries(ARTS.map((a, i) => [a.id, Object.assign(a, { i })]));
export const ART_MAX = 5;
export const ART_PAST = { r: 50, e: 100, l: 250, m: 600 }; // Skyfall Shards for finding one that's already Lv 5
// The slots next to Go: the first comes with your first artifact, the others with the West Gate's Lv 1 and Lv 2
export const ART_SLOTS = 3, SLOT_WEST = [0, 1, 2];

const PART = /\{([^|}]+)\|([^}]+)\}/g, WORDS = ['once', 'twice', 'three times', 'four times', 'five times'];
const at = (a, b, lv) => {
  if (WORDS.includes(a)) return { v: lv, text: WORDS[lv - 1] };
  const [, x, unit] = /^([\d.]+)(.*)$/.exec(a), y = parseFloat(b), step = Math.abs(y - x) / (ART_MAX - 1), k = step < 1 ? 10 : 1, v = Math.round((+x + ((y - x) * (lv - 1)) / (ART_MAX - 1)) * k) / k; // whole numbers, unless a level adds less than 1
  return { v, text: `${v}${unit}` };
};
// The text at a level (the numbers that grow in <b>), and the number itself for the code (percents as 0.3, not 30)
export const artText = (id, lv = 1, mark = (s) => `<b>${s}</b>`) => T(ART[id].fx).replace(PART, (_, a, b) => mark(at(a, b, lv).text));
export const artPart = (id, lv) => [...T(ART[id].fx).matchAll(PART)].map((m) => `<b>${at(m[1], m[2], lv).text}</b>`).join(', '); // only the numbers that grow
export const artGrows = (id) => /\{/.test(ART[id].fx);
export function artValue(id, lv = 1) { PART.lastIndex = 0; const m = PART.exec(ART[id].fx); PART.lastIndex = 0; return m ? at(m[1], m[2], lv).v / (m[1].endsWith('%') ? 100 : 1) : lv; }

// ------------------------------------------------------------ the sheets
export const CHEST_SHEET = 'assets/sprites/chests/all.webp', ART_SHEET = 'assets/sprites/chests/arts.webp', ROOM_PIC = 'assets/sprites/chests/room.png';
export const chestCell = (t, land, open) => [land ? LAND_IDS.indexOf(land) + 1 : 0, t * 2 + (open ? 1 : 0)];
export const EXTRA_CELL = { q: 27, up: 28, skill: 29, socket: 30, mimic: 31, pile: 32 }; // the cards' pictures after the artifacts
// Where each picture sits in its cell: [top, bottom, left, right], row by row
export const CHEST_BOX = [[[17,51,14,51],[7,58,3,60],[9,59,2,62],[6,61,6,60],[6,59,4,61],[7,63,0,64],[8,60,9,59],[7,57,2,62],[6,58,2,62]],[[11,50,12,58],[2,59,5,60],[2,60,3,62],[8,61,3,61],[0,62,4,60],[1,62,1,63],[3,61,7,58],[5,58,2,62],[1,61,3,61]],[[15,54,7,59],[3,62,1,63],[4,57,1,63],[0,63,2,63],[1,63,3,63],[4,63,3,63],[6,62,2,63],[5,63,1,64],[2,63,1,64]],[[7,54,7,58],[2,62,2,64],[1,59,2,63],[1,63,3,64],[1,63,3,62],[1,63,3,63],[1,63,4,62],[1,63,2,63],[1,63,2,62]],[[1,62,1,63],[2,63,1,63],[6,61,1,63],[4,63,5,60],[1,63,4,61],[2,63,2,62],[2,64,3,62],[1,63,1,63],[9,62,1,63]],[[0,62,2,62],[1,63,1,63],[7,62,1,63],[0,64,5,60],[1,63,5,60],[6,64,2,61],[0,64,3,61],[1,63,2,64],[5,62,1,64]],[[0,62,1,61],[4,63,2,63],[6,62,7,59],[2,60,9,56],[7,61,2,62],[7,63,6,61],[4,62,1,60],[2,60,5,62],[6,58,2,63]],[[2,63,2,62],[2,62,1,64],[2,61,5,58],[5,60,6,58],[1,61,0,63],[3,61,3,62],[2,62,1,62],[1,61,3,62],[4,61,5,59]],[[1,64,2,63],[2,63,3,62],[4,61,2,62],[6,62,1,63],[1,62,2,63],[5,63,2,63],[7,61,1,63],[2,63,6,60],[5,60,1,63]],[[1,64,3,64],[1,63,1,63],[1,63,3,61],[3,62,1,63],[1,62,2,62],[1,63,3,62],[3,61,1,63],[1,63,5,61],[3,61,1,63]]];
