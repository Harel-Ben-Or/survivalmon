// The gates out of town: North, South, East and West, each at levels 1 to 4. The first time round they open
// one after another: win a full run (defeat the Night Lord) through North Lv 1 and South Lv 1 opens, then
// East Lv 1, then West Lv 1. Once the West Gate Lv 1 is won (1.20, the player's call), every gate has its own
// levels: win a gate's newest level and that gate's next level opens, so you pick any gate and any level
// you've opened (Meta.gateOpen). Past each one the Blight is thicker (monsters have more health and hit
// harder) and it pays a little more.
// A gate's tier says how hard it is: North Lv 1 is 0, South Lv 1 is 1, ... West Lv 1 is 3, North Lv 2 is 4,
// ... West Lv 4 is 15.
import { epicChance, legendChance, bossLegendChance } from './gear.js';
import { lateMult } from './economy.js';

export const GATE_SIDES = ['north', 'south', 'east', 'west'];
export const GATE_MAX = 15;
export const GATE_LEVELS = 4; // every gate has levels 1 to 4
const SIDE_NAME = { north: 'North', south: 'South', east: 'East', west: 'West' };
export const GATE_COLOR = { north: '#7fd07a', south: '#ff7a5a', east: '#6ab0ff', west: '#c08aff' };
export const gateSide = (tier) => GATE_SIDES[tier % 4];
export const gateLevel = (tier) => Math.floor(tier / 4) + 1;
export const gateName = (tier) => `${SIDE_NAME[gateSide(tier)]} Gate Lv ${gateLevel(tier)}`;
export const gateColor = (tier) => GATE_COLOR[gateSide(tier)];
export const tierOf = (side, lv) => GATE_SIDES.indexOf(side) + 4 * (lv - 1);

// How much tougher the Blight is past a gate: health and damage grow fast over the first gates and
// more slowly later on (players' power grows that way too). Tuned with simulated runs (see README).
// West Lv 1 (tier 3): about 16x health and 3.4x damage; West Lv 4 (tier 15): about 614x and 16x.
export const GATE_HP = (t) => Math.pow(1 + 0.5 * t, 3) * lateMult(t).hp; // (1.25: the Lv 3-4 gates' extra, economy.js)
export const GATE_DMG = (t) => Math.pow(1 + 0.6 * t, 1.2) * lateMult(t).dmg;

// Coins and materials grow with every gate (the player's call, 1.08): each gate pays GATE_COINS times the
// coins of the gate before it (monsters, chests and anything else found) and GATE_MATS times the materials
// (gathering spots, chests, bosses). So the North Gate pays what it always did (about 8,000 to 10,000 a
// full run), the South Gate 1.6x, the East Gate 2.56x, the West Gate 4.1x, and on.
// Spirit (what your survivalmons' kills and your catches earn) grows GATE_SPIRIT times a gate: Shrine
// upgrades cost 1.35x a level, so 1.5 keeps Spirit in step with them the way coins are with the Training Hall.
// An evolution stone is always a single stone, at any gate: only the chance of one grows.
// Survivalmon EXP (kills, catches, berries) grows GATE_PETXP times a gate up to PETXP_MAX (from 1.12; it was
// 1 + 0.25 a gate): a new survivalmon catches up at the harder gates, and the far gates don't make levels free.
export const GATE_COINS = 1.6, GATE_MATS = 1.3, GATE_SPIRIT = 1.5, GATE_PETXP = 1.4, PETXP_MAX = 7;

// What a tier does to a run. Monsters: hp and dmg. Coins, materials and Spirit: see above. The other rewards
// grow gently (EXP for the hero's gems and the survivalmons' kills, the chance of an evolution stone)
// and wild survivalmons are more grown. haze: how thick the Blight's purple haze hangs over the land.
export function tierMult(tier) {
  return {
    hp: GATE_HP(tier), dmg: GATE_DMG(tier),
    coins: Math.pow(GATE_COINS, tier), xp: 1 + 0.25 * tier, petXp: Math.min(PETXP_MAX, Math.pow(GATE_PETXP, tier)), spirit: Math.pow(GATE_SPIRIT, tier),
    stone: 1 + 0.25 * tier, mats: Math.pow(GATE_MATS, tier), wildLv: 4 * tier,
    haze: tier ? Math.min(0.6, 0.3 + 0.03 * (tier - 1)) : 0,
  };
}
// One line for the gate picker
export function gateBlurb(tier) {
  if (!tier) return 'Where the Blight first fell. Monsters and rewards as you know them.';
  const m = tierMult(tier), x = (v) => `×${v >= 10 ? Math.round(v).toLocaleString() : +v.toFixed(1)}`;
  const ep = Math.round(epicChance(tier) * 100), lg = Math.round(legendChance(tier) * 100);
  const gear = ` Gear: ${ep}% of drops are Epic${lg >= 100 ? `, and the Night Lord always leaves a Legendary piece (the other bosses: ${Math.round(bossLegendChance(tier) * 100)}%)` : lg ? `, and the Night Lord leaves a Legendary piece ${lg}% of the time` : ''}.`;
  return `The Blight is thicker: monsters have ${x(m.hp)} health and hit ${x(m.dmg)} harder. Rewards: ${x(m.coins)} coins, ${x(m.mats)} materials, ${x(m.spirit)} Spirit, ${x(m.xp)} EXP, ${x(m.petXp)} survivalmon EXP, wild survivalmons ${m.wildLv} levels higher.${gear}`;
}
