// (1.34) The new stat system, from the Dec 11 design (mockups/calculator/model.mjs, approved for testing on Dec 11):
//  - every hero and every basic mon has its own flat stats (Attack, Attack speed, HP, Regen, Crit chance with its own
//    top, Crit damage, Armor); a breed uses the average of its parents' sheets
//  - a hero grows by Ranger Rank (+3% Attack and HP a Rank...), a mon by its level (+9% Attack a level, HP and Regen +12%
//    a level up to Lv 30, then +4%)
//  - the Training Hall, gear and run cards each MULTIPLY the hero's Attack, HP and Armor (they used to add up)
//  - Armor blocks Armor / (Armor x 10/9 + 100): 100 Armor blocks about half, never more than 90%. Monsters have Armor too.
//  - a crit can't happen more often than the hero's or mon's crit top; crit chance past 100% raises the low end of the
//    Crit range (every crit rolls 85% to 115% of its Crit damage; 1% past 100% moves the low end up 0.1%)

export const ARMOR_K = 100;
// the share of a hit that Armor blocks
export const armorBlock = (A) => { const a = Math.max(0, A || 0); return a / ((a * 10) / 9 + ARMOR_K); };
export const armorPct = (A) => Math.round(100 * armorBlock(A));

export const CRIT_SPREAD = 0.15, RANGE_RATE = 0.1; // the low end moves up 0.1% for each 1% of crit chance past 100%
// The low end of the Crit range for a crit chance c (a share: 1 = 100%)
export const critLow = (c) => Math.min(CRIT_SPREAD, -CRIT_SPREAD + Math.max(0, c - 1) * RANGE_RATE);
// One crit roll: chance c (capped at the top), Crit damage cd (a multiplier, 1.75 = 175%). Returns the multiplier or 0.
export function rollCrit(c, top, cd) {
  if (!(Math.random() < Math.min(top ?? 1, c))) return 0;
  return cd * (1 + critLow(c) + Math.random() * (CRIT_SPREAD - critLow(c)));
}
// The average a hit is worth with crits counted (for the Stats screen and test tools)
export function critAvg(c, top, cd) { const lo = critLow(c); return 1 + Math.min(top ?? 1, c) * (cd * (1 + (lo + CRIT_SPREAD) / 2) - 1); }

// ------------------------------------------------------------ growth
export const GROW = {
  mon: { a: 0.09, hp: 0.12, hpTo: 30, hp2: 0.04, as: 0.2, cc: 0.3, cd: 0.5 }, // a level (cc and cd in points)
  hero: { a: 0.03, hp: 0.03, as: 0.15, cc: 0.2, cd: 0.5, ar: 0.3 }, // a Ranger Rank
};
export const monHpK = (L) => { const G = GROW.mon, n = Math.max(0, L - 1), e = G.hpTo - 1; return 1 + G.hp * Math.min(n, e) + G.hp2 * Math.max(0, n - e); };
export const monAtkK = (L) => 1 + GROW.mon.a * Math.max(0, L - 1);
export const rankAtkK = (rank) => 1 + GROW.hero.a * Math.max(0, (rank || 1) - 1);
export const rankHpK = (rank) => 1 + GROW.hero.hp * Math.max(0, (rank || 1) - 1);

