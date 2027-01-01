// Booster packs and the Collection cards (content/packcards.js). (Dec 12) Cards give a very small bonus (CARD_BONUS,
// below); mostly they're for the binder. A pack holds 5 cards rolled by tier odds. Copies of a card you already have level it
// up (Bronze -> Silver -> Gold -> Holo -> Rainbow frame); a copy past Rainbow becomes a stamp (below).
// Saved in Box.data.packCards = { [cardId]: { n: copies, at: first time, seen: 1 once opened in the binder } }.
// (1.44) Two series, each with its own packs: Series 1 Hearthvale (c001-c100) and Series 2 Wild (c101-c200, only
// mons). The Wild set opens when you win North Gate Lv 1 (wildOpen). Frames, stamps, the bonus and the Hall of
// Fame card score count every series.
// (1.74) Series 3 Treasure (c201-c300): ten cards for each land and 20 about chests and artifacts. It opens when you win
// East Gate Lv 1 (treasureOpen). Half a land's page and the whole page each give a treasure chest from that land (landPage).
import { PACK_CARDS, PACK_CARDS_2, PACK_CARDS_3, NEW_PICTURES } from '../content/packcards.js';
import { Box } from './collection.js';
import { Meta } from './meta.js';
import { CARD_MONS } from '../content/cards.js';
import { MEDAL_IDS } from './achievements.js';
import { HERO_SETS, GEAR_SETS, SLOTS } from '../content/gear.js';

export const wildOpen = () => Meta.gateWon('north') >= 1;
export const treasureOpen = () => Meta.gateWon('east') >= 1; // (1.74)
// open: its packs are for sale; lock: what opens them; pack: its plain pack (a prize, the binder's shop button)
export const SERIES = {
  1: { name: 'Hearthvale', cards: PACK_CARDS, first: 1, pack: 'basic', open: () => true },
  2: { name: 'Wild', cards: PACK_CARDS_2, first: 101, pack: 'wild', open: wildOpen, lock: 'North Gate Lv 1' },
  3: { name: 'Treasure', cards: PACK_CARDS_3, first: 201, pack: 'treas', open: treasureOpen, lock: 'East Gate Lv 1' },
};
export const SERIES_IDS = [1, 2, 3];
export const ALL_CARDS = [...PACK_CARDS, ...PACK_CARDS_2, ...PACK_CARDS_3];
// (1.74) the series a player sees at the Merchant and in the binder: every open one and the next to come, so a new player
// meets one locked series at a time; a series you have cards of always shows
export const shownSeries = () => SERIES_IDS.filter((ser) => ser === 1 || SERIES[ser - 1].open() || SERIES[ser].open() || packOwnedCount(ser) > 0);

export const TIERS = {
  C: { name: 'Common', color: '#b9c3c7', dark: '#5b6a70' },
  U: { name: 'Uncommon', color: '#8fe39a', dark: '#2f7a45' },
  R: { name: 'Rare', color: '#7ec8ff', dark: '#2a5c9e' },
  E: { name: 'Epic', color: '#d39bff', dark: '#6a2fa0' },
  L: { name: 'Legendary', color: '#ffd84a', dark: '#a86c00' },
};
export const TIER_IDS = Object.keys(TIERS);

// copies needed in all for each frame level (level 1 = the first copy). (1.30, the owner: more copies
// for a frame; it was 1, 2, 4, 8, 16. upgradeFrames keeps every frame a save already had.)
export const LEVEL_AT = [1, 3, 8, 20, 50];
const OLD_LEVEL_AT = [1, 2, 4, 8, 16];
export const LEVEL_NAMES = ['Bronze', 'Silver', 'Gold', 'Holo', 'Rainbow'];
export const MAX_LEVEL = LEVEL_AT.length;
// Stamps (1.23): a copy of a card already at Rainbow becomes a stamp of its rarity. STAMP_COPY stamps make one
// copy of any card of that rarity you have (you choose which), and STAMP_TRADE stamps trade for 1 of the next
// rarity, only when you choose. Kept in Box.data.stamps = { C: n, U: n, R: n, E: n, L: n }.
export const STAMP_COPY = 5, STAMP_TRADE = 10;

