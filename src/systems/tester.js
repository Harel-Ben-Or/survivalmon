// The test player: a new profile with everything in it, for trying the game out. Only on the private
// test link and the dev page (never on the live site, where the button isn't shown). "Who's playing?"
// has a "Make a test player" button: it adds a profile called Tester, switches to it (the page reloads)
// and, as the game opens, fills its save: the story done, every gate level open, all heroes, every
// building at Lv 5, every survivalmon (basic mons and breeds) at Lv 50, every gear piece of every hero
// (Lv 10, the first set worn), stones, goods, cards, and coins, Skyfall Shards, Spirit and materials by
// the thousand. A test player's save never goes to the Hall of Fame ranking (Meta.data.tester).
import { Profiles } from './profiles.js';
import { Meta, MAT_KEYS } from './meta.js';
import { Box } from './collection.js';
import { MEDAL_IDS } from './achievements.js';
import { SPECIES, BASE_IDS, STONES } from '../content/species.js';
import { HEROES } from '../content/heroes.js';
import { HERO_SETS, SLOTS } from '../content/gear.js';
import { BUILDINGS } from '../content/buildings.js';
import { GATE_SIDES, GATE_LEVELS } from '../content/gates.js';
import { ITEMS } from '../content/shop.js';
import { FOE_IDS, RARE_FOES } from '../content/bestiary.js';
import { LEGENDS, LEGEND_BASE } from '../content/legendary.js';
import { CARD_MONS } from '../content/cards.js';
import { ALL_CARDS } from './cardpacks.js';
import { ARTS } from '../content/chests.js';
import { Chests } from './chests.js';

const FLAG = 'survivelmon.makeTester'; // the id of a test player whose save is still to be filled
export const TESTER_ON = !/\.github\.io$/i.test(location.hostname);
// the run team: level 3 breeds
const TEAM = ['cerberix', 'stormphoenix', 'emberlord', 'coronaram', 'skyrend'];

