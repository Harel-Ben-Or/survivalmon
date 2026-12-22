// (1.65) A new player's way through the town, the owner's order (mixed into UI). Only saves that walk into Hearthvale in
// 1.65 or later have Meta.data.flow; everyone else plays on as before.
//   1. Arriving: the talks at the gate, Moss's one line, the welcome gift, then the arrow to Ollie. Everything else in town
//      waits until the first run is done, and Ollie's only button is "Head to the wild".
//   2. Home from that run: Moss's coins and an egg that hatches at once, then the Training Hall (and the Skill tree after
//      the first upgrade), and the Clinic if someone got hurt (the first heal is free). From here nothing waits any more.
//   3. After that, one new place each time you come home, only once it's of use (STOPS, in this order).
// flow: { at: the runs counted at the last step, open: home from the first run, seen: { stop: 1 }, went: { place: 1 },
//         heal: the free heal is still there, done }
import { Meta } from '../systems/meta.js';
import { Box, rollSkills } from '../systems/collection.js';
import { Shrine, SHRINE_NODES } from '../systems/shrine.js';
import { Cloud } from '../systems/cloud.js';
import { Daily } from '../systems/daily.js';
import { Artifacts } from '../systems/artifacts.js';
import { Chests } from '../systems/chests.js';

import { SPECIES, BASE_IDS, evoLevel, canBreed, breedResult } from '../content/species.js';
import { Analytics } from '../systems/analytics.js';
import { Audio } from '../core/audio.js';
import { tdOpen } from '../td/td.js';

const GIFT_COINS = 500; // Moss's starter bundle (and an egg)
const pairReady = () => { const L = Box.mons.filter((m) => canBreed(m) && SPECIES[m.species].stage === 1); return Box.mons.length >= 4 && L.some((a, i) => L.slice(i + 1).some((b) => breedResult(a.species, b.species))); };
const hasBred = () => Box.eggs.some((e) => e.kind === 'bred') || Object.values(Box.data.dex).some((r) => r.how?.bred);
const hasGear = () => Object.values(Meta.data.gear || {}).some((slots) => Object.values(slots || {}).some((s) => Object.keys(s?.own || {}).length));
const cheapest = () => Math.min(...SHRINE_NODES.map((n) => Shrine.cost(n.id) ?? Infinity));

// ready: it's of use now; skip: the player found it alone already; place: where the arrow goes (none: just the tip)
const STOPS = [
  { id: 'breed', tip: 'fl_breed', place: ['hatchery'], ready: pairReady, skip: hasBred },
  { id: 'td', tip: 'watchtower', place: ['watchtower'], ready: () => tdOpen() && Meta.isUnlocked('watchtower') },
  { id: 'win', tip: 'fl_win', place: ['gate_e', 'hall'], always: true, ready: () => Meta.gateWon('north') >= 1 },
  { id: 'evolve', tip: 'fl_evolve', place: ['ranch'], always: true, ready: () => Box.mons.some((m) => { const s = SPECIES[m.species]; return s.evo && !s.legend && m.level >= evoLevel(s); }), skip: () => Box.mons.some((m) => SPECIES[m.species].stage >= 3) },
  { id: 'ranch', tip: 'fl_ranch', place: ['ranch'], ready: () => Object.values(Box.data.dex).some((r) => r.how?.bred) },
  { id: 'workshop', tip: 'fl_workshop', place: ['workshop'], ready: hasGear },
  { id: 'vault', tip: 'fl_vault', place: ['vault'], ready: () => Artifacts.any || Chests.waiting > 0 }, // (1.72)
  { id: 'clinic', tip: 'fl_clinic', place: ['clinic'], ready: () => Box.hurtMons().length > 0 },
  { id: 'shrine', tip: 'fl_shrine', place: ['shrine'], ready: () => Meta.spirit >= cheapest() },
  // the free visits, when nothing above is waiting
  { id: 'rewards', tip: 'rewards', also: ['goals'], ready: () => Daily.ready() > 0 },
  { id: 'merchant', tip: 'fl_merchant', place: ['merchant'], ready: () => Meta.isUnlocked('merchant') },
  { id: 'dex', tip: 'fl_dex', place: ['survilection'], also: ['achv', 'cards'], ready: () => Meta.isUnlocked('survilection') },
  { id: 'book', tip: 'fl_book', also: ['handbook', 'mystats'], ready: () => true },
  { id: 'cloud', tip: 'cloud', ready: () => Cloud.visible && !Cloud.on, skip: () => Cloud.on },
];
// tips about the town that come by themselves: while the way goes on it shows them, one at a time, in its own order
const HELD = new Set(['rewards', 'handbook', 'mystats', 'tree', 'cloud', 'goals', 'achv', 'cards', 'hatched', 'gates', 'watchtower', 'news']);
// what the arrow says over each place on the way
const WHY = { gate: 'Head out on a run', training: 'Spend your coins', clinic: 'Your first heal is free', hatchery: 'Breed your first egg', watchtower: 'Play Tower Defense', gate_e: 'A new gate is open', hall: 'See how you rank', vault: 'See your artifacts and chests', ranch: 'Where your survivalmons rest', workshop: 'Equip your new gear', shrine: 'Spend your Spirit Drops', merchant: 'Your first card pack is free', survilection: 'Everything you have met' };
// what the first run home opens (the Watchtower still needs 5 basic mons, the Survilection a first catch)
const OPENS = ['clinic', 'shrine', 'workshop', 'merchant', 'hall'];

