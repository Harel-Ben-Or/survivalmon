// (1.25) The late-game economy: upgrades that keep going. Attack, Max HP and Armor at the Training Hall,
// and Team damage and Team HP at the Spirit Shrine, have no top level once their building is at Lv 5.
// Up to `from` (Training Hall 20, Shrine 15) a level works and costs what it always did; after that:
//  - each level costs `rate` times the one before (instead of 1.5x at the Training Hall and 1.35x at the
//    Shrine), so coins and Spirit always have a use, however many a run pays;
//  - each level adds a little less than the one before: level L adds per / (1 + (L - from) / K), so the
//    smaller K is, the faster the gains shrink.
// Four options were made for the owner to compare (Dec 8, bot careers in mockups/balance). Only test
// tools pick one (globalThis.SURVIVALMON_ECON = 'A'..'D', set before the game loads); the game uses DEFAULT.
export const ECON_OPTIONS = {
  A: { name: 'Many small steps', train: { rate: 1.02, K: 25 }, shrine: { rate: 1.02, K: 25 } },
  B: { name: 'Many big steps', train: { rate: 1.02, K: 100 }, shrine: { rate: 1.02, K: 100 } },
  C: { name: 'Few small steps', train: { rate: 1.06, K: 25 }, shrine: { rate: 1.06, K: 25 } },
  D: { name: 'Few big steps', train: { rate: 1.06, K: 100 }, shrine: { rate: 1.06, K: 100 } },
  // Second round (Dec 8, the owner: basic mons beat West Lv 3 too easily; West Lv 4 should need a team of
  // evolved mons, and without them be hard but not impossible): the Lv 3 and Lv 4 gates get tougher
  // (`late`, see lateMult), with B's levels or softer ones.
  E: { name: 'B, tougher Lv 3-4 gates', train: { rate: 1.02, K: 100 }, shrine: { rate: 1.02, K: 100 }, late: { hp: 0.10, dmg: 0.05 } },
  F: { name: 'B, much tougher Lv 3-4 gates', train: { rate: 1.02, K: 100 }, shrine: { rate: 1.02, K: 100 }, late: { hp: 0.15, dmg: 0.075 } },
  G: { name: 'Softer B, tougher Lv 3-4 gates', train: { rate: 1.03, K: 60 }, shrine: { rate: 1.03, K: 60 }, late: { hp: 0.10, dmg: 0.05 } },
  H: { name: 'Softer B, much tougher Lv 3-4 gates', train: { rate: 1.03, K: 60 }, shrine: { rate: 1.03, K: 60 }, late: { hp: 0.15, dmg: 0.075 } },
  I: { name: 'B, very tough Lv 3-4 gates', train: { rate: 1.02, K: 100 }, shrine: { rate: 1.02, K: 100 }, late: { hp: 0.25, dmg: 0.075 } },
  J: { name: 'B, brutal Lv 3-4 gates', train: { rate: 1.02, K: 100 }, shrine: { rate: 1.02, K: 100 }, late: { hp: 0.35, dmg: 0.075 } },
  // Third round (Dec 8 evening, the owner picked F with "a bit tougher Infiniwild"): F's gates, and every
  // Infiniwild Depth adds more than F's 15% health and 8% damage (`inf`, systems/infini.js). Depth 1 is the
  // same (West Lv 4); the deeper, the bigger the difference.
  K: { name: 'F, a bit tougher Infiniwild', train: { rate: 1.02, K: 100 }, shrine: { rate: 1.02, K: 100 }, late: { hp: 0.15, dmg: 0.075 }, inf: { hp: 1.17, dmg: 1.09 } },
  L: { name: 'F, tougher Infiniwild', train: { rate: 1.02, K: 100 }, shrine: { rate: 1.02, K: 100 }, late: { hp: 0.15, dmg: 0.075 }, inf: { hp: 1.19, dmg: 1.10 } },
  // (1.34, Dec 11 2026) the new stat system: softer monsters, as the bots tested it (mockups/calculator): the late gates
  // +10% health and +5% damage a gate, Infiniwild +8% and +5% a Depth. The danger bonus is gone (HERO_ZONE 0).
  M: { name: 'New stats: softer late gates and Infiniwild', train: { rate: 1.02, K: 100 }, shrine: { rate: 1.02, K: 100 }, late: { hp: 0.10, dmg: 0.05 }, inf: { hp: 1.08, dmg: 1.05 } },
  // (1.57, Dec 16 2026, the owner after the all-round bots: deep Infiniwild was a wall, and the endless levels hardly grew)
  // M, and: every endless level adds as much as Lv 20 did, forever (K Infinity: ladder() adds `per` a level); past
  // Depth 10 (`deep`) each Depth adds +12% health and +6% damage instead of +36% and +22%, and no more monsters.
  N: { name: 'M, steady endless levels, gentler deep Infiniwild', train: { rate: 1.02, K: Infinity }, shrine: { rate: 1.02, K: Infinity }, late: { hp: 0.10, dmg: 0.05 }, inf: { hp: 1.08, dmg: 1.05 }, deep: { from: 10, hp: 1.12, dmg: 1.06 } },
};
export const ECON_DEFAULT = 'N'; // (Dec 8 evening: the owner picked F with a bit tougher Infiniwild)
export const ECON_ID = ECON_OPTIONS[globalThis.SURVIVALMON_ECON] ? globalThis.SURVIVALMON_ECON : ECON_DEFAULT;
export const ECON = ECON_OPTIONS[ECON_ID];
// (1.32) The danger bonus (Game.heroZoneK): the hero's weapons hit HERO_ZONE times the monsters' health
// multiplier where the run is (the gate's, or the Depth's as it grows), never less than as before: from about the
// East Gate Lv 2 on. Fitted on Dec 9 bot data (mockups/balance/fit12.mjs) so the hero does about a quarter of
// the damage from the Lv 2 gates to deep Infiniwild. (A first try followed the team's growth instead: the hero
// did 85-90% at the Lv 2 gates and still too little deep down.) Test tools may set SURVIVALMON_HERO_ZONE.
export const HERO_ZONE = +globalThis.SURVIVALMON_HERO_ZONE || 0; // (1.34) gone: Ranger Ranks and the skill tree grow the hero now (was 0.03)
export const TRAIN_FROM = 20;  // Training Hall: levels up to here work and cost as before
export const SHRINE_FROM = 15; // Spirit Shrine: the same