// odds per card, in percent (they add up to 100). (1.44, the owner) Four tiers for each series: the 50,000-coin pack
// with low odds (Legendary 0.4%, was 1%), a Great pack for 150,000 and a Royal pack for 300,000 with better odds, and
// the shard pack (Premium) with the best (was C 25, U 33, R 25, E 13, L 4 with a Rare sure). guarantee: one card of
// that rarity or better in every pack. The keys basic, premium, wild and wildp stay as they were (saves hold them).
// tier: the pack's place in its row (1-4); sheet: its picture in assets/cards/packs.png (packPicHTML).
const ODDS = {
  pack: { C: 66, U: 24, R: 7.5, E: 2.1, L: 0.4 },
  great: { C: 35, U: 30, R: 22, E: 10, L: 3 },
  royal: { C: 20, U: 30, R: 28, E: 15, L: 7 },
  premium: { C: 10, U: 25, R: 35, E: 20, L: 10 },
};
export const PACKS = {
  // (1.30: was 2,000 coins, and Premium 40 shards. 1.32 fix: 1.30 put the basic pack's odds inside this comment,
  // so opening one failed)
  basic: { name: 'Hearthvale Pack', short: 'Pack', tier: 1, sheet: 0, series: 1, cost: { coins: 50000 }, size: 5, odds: ODDS.pack,
    text: '5 random cards from the Hearthvale set.' },
  great: { name: 'Great Hearthvale Pack', short: 'Great', tier: 2, sheet: 1, series: 1, cost: { coins: 150000 }, size: 5, odds: ODDS.great, guarantee: 'R',
    text: '5 Hearthvale cards with better odds, and at least one Rare or better.' },
  royal: { name: 'Royal Hearthvale Pack', short: 'Royal', tier: 3, sheet: 2, series: 1, cost: { coins: 300000 }, size: 5, odds: ODDS.royal, guarantee: 'E',
    text: '5 Hearthvale cards with much better odds, and at least one Epic or better.' },
  premium: { name: 'Premium Pack', short: 'Premium', tier: 4, sheet: 3, series: 1, cost: { shards: 100 }, size: 5, odds: ODDS.premium, guarantee: 'E',
    text: '5 Hearthvale cards with the best odds, and at least one Epic or better.' },
  // (1.44) the Wild set's packs: the same prices and odds
  wild: { name: 'Wild Pack', short: 'Pack', tier: 1, sheet: 4, series: 2, cost: { coins: 50000 }, size: 5, odds: ODDS.pack,
    text: '5 random cards from the Wild set: the mons past the gates.' },
  wildg: { name: 'Great Wild Pack', short: 'Great', tier: 2, sheet: 5, series: 2, cost: { coins: 150000 }, size: 5, odds: ODDS.great, guarantee: 'R',
    text: '5 Wild cards with better odds, and at least one Rare or better.' },
  wildr: { name: 'Royal Wild Pack', short: 'Royal', tier: 3, sheet: 6, series: 2, cost: { coins: 300000 }, size: 5, odds: ODDS.royal, guarantee: 'E',
    text: '5 Wild cards with much better odds, and at least one Epic or better.' },
  wildp: { name: 'Premium Wild Pack', short: 'Premium', tier: 4, sheet: 7, series: 2, cost: { shards: 100 }, size: 5, odds: ODDS.premium, guarantee: 'E',
    text: '5 Wild cards with the best odds, and at least one Epic or better.' },
  // (1.74) the Treasure set's packs: the same prices and odds
  treas: { name: 'Treasure Pack', short: 'Pack', tier: 1, sheet: 8, series: 3, cost: { coins: 50000 }, size: 5, odds: ODDS.pack,
    text: '5 random cards from the Treasure set: the eight lands, their chests and artifacts.' },
  treasg: { name: 'Great Treasure Pack', short: 'Great', tier: 2, sheet: 9, series: 3, cost: { coins: 150000 }, size: 5, odds: ODDS.great, guarantee: 'R',
    text: '5 Treasure cards with better odds, and at least one Rare or better.' },
  treasr: { name: 'Royal Treasure Pack', short: 'Royal', tier: 3, sheet: 10, series: 3, cost: { coins: 300000 }, size: 5, odds: ODDS.royal, guarantee: 'E',
    text: '5 Treasure cards with much better odds, and at least one Epic or better.' },
  treasp: { name: 'Premium Treasure Pack', short: 'Premium', tier: 4, sheet: 11, series: 3, cost: { shards: 100 }, size: 5, odds: ODDS.premium, guarantee: 'E',
    text: '5 Treasure cards with the best odds, and at least one Epic or better.' },
};
// (1.44) a pack's picture, cut from the one sheet of all 12 (80 x 128 each, in PACKS order): an <img> whose own
// aspect ratio is the pack's, showing its part of the sheet
export const PACK_SHEET = 'assets/cards/packs.png';
export const packPicHTML = (kind, cls = '') => `<img class="px pkpic ${cls}" src="${PACK_SHEET}" alt="" draggable="false" style="aspect-ratio:80/128;object-fit:cover;object-position:${((PACKS[kind]?.sheet || 0) * 100) / (PACK_KINDS.length - 1)}% 0">`;
export const PACK_KINDS = Object.keys(PACKS);
export const packSeries = (kind) => PACKS[kind]?.series || 1;
// a pack you may buy now: the Wild ones once North Gate Lv 1 is won, the Treasure ones once East Gate Lv 1 is (1.74)
export const packOpen = (kind) => SERIES[packSeries(kind)].open();
// (1.74) the plain pack of a random open series (what a treasure chest holds)
export const anyPack = () => { const L = SERIES_IDS.filter((ser) => SERIES[ser].open()); return SERIES[L[Math.floor(Math.random() * L.length)]].pack; };

