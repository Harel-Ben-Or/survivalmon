// (1.34) Mon weapons (the Dec 11 design, mockups/skill_tree "Mon weapons"): a hero with a skill tree gets their main
// weapon from the tree, and every basic mon on the team teaches one extra weapon. Only the team's weapons show up on
// the level-up cards; up to MW_SLOTS of them a run, each from Lv 1 to Lv 10 (its Max). No combining.
// Weapon points decide how strong each one is: every survivalmon on the team gives points to its parents' weapons (a
// basic mon 1, a level 1 breed 1 per parent, a level 2 breed 1.5, a level 3 breed 2; a breed of two of the same basic
// mon gives both to one weapon), and each star adds 20% of that mon's points. The mon's level never counts.
// Damage: MW_PER (18%) of the hero's Attack a second for each point at Lv 1, +40% a level (x4.6 at Lv 10), with the
// hero's crits, on ONE foe. Each weapon spreads that over its own hits (rate: hits a second on one foe), so "+1 leaf"
// or "+3 damage" levels all add the same 40%: what changes is how the weapon plays, and how many foes it reaches
// (more strikes, stars and orbs go to other foes: a crowd takes more).
import { SPECIES } from '../content/species.js';
import { Box } from './collection.js';
import { rand, TAU, dist2 } from '../core/util.js';
import { Audio } from '../core/audio.js';
import { biggestGroup, tryFreeze } from '../content/wcore.js';
import { VFX, vfxHitTime, WS, artURL } from '../gfx/art.js';
import { SKILL_ART, SKILL_COLS, SKILL_CELL } from '../content/skill_art.js';
import { armorBlock } from './power.js';

// (1.34) each weapon's own pictures, drawn with PixelLab's effects tool (assets/sprites/vfx/new/mw_*.png); until a
// picture is there the weapon draws its old plain shapes
const has = (id) => !!VFX[id];
const LEN = { mw_breath: 75 }; // how far the fire really goes, in game px
const reach = (id) => { const v = VFX[id]; return v ? LEN[id] || Math.max(1, (v.w - v.ax) / WS) : 1; }; // game px from the origin to the far edge
const RAD = { mw_frost: 52, mw_halo: 44, mw_star: 28 }; // where the picture's ring is, in game px, when its crystals or rays reach further out
const across = (id) => { const v = VFX[id]; return v ? RAD[id] || Math.max(1, v.w / WS / 2) : 1; }; // half its width in game px

export const MW_SLOTS = 4, MW_MAX = 10, MW_PER = 0.18, MW_GROW = 0.4, MW_STAR = 0.2;
const STAGE_PTS = { 1: 1, 2: 1, 3: 1.5, 4: 2 };
const at = (L, list) => list.reduce((v, [lv, x]) => (L >= lv ? x : v), list[0][1]); // a number that changes at some levels
const cnt = (L, base, lvls) => base + lvls.filter((x) => L >= x).length; // +1 at each of these levels

