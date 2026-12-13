// Booster packs and the Collection cards (content/packcards.js). (Dec 12) Cards give a very small bonus (CARD_BONUS,
// below); mostly they're for the binder. A pack holds 5 cards rolled by tier odds. Copies of a card you already have level it
// up (Bronze -> Silver -> Gold -> Holo -> Rainbow frame); a copy past Rainbow becomes a stamp (below).
// Saved in Box.data.packCards = { [cardId]: { n: copies, at: first time, seen: 1 once opened in the binder } }.
import { PACK_CARDS } from '../content/packcards.js';
import { Box } from './collection.js';
import { Meta } from './meta.js';
import { CARD_MONS } from '../content/cards.js';
import { MEDAL_IDS } from './achievements.js';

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

// odds per card, in percent (they add up to 100)
export const PACKS = {
  // (1.30: was 2,000 coins, and Premium 40 shards. 1.32 fix: 1.30 put the basic pack's odds inside this comment,
  // so opening one failed)
  basic: { name: 'Hearthvale Pack', cost: { coins: 50000 }, size: 5, odds: { C: 60, U: 25, R: 10, E: 4, L: 1 },
    text: '5 random cards from the Hearthvale set.' },
  premium: { name: 'Premium Pack', cost: { shards: 100 }, size: 5, odds: { C: 25, U: 33, R: 25, E: 13, L: 4 }, guarantee: 'R',
    text: '5 cards with better odds, and at least one Rare or better.' },
};

// (Dec 12, the owner: "a very small bonus for achievement cards, and a very very small one for collectible cards")
// Each achievement card won: +0.15% Attack and Max HP for your hero and your whole team (all 84: +12.6%). Each frame
// level of a Collection card (Bronze 1 ... Rainbow 5): +0.03% (all 100 at Rainbow: +15%). (The owner: "a bit bigger"
// than the first 0.1% / 0.02%.) A run takes them as it
// starts (Game.startRun, Game.teamBonus). The hero's is its own part (Player.statsWith), so it multiplies the rest.
export const CARD_BONUS = { medal: 0.0015, frame: 0.0003 };
export const medalCardsWon = () => CARD_MONS.reduce((n, sp) => n + MEDAL_IDS.filter((k) => Box.data.dex?.[sp]?.medals?.[k]).length, 0);
export const framesOwned = () => PACK_CARDS.reduce((n, c) => n + cardLevel(c.id), 0);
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

export const CARD_BY_ID = Object.fromEntries(PACK_CARDS.map((c, i) => [c.id, { ...c, num: i + 1 }]));
const BY_TIER = Object.fromEntries(TIER_IDS.map((t) => [t, PACK_CARDS.filter((c) => c.tier === t)]));

const rec = (id) => Box.data.packCards?.[id];
export const copies = (id) => rec(id)?.n || 0;
export const owned = (id) => copies(id) > 0;
export const levelOf = (n) => LEVEL_AT.filter((x) => n >= x).length; // 0 = not owned
export const cardLevel = (id) => levelOf(copies(id));
// copies still needed for the next level (null at the top)
export const toNext = (id) => { const L = cardLevel(id); return L >= MAX_LEVEL ? null : LEVEL_AT[L] - copies(id); };
export const isNewCard = (id) => owned(id) && !rec(id).seen;
export const markSeen = (id) => { const r = rec(id); if (r && !r.seen) { r.seen = 1; Box.save(); } };
export const packOwnedCount = () => PACK_CARDS.filter((c) => owned(c.id)).length;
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
// (1.23) Once every Legendary card is Rainbow, STAMP_TRADE Legendary stamps buy a Mythic gear piece for
// the hero you play (it lands like a drop: a new piece, a blueprint of one you have, or materials)
export const allLegendRainbow = () => PACK_CARDS.filter((c) => c.tier === 'L').every((c) => cardLevel(c.id) >= MAX_LEVEL);
export const mythicTradeReady = () => allLegendRainbow() && stamps('L') >= STAMP_TRADE;
export function tradeForMythic(hero) {
  if (!mythicTradeReady()) return null;
  Box.data.stamps.L -= STAMP_TRADE;
  Box.save();
  return Meta.grantGear(hero, 'm');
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
// (1.30) Packs given as rewards (the login calendar, missions, big gifts): opened at once, nothing paid
export const giftPack = (kind, rnd) => openPack(kind, false, rnd, true);
// The first pack is on the house
export const freePackReady = () => !Box.data.freePack;
// (1.42) Packs wait in the bag: bought at the Merchant (the free first one is taken there too) and opened from the Bag,
// as many at once as you like. Kept in Box.data.packsHeld = { basic: n, premium: n }.
export const packsHeld = (kind) => Box.data.packsHeld?.[kind] || 0;
export const packsHeldTotal = () => Object.keys(PACKS).reduce((s, k) => s + packsHeld(k), 0);
const holdPacks = (kind, n) => { const H = (Box.data.packsHeld ||= {}); H[kind] = (H[kind] || 0) + n; Box.save(); };
export function buyPacks(kind, n = 1) {
  const P = PACKS[kind];
  n = Math.floor(n);
  if (!P || !(n >= 1) || !Meta.pay(Object.fromEntries(Object.entries(P.cost).map(([k, v]) => [k, v * n])))) return false;
  holdPacks(kind, n); Meta.save();
  return true;
}
export function takeFreePack() {
  if (!freePackReady()) return false;
  Box.data.freePack = Date.now(); holdPacks('basic', 1);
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
  if (free) { if (!freePackReady()) return null; Box.data.freePack = Date.now(); }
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
    const list = BY_TIER[t], c = list[Math.floor(rnd() * list.length)];
    const r = (store[c.id] ||= { n: 0, at: Date.now() });
    const lvBefore = levelOf(r.n), top = r.n >= TOP_COPIES;
    if (top) addStamps(t, 1); else r.n++;
    return { id: c.id, isNew: lvBefore === 0, lvBefore, lvAfter: levelOf(r.n), stamp: top ? t : null };
  });
  Box.data.packsOpened = (Box.data.packsOpened || 0) + 1;
  Box.save(); Meta.save();
  return out;
}