// (Dec 12, the owner: "a very small bonus for achievement cards, and a very very small one for collectible cards")
// Each achievement card won: +0.15% Attack and Max HP for your hero and your whole team (all 84: +12.6%). Each frame
// level of a Collection card (Bronze 1 ... Rainbow 5): +0.03% (all 100 of a series at Rainbow: +15%, all three: +45%). (The owner: "a bit bigger"
// than the first 0.1% / 0.02%.) A run takes them as it
// starts (Game.startRun, Game.teamBonus). The hero's is its own part (Player.statsWith), so it multiplies the rest.
export const CARD_BONUS = { medal: 0.0015, frame: 0.0003 };
export const medalCardsWon = () => CARD_MONS.reduce((n, sp) => n + MEDAL_IDS.filter((k) => Box.data.dex?.[sp]?.medals?.[k]).length, 0);
export const framesOwned = () => ALL_CARDS.reduce((n, c) => n + cardLevel(c.id), 0);
export function cardBonus() {
  const medals = medalCardsWon(), frames = framesOwned(), medal = medals * CARD_BONUS.medal, frame = frames * CARD_BONUS.frame;
  return { medals, frames, medal, frame, k: medal + frame };
}
// the bonus as the hero's stat mods and the team's bonuses
export function cardMods() {
  const k = cardBonus().k;
  return k > 0 ? { hero: { might: k, hpPct: k }, team: { dmg: k, hp: k } } : { hero: {}, team: {} };
}
// "+2.3%", for the screens
export const pctText = (k) => { const p = k * 100; return `+${p < 1 ? +p.toFixed(2) : +p.toFixed(1)}%`; };