export const Tester = {
  // Adds the test player and switches to it; its save is filled as the game opens again
  make() {
    if (!TESTER_ON) return;
    const p = Profiles.add('Tester');
    try { localStorage.setItem(FLAG, String(p.id)); } catch { /* no storage */ }
    Profiles.use(p.id);
    location.reload();
  },
  // As the game opens, once the save is read: fills the test player's save if it was just made
  fillIfAsked() {
    let id = 0;
    try { id = +localStorage.getItem(FLAG) || 0; } catch { /* no storage */ }
    if (!TESTER_ON || !id || id !== Profiles.data.active) return false;
    try { localStorage.removeItem(FLAG); } catch { /* no storage */ }
    this.fill();
    return true;
  },
  fill() {
    const D = Meta.data, now = Date.now();
    Object.assign(D, { tester: true, gender: 'boy', named: true, name: 'Tester', sawOpening: true, metWren: true, sawEnding: false, // (1.24) the ending plays once: Wren shows you the Starfall Tower tour: [], newPlaces: [], intro: 4, introAt: 0,
      runs: 25, coins: 10_000_000, shards: 100_000, spirit: 100_000, gateTier: 0, gateNew: 0 });
    for (const k of MAT_KEYS) D.mats[k] = 99_999;
    // (1.23) every gate won at Lv 4, so Infiniwild is open; Starseeds to try Break the limit
    D.gateWon = Object.fromEntries(GATE_SIDES.map((s) => [s, GATE_LEVELS]));
    D.gates = GATE_SIDES.length * GATE_LEVELS;
    D.allGates = true; D.starseeds = 300;
    for (const id of ['clinic', 'hall', 'merchant', 'shrine', 'survilection', 'vault', 'watchtower', 'workshop']) D.unlocked[id] = true; // (the portal opens in the ending)
    for (const id of Object.keys(BUILDINGS)) D.buildings[id] = 5;
    for (const h of HEROES) D.heroes[h.id] = true;
    // the Training Hall half way (runs of about 2 minutes)
    D.training = { maxHp: 15, might: 15, speed: 5, haste: 5, magnet: 5, armor: 5, coins: 10, wild: 5 };
    D.guide = { on: false, seen: {} };
    D.seenVersion = globalThis.SURVIVALMON_VERSION;
    // every gear piece of every hero at Lv 10, the first set worn
    for (const h of Object.keys(HERO_SETS)) {
      const sets = HERO_SETS[h];
      D.gear[h] = Object.fromEntries(SLOTS.map((s) => [s, { own: Object.fromEntries(sets.map((x) => [x, true])), on: sets[0], lv: Object.fromEntries(sets.map((x) => [x, 10])) }]));
    }
    D.gearV = 2;
    // (1.72) every artifact, at levels 1 to 5, three of them equipped; and ten chests waiting in the Vault
    D.art = { own: Object.fromEntries(ARTS.map((a, i) => [a.id, 1 + (i % 5)])), on: ['tooth', 'moon', 'star'] };
    Chests.keep([[0, null], [0, 'grass'], [1, 'fairy'], [1, 'water'], [2, 'rock'], [2, 'fire'], [2, null], [3, 'storm'], [3, 'shore'], [4, null]].map(([t, land]) => ({ t, land, from: 'lord' })), { g: 8, c: 40, m: 4, h: 'rowan' });
    for (const it of ITEMS) Meta.addItem(it.id, 1, 5, false);

    // every survivalmon at Lv 50 (one save at the end, not one for each)
    const save = Box.save;
    Box.save = () => {};
    try {
      for (const sp of Object.keys(SPECIES)) Box.add(sp, { level: 50, joinTeam: false });
      const team = TEAM.filter((sp) => SPECIES[sp]).map((sp) => Box.data.mons.find((m) => m.species === sp)?.id).filter(Boolean);
      Box.data.team = team.slice(0, Box.teamSize());
      for (const id of Box.data.team) { const m = Box.get(id); if (m) m.level = 70; } // the team at Lv 70: ready to break the limit
      if (LEGENDS.live) for (const sp of LEGEND_BASE) { const m = Box.data.mons.find((x) => x.species === sp); if (m) m.level = 70; Box.data.coins[sp] = 500; } // (1.65) the Legendaries ready to breed
      Box.data.firstHatch = true;
      for (const id of BASE_IDS) Box.data.coins[id] = 5000; // for star levels
      for (const id of Object.keys(STONES)) Box.data.bag[id] = 20;
      // the Survilection's monsters, all met and beaten
      for (const f of [...FOE_IDS, ...RARE_FOES]) Object.assign(Box.foeRec(f), { seen: 50, kills: 40, first: now - 86400000, gate: 11, gateKill: 11 });
      // medal cards all won; Collection cards: three in four, with copies for every frame
      CARD_MONS.forEach((sp, i) => { const r = Box.dexRec(sp); MEDAL_IDS.forEach((k, j) => { r.medals[k] ||= now - (i * 6 + j) * 60000; }); });
      Box.data.cardsSeen = Object.fromEntries(CARD_MONS.flatMap((sp) => MEDAL_IDS.map((k) => [`${sp}_${k}`, 1])));
      Box.data.packCards = {};
      ALL_CARDS.forEach((c, i) => { if (i % 4 !== 3) Box.data.packCards[c.id] = { n: [1, 3, 8, 20, 50][i % 5], at: now - i * 1000, seen: true }; }); // (1.44) every series
      Box.data.framesV2 = 1; // (1.30) already on the new frame numbers
      Box.data.packsOpened = 30;
      Box.data.packsHeld = { basic: 20, premium: 5, great: 6, royal: 3, wild: 20, wildg: 6, wildr: 3, wildp: 5, treas: 20, treasg: 6, treasr: 3, treasp: 5 }; // (1.42) packs waiting in the Bag (1.44: Wild ones too; 1.74: and Treasure ones)
      for (const c of ALL_CARDS.slice(0, 100)) if (c.tier === 'L') Box.data.packCards[c.id] = { n: 50, at: now, seen: true }; // (1.89) Hearthvale's Legendary cards at Rainbow: stamps can buy Mythic gear
      Box.data.stamps = { C: 46, U: 23, R: 12, E: 6, L: 62 }; // (1.23) to try Use stamps and trading up
    } finally { Box.save = save; }
    Box.save();
    Meta.save();
  },
};