// ------------------------------------------------------------ the weapons: text, look, numbers by level
// p(L): the numbers at level L; rate(p): hits a second on one foe (the damage is spread over them)
export const MW = {
  leafkit: { n: 'Leaf Whirl', c: '#6cc24e', kind: 'Circles you', d: '2 leaves circle you, hitting every foe they touch.',
    up: ['+1 leaf', 'Hits harder', 'Circle 20% wider', '+1 leaf', 'Spins 25% faster', 'Hits harder', '+1 leaf', 'Leaves knock foes back', 'Max: 6 leaves, and every hit heals you 1 HP (up to 3 a second)'],
    p: (L) => ({ n: L >= 10 ? 6 : cnt(L, 2, [2, 5, 8]), R: 34 * (L >= 4 ? 1.2 : 1), w: 3 * (L >= 6 ? 1.25 : 1), knock: L >= 9 ? 70 : 0, heal: L >= 10 }),
    rate: (p) => (p.n * p.w) / TAU },
  pebblet: { n: 'Stone Shield', c: '#a89a88', kind: 'Shield', d: 'Every 12 s a stone shield forms around you and blocks the next hit.',
    up: ['Every 11 s', 'When it breaks, stones fly at 4 foes', 'Every 10 s', 'Blocks 2 hits', 'Stones hit harder', 'Every 9 s', '6 stones', 'Every 8 s', 'Max: blocks 3 hits, and while it\'s up, foes that touch you are thrown back'],
    p: (L) => ({ cd: at(L, [[1, 12], [2, 11], [4, 10], [7, 9], [9, 8]]), charges: L >= 10 ? 3 : L >= 5 ? 2 : 1, stones: L >= 8 ? 6 : L >= 3 ? 4 : 0, push: L >= 10 }),
    rate: (p) => 1 / p.cd },
  emberpup: { n: 'Fire Trail', c: '#f08a3c', kind: 'Trail', d: 'You leave fire on the ground as you walk, for 1.5 s.',
    up: ['Burns hotter', 'Fire stays 2 s', 'Trail 30% wider', 'Foes keep burning 2 s after they step off', 'Burns hotter', 'Fire stays 2.5 s', 'Trail 30% wider', 'Burns hotter', 'Max: when you stand still, a ring of fire burns around you'],
    p: (L) => ({ dur: at(L, [[1, 1.5], [3, 2], [7, 2.5]]), r: 10 * (L >= 4 ? 1.3 : 1) * (L >= 8 ? 1.3 : 1), after: L >= 5, ring: L >= 10 }),
    rate: () => 1 },
  voltowl: { n: 'Thunder Strike', c: '#e8c030', kind: 'Lightning', d: 'Every 3 s lightning strikes a foe near you.',
    up: ['+1 strike', 'Hits harder', 'Every 2.6 s', 'Each strike also zaps 1 foe next to it', '+1 strike', 'Hits harder', 'Every 2.2 s', '+1 strike', 'Max: 4 strikes, and each one stuns for 0.3 s'],
    p: (L) => ({ n: cnt(L, 1, [2, 6, 9]), cd: at(L, [[1, 3], [4, 2.6], [8, 2.2]]), zap: L >= 5, stun: L >= 10 ? 0.3 : 0 }),
    rate: (p) => 1 / p.cd },
  puddlit: { n: 'Bubbles', c: '#4aa3df', kind: 'Drifting shots', d: 'Every 2 s a bubble drifts at a foe and pops, slowing foes around it 30% for 2 s.',
    up: ['+1 bubble', 'Pops 25% bigger', 'Hits harder', 'Goes through 1 foe before it pops', '+1 bubble', 'Every 1.6 s', 'Slows 45%', 'Hits harder', 'Max: 4 bubbles, and each pop leaves a puddle that keeps foes slow'],
    p: (L) => ({ n: L >= 10 ? 4 : cnt(L, 1, [2, 6]), cd: L >= 7 ? 1.6 : 2, R: 20 * (L >= 3 ? 1.25 : 1), pierce: L >= 5 ? 1 : 0, slow: L >= 8 ? 0.45 : 0.3, puddle: L >= 10 }),
    rate: (p) => 1.3 / p.cd },
  glimmoth: { n: 'Glitter Cloud', c: '#f5a0d8', kind: 'Aura', d: 'A glitter cloud around you hurts every foe inside it twice a second.',
    up: ['Cloud 10% bigger', 'Hits harder', 'Foes inside are slowed 10%', 'Cloud 15% bigger', 'Hits harder', 'Hurts every 0.4 s', 'Cloud 15% bigger', 'Hits harder', 'Max: foes inside are slowed 25% and take 20% more damage from everything'],
    p: (L) => ({ R: 40 * (L >= 2 ? 1.1 : 1) * (L >= 5 ? 1.15 : 1) * (L >= 8 ? 1.15 : 1), tick: L >= 7 ? 0.4 : 0.5, slow: L >= 10 ? 0.25 : L >= 4 ? 0.1 : 0, vuln: L >= 10 }),
    rate: (p) => 1 / p.tick },
  duskit: { n: 'Shadow Claw', c: '#8a6ad0', kind: 'Slash', d: 'Every 1.5 s a claw slashes in front of you.',
    up: ['Slashes behind you too', 'Hits harder', 'Claws 20% bigger', 'Every 1.3 s', 'Hits harder', '+15% crit chance for the claws', 'Claws 20% bigger', 'Hits harder', 'Max: a third slash all around you, and every slash hits again 0.5 s later'],
    p: (L) => ({ cd: L >= 5 ? 1.3 : 1.5, back: L >= 2, R: 44 * (L >= 4 ? 1.2 : 1) * (L >= 8 ? 1.2 : 1), crit: L >= 7 ? 0.15 : 0, max: L >= 10 }),
    rate: (p) => (p.max ? 4 : 1) / p.cd },
  snowpip: { n: 'Frost Nova', c: '#8fe0f0', kind: 'Burst around you', d: 'Every 5 s ice bursts out around you, slowing foes 40% for 2 s.',
    up: ['Hits harder', 'Every 4.5 s', 'Burst 20% bigger', '10% of foes hit freeze for 1 s', 'Hits harder', 'Every 4 s', '25% freeze', 'Burst 20% bigger', 'Max: every 3 s, and frozen foes take double damage'],
    p: (L) => ({ cd: at(L, [[1, 5], [3, 4.5], [7, 4], [10, 3]]), R: 60 * (L >= 4 ? 1.2 : 1) * (L >= 9 ? 1.2 : 1), freeze: L >= 8 ? 0.25 : L >= 5 ? 0.1 : 0, shatter: L >= 10 }),
    rate: (p) => 1 / p.cd },
  venewt: { n: 'Poison Puddle', c: '#a6c83a', kind: 'Ground zone', d: 'Every 4 s you throw goo at a group: a poison puddle for 3 s.',
    up: ['+1 puddle', 'Puddles 20% bigger', 'Hits harder', 'Puddles last 4 s', '+1 puddle', 'Every 3.5 s', 'Hits harder', 'Puddles 20% bigger', 'Max: 4 puddles, and a foe that falls in one leaves a new puddle'],
    p: (L) => ({ n: L >= 10 ? 4 : cnt(L, 1, [2, 6]), cd: L >= 7 ? 3.5 : 4, R: 26 * (L >= 3 ? 1.2 : 1) * (L >= 9 ? 1.2 : 1), dur: L >= 5 ? 4 : 3, spread: L >= 10 }),
    rate: (p) => 2 * Math.min(2, p.dur / p.cd) },
  ferrit: { n: 'Saw Blades', c: '#9aa8bc', kind: 'Bouncing blades', d: 'A saw blade flies out and bounces off the edges of the screen for 4 s.',
    up: ['+1 blade', 'Hits harder', 'Blades last 5 s', 'Blades 25% faster', '+1 blade', 'Hits harder', 'Blades 25% bigger', 'Blades last 6 s', 'Max: 4 blades, and they do +50% to elites and bosses'],
    p: (L) => ({ n: L >= 10 ? 4 : cnt(L, 1, [2, 6]), life: at(L, [[1, 4], [4, 5], [9, 6]]), sp: 150 * (L >= 5 ? 1.25 : 1), r: 7 * (L >= 8 ? 1.25 : 1), big: L >= 10 }),
    rate: (p) => p.n * 0.7 },
  lumilamb: { n: 'Healing Halo', c: '#f2d25c', kind: 'Support', d: 'Every 8 s a pulse of light heals you and your team and hurts foes close to you.',
    up: ['Heals more', 'Every 7 s', 'Hits harder', 'The light gives you +10% Attack for 3 s', 'Heals more', 'Pulse 25% bigger', 'Every 6 s', 'Heals more', 'Max: the pulse also wakes one fainted survivalmon with half its HP (once every 60 s)'],
    p: (L) => ({ cd: at(L, [[1, 8], [3, 7], [8, 6]]), heal: 0.03 + 0.01 * [2, 6, 9].filter((x) => L >= x).length, R: 50 * (L >= 7 ? 1.25 : 1), atk: L >= 5, wake: L >= 10 }),
    rate: (p) => 1 / p.cd },
  drakling: { n: 'Dragon Breath', c: '#d0454c', kind: 'Cone', d: 'Every 3 s you breathe fire the way you\'re walking, burning foes in a cone.',
    up: ['Hits harder', 'Cone 20% longer', 'Every 2.7 s', 'Foes keep burning 3 s', 'Hits harder', 'Cone 20% wider', 'Every 2.4 s', 'Hits harder', 'Max: the breath lasts 1 s and sweeps from side to side'],
    p: (L) => ({ cd: at(L, [[1, 3], [4, 2.7], [8, 2.4]]), len: 70 * (L >= 3 ? 1.2 : 1), arc: 0.9 * (L >= 7 ? 1.2 : 1), burn: L >= 5, sweep: L >= 10 }),
    rate: (p) => 1 / p.cd },
  psylotl: { n: 'Mind Orbs', c: '#d870d8', kind: 'Seeking shots', d: 'Every 2 s an orb seeks the nearest foe and dazes it for 0.3 s.',
    up: ['+1 orb', 'Hits harder', 'Daze 0.5 s', '+1 orb', 'Every 1.7 s', 'Hits harder', 'Orbs go through 1 foe', '+1 orb', 'Max: 4 orbs, and dazed foes take +25% damage'],
    p: (L) => ({ n: cnt(L, 1, [2, 5, 9]), cd: L >= 6 ? 1.7 : 2, daze: L >= 4 ? 0.5 : 0.3, pierce: L >= 8 ? 1 : 0, vuln: L >= 10 }),
    rate: (p) => 1 / p.cd },
  cometail: { n: 'Starfall', c: '#6f7fe8', kind: 'Falling stars', d: 'Every 4 s a star falls among the foes and bursts in a small circle.',
    up: ['+1 star', 'Hits harder', 'Bigger circle', 'Stars leave stardust that slows foes for 2 s', '+1 star', 'Every 3.5 s', 'Hits harder', '+1 star', 'Max: every 20 s a giant comet lands on the biggest group'],
    p: (L) => ({ n: cnt(L, 1, [2, 6, 9]), cd: L >= 7 ? 3.5 : 4, R: L >= 4 ? 32 : 24, dust: L >= 5, comet: L >= 10 }),
    rate: (p) => 1 / p.cd },
  // (1.65) the second wave
  conchling: { n: 'Sand Twister', c: '#d8aa66', kind: 'Roaming twister', d: 'Every 6 s a sand twister spins out and wanders among foes for 3 s, hurting every foe it touches and slowing them 20%.',
    up: ['Twister 20% bigger', 'Hits harder', 'Twisters last 4 s', '+1 twister', 'Every 5 s', 'Slows 35%', 'Hits harder', 'Twister 20% bigger', 'Max: 3 twisters, and they pull foes in toward their middle'],
    p: (L) => ({ n: L >= 10 ? 3 : cnt(L, 1, [5]), cd: L >= 6 ? 5 : 6, dur: L >= 4 ? 4 : 3, R: 22 * (L >= 2 ? 1.2 : 1) * (L >= 9 ? 1.2 : 1), slow: L >= 7 ? 0.35 : 0.2, pull: L >= 10 }),
    rate: (p) => 2 * Math.min(2, (p.n * p.dur) / p.cd) }, // (Dec 18 test: as strong as the other area weapons)
  lilybug: { n: 'Lily Pads', c: '#5cc0a0', kind: 'Mines', d: 'Every 4 s a lily pad lands between you and the foes and lies there like a mine. When a foe steps on it, it bursts: it hurts every foe around it and throws them back.',
    up: ['Every 3.5 s', 'Burst 20% bigger', 'Hits harder', 'Every 3 s', 'Every 2.5 s', 'Hits harder', 'Burst 20% bigger', 'Every 2 s', 'Max: a pad every 1.5 s, and the burst stuns foes for 1 s'],
    p: (L) => ({ cd: [4, 4, 3.5, 3.5, 3.5, 3, 2.5, 2.5, 2.5, 2, 1.5][L] || 4, R: 34 * (L >= 3 ? 1.2 : 1) * (L >= 8 ? 1.2 : 1), stun: L >= 10 ? 1 : 0, max: 8 }),
    rate: (p) => 0.24 * (4 / p.cd) ** 0.6 }, // (Dec 18: mines, the owner's idea) more pads = more damage, but stunned foes bunch up (test: L1 1.2k, L10 ~ the other area weapons)
  // (Dec 19) the three Legendaries' own weapons (in the game only while the Legendaries are: content/legendary.js)
  stormgryph: { n: 'Gryphon Dive', c: '#4ab8ff', kind: 'Diving spirit', d: 'Every 5 s a gryphon of lightning dives across the screen through the biggest group, hitting every foe in its way.',
    up: ['Hits harder', 'Path 25% wider', 'Every 4.5 s', '+1 gryphon', 'Hits harder', 'Stuns every foe it hits for 0.4 s', 'Every 4 s', '+1 gryphon', 'Max: 4 gryphons, and lightning jumps from every foe they hit to another one'],
    p: (L) => ({ n: L >= 10 ? 4 : cnt(L, 1, [5, 9]), cd: at(L, [[1, 5], [4, 4.5], [8, 4]]), w: 18 * (L >= 3 ? 1.25 : 1), stun: L >= 7 ? 0.4 : 0, zap: L >= 10 }),
    rate: (p) => (0.7 * p.n ** 1.15) / p.cd }, // (Dec 19 test: as strong as the other area weapons, all three)
  astrawhale: { n: 'Star Wave', c: '#34c4b4', kind: 'Rolling wave', d: 'Every 5 s a wave of starry water rolls out the way you\'re walking, hurting foes and carrying them away from you.',
    up: ['Wave 20% wider', 'Hits harder', 'Rolls 25% further', 'Every 4.5 s', 'A second wave rolls out behind you', 'Hits harder', 'Foes it hits are slowed 40% for 2 s', 'Every 4 s', 'Max: waves roll out all four ways'],
    p: (L) => ({ n: L >= 10 ? 4 : L >= 6 ? 2 : 1, cd: at(L, [[1, 5], [5, 4.5], [9, 4]]), W: 64 * (L >= 2 ? 1.2 : 1), far: 110 * (L >= 4 ? 1.25 : 1), slow: L >= 8 ? 0.4 : 0 }),
    rate: (p) => (0.42 * p.n ** 0.55) / p.cd },
  iriswyrm: { n: 'Rainbow Beam', c: '#e07ae0', kind: 'Turning beam', d: 'A rainbow beam turns slowly around you. Every foe it touches is hurt and also burns, slows down or is poisoned.',
    up: ['Hits harder', 'Beam 20% longer', 'Turns 25% faster', '+1 beam, on your other side', 'Hits harder', 'Beam 20% longer', 'Hits harder', 'Turns 25% faster', 'Max: 4 beams, and a foe they touch burns, slows down and is poisoned all at once'],
    p: (L) => ({ n: L >= 10 ? 4 : L >= 5 ? 2 : 1, len: 72 * (L >= 3 ? 1.2 : 1) * (L >= 7 ? 1.2 : 1), w: (TAU / 5) * (L >= 4 ? 1.25 : 1) * (L >= 9 ? 1.25 : 1), all: L >= 10 }),
    rate: (p) => (p.n * p.w) / TAU + 0.4 }, // (close foes stay in the beam longer)
};
export const MW_IDS = Object.keys(MW).filter((id) => SPECIES[id]); // (the Legendaries' only once they are in the game)
// (Dec 12, the owner's ask) each weapon's own icon: PixelLab, kept in the skill tree's sheet
// (assets/sprites/skills/skills.png, cell SKILL_ART['mw_<id>']) so the Claude link gets no new file. Cut out once
// into a picture URL for <img>; until the sheet has loaded (or with no icon) the mon's own picture.
let mwSheet = null;
const mwUrls = {};
// (1.40) a 64x64 picture cut from the skill tree's sheet (mon weapon icons, the coins of each basic mon); until the sheet
// has loaded, the fallback (the mon's own picture). loadSheet() starts it and resolves when it's ready.
let sheetP = null;
export function loadSheet() {
  if (typeof document === 'undefined') return Promise.resolve();
  if (!mwSheet) { mwSheet = new Image(); mwSheet.src = 'assets/sprites/skills/skills.png'; }
  return (sheetP ||= mwSheet.decode().catch(() => new Promise((ok) => { mwSheet.onload = ok; mwSheet.onerror = ok; })));
}
export const sheetReady = () => !!(mwSheet && mwSheet.complete && mwSheet.naturalWidth);
function sheetIcon(key, fallback) {
  if (mwUrls[key]) return mwUrls[key];
  const cell = SKILL_ART[key];
  if (cell == null || typeof document === 'undefined') return fallback;
  loadSheet();
  if (!sheetReady()) return fallback;
  const c = document.createElement('canvas');
  c.width = c.height = SKILL_CELL;
  c.getContext('2d').drawImage(mwSheet, (cell % SKILL_COLS) * SKILL_CELL, Math.floor(cell / SKILL_COLS) * SKILL_CELL, SKILL_CELL, SKILL_CELL, 0, 0, SKILL_CELL, SKILL_CELL);
  return (mwUrls[key] = c.toDataURL());
}
export const mwIconURL = (id) => sheetIcon('mw_' + id, artURL('creature', id));
// (1.40) the coin of a basic mon (what freeing gives; upgrades and stars are paid with it): its face on a gold coin
export const coinURL = (line) => sheetIcon('zcoin_' + line, artURL('creature', line));
export const mwText = (id, L) => (L <= 1 ? MW[id].d : MW[id].up[L - 2]);