// num: the card's number (1-300); ser: its series; k: its place in the series (0-99, for its picture)
export const CARD_BY_ID = Object.fromEntries(SERIES_IDS.flatMap((ser) => SERIES[ser].cards.map((c, k) => [c.id, { ...c, num: SERIES[ser].first + k, ser, k }])));
const BY_TIER = Object.fromEntries(SERIES_IDS.map((ser) => [ser, Object.fromEntries(TIER_IDS.map((t) => [t, SERIES[ser].cards.filter((c) => c.tier === t)]))]));

const rec = (id) => Box.data.packCards?.[id];
export const copies = (id) => rec(id)?.n || 0;
export const owned = (id) => copies(id) > 0;
export const levelOf = (n) => LEVEL_AT.filter((x) => n >= x).length; // 0 = not owned
export const cardLevel = (id) => levelOf(copies(id));
// copies still needed for the next level (null at the top)
export const toNext = (id) => { const L = cardLevel(id); return L >= MAX_LEVEL ? null : LEVEL_AT[L] - copies(id); };
export const isNewCard = (id) => owned(id) && !rec(id).seen;
export const markSeen = (id) => { const r = rec(id); if (r && (!r.seen || r.np)) { r.seen = 1; delete r.np; Box.save(); } };
// (1.74) a card you had before its picture changed (packcards.js NEW_PICTURES): marked in the binder until you look at it
export const hasNewPicture = (id) => !!rec(id)?.np;
// (1.89) every Collection card's mark at once (the binder's Mark all as seen); how many there were
export function markAllSeen() {
  let n = 0;
  for (const r of Object.values(Box.data.packCards || {})) if (r.n > 0 && (!r.seen || r.np)) { r.seen = 1; delete r.np; n++; }
  if (n) Box.save();
  return n;
}
// cards you have: of one series, or of all
export const packOwnedCount = (ser) => (ser ? SERIES[ser].cards : ALL_CARDS).filter((c) => owned(c.id)).length;
export const TOP_COPIES = LEVEL_AT[MAX_LEVEL - 1];