// ------------------------------------------------------------ the sheets (Lv 1 / Ranger Rank 1)
// as Attack speed (100 = normal), hp, rg Regen a second, cc Crit chance %, cap its top %, cd Crit damage %, ar Armor,
// arG Armor a level (mons). A hero's Attack is its weapon's damage at Rank 1 (12 = the bow's 12), mv Move speed %.
export const HERO_SHEET = {
  rowan: { a: 12, as: 100, hp: 140, rg: 0.2, cc: 5, cap: 75, cd: 175, ar: 5, mv: 100 },
  rowanf: { a: 12, as: 100, hp: 140, rg: 0.2, cc: 9, cap: 90, cd: 180, ar: 4, mv: 110 },
  bram: { a: 13, as: 95, hp: 195, rg: 0.4, cc: 4, cap: 50, cd: 160, ar: 12, mv: 95 },
  lyra: { a: 11, as: 111, hp: 135, rg: 0.2, cc: 5, cap: 70, cd: 170, ar: 3, mv: 100 },
  pip: { a: 10, as: 100, hp: 140, rg: 0.3, cc: 5, cap: 60, cd: 160, ar: 5, mv: 100 },
};
export const heroSheet = (id) => HERO_SHEET[id] || HERO_SHEET.rowan;
export const MON_SHEET = {
  emberpup: { as: 105, rg: 0.2, cc: 10, cap: 75, cd: 165, ar: 4, arG: 0.8 },
  leafkit: { as: 100, rg: 0.5, cc: 5, cap: 50, cd: 150, ar: 6, arG: 1.2 },
  voltowl: { as: 110, rg: 0.2, cc: 6, cap: 60, cd: 155, ar: 3, arG: 0.7 },
  puddlit: { as: 110, rg: 0.3, cc: 5, cap: 55, cd: 150, ar: 7, arG: 1.3 },
  pebblet: { as: 90, rg: 0.6, cc: 3, cap: 40, cd: 150, ar: 15, arG: 3.0 },
  glimmoth: { as: 95, rg: 0.4, cc: 5, cap: 50, cd: 150, ar: 5, arG: 1.0 },
  duskit: { as: 105, rg: 0.2, cc: 12, cap: 75, cd: 175, ar: 3, arG: 0.7 },
  snowpip: { as: 100, rg: 0.3, cc: 6, cap: 60, cd: 155, ar: 5, arG: 1.0 },
  venewt: { as: 95, rg: 0.4, cc: 4, cap: 45, cd: 150, ar: 6, arG: 1.2 },
  ferrit: { as: 100, rg: 0.3, cc: 8, cap: 65, cd: 160, ar: 12, arG: 2.4 },
  lumilamb: { as: 100, rg: 0.8, cc: 3, cap: 40, cd: 145, ar: 8, arG: 1.6 },
  drakling: { as: 90, rg: 0.5, cc: 6, cap: 60, cd: 165, ar: 10, arG: 2.2 },
  psylotl: { as: 110, rg: 0.2, cc: 6, cap: 60, cd: 160, ar: 3, arG: 0.7 },
  cometail: { as: 95, rg: 0.3, cc: 5, cap: 55, cd: 160, ar: 5, arG: 1.0 },
  conchling: { as: 90, rg: 0.5, cc: 4, cap: 45, cd: 150, ar: 14, arG: 2.8 }, // (1.65) a tough, slow guard in its shell
  lilybug: { as: 95, rg: 0.4, cc: 5, cap: 50, cd: 155, ar: 9, arG: 1.8 },
};
const AVG_SHEET = { as: 100, rg: 0.35, cc: 6, cap: 55, cd: 155, ar: 6, arG: 1.3 };
// a mon's sheet: its line's, or the average of its two parents' (lines = SPECIES[id].lines)
export function monSheet(lines) {
  const L = (lines || []).map((l) => MON_SHEET[l] || AVG_SHEET);
  if (!L.length) return AVG_SHEET;
  const out = {};
  for (const k of Object.keys(AVG_SHEET)) out[k] = L.reduce((s, x) => s + x[k], 0) / L.length;
  return out;
}

// ------------------------------------------------------------ monsters' Armor
// by kind, then +15% for every gate step (North Lv 1 = 0 ... West Lv 4 = 15, then Infiniwild's Depths go on: 15 + 4 a Depth)
export const FOE_ARMOR = { '': 0, light: 3, tank: 20, elite: 10, boss: 25 };
export const FOE_ARMOR_GROW = 0.15;
export const foeArmor = (kind, step) => (FOE_ARMOR[kind] || 0) * (1 + FOE_ARMOR_GROW * Math.max(0, step || 0));
