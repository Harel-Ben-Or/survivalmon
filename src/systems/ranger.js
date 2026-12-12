// (1.34) Ranger Ranks and the skill tree's points.
// Every hero has a Ranger Rank, 1 to 100: it grows their own stats (systems/power.js GROW.hero) and gives one skill
// point a Rank. Ranger EXP is the hero levels reached in runs: a run that ends at hero Lv 40 gives 39. Rank r needs
// rankNeed(r) of them. Bonus points (up to 25) come from milestones every hero shares. (Dec 12) Every hero has a tree
// (content/skilltree.js).
// Save: Meta.data.ranger = { h: { heroId: { rank, xp } }, tree: { heroId: { nodeId: rank } } }
import { Meta } from './meta.js';
import { Box } from './collection.js';
import { ACHIEVEMENTS, tiersReached } from './achievements.js';
import { treeOf, TREE_HEROES as TH, GATE, ROWS, EL_ROW, MAXPTS } from '../content/skilltree.js';
import { Profiles } from './profiles.js';

export const MAX_RANK = 100;
export const TREE_HEROES = TH; // (Dec 12) every hero has a skill tree
// Ranger EXP (hero levels reached in runs) from Rank r to r + 1: about 2 runs a Rank at first, 25 near Rank 100
export const rankNeed = (r) => Math.round(6 + (r * r) / 120);
// A save from before 1.34: the Rank its progress would have reached (gate levels won, then Infiniwild's Depths;
// 1.36: a Depth is worth 4 of the old 2-minute ones the curve was made for).
// (Dec 12) the first gates raised to the Ranks the round 8 bots had there, so 1 gate won already opens a path
const FIRST = [1, 28, 41, 52, 61];
export function rankFromProgress(gates, depth) {
  if (!gates) return 1;
  const s = gates + 4 * (depth || 0);
  return Math.min(MAX_RANK, Math.round(s <= 4 ? FIRST[s] : 61 + 2.5 * (s - 4)));
}

// The bonus points (25 at most), from milestones: 4 for the Lv 4 gates, 6 for Infiniwild's Depths 1 to 6 (1.36; were
// the old 2-minute Depths 5, 10 ... 30), 1 for hero
// Lv 75 in a run (was 80), 3 for bosses defeated, 3 for monsters defeated, 1 for every 10 achievement cards (8 at most)
export const BONUS_RULES = [
  { id: 'gates4', name: 'Lv 4 gates won', max: 4, have: () => ['north', 'east', 'south', 'west'].filter((s) => (Meta.data.gateWon?.[s] || 0) >= 4).length },
  { id: 'depths', name: 'Infiniwild Depths 1 to 6', max: 6, have: () => Math.min(6, Meta.data.inf?.best || 0) },
  // (1.36) Lv 75: with Infiniwild's Depths 8:00 long, Lv 80 is out of reach (the strongest 8:00 runs end at Lv 68-75)
  { id: 'lv80', name: 'Hero Lv 75 in a run', max: 1, have: () => (bestLevel() >= 75 ? 1 : 0) },
  { id: 'bosses', name: 'Bosses defeated: 25, 100, 400', max: 3, have: () => [25, 100, 400].filter((n) => (Meta.data.bossKills || 0) >= n).length },
  { id: 'kills', name: 'Monsters defeated: 10,000, 100,000, 1,000,000', max: 3, have: () => [1e4, 1e5, 1e6].filter((n) => kills() >= n).length },
  { id: 'cards', name: 'Every 10 achievement cards', max: 8, have: () => Math.min(8, Math.floor(achvCards() / 10)) },
];
const kills = () => Object.values(Box.data.foes || {}).reduce((s, r) => s + (r.kills || 0), 0);
const achvCards = () => ACHIEVEMENTS.reduce((s, a) => s + tiersReached(a), 0);
function bestLevel() { try { return JSON.parse(localStorage.getItem(Profiles.key('best')))?.level || 0; } catch { return 0; } }