// ---- stamps
export const stamps = (t) => Box.data.stamps?.[t] || 0;
export const stampTotal = () => TIER_IDS.reduce((s, t) => s + stamps(t), 0);
const addStamps = (t, n) => { const S = (Box.data.stamps ||= {}); S[t] = (S[t] || 0) + n; };
export const nextTier = (t) => TIER_IDS[TIER_IDS.indexOf(t) + 1] || null;
// how many copies your stamps can put on this card now (it must be yours and not yet Rainbow)
export const stampCopiesMax = (id) => {
  const c = CARD_BY_ID[id];
  return c && owned(id) ? Math.max(0, Math.min(Math.floor(stamps(c.tier) / STAMP_COPY), TOP_COPIES - copies(id))) : 0;
};
// puts n copies on a card for n x STAMP_COPY stamps: { before, after } frame levels, or null
export function useStamps(id, n) {
  const c = CARD_BY_ID[id];
  n = Math.floor(n);
  if (!c || !(n >= 1) || n > stampCopiesMax(id)) return null;
  const r = Box.data.packCards[id], before = levelOf(r.n);
  Box.data.stamps[c.tier] -= n * STAMP_COPY;
  r.n += n;
  Box.save();
  return { before, after: levelOf(r.n) };
}
// STAMP_TRADE stamps of a rarity for 1 of the next one up
export function tradeStamps(t) {
  const up = nextTier(t);
  if (!up || stamps(t) < STAMP_TRADE) return false;
  Box.data.stamps[t] -= STAMP_TRADE;
  addStamps(up, 1);
  Box.save();
  return true;
}
// (1.23) Once every Legendary card is Rainbow, STAMP_TRADE Legendary stamps buy a Mythic gear piece (it lands like a drop: a
// new piece, a blueprint of one you have, or materials). (1.89) Any Mythic piece of any hero you have, each as likely.
// (1.44) Every Legendary card of any one series.
export const allLegendRainbow = () => SERIES_IDS.some((ser) => SERIES[ser].cards.filter((c) => c.tier === 'L').every((c) => cardLevel(c.id) >= MAX_LEVEL));
export const mythicTradeReady = () => allLegendRainbow() && stamps('L') >= STAMP_TRADE;
// give: puts the piece in the save and says what came of it (Chests.give). Returns the prize, as a chest's.
export function tradeForMythic(give) {
  if (!mythicTradeReady()) return null;
  const all = Object.keys(HERO_SETS).filter((h) => Meta.isHeroUnlocked(h)).flatMap((hero) => HERO_SETS[hero].filter((set) => GEAR_SETS[set].tier === 'm').flatMap((set) => SLOTS.map((slot) => ({ k: 'gear', t: 'm', hero, set, slot }))));
  const p = all[(Math.random() * all.length) | 0];
  Box.data.stamps.L -= STAMP_TRADE;
  give(p);
  Box.save(); Meta.save();
  return p;
}
// (1.30) Frames got dearer: a save from before keeps every frame it had. A card's copies go up to the new
// first copy count of the frame it was at (16 copies, Rainbow, become 50), never down. Once a save.
export function upgradeFrames() {
  if (Box.data.framesV2) return false;
  const old = (n) => OLD_LEVEL_AT.filter((x) => n >= x).length;
  for (const r of Object.values(Box.data.packCards || {})) { const L = old(r.n || 0); if (L) r.n = Math.max(r.n, LEVEL_AT[L - 1]); }
  Box.data.framesV2 = 1;
  Box.save();
  return true;
}
// (1.74) A save from before the 16 old cards got their new pictures: the ones it has are marked. Once a save.
export function markNewPictures() {
  if (Box.data.pics174) return;
  for (const id of NEW_PICTURES) { const r = rec(id); if (r?.n && r.seen) r.np = 1; }
  Box.data.pics174 = 1;
  Box.save();
}
// ---- (1.74) the Treasure set's land pages: ten cards for each land. Five of them give a Silver chest from that land and all
// ten a Gold one, once each (Chests.cardGift gives them). Kept in Box.data.landGifts = { [land]: how many gifts were taken }.
export const PAGE_CARDS = 10;
export const LAND_GIFTS = [{ need: 5, t: 1 }, { need: 10, t: 2 }]; // t: the chest's tier (content/chests.js)
const PAGES = {};
for (const c of PACK_CARDS_3) (PAGES[c.cat] ||= []).push(c.id);
export const LAND_PAGES = Object.keys(PAGES).filter((k) => PAGES[k].length === PAGE_CARDS);
// a land's page: how many of its cards you have, and each gift: 'got', 'ready' or null
export function landPage(land) {
  const have = (PAGES[land] || []).filter(owned).length, got = Box.data.landGifts?.[land] || 0;
  return { have, gifts: LAND_GIFTS.map((g, i) => ({ ...g, state: i < got ? 'got' : have >= g.need ? 'ready' : null })) };
}
export const landGiftsReady = () => LAND_PAGES.reduce((n, l) => n + landPage(l).gifts.filter((g) => g.state === 'ready').length, 0);
// takes a land's next gift: its chest's tier, or null
export function takeLandGift(land) {
  const i = LAND_PAGES.includes(land) ? landPage(land).gifts.findIndex((g) => g.state !== 'got') : -1;
  if (i < 0 || landPage(land).gifts[i].state !== 'ready') return null;
  (Box.data.landGifts ||= {})[land] = i + 1;
  Box.save();
  return LAND_GIFTS[i].t;
}
// (1.30) Packs given as rewards (the login calendar, missions, big gifts): opened at once, nothing paid
export const giftPack = (kind, rnd) => openPack(kind, false, rnd, true);
// The first pack is on the house; (1.44) the first Wild Pack too, once the Wild set is open; (1.74) and the first Treasure Pack
const FREE_KEY = { basic: 'freePack', wild: 'freeWild', treas: 'freeTreasure' };
export const FREE_KINDS = Object.keys(FREE_KEY);
export const freePackReady = (kind = 'basic') => !!FREE_KEY[kind] && packOpen(kind) && !Box.data[FREE_KEY[kind]];
export const anyFreePack = () => FREE_KINDS.some((k) => freePackReady(k));
// (1.42) Packs wait in the bag: bought at the Merchant (the free first one is taken there too) and opened from the Bag,
// as many at once as you like. Kept in Box.data.packsHeld = { basic: n, premium: n }.
export const packsHeld = (kind) => Box.data.packsHeld?.[kind] || 0;
export const packsHeldTotal = () => Object.keys(PACKS).reduce((s, k) => s + packsHeld(k), 0);
const holdPacks = (kind, n) => { const H = (Box.data.packsHeld ||= {}); H[kind] = (H[kind] || 0) + n; Box.save(); };
export function buyPacks(kind, n = 1) {
  const P = PACKS[kind];
  n = Math.floor(n);
  if (!P || !(n >= 1) || !packOpen(kind) || !Meta.pay(Object.fromEntries(Object.entries(P.cost).map(([k, v]) => [k, v * n])))) return false;
  holdPacks(kind, n); Meta.save();
  return true;
}
export function takeFreePack(kind = 'basic') {
  if (!freePackReady(kind)) return false;
  Box.data[FREE_KEY[kind]] = Date.now(); holdPacks(kind, 1);
  return true;
}
// opens one pack from the bag (paid for already): its cards, like openPack, or null when there's none
export function openHeld(kind) {
  if (packsHeld(kind) < 1) return null;
  Box.data.packsHeld[kind]--;
  return openPack(kind, false, Math.random, true);
}

