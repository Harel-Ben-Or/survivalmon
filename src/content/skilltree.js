// (Dec 12) Every hero's skill tree. A hero's spec (content/archer_tree.js for You, content/hero_trees.js for the four
// friends) becomes a tree here: its basics, three paths (the weapon's first evolves), each path's three second
// evolves (with an element row: the weapon's final forms) and the path's ultimate, every node indexed by id.
// The points' rules: systems/ranger.js. What the nodes do in a run: systems/treefx.js. The screen: ui/tree_ui.js.
//
// The shape: 125 points (100 Ranger Ranks + 25 bonus). A path needs 25 points in the basics, a second evolve 70 in
// the basics and its path, the ultimate 100 in the tree. Inside each part, rows open at points spent in that part
// (ROWS), and a node needs a point in its parent(s) first (n.req), drawn as a line on the tree screen.
import ARCHER from './archer_tree.js';
import { HERO_SPECS } from './hero_trees.js';
import { BOW } from './trees/bow.js';
import { BOOMERANG } from './trees/boomerang.js';
import { SPEAR } from './trees/spear.js';
import { WAND } from './trees/wand.js';
import { SLING } from './trees/sling.js';
import { ELEMENTS, ELEMENT_IDS } from './wcore.js';

export const WEAPON_TREES = { bow: BOW, boomerang: BOOMERANG, pitchfork: SPEAR, emberwand: WAND, sling: SLING };
export const GATE = { path: 25, evo: 70, ult: 100 }, MAXPTS = 125;
// the points a row needs in its part: basics rows 0-3; a path's rows 1-4 (row 0 is the path); an evolve's rows 1-3
// and row 4, the element
export const ROWS = { trunk: [0, 5, 12, 20], path: [0, 0, 4, 10, 18], evo: [0, 0, 3, 7, 10] };
export const EL_ROW = 4;

// a node's number at rank r (k per rank, or k[r - 1] when it's a list)
export const nodeVal = (n, r) => (n.k == null ? null : Array.isArray(n.k) ? n.k[Math.max(0, Math.min(n.k.length, r) - 1)] : +(n.k * r).toFixed(2));
// a node's text at rank r (at least 1)
export const nodeText = (n, r) => n.d.replace('#', String(nodeVal(n, Math.max(1, r))));

function build(spec) {
  const W = WEAPON_TREES[spec.weapon];
  const T = { hero: spec.hero, weapon: spec.weapon, W, trunk: spec.trunk, paths: [], NODES: {}, INFO: {}, archer: spec.hero === 'rowan' };
  T.trunk.id = 'trunk';
  const put = (n, info) => { T.NODES[n.id] = n; T.INFO[n.id] = info; n.icon ||= n.id; n.req ||= []; };
  T.trunk.nodes.forEach((n) => put(n, { kind: 'trunk', c: T.trunk.c }));
  for (const ps of spec.paths) {
    const R1 = W.r1[ps.key];
    const p = Object.assign(ps, { n: ps.n || R1.name, d: ps.d || R1.desc, max: 1, i: ps.i || 'bow' });
    put(p, { kind: 'path', p, c: p.c });
    p.nodes.forEach((n) => put(n, { kind: 'pnode', p, c: p.c }));
    for (const e of p.evo) {
      const R2 = R1.r2[e.key];
      Object.assign(e, { n: e.n || R2.name, d: e.d || R2.desc, max: 1, i: e.i || 'bow' });
      put(e, { kind: 'evo', p, e, c: p.c });
      e.nodes.forEach((n) => put(n, { kind: 'enode', p, e, c: p.c }));
      // the element row: the weapon's final forms (the same as Lv 12 in a run without a tree)
      e.els = ELEMENT_IDS.filter((el) => R2.finals?.[el]).map((el, i) => ({
        id: `${e.id}_${el}`, el, n: R2.finals[el].name, d: `${ELEMENTS[el].name}: ${R2.finals[el].desc}`, max: 1, k: null,
        r: EL_ROW, c: i, icon: 'el_' + el, color: ELEMENTS[el].color, req: [] }));
      e.els.forEach((n) => put(n, { kind: 'elem', p, e, c: p.c }));
    }
    const u = p.ult;
    u.max = 1; u.i ||= 'starseed';
    const chId = u.id.replace(/_ult$/, '_uch');
    if (!u.nodes.some((n) => n.id === chId)) u.nodes.unshift({ id: chId, n: 'Charge', i: 'starseed', max: 5, k: 5, d: 'The ultimate meter fills #% faster.' });
    u.nodes.forEach((n, i) => { n.r = 1; n.c = 0.5 + i; if (n.id === chId) n.icon = 'ult_charge'; });
    put(u, { kind: 'ult', p, c: p.c });
    u.nodes.forEach((n) => put(n, { kind: 'unode', p, c: p.c }));
    T.paths.push(p);
  }
  return T;
}

export const SKILL_TREES = {};
for (const spec of [ARCHER, ...HERO_SPECS]) SKILL_TREES[spec.hero] = build(spec);
export const TREE_HEROES = Object.keys(SKILL_TREES);
// the tree of a hero (the archer's when there's none)
export const treeOf = (heroId) => SKILL_TREES[heroId] || SKILL_TREES.rowan;
// every picture the trees use (tools/skill_icons.py missing)
export function iconIds() {
  const s = new Set();
  for (const T of Object.values(SKILL_TREES)) for (const n of Object.values(T.NODES)) s.add(n.icon);
  return [...s];
}
// what each picture shows (tools/skill_icons.py: the PixelLab prompts)
export function iconArt() {
  const o = {};
  for (const T of Object.values(SKILL_TREES)) for (const n of Object.values(T.NODES)) if (n.art && !o[n.icon]) o[n.icon] = n.art;
  return o;
}
