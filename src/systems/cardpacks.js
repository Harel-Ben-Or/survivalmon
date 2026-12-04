// Booster packs and the Collection cards (content/packcards.js). Cards give no stats: they are only
// for the binder. A pack holds 5 cards rolled by tier odds. Copies of a card you already have level it
// up (Bronze -> Silver -> Gold -> Holo -> Rainbow frame); copies past Rainbow turn into coins.
// Saved in Box.data.packCards = { [cardId]: { n: copies, at: first time, seen: 1 once opened in the binder } }.
import { PACK_CARDS } from '../content/packcards.js';
import { Box } from './collection.js';
import { Meta } from './meta.js';

export const TIERS = {
  C: { name: 'Common', color: '#b9c3c7', dark: '#5b6a70' },
  U: { name: 'Uncommon', color: '#8fe39a', dark: '#2f7a45' },
  R: { name: 'Rare', color: '#7ec8ff', dark: '#2a5c9e' },
  E: { name: 'Epic', color: '#d39bff', dark: '#6a2fa0' },
  L: { name: 'Legendary', color: '#ffd84a', dark: '#a86c00' },
};
export const TIER_IDS = Object.keys(TIERS);

// copies needed in all for each frame level (level 1 = the first copy)
export const LEVEL_AT = [1, 2, 4, 8, 16];
export const LEVEL_NAMES = ['Bronze', 'Silver', 'Gold', 'Holo', 'Rainbow'];
export const MAX_LEVEL = LEVEL_AT.length;
// a copy past Rainbow pays these coins
export const EXTRA_COINS = { C: 50, U: 100, R: 250, E: 600, L: 1500 };

// odds per card, in percent (they add up to 100)
export const PACKS = {
  basic: { name: 'Hearthvale Pack', cost: { coins: 2000 }, size: 5, odds: { C: 60, U: 25, R: 10, E: 4, L: 1 },
    text: '5 random cards from the Hearthvale set.' },
  premium: { name: 'Premium Pack', cost: { shards: 40 }, size: 5, odds: { C: 25, U: 33, R: 25, E: 13, L: 4 }, guarantee: 'R',
    text: '5 cards with better odds, and at least one Rare or better.' },
};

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
// The first pack is on the house
export const freePackReady = () => !Box.data.freePack;

function rollTier(odds, rnd) {
  let x = rnd() * 100;
  for (const t of TIER_IDS) { x -= odds[t] || 0; if (x < 0) return t; }
  return 'C';
}

// Buys (or takes the free one) and opens a pack. Returns the cards in reveal order, rarest last:
// [{ id, isNew, lvBefore, lvAfter, coins }] or null when it can't be paid.
export function openPack(kind, free = false, rnd = Math.random) {
  const P = PACKS[kind];
  if (!P) return null;
  if (free) { if (!freePackReady()) return null; Box.data.freePack = Date.now(); }
  else if (!Meta.pay(P.cost)) return null;
  const tiers = Array.from({ length: P.size }, () => rollTier(P.odds, rnd));
  if (P.guarantee && !tiers.some((t) => TIER_IDS.indexOf(t) >= TIER_IDS.indexOf(P.guarantee))) {
    const up = TIER_IDS.slice(TIER_IDS.indexOf(P.guarantee));
    const odds = Object.fromEntries(up.map((t) => [t, P.odds[t]])), sum = up.reduce((s, t) => s + P.odds[t], 0);
    tiers[tiers.length - 1] = rollTier(Object.fromEntries(Object.entries(odds).map(([t, o]) => [t, (o / sum) * 100])), rnd);
  }
  tiers.sort((a, b) => TIER_IDS.indexOf(a) - TIER_IDS.indexOf(b));
  const store = (Box.data.packCards ||= {});
  let coins = 0;
  const out = tiers.map((t) => {
    const list = BY_TIER[t], c = list[Math.floor(rnd() * list.length)];
    const r = (store[c.id] ||= { n: 0, at: Date.now() });
    const lvBefore = levelOf(r.n);
    const extra = r.n >= LEVEL_AT[MAX_LEVEL - 1] ? EXTRA_COINS[t] : 0;
    r.n++;
    coins += extra;
    return { id: c.id, isNew: lvBefore === 0, lvBefore, lvAfter: levelOf(r.n), coins: extra };
  });
  if (coins) Meta.data.coins += coins;
  Box.data.packsOpened = (Box.data.packsOpened || 0) + 1;
  Box.save(); Meta.save();
  return out;
}