export const Ranger = {
  get d() {
    const D = Meta.data;
    if (!D.ranger) {
      // first look in 1.34: every hero the save has starts at the Rank its progress earned
      const r = rankFromProgress(D.gates || 0, D.inf?.best || 0);
      D.ranger = { h: {}, tree: {} };
      for (const id of Object.keys(D.heroes || { rowan: true })) D.ranger.h[id] = { rank: r, xp: 0 };
    }
    return D.ranger;
  },
  // (Dec 12) a hero unlocked after the first look starts at the Rank the save's progress earned, but never above the
  // best Rank the save's other heroes have (a new player's second hero doesn't jump past their first); a hero not
  // unlocked yet gets no saved Rank until it is
  h(heroId) {
    const H = this.d.h;
    if (!H[heroId]) {
      if (heroId !== 'rowan' && !Meta.isHeroUnlocked(heroId)) return { rank: 1, xp: 0 };
      const best = Math.max(1, ...Object.values(H).map((x) => x.rank || 1));
      H[heroId] = { rank: Math.max(1, Math.min(best, rankFromProgress(Meta.data.gates || 0, Meta.data.inf?.best || 0))), xp: 0 };
    }
    return H[heroId];
  },
  rank(heroId) { return Math.max(1, Math.min(MAX_RANK, this.h(heroId).rank || 1)); },
  xp(heroId) { return this.h(heroId).xp || 0; },
  // A run's end: the hero levels reached become Ranger EXP. Returns the Ranks gained.
  addRun(heroId, level) {
    const h = this.h(heroId), r0 = h.rank;
    if (h.rank >= MAX_RANK) return 0;
    h.xp = (h.xp || 0) + Math.max(0, (level || 1) - 1);
    while (h.rank < MAX_RANK && h.xp >= rankNeed(h.rank)) { h.xp -= rankNeed(h.rank); h.rank++; }
    if (h.rank >= MAX_RANK) h.xp = 0;
    return h.rank - r0;
  },
  bonus() { return Math.min(25, BONUS_RULES.reduce((s, b) => s + Math.min(b.max, b.have()), 0)); },
  points(heroId) { return Math.min(MAXPTS, this.rank(heroId) + this.bonus()); },
  hasTree(heroId) { return TREE_HEROES.includes(heroId); },
  // the tree's ranks: { nodeId: rank }
  tree(heroId) { return (this.d.tree[heroId] ||= {}); },
  spent(heroId) { return Object.values(this.tree(heroId)).reduce((s, v) => s + v, 0); },
  left(heroId) { return this.points(heroId) - this.spent(heroId); },
  r(heroId, id) { return this.tree(heroId)[id] || 0; },
};

