// Town buildings: what unlocks them, what each level adds and what the next level costs.
// Levels go 1–5. bonus arrays are indexed by level - 1. An upgrade takes time to build (BUILD_MINS);
// the building keeps working at its old level until it's done, and Skyfall Shards can finish it at once.
import { GRADES, MERCHANT_STOCK } from './shop.js';

export const BUILDINGS = {
  gate: { name: 'Gatehouse', bonus: { team: [0, 1, 1, 2, 2] },
    levelText: (L) => `Team of ${3 + [0, 1, 1, 2, 2][L - 1]}` },
  training: { name: 'Training Hall', bonus: { cap: [10, 15, 20, 25, 30] },
    levelText: (L) => (L >= 5 ? 'Max HP, Attack, Regen and Armor have no top level' : `Upgrades go up to level ${[10, 15, 20, 25, 30][L - 1]}`) }, // (1.25: no top at Lv 5, Meta.maxLevel)
  ranch: { name: 'Ranch', bonus: { spots: [0, 1, 2, 3, 4], rate: [0, 0.25, 0.5, 0.75, 1] },
    levelText: (L) => `${2 + [0, 1, 2, 3, 4][L - 1]} training spots${L > 1 ? `, training ${Math.round([0, 25, 50, 75, 100][L - 1])}% faster` : ''}` },
  hatchery: { name: 'Hatchery', bonus: { speed: [0, 0.15, 0.3, 0.45, 0.6], nests: [3, 4, 4, 5, 6] }, // (1.31) nests for bred eggs
    levelText: (L) => `${[3, 4, 4, 5, 6][L - 1]} nests for bred eggs${L > 1 ? `, which hatch ${[0, 15, 30, 45, 60][L - 1]}% faster` : ''}` },
  clinic: { name: 'Clinic', bonus: { discount: [0, 0.2, 0.35, 0.5, 0.6], rest: [0, 0.1, 0.2, 0.3, 0.4] },
    levelText: (L) => `${L > 1 ? `Healing ${Math.round([0, 20, 35, 50, 60][L - 1])}% cheaper; resting` : 'Resting'} heals ${50 + [0, 10, 20, 30, 40][L - 1]}% per run` },
  merchant: { name: 'Merchant', bonus: { stock: MERCHANT_STOCK },
    levelText: (L) => `Sells grade ${GRADES[L - 1]} goods, ${MERCHANT_STOCK[L - 1]} kinds` },
  workshop: { name: 'Workshop', bonus: { cap: [10, 20, 30, 40, 100], // (1.25) Lv 5: gear to Lv 100 (was 50)
    tools: [2, 4, 6, 8, 20] }, // (1.25) Lv 5: the gathering tools to Lv 20 (was 10)
    levelText: (L) => `Gear pieces go up to level ${[10, 20, 30, 40, 100][L - 1]}; tools up to level ${[2, 4, 6, 8, 20][L - 1]}` },
  shrine: { name: 'Spirit Shrine', bonus: { cap: [5, 10, 15, 20, 25], research: [1, 2, 3, 4, 5] },
    levelText: (L) => `${L >= 5 ? 'Shrine upgrades go up to level 25, Team Attack, Team HP and Team Armor with no top' : `Shrine upgrades go up to level ${[5, 10, 15, 20, 25][L - 1]}`}; ${[1, 2, 3, 4, 5][L - 1]} tier research levels` }, // (1.25: Shrine.maxLevel)
};

// Cost of going from level L to L + 1 (coins + materials).
export function buildingCost(id, L) {
  if (L >= 5) return null;
  const k = L;
  return { coins: 150 * k * k, wood: 15 * k, stone: 12 * k, clay: k >= 2 ? 8 * (k - 1) : 0, iron: k >= 3 ? 5 * (k - 2) : 0 };
}
// Minutes to build level L + 1 (from level 1: 15 min, then 45 min, 2 h and 4 h)
export const BUILD_MINS = [15, 45, 120, 240];
export const buildMins = (L) => BUILD_MINS[L - 1] || 0;
export const fmtMins = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);

// When a closed building opens (the Gatehouse, Training Hall, Ranch and Hatchery are open from the start).
export const UNLOCK_TEXT = {
  clinic: 'Opens when a survivalmon first gets hurt',
  survilection: 'Opens after your first wild catch',
  merchant: 'Opens when your first egg hatches',
  shrine: 'Opens when you own 3 survivalmons',
  workshop: 'Opens when you find your first gear',
  hall: 'Opens after your first run',
  portal: 'sealed since the star fell. It opens when you win every gate at Lv 4',
  watchtower: 'Opens when you have 5 different basic mons',
  vault: 'Opens with your first artifact, or when you leave a chest for later',
};

// The Merchant's goods are in content/shop.js.
// col: the colour of its mines' glow, badge and map marks in runs (1.42)
export const MATERIALS = { wood: { name: 'Wood', icon: 'mat_wood', col: '#ffb03a' }, stone: { name: 'Stone', icon: 'mat_stone', col: '#f2f0e6' }, clay: { name: 'Clay', icon: 'mat_clay', col: '#ff6a3d' }, iron: { name: 'Iron', icon: 'mat_iron', col: '#5cb8ff' } };