// ------------------------------------------------------------ weapon points
// a survivalmon's points for each of its parents' weapons: { line: points }
export function monPoints(mon) {
  const sp = SPECIES[mon.species];
  if (!sp) return {};
  const per = (sp.pts || STAGE_PTS[sp.stage] || 1) * (1 + MW_STAR * Box.stars(mon)), out = {}; // (a Legendary: its own points, content/legendary.js)
  for (const l of sp.lines) if (MW[l]) out[l] = (out[l] || 0) + per;
  return out;
}
// the whole team's points
export function teamPoints(mons) {
  const out = {};
  for (const m of mons) for (const [l, v] of Object.entries(monPoints(m))) out[l] = (out[l] || 0) + v;
  return out;
}
// the damage a second at level L with pts points, as a share of the hero's Attack (x12 = the bow's Attack unit)
export const mwDps = (pts, L) => MW_PER * 12 * pts * (1 + MW_GROW * (L - 1));

// ------------------------------------------------------------ in a run
// g.mw = { pts, owned: [{ id, lv, t, ... }] }: made as a run starts for a hero with a skill tree
export function mwStart(g) {
  const P = g.player;
  g.mw = P.main?.tree ? { pts: {}, owned: [], at: -1 } : null;
  if (g.mw) { mwRefresh(g); for (const id of Object.keys(g.mw.pts)) mwIconURL(id); } // (starts loading the icons' sheet)
}
// the team's points (again when someone joins)
export function mwRefresh(g) {
  if (!g.mw) return;
  g.mw.pts = teamPoints(g.player.pets.map((p) => p.mon));
  g.mw.n = g.player.pets.length;
}
const pts = (g, id) => (g.mw.n !== g.player.pets.length ? (mwRefresh(g), g.mw.pts[id]) : g.mw.pts[id]) || 0;
// the level-up cards: a new weapon (while a slot is free) or a level for one you have, from the team's weapons only
export function mwCards(g) {
  const M = g.mw;
  if (!M) return [];
  if (M.n !== g.player.pets.length) mwRefresh(g);
  const out = [];
  for (const id of Object.keys(M.pts)) {
    const o = M.owned.find((x) => x.id === id);
    if (o) { if (o.lv < MW_MAX) out.push({ kind: 'mw', id, to: o.lv + 1 }); } else if (M.owned.length < MW_SLOTS) out.push({ kind: 'mw', id, to: 1 });
  }
  return out;
}
export function mwTake(g, id) {
  const M = g.mw;
  let o = M.owned.find((x) => x.id === id);
  if (o) o.lv++; else { o = { id, lv: 1, t: 0.5 }; M.owned.push(o); }
  o.p = MW[id].p(o.lv);
  return o;
}
// every frame in a run (Game.updateWorld)
export function mwTick(g, dt) {
  const M = g.mw;
  if (!M || !M.owned.length) return;
  for (const o of M.owned) {
    const W = MW[o.id], p = o.p || (o.p = W.p(o.lv));
    const hit = mwDps(pts(g, o.id), o.lv) / Math.max(0.05, W.rate(p));
    o.H ||= (g2, e, d, x) => HIT(g2, e, d, { mw: o.id, ...x });
    TICK[o.id](g, o, p, hit, dt);
  }
}
// (Dec 12) the run summary's numbers for each mon weapon (ui/run_report.js mwHTML): HP it healed (you and the
// team) and the damage its blocks kept off you, after your Armor. The damage it dealt is counted in combat.js (R.mw).
export function mwNote(g, id, k, n) {
  if (!(n > 0) || !g.runStats) return;
  const W = (g.runStats.mwx ||= {}), w = W[id] || (W[id] = { healed: 0, blocked: 0 });
  w[k] += n;
}
// a mon weapon's hit: the hero's (Attack, crits), marked src 'mw'
const HIT = (g, e, dmg, x = {}) => (e.dead || e.hidden || e.fainted ? { crit: false, dmg: 0 } : g.damageEnemy(e, dmg, { src: 'mw', small: true, silent: true, ...x }));
const live = (e) => !e.dead && !e.hidden && !e.fainted;
const slowFoe = (e, k, t) => { e.slowK = Math.max(e.slowT > 0 ? e.slowK || 0 : 0, Math.min(0.8, k)); e.slowT = Math.max(e.slowT || 0, t); };