export const FlowUI = {
  // a new player has just walked in (storyBeats)
  flowBegin() {
    Meta.data.flow = { at: Meta.data.runs || 0, seen: {}, went: {}, heal: true };
    Meta.data.tour = ['gate'];
    for (const t of ['town154', 'menu153', 'town175']) Meta.markTip(t); // (about looks a new player never knew)
  },
  // before the first run from town: only Ollie's gate is open
  flowFirst() { return Meta.flowOn && !Meta.data.flow.open && !Meta.data.flow.old; }, // (old: came to town before 1.65)
  flowOpens(id, soon = false) { return (soon || !!Meta.data.flow?.open) && OPENS.includes(id); },
  flowWhy(id) { return Meta.flowOn ? (id === 'ranch' && this.flowRanchWhy ? this.flowRanchWhy : id === 'clinic' && !Meta.data.flow.heal ? 'Heal your survivalmons' : WHY[id]) : null; },
  flowHolds(tip) { return Meta.flowOn && HELD.has(tip) && this.flowTip !== tip; },
  flowSay(tip, done) {
    this.flowTip = tip;
    const on = this.tip(tip, done);
    this.flowTip = null;
    return on;
  },
  // Coming home: the next step, once per run. Returns true when there was one.
  flowHome() {
    const D = Meta.data, F = D.flow, runs = D.runs || 0;
    if (!Meta.flowOn || runs <= F.at || this.flowPass) return false;
    F.at = runs;
    if (!F.open) { this.flowBundle(); return true; }
    const left = (D.tour || []).filter((x) => x !== 'gate').slice(0, 2); // a place not visited yet stays on the way, after the new one
    for (const s of STOPS) {
      if (F.seen[s.id]) continue;
      if (s.skip?.() || (!s.always && s.place && F.went[s.place[0]])) { F.seen[s.id] = 1; continue; }
      if (!s.ready()) continue;
      F.seen[s.id] = 1;
      for (const t of s.also || []) Meta.markTip(t);
      if (!s.place && !Meta.guideOn) continue; // tips are off and there's nowhere to point
      this.flowRanchWhy = s.id === 'evolve' ? 'Evolve your survivalmon' : s.id === 'ranch' ? 'Swap your team, train the rest' : null;
      D.tour = [...(s.place || []), ...left.filter((x) => !s.place?.includes(x)), 'gate'];
      Analytics.track('guide_stop', { id: s.id, runs });
      Meta.save();
      this.flowSay(s.tip);
      return true;
    }
    if (STOPS.every((s) => F.seen[s.id]) || Meta.gates >= 4) F.done = true;
    Meta.save();
    return false;
  },
  // Home from the first run: Moss's coins and egg, then the Training Hall (and the Clinic)
  flowBundle() {
    const D = Meta.data, F = D.flow;
    F.open = true;
    Meta.unlock('merchant');
    D.coins += GIFT_COINS;
    const species = BASE_IDS[(Math.random() * BASE_IDS.length) | 0];
    const hurt = Box.hurtMons().length > 0;
    const mon = Box.hatchNow({ species, skills: rollSkills(species, { odds: Shrine.odds() }) });
    D.tour = ['training', ...(hurt ? ['clinic'] : []), 'gate'];
    if (hurt) F.seen.clinic = 1;
    Analytics.track('starter_bundle', { egg: true });
    Audio.play('chest');
    Meta.save();
    const hatch = () => this.showHatched([mon], () => { this.g.syncTownPets?.(); this.g.fillTownRanch?.(); if (hurt) this.flowSay('fl_clinic'); });
    if (!this.flowSay('bundle', hatch)) this.toast(`Moss gave you a starter bundle: ${GIFT_COINS} coins and an egg.`);
  },
  // The first upgrade bought at the Training Hall: the Skill tree is next to it
  flowTrained() {
    if (!Meta.flowOn || Meta.tipSeen('tree')) return;
    Meta.markTip('tree');
    this.flowSay('fl_tree');
  },
  // The Clinic's first heal is free (one survivalmon, or everyone at once)
  flowHealFree() { return !!(Meta.flowOn && Meta.data.flow.heal); },
  flowHealed() { if (Meta.data.flow?.heal) { Meta.data.flow.heal = false; Meta.save(); } },
};