// The total a ladder upgrade gives at level L: `per` a level up to `from`, then less and less (with K Infinity, `per` a level forever)
export function ladder(L, per, from, K) {
  if (L <= from || !(K < Infinity)) return per * L; // (1.57: K Infinity, every level adds the same)
  return per * from + per * K * Math.log(1 + (L - from) / K);
}
// Armor saturates instead: 2 a level up to Lv 10 (20 armor, half of each hit), then closer and closer
// to 60 armor (three quarters of each hit), half the way by about Lv 52
export const ARMOR_TOP = 60;
export function armorAt(L) {
  if (L <= 10) return 2 * L;
  return 20 + (ARMOR_TOP - 20) * (1 - Math.exp(-(L - 10) / 60));
}

// The Lv 3 and Lv 4 gates (tier 8 = North Lv 3 and up): monsters' health and damage grow (1 + late.hp) and
// (1 + late.dmg) times more for every tier past North Lv 2, on top of the gate curve (content/gates.js).
// With hp 0.10: West Lv 3 (tier 11) x1.46 health, West Lv 4 (tier 15) x2.14. Infiniwild starts from West Lv 4.
export const LATE_FROM = 7;
export function lateMult(tier) {
  const L = ECON.late, n = Math.max(0, tier - LATE_FROM);
  if (!L || !n) return { hp: 1, dmg: 1 };
  return { hp: Math.pow(1 + L.hp, n), dmg: Math.pow(1 + L.dmg, n) };
}

// ---------------------------------------------------------------- the Merchant's goods
// Goods cost more the further you've got: SHOP_GROW times more for every gate level opened past North
// Lv 1 (coins from runs grow 1.6x a gate level, so goods get a little cheaper next to them). And each
// kind can be used at most SHOP_CAP times in one run.
export const SHOP_GROW = 1.3;
export const SHOP_CAP = 3;