const TICK = {
  // leaves that circle the hero (projectiles kept alive and moved round; each hits a foe at most every 0.5 s)
  leafkit(g, o, p, hit) {
    const P = g.player;
    o.leaves = (o.leaves || []).filter((q) => !q.dead);
    while (o.leaves.length < p.n) {
      const q = g.spawnProjectile({ x: P.x, y: P.y, r: 6, dmg: hit, pierce: Infinity, life: 1e9, spr: 'p_leaf', fx: 'mw_leaf', fxSpin: true, seed: Math.random(), src: 'mw', hitCd: 0.5, z: 6,
        update(g2, q2, dt2) { q2.a += o.p.w * dt2; const P2 = g2.player; q2.x = P2.x + Math.cos(q2.a) * o.p.R; q2.y = P2.y - 4 + Math.sin(q2.a) * o.p.R * 0.75; q2.vx = -Math.sin(q2.a); q2.vy = Math.cos(q2.a); return true; } });
      q.hit = (g2, q2, e) => o.H(g2, e, q2.dmg, { knock: q2.knock, fromX: g2.player.x, fromY: g2.player.y });
      q.mwLeaf = true; o.leaves.push(q);
      if (p.heal) q.onHit = (g2) => { const P2 = g2.player; if ((o.healT || 0) <= g2.time) { o.healN = 0; o.healT = g2.time + 1; } if (o.healN++ < 3) { const b = P2.hp; P2.heal(1); mwNote(g2, 'leafkit', 'healed', P2.hp - b); } return true; };
    }
    if (o.leaves.length > p.n) for (const q of o.leaves.splice(p.n)) q.dead = true;
    o.leaves.forEach((q, i) => { if (q.a === undefined || o.nLaid !== o.leaves.length) q.a = (i / o.leaves.length) * TAU; q.dmg = hit; q.knock = p.knock; });
    o.nLaid = o.leaves.length;
  },
  // a shield that blocks hits (Player.hurt asks mwBlock); stones fly out when it breaks
  pebblet(g, o, p, hit, dt) {
    const P = g.player;
    if (!(o.ch > 0) && (o.t -= dt) <= 0) { o.ch = p.charges; o.t = p.cd; o.hit = hit; if (!has('mw_shield')) g.addEffect({ type: 'ring', x: P.x, y: P.y - 6, R: 18, life: 0.35, color: '#d8c8a8' }); }
    o.hit = hit;
    if (has('mw_shield')) {
      // the shield's picture stays on the hero while it has a charge (a little fainter on its last one)
      if (o.ch > 0 && !(o.fx && o.fx.age < o.fx.maxLife)) o.fx = g.playFx('mw_shield', P.x, P.y - 4, { follow: true, oy: -4, life: 1e9 });
      if (o.fx) { if (!(o.ch > 0)) { o.fx.age = o.fx.maxLife; o.fx = null; } else o.fx.alpha = o.ch > 1 || p.charges === 1 ? 0.95 : 0.7; }
    } else if (o.ch > 0 && (o.vis = (o.vis || 0) - dt) <= 0) { o.vis = 0.3; g.addEffect({ type: 'ring', x: P.x, y: P.y - 6, R: 15, life: 0.32, color: o.ch > 1 ? '#f0e0c0' : '#a89a88' }); }
    if (o.ch > 0 && p.push && (o.pushT = (o.pushT || 0) - dt) <= 0) { o.pushT = 0.3; g.enemiesInRadius(P.x, P.y, 18, (e) => { if (live(e)) o.H(g, e, hit * 0.2, { knock: 140, fromX: P.x, fromY: P.y }); }); }
  },
  // fire on the ground behind the hero as they walk
  emberpup(g, o, p, hit) {
    const P = g.player;
    const dx = P.x - (o.lx ?? P.x), dy = P.y - (o.ly ?? P.y);
    if (o.lx === undefined || dx * dx + dy * dy > 144) {
      o.lx = P.x; o.ly = P.y;
      const z = g.spawnFire(P.x, P.y, p.r, p.dur, 0);
      if (has('mw_flame')) { z.fx = 'mw_flame'; z.fxScale = p.r / 12; z.glow = false; }
      z.onTick = (g2, z2) => g2.enemiesInRadius(z2.x, z2.y, z2.r, (e) => { o.H(g2, e, hit * 0.35, { element: 'fire', noCrit: false, burn: p.after ? hit * 0.15 : 0 }); });
    }
    if (p.ring && P.stillT > 0.5 && (o.ringT = (o.ringT || 0) - 1 / 60) <= 0) {
      o.ringT = 1;
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; const z = g.spawnFire(P.x + Math.cos(a) * 34, P.y + Math.sin(a) * 26, 10, 1.1, 0); if (has('mw_flame')) { z.fx = 'mw_flame'; z.fxScale = 0.8; z.glow = false; } z.onTick = (g2, z2) => g2.enemiesInRadius(z2.x, z2.y, z2.r, (e) => o.H(g2, e, hit * 0.2, { element: 'fire' })); }
    }
  },
  // lightning from the sky on foes near the hero
  voltowl(g, o, p, hit, dt) {
    if ((o.t -= dt) > 0) return;
    const P = g.player, list = g.randomEnemies(P.x, P.y, 170, p.n);
    if (!list.length) { o.t = 0.3; return; }
    o.t = p.cd;
    const bolt = has('mw_thunder'), land = bolt ? vfxHitTime('mw_thunder') : 0;
    list.forEach((e, i) => g.after(i * 0.08, (g2) => {
      if (!live(e)) return;
      const x = e.x, y = e.y;
      if (bolt) g2.playFx('mw_thunder', x, y); // the bolt falls; it hits as it touches the ground
      g2.after(land, (g3) => {
        if (!bolt) g3.strike(x, y);
        if (live(e)) o.H(g3, e, hit, { element: 'light', stun: p.stun, small: false });
      });
    }));
    if (p.zap) list.forEach((e, i) => g.after(i * 0.08 + land, (g2) => {
      if (!live(e)) return;
      const n2 = g2.nearestEnemy(e.x, e.y, 60, (f) => f !== e && live(f)); if (n2) { g2.zap([[e.x, e.y - 6], [n2.x, n2.y - 6]], 0.2, ['#fff6a0', '#e8c030']); o.H(g2, n2, hit * 0.5, { element: 'light' }); }
    }));
    Audio.play('zap');
  },
  // slow bubbles that drift at foes and pop
  puddlit(g, o, p, hit, dt) {
    if ((o.t -= dt) > 0) return;
    const P = g.player, list = g.randomEnemies(P.x, P.y, 200, p.n);
    if (!list.length) { o.t = 0.3; return; }
    o.t = p.cd;
    const pop = (g2, q) => {
      if (!g2.playFx('mw_bubble_pop', q.x, q.y, { scale: p.R / across('mw_bubble_pop') })) g2.addEffect({ type: 'flashring', x: q.x, y: q.y, R: p.R, life: 0.25, color: '#9ad8ff' });
      g2.enemiesInRadius(q.x, q.y, p.R, (e) => { if (live(e)) { o.H(g2, e, hit, { element: 'water' }); slowFoe(e, p.slow, 2); } });
      if (p.puddle) g2.spawnZone({ kind: 'ice', x: q.x, y: q.y, r: p.R, life: 3, tick: 0.5, firstTick: 0.05, onTick: (g3, z) => g3.enemiesInRadius(z.x, z.y, z.r, (e) => slowFoe(e, p.slow, 0.6)) });
    };
    for (const e of list) {
      const a = Math.atan2(e.y - P.y, e.x - P.x);
      const q = g.spawnProjectile({ x: P.x, y: P.y - 4, vx: Math.cos(a) * 80, vy: Math.sin(a) * 80, r: 6, dmg: 0, pierce: p.pierce, life: 3, spr: 'p_bubble', fx: 'mw_bubble', fxSpin: true, seed: Math.random(), src: 'mw', homing: 3, target: e, scale: 1.3 });
      q.hit = (g2, q2, f) => { o.H(g2, f, hit * 0.3, { element: 'water' }); return { crit: false }; };
      q.onExpire = pop;
      q.onHit = (g2, q2) => { if (q2.pierce <= 0) { q2.dead = true; pop(g2, q2); } return false; };
    }
    Audio.play('bubble');
  },
  // a cloud of glitter around the hero
  glimmoth(g, o, p, hit, dt) {
    const P = g.player;
    if (has('mw_glitter')) {
      // the cloud's picture stays round the hero, sized to the weapon's reach
      if (!(o.fx && o.fx.age < o.fx.maxLife)) o.fx = g.playFx('mw_glitter', P.x, P.y, { follow: true, life: 1e9, alpha: 0.85 });
      if (o.fx) o.fx.scale = p.R / across('mw_glitter');
    } else if (Math.random() < dt * 14) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * p.R; g.particles.add({ x: P.x + Math.cos(a) * d, y: P.y - 4 + Math.sin(a) * d * 0.75, vx: 0, vy: -10, life: 0.5, color: Math.random() < 0.5 ? '#f5a0d8' : '#ffffff', size: 2 }); }
    if ((o.t -= dt) > 0) return;
    o.t = p.tick;
    g.enemiesInRadius(P.x, P.y, p.R, (e) => {
      if (!live(e)) return;
      o.H(g, e, hit, { element: 'light' });
      if (p.slow) slowFoe(e, p.slow, p.tick + 0.1);
      if (p.vuln) { e.mwVulnT = g.time + p.tick + 0.2; e.mwVulnK = 0.2; }
    });
  },
  // claws that slash where the hero faces (and behind, and all round at Max)
  duskit(g, o, p, hit, dt) {
    if ((o.t -= dt) > 0) return;
    const P = g.player;
    if (!g.nearestEnemy(P.x, P.y, p.R + 10)) { o.t = 0.2; return; }
    o.t = p.cd;
    const slash = (g2, a, arc) => {
      if (arc >= TAU || !has('mw_claw')) g2.addEffect({ type: 'slash', x: P.x, y: P.y, a, arc, R: p.R, life: 0.22, color: '#8a6ad0' });
      else { const left = Math.cos(a) < 0; g2.playFx('mw_claw', P.x, P.y - 4, { rot: left ? a - Math.PI : a, flip: left, scale: p.R / reach('mw_claw') }); }
      g2.enemiesInRadius(P.x, P.y, p.R, (e) => {
        if (!live(e)) return;
        const d = Math.atan2(e.y - P.y, e.x - P.x) - a, off = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
        if (off <= arc / 2 + 0.15) o.H(g2, e, hit, { critAdd: p.crit, knock: 30, fromX: P.x, fromY: P.y, element: 'shadow' });
      });
    };
    const go = (g2) => { const a = aimAt(g2, p.R, 1.9); slash(g2, a, 1.9); if (p.back) slash(g2, a + Math.PI, 1.9); if (p.max) slash(g2, a + Math.PI / 2, TAU); };
    go(g);
    if (p.max) g.after(0.5, go);
    Audio.play('swing');
  },
  // ice bursting out round the hero
  snowpip(g, o, p, hit, dt) {
    if ((o.t -= dt) > 0) return;
    const P = g.player;
    if (!g.nearestEnemy(P.x, P.y, p.R)) { o.t = 0.3; return; }
    o.t = p.cd;
    if (!g.playFx('mw_frost', P.x, P.y, { scale: p.R / across('mw_frost') })) {
      g.addEffect({ type: 'ring', x: P.x, y: P.y, R: p.R, life: 0.35, color: '#bff4ff' });
      g.addEffect({ type: 'flashring', x: P.x, y: P.y, R: p.R * 0.8, life: 0.3, color: 'rgba(160,230,255,.55)' });
    }
    g.enemiesInRadius(P.x, P.y, p.R, (e) => {
      if (!live(e)) return;
      o.H(g, e, hit, { element: 'ice', shatter: p.shatter, chill: 2 });
      slowFoe(e, 0.4, 2);
      if (p.freeze && Math.random() < p.freeze) tryFreeze(e, 1);
    });
    Audio.play('freeze');
  },
  // goo thrown at groups: poison puddles
  venewt(g, o, p, hit, dt) {
    if ((o.t -= dt) > 0) return;
    const P = g.player, c = biggestGroup(g, P.x, P.y, 200);
    if (!c) { o.t = 0.3; return; }
    o.t = p.cd;
    for (let i = 0; i < p.n; i++) {
      const x = c.x + (i ? rand(-40, 40) : 0), y = c.y + (i ? rand(-30, 30) : 0);
      g.after(i * 0.12, (g2) => mwPuddle(g2, o, x, y, p, hit));
    }
  },
  // saw blades that bounce round the screen
  ferrit(g, o, p, hit) {
    o.blades = (o.blades || []).filter((q) => !q.dead);
    const P = g.player;
    while (o.blades.length < p.n) {
      const a = Math.random() * TAU;
      const q = g.spawnProjectile({ x: P.x, y: P.y - 4, vx: Math.cos(a) * p.sp, vy: Math.sin(a) * p.sp, r: p.r, dmg: hit, pierce: Infinity, life: p.life, spr: 'p_blade', fx: 'mw_saw', fxSpin: true, seed: Math.random(), spin: 14, src: 'mw', hitCd: 0.4, z: 6, scale: p.r / 7,
        update(g2, q2, dt2) {
          q2.x += q2.vx * dt2; q2.y += q2.vy * dt2;
          const C = g2.cam, V = g2.view;
          if (q2.x < C.x + 6 && q2.vx < 0) q2.vx *= -1; if (q2.x > C.x + V.w - 6 && q2.vx > 0) q2.vx *= -1;
          if (q2.y < C.y + 6 && q2.vy < 0) q2.vy *= -1; if (q2.y > C.y + V.h - 6 && q2.vy > 0) q2.vy *= -1;
          return true;
        } });
      q.hit = (g2, q2, e) => o.H(g2, e, q2.dmg * (o.p.big && (e.boss || e.elite) ? 1.5 : 1), { knock: 20 });
      o.blades.push(q);
    }
    for (const q of o.blades) q.dmg = hit;
  },
  // a pulse of light that heals the team and hurts foes close by
  lumilamb(g, o, p, hit, dt) {
    if ((o.t -= dt) > 0) return;
    o.t = p.cd;
    const P = g.player, k = Math.min(0.25, p.heal * Math.sqrt(Math.max(1, pts(g, 'lumilamb'))));
    if (!g.playFx('mw_halo', P.x, P.y, { scale: p.R / across('mw_halo') })) {
      g.addEffect({ type: 'ring', x: P.x, y: P.y, R: p.R, life: 0.45, color: '#fff2a0' });
      g.addEffect({ type: 'flashring', x: P.x, y: P.y, R: p.R * 0.7, life: 0.35, color: 'rgba(255,240,160,.5)' });
    }
    const hp0 = P.hp + P.pets.reduce((s, q) => s + (q.fainted ? 0 : q.hp), 0);
    P.heal(P.stats.maxHp * k);
    for (const pet of P.pets) if (!pet.fainted) pet.heal(pet.maxHp * k);
    mwNote(g, 'lumilamb', 'healed', P.hp + P.pets.reduce((s, q) => s + (q.fainted ? 0 : q.hp), 0) - hp0);
    g.enemiesInRadius(P.x, P.y, p.R, (e) => { if (live(e)) o.H(g, e, hit, { element: 'light' }); });
    if (p.atk) g.boosts.dmg = { v: Math.max(g.boost('dmg'), 0.1), end: Math.max(g.boosts.dmg?.end || 0, g.time + 3), icon: 'up_damage' };
    if (p.wake && (o.wakeT || 0) <= g.time) {
      const f = P.pets.find((q) => q.fainted && !q.carriedBy);
      if (f) { o.wakeT = g.time + 60; f.fainted = false; f.hp = f.maxHp * 0.5; f.faintT = 0; mwNote(g, 'lumilamb', 'healed', f.hp); g.feed?.(`${f.name} woke up! (Healing Halo)`, '#fff2a0'); P.recompute(); }
    }
    Audio.play('heal');
  },
  // fire breathed in a cone the way the hero walks
  drakling(g, o, p, hit, dt) {
    if ((o.t -= dt) > 0) return;
    const P = g.player;
    if (!g.nearestEnemy(P.x, P.y, p.len + 10)) { o.t = 0.25; return; }
    o.t = p.cd;
    const n = p.sweep ? 4 : 1, a0 = aimAt(g, p.len, p.arc);
    for (let i = 0; i < n; i++) g.after(i * 0.25, (g2) => {
      const a = a0 + (p.sweep ? (i / (n - 1) - 0.5) * 1.2 : 0), seen = new Set();
      const left = Math.cos(a) < 0;
      if (g2.playFx('mw_breath', P.x, P.y - 6, { rot: left ? a - Math.PI : a, flip: left, scale: p.len / reach('mw_breath') })) { /* the picture */ }
      else for (let j = 0; j < 10; j++) { const d = rand(10, p.len), b = a + rand(-p.arc / 2, p.arc / 2); g2.particles.add({ x: P.x + Math.cos(b) * d, y: P.y - 6 + Math.sin(b) * d * 0.8, vx: Math.cos(b) * 40, vy: Math.sin(b) * 30 - 10, life: 0.35, color: Math.random() < 0.5 ? '#ff7a3a' : '#ffd84a', size: 3 }); }
      g2.enemiesInRadius(P.x, P.y, p.len, (e) => {
        if (!live(e) || seen.has(e)) return;
        const d = Math.atan2(e.y - P.y, e.x - P.x) - a, off = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
        if (off > p.arc / 2 + 0.1) return;
        seen.add(e);
        o.H(g2, e, hit / n, { element: 'fire', burn: p.burn ? hit * 0.2 : 0 });
      });
    });
    Audio.play('fire');
  },
  // orbs that seek foes and daze them
  psylotl(g, o, p, hit, dt) {
    if ((o.t -= dt) > 0) return;
    const P = g.player, list = g.randomEnemies(P.x, P.y, 220, p.n);
    if (!list.length) { o.t = 0.3; return; }
    o.t = p.cd;
    list.forEach((e, i) => {
      const a = Math.atan2(e.y - P.y, e.x - P.x) + (i - (list.length - 1) / 2) * 0.3;
      const q = g.spawnProjectile({ x: P.x, y: P.y - 6, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, r: 5, dmg: hit, pierce: p.pierce, life: 2.2, spr: 'p_dark_orb', fx: 'mw_orb', fxSpin: true, seed: Math.random(), src: 'mw', homing: 7, target: e, glow: '#e090ff' });
      q.hit = (g2, q2, f) => { const r = o.H(g2, f, hit, { stun: p.daze, element: 'mind' }); if (p.vuln) { f.mwVulnT = g2.time + p.daze + 0.5; f.mwVulnK = 0.25; } return r; };
    });
  },
  // stars falling among the foes (and a giant comet at Max)
  cometail(g, o, p, hit, dt) {
    if (p.comet && (o.cT = (o.cT ?? 6) - dt) <= 0) {
      const c = biggestGroup(g, g.player.x, g.player.y, 240);
      if (c) { o.cT = 20; mwStar(g, o, c.x, c.y, 70, hit * 6, p, true); } else o.cT = 1;
    }
    if ((o.t -= dt) > 0) return;
    const P = g.player, list = g.randomEnemies(P.x, P.y, 220, p.n);
    if (!list.length) { o.t = 0.3; return; }
    o.t = p.cd;
    list.forEach((e, i) => g.after(i * 0.15, (g2) => mwStar(g2, o, e.x + rand(-8, 8), e.y + rand(-6, 6), p.R, hit, p, false)));
  },
  // (1.65) sand twisters that wander among the foes, hitting what they touch 3 times a second
  conchling(g, o, p, hit, dt) {
    const P = g.player;
    o.tw ||= [];
    for (const w of o.tw) {
      w.age += dt;
      if (!w.e || !live(w.e) || (w.re -= dt) <= 0) { w.e = g.nearestEnemy(w.x, w.y, 170) || null; w.re = 0.8; }
      const tx = w.e ? w.e.x : P.x + Math.cos(w.age * 2 + w.k) * 50, ty = w.e ? w.e.y : P.y + Math.sin(w.age * 2 + w.k) * 40;
      const a = Math.atan2(ty - w.y, tx - w.x) + Math.sin(w.age * 5 + w.k) * 0.7;
      w.x += Math.cos(a) * 70 * dt; w.y += Math.sin(a) * 60 * dt;
      if (w.fx) { w.fx.x = w.x; w.fx.y = w.y; w.fx.scale = p.R / across('mw_twister'); }
      else if (Math.random() < dt * 40) { const b = Math.random() * TAU; g.particles.add({ x: w.x + Math.cos(b) * p.R * 0.6, y: w.y - Math.random() * 20, vx: -Math.sin(b) * 60, vy: -20, life: 0.4, color: Math.random() < 0.5 ? '#d8aa66' : '#f4dca0' }); }
      if ((w.t -= dt) > 0) continue;
      w.t = 1 / 3;
      g.enemiesInRadius(w.x, w.y, p.R, (e) => {
        if (!live(e)) return;
        o.H(g, e, hit);
        slowFoe(e, p.slow, 0.6);
        if (p.pull) { const d = Math.hypot(e.x - w.x, e.y - w.y) || 1, k = Math.min(d, 5) / d; e.x -= (e.x - w.x) * k; e.y -= (e.y - w.y) * k; }
      });
    }
    o.tw = o.tw.filter((w) => w.age < p.dur);
    if ((o.t -= dt) > 0) return;
    if (!g.nearestEnemy(P.x, P.y, 200)) { o.t = 0.3; return; }
    o.t = p.cd;
    for (let i = 0; i < p.n; i++) {
      const a = (i / p.n) * TAU + Math.random();
      const w = { x: P.x + Math.cos(a) * 18, y: P.y + Math.sin(a) * 14, age: 0, t: 0.1, re: 0, k: Math.random() * TAU };
      w.fx = g.playFx('mw_twister', w.x, w.y, { life: p.dur, scale: p.R / across('mw_twister') });
      o.tw.push(w);
    }
    Audio.play('swing');
  },
  // (1.65) lily pads laid like mines, one every few seconds: each waits until a foe steps on it, then bursts
  lilybug(g, o, p, hit, dt) {
    const P = g.player;
    o.pads ||= [];
    for (const d of o.pads) {
      d.age += dt;
      if (d.pop || d.age < 0.3) continue;
      if (Math.hypot(d.x - P.x, d.y - P.y) > 420) { lilySink(d); continue; } // left far behind
      g.enemiesInRadius(d.x, d.y, 13, (e) => { if (live(e)) d.pop = true; });
    }
    for (const d of o.pads) if (d.pop && !d.done) lilyBurst(g, o, d, p, hit);
    o.pads = o.pads.filter((d) => !d.done);
    if ((o.t -= dt) > 0) return;
    o.t = p.cd;
    const e = g.randomEnemies(P.x, P.y, 170, 1)[0];
    const a = e ? Math.atan2(e.y - P.y, e.x - P.x) + rand(-0.5, 0.5) : Math.random() * TAU;
    const r = e ? Math.min(Math.hypot(e.x - P.x, e.y - P.y) * 0.6, 90) : rand(30, 70);
    const d = { x: P.x + Math.cos(a) * r, y: P.y + Math.sin(a) * r * 0.8, age: 0 };
    d.fx = g.playFx('mw_lilypad', d.x, d.y, { life: 600, scale: 14 / across('mw_lilypad') }) || g.addEffect({ type: 'target', x: d.x, y: d.y, R: 12, life: 600 });
    o.pads.push(d);
    while (o.pads.filter((q) => !q.done).length > p.max) lilySink(o.pads.find((q) => !q.done)); // the oldest pad sinks
    o.pads = o.pads.filter((q) => !q.done);
  },
  // (Dec 19) gryphons of lightning that dive across the screen through the biggest groups
  stormgryph(g, o, p, hit, dt) {
    const P = g.player;
    o.birds ||= [];
    for (const b of o.birds) {
      const step = 300 * dt, x0 = b.x, y0 = b.y;
      b.x += Math.cos(b.a) * step; b.y += Math.sin(b.a) * step; b.left -= step;
      if (b.fx) { b.fx.x = b.x; b.fx.y = b.y - 8; }
      // a crackling trail behind it
      if ((b.tr += step) > 26) { b.tr = 0; g.zap([[b.tx, b.ty - 2], [x0, y0 - 2]], 0.3, ['#4ab8ff', '#f4fcff']); b.tx = x0; b.ty = y0; }
      g.enemiesInRadius(b.x, b.y, p.w + 8, (e) => {
        if (!live(e) || b.hit.has(e)) return;
        if (Math.abs((e.x - b.x) * -Math.sin(b.a) + (e.y - b.y) * Math.cos(b.a)) > p.w) return;
        b.hit.add(e);
        o.H(g, e, hit, { element: 'light', stun: p.stun, knock: 40, fromX: x0, fromY: y0, small: false });
        if (p.zap) { const f = g.nearestEnemy(e.x, e.y, 70, (q) => q !== e && live(q) && !b.hit.has(q)); if (f) { g.zap([[e.x, e.y - 6], [f.x, f.y - 6]], 0.2, ['#7ad0ff', '#ffffff']); o.H(g, f, hit * 0.4, { element: 'light' }); } }
      });
    }
    o.birds = o.birds.filter((b) => { if (b.left > 0) return true; if (b.fx) b.fx.age = b.fx.maxLife; return false; });
    if ((o.t -= dt) > 0) return;
    if (!g.nearestEnemy(P.x, P.y, 200)) { o.t = 0.3; return; }
    o.t = p.cd;
    for (let i = 0; i < p.n; i++) g.after(i * 0.3, (g2) => {
      const c = i % 2 ? g2.randomEnemies(g2.player.x, g2.player.y, 200, 1)[0] : biggestGroup(g2, g2.player.x, g2.player.y, 200);
      if (!c) return;
      // it comes in from the side and flies flat enough to look like a dive, never straight up or down
      const right = i % 2 ? Math.random() < 0.5 : c.x >= g2.player.x, tilt = rand(-0.45, 0.45), a = right ? tilt : Math.PI - tilt, half = g2.view.w / 2 + 50;
      const b = { x: c.x - Math.cos(a) * half, y: c.y - Math.sin(a) * half, a, left: half * 2, hit: new Set(), tr: 0 };
      b.tx = b.x; b.ty = b.y;
      b.fx = g2.playFx('mw_gryphon', b.x, b.y, { rot: right ? a : a - Math.PI, flip: !right, life: 9, scale: p.w / 18 });
      o.birds.push(b);
      Audio.play('zap');
    });
  },
  // a wall of starry water that rolls away from the hero and carries foes with it
  astrawhale(g, o, p, hit, dt) {
    const P = g.player, SP = 120;
    o.waves ||= [];
    for (const w of o.waves) {
      const step = SP * dt, cx = Math.cos(w.a), cy = Math.sin(w.a);
      w.x += cx * step; w.y += cy * step; w.left -= step;
      for (const q of w.fx) { q.e.x = w.x + q.ox; q.e.y = w.y + q.oy; }
      if (Math.random() < dt * 30) { const k = rand(-0.5, 0.5) * p.W; g.particles.add({ x: w.x - cy * k - cx * 10, y: w.y + cx * k - cy * 10, vx: -cx * 20, vy: -18, life: 0.5, color: Math.random() < 0.4 ? '#ffe9a0' : '#7af0dc' }); }
      g.enemiesInRadius(w.x, w.y, p.W / 2 + 24, (e) => {
        if (!live(e)) return;
        const dx = e.x - w.x, dy = e.y - w.y, on = dx * cx + dy * cy, side = Math.abs(-dx * cy + dy * cx);
        if (on < -14 || on > 18 || side > p.W / 2 + 4) return;
        if (!w.hit.has(e)) { w.hit.add(e); o.H(g, e, hit, { element: 'water', small: false }); if (p.slow) slowFoe(e, p.slow, 2); }
        if (!e.boss) { const k = e.elite ? 0.4 : 0.85; e.x += cx * step * k; e.y += cy * step * k; } // carried along
      });
    }
    o.waves = o.waves.filter((w) => { if (w.left > 0) return true; for (const q of w.fx) q.e.age = Math.max(q.e.age, q.e.maxLife - 0.25); return false; });
    if ((o.t -= dt) > 0) return;
    if (!g.nearestEnemy(P.x, P.y, p.far + 30)) { o.t = 0.3; return; }
    o.t = p.cd;
    const a0 = aimAt(g, p.far, 1.6);
    for (let i = 0; i < p.n; i++) {
      const a = a0 + (p.n === 2 ? i * Math.PI : (i * TAU) / p.n), cx = Math.cos(a), cy = Math.sin(a);
      const w = { x: P.x + cx * 16, y: P.y + cy * 14, a, left: p.far, hit: new Set(), fx: [] };
      // the wall is a few waves side by side, each standing upright, the lower ones drawn in front
      const m = Math.abs(cx) > 0.7 ? Math.round(p.W / 17) : Math.round(p.W / 19), cols = [];
      for (let k = 0; k < m; k++) { const s = ((k + 0.5) / m - 0.5) * p.W; cols.push({ ox: -cy * s, oy: cx * s }); }
      cols.sort((u, v) => u.oy - v.oy);
      for (const c of cols) {
        const e = g.playFx('mw_wave', w.x + c.ox, w.y + c.oy, { flip: cx < -0.05, life: p.far / SP + 0.25, fade: true, scale: 0.62, t0: Math.random() * 0.6 });
        if (e) w.fx.push({ e, ...c });
      }
      o.waves.push(w);
    }
    Audio.play('bubble');
  },
  // rainbow beams that turn round the hero all the time
  iriswyrm(g, o, p, hit, dt) {
    const P = g.player;
    o.a = (o.a || 0) + p.w * dt;
    o.seen ||= new Map();
    o.fx ||= [];
    while (o.fx.length > p.n) { const e = o.fx.pop(); e.age = e.maxLife; }
    for (let i = 0; i < p.n; i++) {
      const a = o.a + (i * TAU) / p.n, cx = Math.cos(a), cy = Math.sin(a) * 0.85; // a little flatter up and down, like everything on the ground
      if (has('mw_rainbow')) {
        if (!(o.fx[i] && o.fx[i].age < o.fx[i].maxLife)) o.fx[i] = g.playFx('mw_rainbow', P.x, P.y, { life: 1e9, t0: i * 0.17 });
        const e = o.fx[i], r = Math.atan2(cy, cx), left = cx < 0;
        e.x = P.x + cx * 7; e.y = P.y - 6 + cy * 7; e.rot = left ? r - Math.PI : r; e.flip = left; e.scale = (p.len * Math.hypot(cx, cy)) / reach('mw_rainbow'); e.alpha = 0.92;
      }
      g.enemiesInRadius(P.x, P.y, p.len + 8, (e) => {
        if (!live(e)) return;
        const dx = e.x - P.x, dy = e.y - P.y, on = (dx * cx + dy * cy) / Math.hypot(cx, cy), off = Math.abs(-dx * cy + dy * cx) / Math.hypot(cx, cy);
        if (on < 4 || on > p.len || off > 9 + (e.r || 5) * 0.5 || (o.seen.get(e) || 0) > g.time) return;
        o.seen.set(e, g.time + 0.6);
        const k = p.all ? 3 : (Math.random() * 3) | 0;
        o.H(g, e, hit, { element: 'light', burn: k === 0 || k === 3 ? hit * 0.15 : 0, chill: k === 1 || k === 3 ? 1.5 : 0 });
        if (k >= 1 && k !== 2) slowFoe(e, 0.25, 1.5);
        if (k >= 2) g.after(0.5, (g2) => { for (let j = 0; j < 3; j++) g2.after(j * 0.5, (g3) => { if (live(e)) o.H(g3, e, hit * 0.07, { element: 'poison' }); }); });
      });
    }
    if (o.seen.size > 400) o.seen.clear();
  },
};
function lilySink(d) { d.done = true; if (d.fx) d.fx.age = d.fx.maxLife; }
function lilyBurst(g, o, d, p, hit) {
  lilySink(d);
  if (!g.playFx('mw_lilystomp', d.x, d.y, { scale: p.R / across('mw_lilystomp') })) g.addEffect({ type: 'flashring', x: d.x, y: d.y, R: p.R, life: 0.3, color: '#5cc0a0' });
  g.enemiesInRadius(d.x, d.y, p.R, (e) => { if (live(e)) o.H(g, e, hit, { knock: 160, fromX: d.x, fromY: d.y, stun: p.stun }); });
  Audio.play('block');
}
// the way the hero faces, or (no foe that way) the nearest foe in reach
function aimAt(g, R, arc) {
  const P = g.player, a = P.faceAngle;
  let ok = false;
  g.enemiesInRadius(P.x, P.y, R, (e) => { if (!ok && live(e)) { const d = Math.atan2(e.y - P.y, e.x - P.x) - a; ok = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) <= arc / 2; } });
  if (ok) return a;
  const n = g.nearestEnemy(P.x, P.y, R + 10);
  return n ? Math.atan2(n.y - P.y, n.x - P.x) : a;
}
function mwPuddle(g, o, x, y, p, hit) {
  g.addEffect({ type: 'flashring', x, y, R: p.R * 0.6, life: 0.2, color: '#c8e86a' });
  g.spawnZone({ kind: 'poison', x, y, r: p.R, life: p.dur, tick: 0.5, firstTick: 0.1, fx: has('mw_poison') ? 'mw_poison' : undefined, fxScale: p.R / across('mw_poison'), seed: Math.random() * 3,
    onTick: (g2, z) => g2.enemiesInRadius(z.x, z.y, z.r, (e) => { if (!live(e)) return; e.mwPoisonT = g2.time + 0.6; e.mwPoisonO = o; o.H(g2, e, hit, { element: 'poison' }); }) });
}
function mwStar(g, o, x, y, R, dmg, p, big) {
  if (has('mw_star')) {
    // the star's picture falls and bursts; it hits as it touches the ground
    const T = vfxHitTime('mw_star');
    g.addEffect({ type: 'target', x, y, R, life: T });
    g.playFx('mw_star', x, y, { scale: (R / across('mw_star')) * (big ? 1.2 : 1) });
    g.after(T, (g2) => starLands(g2, o, x, y, R, dmg, p, big));
    return;
  }
  const T = big ? 0.7 : 0.45;
  g.addEffect({ type: 'target', x, y, R, life: T });
  g.spawnProjectile({ x, y, r: 0, dmg: 0, life: T, noHit: true, spr: 'p_ember', rot: Math.PI / 2, z: big ? 220 : 150, src: 'mw', scale: big ? 3 : 1.4, glow: '#a0b0ff', trail: '#c8d0ff',
    update(g2, q) { q.z = (big ? 220 : 150) * (1 - q.age / T); return true; },
    onExpire(g2) {
      g2.addEffect({ type: 'explosion', x, y, R, life: 0.35, color: '#6f7fe8', glow: true });
      starLands(g2, o, x, y, R, dmg, p, big);
    } });
}
function starLands(g, o, x, y, R, dmg, p, big) {
  g.enemiesInRadius(x, y, R, (e) => { if (live(e)) o.H(g, e, dmg, { element: 'light', knock: big ? 120 : 30, fromX: x, fromY: y, small: !big, loud: big }); });
  if (p.dust) g.spawnZone({ kind: 'ice', x, y, r: R, life: 2, tick: 0.5, firstTick: 0.05, onTick: (g3, z) => g3.enemiesInRadius(z.x, z.y, z.r, (e) => { e.slowK = Math.max(e.slowT > 0 ? e.slowK || 0 : 0, 0.3); e.slowT = Math.max(e.slowT || 0, 0.6); }) });
  if (big) g.shake?.(4, 0.3);
  Audio.play('explode');
}