function rollTier(odds, rnd) {
  let x = rnd() * 100;
  for (const t of TIER_IDS) { x -= odds[t] || 0; if (x < 0) return t; }
  return 'C';
}

// Buys (or takes the free one) and opens a pack. Returns the cards in reveal order, rarest last:
// [{ id, isNew, lvBefore, lvAfter, stamp }] (stamp: the rarity of the stamp a card past Rainbow became)
// or null when it can't be paid.
export function openPack(kind, free = false, rnd = Math.random, gift = false) {
  const P = PACKS[kind];
  if (!P) return null;
  if (free) { if (!freePackReady(kind)) return null; Box.data[FREE_KEY[kind]] = Date.now(); }
  else if (!gift && !Meta.pay(P.cost)) return null;
  const tiers = Array.from({ length: P.size }, () => rollTier(P.odds, rnd));
  if (P.guarantee && !tiers.some((t) => TIER_IDS.indexOf(t) >= TIER_IDS.indexOf(P.guarantee))) {
    const up = TIER_IDS.slice(TIER_IDS.indexOf(P.guarantee));
    const odds = Object.fromEntries(up.map((t) => [t, P.odds[t]])), sum = up.reduce((s, t) => s + P.odds[t], 0);
    tiers[tiers.length - 1] = rollTier(Object.fromEntries(Object.entries(odds).map(([t, o]) => [t, (o / sum) * 100])), rnd);
  }
  tiers.sort((a, b) => TIER_IDS.indexOf(a) - TIER_IDS.indexOf(b));
  const store = (Box.data.packCards ||= {});
  const out = tiers.map((t) => {
    const list = BY_TIER[packSeries(kind)][t], c = list[Math.floor(rnd() * list.length)];
    const r = (store[c.id] ||= { n: 0, at: Date.now() });
    const lvBefore = levelOf(r.n), top = r.n >= TOP_COPIES;
    if (top) addStamps(t, 1); else r.n++;
    return { id: c.id, isNew: lvBefore === 0, lvBefore, lvAfter: levelOf(r.n), stamp: top ? t : null };
  });
  Box.data.packsOpened = (Box.data.packsOpened || 0) + 1;
  Box.save(); Meta.save();
  return out;
}