// ------------------------------------------------------------ the tree's rules (Dec 12: any hero's tree)
// B: a hero's ranks { nodeId: rank }; T: the hero's tree (content/skilltree.js)
const sumR = (B, l) => l.reduce((s, n) => s + (B[n.id] || 0), 0);
export const takenPath = (B, T) => T.paths.find((p) => B[p.id]);
export const takenEvo = (B, p) => p && p.evo.find((e) => B[e.id]);
export const takenEl = (B, e) => e && e.els.find((x) => B[x.id]);
export const trunkPts = (B, T) => sumR(B, T.trunk.nodes);
export const pathPts = (B, p) => (B[p.id] || 0) + sumR(B, p.nodes);
export const evoPts1 = (B, e) => (B[e.id] || 0) + sumR(B, e.nodes) + sumR(B, e.els);
const evoPts = (B, p) => p.evo.reduce((s, e) => s + evoPts1(B, e), 0);
// what a node still needs: [have, need, words], or null when it's open
export function need(B, id, T) {
  const f = T.INFO[id], n = T.NODES[id], p = f.p, r = (x) => B[x] || 0;
  const gate = (have, g, words) => (have >= g ? null : [have, g, words]);
  const parents = () => { const q = (n.req || []).find((x) => !r(x)); return q ? [0, 1, `Take ${T.NODES[q]?.n || q} first`] : null; };
  const first = (x) => [0, 1, `Take ${x.n} first`];
  switch (f.kind) {
    case 'trunk': return gate(trunkPts(B, T), ROWS.trunk[n.r] || 0, `points in ${T.trunk.name}`) || parents();
    case 'path': return gate(trunkPts(B, T), GATE.path, `points in ${T.trunk.name}`);
    case 'pnode': return !r(p.id) ? first(p) : gate(pathPts(B, p), ROWS.path[n.r] || 0, `points in ${p.n}`) || parents();
    case 'evo': return !r(p.id) ? first(p) : gate(trunkPts(B, T) + pathPts(B, p), GATE.evo, `points in ${T.trunk.name} and ${p.n}`);
    case 'enode': return !r(f.e.id) ? first(f.e) : gate(evoPts1(B, f.e), ROWS.evo[n.r] || 0, `points in ${f.e.n}`) || parents();
    case 'elem': return !r(f.e.id) ? first(f.e) : gate(evoPts1(B, f.e), ROWS.evo[EL_ROW], `points in ${f.e.n}`);
    case 'ult': return !takenEvo(B, p) ? [0, 1, 'Take a second evolve first'] : gate(trunkPts(B, T) + pathPts(B, p) + evoPts(B, p), GATE.ult, 'points in the tree');
    case 'unode': return r(p.ult.id) ? null : first(p.ult);
  }
  return null;
}
const valid = (B, T) => Object.keys(B).every((id) => !B[id] || !T.NODES[id] || !need(B, id, T));
// the other path, second evolve or element this one would replace
export function rival(B, id, T) {
  const f = T.INFO[id];
  if (f.kind === 'path') { const t = takenPath(B, T); return t && t !== f.p ? t : null; }
  if (f.kind === 'evo') { const t = takenEvo(B, f.p); return t && t !== f.e ? t : null; }
  if (f.kind === 'elem') { const t = takenEl(B, f.e); return t && t.id !== id ? t : null; }
  return null;
}
const ultAll = (p) => [p.ult, ...p.ult.nodes];
const evoAll = (e) => [e, ...e.nodes, ...e.els];
const clearPath = (B, p) => [p, ...p.nodes, ...p.evo.flatMap(evoAll), ...ultAll(p)].forEach((n) => delete B[n.id]);
const clearEvo = (B, p, e) => [...evoAll(e), ...ultAll(p)].forEach((n) => delete B[n.id]);
const KEY = ['path', 'evo'];
export function canAdd(heroId, id) {
  const T = treeOf(heroId), B = Ranger.tree(heroId), n = T.NODES[id];
  if (!n || (B[id] || 0) >= n.max || need(B, id, T)) return false;
  return Ranger.left(heroId) > 0 || !!rival(B, id, T);
}
export function canRemove(heroId, id) {
  const T = treeOf(heroId), B = Ranger.tree(heroId), f = T.INFO[id];
  if (!B[id] || !f) return false;
  if (KEY.includes(f.kind)) return true; // takes everything above it back with it
  B[id]--; const ok = valid(B, T); B[id]++;
  return ok;
}
// one point in (a path, second evolve or element replaces the other one, giving its points back). Returns a message or ''.
export function addPoint(heroId, id) {
  const T = treeOf(heroId), B = Ranger.tree(heroId), f = T.INFO[id];
  if (!canAdd(heroId, id)) return need(B, id, T) ? 'Still locked.' : Ranger.left(heroId) <= 0 ? 'No points left.' : '';
  let msg = '';
  const o = rival(B, id, T);
  if (o) {
    const before = Ranger.spent(heroId);
    if (f.kind === 'path') clearPath(B, o); else if (f.kind === 'evo') clearEvo(B, f.p, o); else delete B[o.id];
    msg = `Switched from ${o.n}: ${before - Ranger.spent(heroId)} point${before - Ranger.spent(heroId) === 1 ? '' : 's'} came back.`;
  }
  if (Ranger.left(heroId) <= 0) return 'No points left.';
  B[id] = (B[id] || 0) + 1;
  Meta.save();
  return msg;
}
// one point back (a path or second evolve: everything above it comes back too). Free in town.
export function removePoint(heroId, id) {
  const T = treeOf(heroId), B = Ranger.tree(heroId), f = T.INFO[id];
  if (!B[id]) return '';
  if (KEY.includes(f.kind)) {
    const before = Ranger.spent(heroId);
    if (f.kind === 'path') clearPath(B, f.p); else clearEvo(B, f.p, f.e);
    Meta.save();
    return `${T.NODES[id].n} taken back: ${before - Ranger.spent(heroId)} points came back.`;
  }
  if (!canRemove(heroId, id)) return 'Other points need this one.';
  if (--B[id] <= 0) delete B[id];
  Meta.save();
  return '';
}
export function resetTree(heroId) { const B = Ranger.tree(heroId), n = Ranger.spent(heroId); for (const k of Object.keys(B)) delete B[k]; Meta.save(); return n; }
// (Dec 12) a save's tree from before the rows: points that the new rows or links no longer allow come back (the
// points stay the hero's; the tree screen says so once)
export function settleTree(heroId) {
  const T = treeOf(heroId), B = Ranger.tree(heroId);
  let back = 0;
  for (let pass = 0; pass < 20; pass++) {
    const bad = Object.keys(B).filter((id) => B[id] && (!T.NODES[id] || need(B, id, T) || B[id] > T.NODES[id].max));
    if (!bad.length) break;
    for (const id of bad) { const n = T.NODES[id], keep = n && !need(B, id, T) ? n.max : 0; back += B[id] - keep; if (keep) B[id] = keep; else delete B[id]; }
  }
  if (back) Meta.save();
  return back;
}