// ------------------------------------------------------------ hooks (systems/setfx.js makeFx registers them)
export function mwHooks(g, on) {
  if (!g.mw) return false;
  // the Stone Shield blocks a hit; its stones fly when the last charge breaks
  on('block', (dmg) => {
    const o = g.mw?.owned.find((x) => x.id === 'pebblet');
    if (!o || !(o.ch > 0)) return false;
    o.ch--;
    const P = g.player;
    mwNote(g, 'pebblet', 'blocked', Math.min(P.stats.maxHp, Math.round((dmg || 0) * (1 - armorBlock(P.stats.armor))))); // what the hit would have taken
    if (!g.playFx('mw_shield_break', P.x, P.y - 8, { scale: o.ch ? 0.7 : 1 })) g.addEffect({ type: 'flashring', x: P.x, y: P.y - 6, R: 20, life: 0.25, color: '#e8d8b8' });
    if (!o.ch && o.p.stones) for (const e of g.randomEnemies(P.x, P.y, 160, o.p.stones)) {
      const a = Math.atan2(e.y - P.y, e.x - P.x);
      const q = g.spawnProjectile({ x: P.x, y: P.y - 6, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, r: 4, dmg: o.hit || 1, life: 1, spr: 'p_pebble', src: 'mw', target: e, homing: 8 });
      q.hit = (g2, q2, f) => HIT(g2, f, q2.dmg, { mw: 'pebblet', knock: 40 });
    }
    Audio.play('block');
    return true;
  });
  // foes the Glitter Cloud or Mind Orbs left open take more from everything
  on('dmgK', (e) => (e.mwVulnT > g.time ? 1 + (e.mwVulnK || 0) : 1));
  // Poison Puddle at Max: a foe that falls in a puddle leaves a new one
  on('kill', (e) => {
    const o = e.mwPoisonO;
    if (o && o.p?.spread && e.mwPoisonT > g.time && (o.spreadN = (o.spreadT > g.time ? o.spreadN : 0)) < 6) {
      if (!(o.spreadT > g.time)) o.spreadT = g.time + 1;
      o.spreadN++;
      mwPuddle(g, o, e.x, e.y, o.p, mwDps(pts(g, 'venewt'), o.lv) / Math.max(0.05, MW.venewt.rate(o.p)));
    }
  });
  return true;
}
void dist2;
