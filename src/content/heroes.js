// Playable heroes and level-up stat cards.
export const HEROES = [
  // You: the main character (id 'rowan' for old saves), a ranger trainee from Brightnest, boy or girl.
  // Your own perk is still to be decided, so for now you have none.
  {
    id: 'rowan', name: 'You', title: 'Ranger trainee', weapon: 'bow', color: '#5aa84a',
    desc: 'A ranger trainee from Brightnest, with a hunter bow.',
    perks: [],
    mods: {},
  },
  // Your four friends, found past the gates
  {
    id: 'rowanf', name: 'Rowan', title: 'Ranger trainee', weapon: 'boomerang', color: '#d8473b',
    desc: 'Quick on his feet. His boomerang always comes back.',
    perks: ['Fast and lucky: 110 move speed, 9% crit chance'],
    mods: {}, // (1.34) his own numbers are in systems/power.js HERO_SHEET now
  },
  {
    id: 'bram', name: 'Bram', title: 'Ranger trainee', weapon: 'pitchfork', color: '#4c7fbf',
    desc: 'Sturdy as an oak. His spear hits like a hay cart.',
    perks: ['Sturdy: 195 Max HP, 12 Armor, 95 move speed'],
    mods: {}, // (1.34) his own numbers are in systems/power.js HERO_SHEET now
  },
  {
    id: 'lyra', name: 'Lyra', title: 'Ranger trainee', weapon: 'emberwand', color: '#6c4bc4',
    desc: 'Studied three spells. Mastered one: her magic wand.',
    perks: ['Quick casting: 111 Attack speed', '+10% area'],
    mods: { area: 0.10 }, // (1.34) her other numbers are in systems/power.js HERO_SHEET now
  },
  {
    id: 'pip', name: 'Pip', title: 'Ranger trainee', weapon: 'sling', color: '#2fa39a',
    desc: 'Born to befriend survivalmons. Looks after the whole team.',
    perks: ['+35% team damage', '+50% survivalmon EXP', '+10% luck'],
    mods: { petPower: 0.35, petXp: 0.5, luck: 0.1 }, // pet power 35% (from 50%): at the South Gate Pip lasted 70% longer than the other friends
  },
];

// Level-up cards, each named after the stat it raises (the card's words come from cardText in
// ui/card_preview.js). `v` is the rolled value (scaled by rarity). Every level-up is the hero's since
// the Nov 18 update (the team has its own berry bar), so the hero's seven cards were trimmed by about
// a quarter to keep the hero's growth near what it was.
export const UPGRADES = [
  // (1.34) the new stats: Max HP, Attack and Armor cards multiply (each +8%, +8%, +6%); Attack speed 4 points,
  // Crit chance 3 points, Crit damage 10 points. Caps count this run's cards only.
  { id: 'vitality', name: 'Max HP', icon: 'up_hp', base: 0.08, fmt: (v) => `+${pct(v)} Max HP`, key: 'hpPct', w: 10 },
  { id: 'power', name: 'Attack', icon: 'up_damage', base: 0.08, fmt: (v) => `+${pct(v)} Attack`, key: 'might', w: 12 },
  { id: 'swift', name: 'Move speed', icon: 'up_speed', base: 0.06, fmt: (v) => `+${pct(v)} move speed`, key: 'speed', w: 8, cap: 0.7 },
  { id: 'haste', name: 'Attack speed', icon: 'up_haste', base: 0.04, fmt: (v) => `+${Math.round(v * 100)} Attack speed`, key: 'haste', w: 9, cap: 0.6 },
  { id: 'reach', name: 'Area', icon: 'up_area', base: 0.08, fmt: (v) => `+${pct(v)} area`, key: 'area', w: 8 },
  { id: 'multi', name: 'Extra projectiles', icon: 'up_multi', base: 1, fmt: (v) => `+${v} extra projectile`, key: 'amount', round: true, w: 2, cap: 2, noRarity: true },
  { id: 'precision', name: 'Crit chance', icon: 'up_crit', base: 0.03, fmt: (v) => `+${pct(v)} Crit chance`, key: 'crit', w: 7, cap: 0.6 },
  { id: 'ferocity', name: 'Crit damage', icon: 'up_critdmg', base: 0.10, fmt: (v) => `+${pct(v)} Crit damage`, key: 'critMult', w: 6 },
  { id: 'regen', name: 'Regen', icon: 'up_regen', base: 0.2, fmt: (v) => `+${+v.toFixed(2)} HP/sec`, key: 'regen', w: 7 },
  { id: 'armor', name: 'Armor', icon: 'up_armor', base: 0.06, fmt: (v) => `+${pct(v)} Armor`, key: 'armorPct', w: 7 },
  { id: 'magnet', name: 'Pickup range', icon: 'up_magnet', base: 0.25, fmt: (v) => `+${pct(v)} pickup range`, key: 'magnet', w: 6 },
  { id: 'luck', name: 'Luck', icon: 'up_luck', base: 0.10, fmt: (v) => `+${pct(v)} luck`, key: 'luck', w: 5 },
  { id: 'wisdom', name: 'EXP gain', icon: 'up_exp', base: 0.08, fmt: (v) => `+${pct(v)} EXP gain`, key: 'growth', w: 6 },
  { id: 'velocity', name: 'Projectile speed', icon: 'bow', base: 0.15, fmt: (v) => `+${pct(v)} projectile speed`, key: 'projSpeed', w: 4 },
  { id: 'endurance', name: 'Effect duration', icon: 'hourglass', base: 0.12, fmt: (v) => `+${pct(v)} effect duration`, key: 'duration', w: 4 },
  { id: 'bond', name: 'Team damage', icon: 'collar', base: 0.15, fmt: (v) => `+${pct(v)} team damage`, key: 'petPower', w: 6, needsPet: true },
];

export const RARITIES = [
  { id: 'common', name: 'Common', mult: 1, color: '#e8e8e8', w: 70 },
  { id: 'rare', name: 'Rare', mult: 1.4, color: '#5ab0f0', w: 23 },
  { id: 'epic', name: 'Epic', mult: 1.8, color: '#c88aff', w: 7 },
];

function pct(v) { return `${Math.round(v * 100)}%`; }
