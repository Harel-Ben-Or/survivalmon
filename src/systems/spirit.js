// (1.56) The Spirit tree: the Spirit Shrine's 5th tab (the owner's pick B, Dec 15, with the owner's style feats and a
// pool per style): the tree, its rules and what it does in a run. Its page: ui/tree_ui.js SpiritUI. Saved inside the
// Shrine's save (Shrine.data.sp), so the cloud save and a player's reset carry it with the rest.
// One tree for the whole team with a page per attack style; each page holds 27 points: row 1 open; row 2 opens with 6
// points in row 1, row 3 with 12 in rows 1-2, the keystone (pick 1 of 2, 1 point) with 16 in rows 1-3.
// Pictures: PixelLab icons (mockups/set7/art), packed into assets/sprites/skills/spirit.png (tools/skill_icons.py spirit).
// Points: each style's feat (what that style's survivalmons did in runs, from the update on) gives 2 points a tier,
// up to 20, spent only on that style's page. A row opens with points in the rows above it (SP_GATES); the keystone
// is 1 point, 1 of 2, and swapping keystones is free. Taking points back is free in town.
// In a run: spiritAttack changes an attack's numbers (like the type cards in pet.js typedUp) and spiritMon a
// survivalmon's HP and Armor by its own style; the attacks read the rest (q.split, q.fork...) in entities/pet.js.
import { Shrine } from './shrine.js';
import { atkType } from '../content/species.js';


// node: [id, name, max, each point, at max]
export const SP_GATES = [0, 6, 12, 16]; // row 1, row 2, row 3, keystone: points in the rows above
export const SP_STYLES = ['shot', 'chain', 'area', 'charge', 'support'];
export const SP_PER_TIER = 2;
export const SP_TREE = {
  shot: {
    who: 'survivalmons that shoot',
    r1: [
      ['sh_p', 'Sharp shots', 5, '+6% damage', '+30% damage'],
      ['sh_f', 'Fletching', 5, 'shots fly 6% faster', 'shots fly 30% faster'],
      ['sh_t', 'Light frame', 5, '+4% Max HP', '+20% Max HP'],
    ],
    r2: [
      ['sh_a', 'Piercing tips', 3, 'shots go through 1 more foe', 'shots go through 3 more foes'],
      ['sh_b', 'Homing', 3, 'shots turn 10% harder toward foes', 'shots turn 30% harder toward foes'],
      ['sh_c', 'Quick draw', 3, '+4 Attack speed', '+12 Attack speed'],
    ],
    r3: [
      ['sh_d', 'Twin shot', 1, '+1 shot', '+1 shot'],
      ['sh_e', 'Deadeye', 1, '+10% Crit chance for shots', '+10% Crit chance for shots'],
    ],
    keys: [
      ['sh_k1', 'Split shot', 'On its first hit a shot splits into 2 small shots (40% damage each). Best in crowds.'],
      ['sh_k2', 'Sniper', 'Shots go through 2 more foes and crits hit 50% harder, but shoot 15% slower. Best on bosses.'],
    ],
  },
  chain: {
    who: 'survivalmons with lightning that jumps',
    r1: [
      ['ch_p', 'Charged', 5, '+6% damage', '+30% damage'],
      ['ch_f', 'Reach', 5, 'jumps reach 6% farther', 'jumps reach 30% farther'],
      ['ch_t', 'Insulated', 5, '+4% Max HP', '+20% Max HP'],
    ],
    r2: [
      ['ch_a', 'Extra arc', 3, '+1 jump', '+3 jumps'],
      ['ch_b', 'Static', 3, '4% chance to stun for 0.3 s', '12% chance to stun for 0.3 s'],
      ['ch_c', 'Spark', 3, 'each jump loses 3% less damage', 'each jump loses 9% less damage'],
    ],
    r3: [
      ['ch_d', 'Fork', 1, 'the first jump splits in 2', 'the first jump splits in 2'],
      ['ch_e', 'Overcharge', 1, 'every 5th zap hits twice as hard', 'every 5th zap hits twice as hard'],
    ],
    keys: [
      ['ch_k1', 'Storm web', '+3 jumps that reach 30% farther, but 15% less damage.'],
      ['ch_k2', 'Thunderhead', 'No jumps: each zap strikes 3× harder in a small blast.'],
    ],
  },
  area: {
    who: 'survivalmons that slam, lob or have an aura',
    r1: [
      ['ar_p', 'Heavy', 5, '+6% damage', '+30% damage'],
      ['ar_f', 'Wide', 5, '+3% size', '+15% size'],
      ['ar_t', 'Sturdy', 5, '+4% Max HP', '+20% Max HP'],
    ],
    r2: [
      ['ar_a', 'Lingering', 3, 'pools last 10% longer', 'pools last 30% longer'],
      ['ar_b', 'Shockwave', 3, 'slams knock foes 10% farther', 'slams knock foes 30% farther'],
      ['ar_c', 'Undertow', 3, 'areas slow foes 6%', 'areas slow foes 18%'],
    ],
    r3: [
      ['ar_d', 'Aftershock', 1, 'slams hit again 0.5 s later (40%)', 'slams hit again 0.5 s later (40%)'],
      ['ar_e', 'Pulse', 1, 'auras hurt 25% more often', 'auras hurt 25% more often'],
    ],
    keys: [
      ['ar_k1', 'Earthquake', 'Every 3rd slam or lob covers twice the area.'],
      ['ar_k2', 'Mire', 'Pools last twice as long, and pools and auras slow foes 25%.'],
    ],
  },
  charge: {
    who: 'survivalmons that roll through foes',
    r1: [
      ['cg_p', 'Ram', 5, '+6% damage', '+30% damage'],
      ['cg_f', 'Momentum', 5, 'rolls 4% faster', 'rolls 20% faster'],
      ['cg_t', 'Thick hide', 5, '+4% Max HP, +2% Armor', '+20% Max HP, +10% Armor'],
    ],
    r2: [
      ['cg_a', 'Taunt', 3, 'monsters go for it from 10% farther', 'monsters go for it from 30% farther'],
      ['cg_b', 'Bounce', 3, 'rolls knock foes 10% farther', 'rolls knock foes 30% farther'],
      ['cg_c', 'Rally', 3, 'heals 1% HP for each foe it rolls through', 'heals 3% HP for each foe it rolls through'],
    ],
    r3: [
      ['cg_d', 'Round trip', 1, 'rolls hit again on the way back', 'rolls hit again on the way back'],
      ['cg_e', 'Unstoppable', 1, "can't be hurt while rolling", "can't be hurt while rolling"],
    ],
    keys: [
      ['cg_k1', 'Juggernaut', '+50% Max HP and 25% less damage taken; pulls the foes near it.'],
      ['cg_k2', 'Blaze trail', 'Rolls leave fire on the ground for 2 s.'],
    ],
  },
  support: {
    who: 'survivalmons that heal and bless',
    r1: [
      ['su_p', 'Kind heart', 5, '+6% blessing and heal strength', '+30% blessing and heal strength'],
      ['su_f', 'Long blessing', 5, 'blessings last 0.2 s longer', 'blessings last 1 s longer'],
      ['su_t', 'Hardy', 5, '+4% Max HP', '+20% Max HP'],
    ],
    r2: [
      ['su_a', 'Quick blessing', 3, 'blessings come 4% more often', 'blessings come 12% more often'],
      ['su_b', 'Wide blessing', 3, 'its dust reaches 10% farther', 'its dust reaches 30% farther'],
      ['su_c', 'Mend', 3, 'heals bring back 1% more of your HP', 'heals bring back 3% more of your HP'],
    ],
    r3: [
      ['su_d', 'Shield', 1, 'blessings give the team a shield of 5% Max HP', 'blessings give the team a shield of 5% Max HP'],
      ['su_e', 'Battle hymn', 1, 'blessings also give +10 Attack speed', 'blessings also give +10 Attack speed'],
    ],
    keys: [
      ['su_k1', 'Guardian', "Blessings give a shield of 15% Max HP, the hero's too."],
      ['su_k2', 'War song', 'Blessings also give the team +20% Attack, but heal 30% less.'],
    ],
  },
};
// the five feats: what counts (only survivalmons of that style), and the 10 tiers. (1.57, Dec 16, the owner: "much harder to
// get") Set from the all-round bots of Dec 16 (mockups/balance/out7): a team built round that style reaches tier 1 in about an
// hour of play, tier 3 (row 2 opens) in 5, tier 6 (row 3) in 16, tier 8 (the keystone) in 30 and tier 10 in about 50.
// (1.56 had them all by 7 to 10 hours.) Chain had no bot data: 0.8 of the shots, as before.
export const SP_FEATS = {
  shot: { what: 'shots fired', tiers: [7e3, 3.5e4, 1.5e5, 3.7e5, 7e5, 1.05e6, 1.55e6, 2.2e6, 3e6, 4e6] },
  chain: { what: 'foes hit', tiers: [6e3, 3e4, 1.2e5, 3e5, 5.6e5, 8.4e5, 1.25e6, 1.75e6, 2.4e6, 3.2e6] },
  area: { what: 'damage done', tiers: [5e5, 1e8, 5e9, 4e11, 3e12, 6e12, 1.2e13, 2e13, 3.3e13, 5e13] },
  charge: { what: 'damage taken', tiers: [7e3, 4.5e4, 8e5, 1.4e7, 1.1e8, 2.5e8, 5e8, 8.5e8, 1.3e9, 1.9e9] },
  support: { what: 'HP healed', tiers: [1.5e4, 1.5e5, 4e5, 3e6, 1e7, 2e7, 3.5e7, 5.5e7, 8e7, 1.2e8] },
};
// every node of a style with its row (0, 1, 2) and its column on the board (5 columns: rows of 3 at 1-3, of 2 at 1 and 3)
export const spNodes = (t) => [SP_TREE[t].r1, SP_TREE[t].r2, SP_TREE[t].r3].flatMap((row, r) => row.map((n, i) => ({
  id: n[0], name: n[1], max: n[2], each: n[3], top: n[4], r, c: row.length === 2 ? [1, 3][i] : [1, 2, 3][i], t,
})));
export const spKeys = (t) => SP_TREE[t].keys.map((k) => ({ id: k[0], name: k[1], text: k[2], t }));
export const SP_INFO = Object.fromEntries(SP_STYLES.flatMap((t) => [...spNodes(t), ...spKeys(t).map((k) => ({ ...k, key: true, max: 1 }))].map((n) => [n.id, n])));
// each icon's cell in assets/sprites/skills/spirit.png, 11 to a row (64 px; tools/skill_icons.py spirit packs them in this
// order: every node and keystone as in SP_TREE, the five feats' medals, the tab's tree)
export const SP_COLS = 11;
export const SP_ART = Object.fromEntries([...Object.keys(SP_INFO), ...SP_STYLES.map((t) => `ft_${t}`), 'sp_tree'].map((id, i) => [id, i]));

const empty = () => ({ v: 1, feat: {}, nodes: {}, keys: {} });
// what each style's feat counts, from the run summary's numbers per survivalmon (Game.noteChar: runStats.chars)
const FEAT_FROM = { shot: 'shots', chain: 'zhits', area: 'dealt', charge: 'taken', support: 'healed' };

export const Spirit = {
  get d() { const S = Shrine.data; if (!S.sp || S.sp.v !== 1) S.sp = empty(); return S.sp; },
  feat(t) { return this.d.feat[t] || 0; },
  tier(t) { const n = this.feat(t); return SP_FEATS[t].tiers.filter((x) => n >= x).length; },
  earned(t) { return this.tier(t) * SP_PER_TIER; },
  key(t) { return this.d.keys[t] || null; },
  level(id) { const n = SP_INFO[id]; if (!n) return 0; return n.key ? (this.d.keys[n.t] === id ? 1 : 0) : this.d.nodes[id] || 0; },
  rowPts(t, r) { return spNodes(t).filter((n) => n.r === r).reduce((s, n) => s + this.level(n.id), 0); },
  above(t, r) { let s = 0; for (let i = 0; i < r; i++) s += this.rowPts(t, i); return s; },
  spent(t) { return this.above(t, 3) + (this.key(t) ? 1 : 0); },
  left(t) { return this.earned(t) - this.spent(t); },
  leftAll() { return SP_STYLES.reduce((s, t) => s + Math.max(0, this.left(t)), 0); },
  earnedAll() { return SP_STYLES.reduce((s, t) => s + this.earned(t), 0); },
  // a locked node: [points in the rows above, points needed]; null when open
  need(id) {
    const n = SP_INFO[id], r = n.key ? 3 : n.r, g = SP_GATES[r], have = this.above(n.t, r);
    return have >= g ? null : [have, g];
  },
  canAdd(id) {
    const n = SP_INFO[id];
    if (!n || this.need(id)) return false;
    if (n.key) return this.key(n.t) ? this.key(n.t) !== id : this.left(n.t) > 0; // (a swap costs nothing)
    return this.level(id) < n.max && this.left(n.t) > 0;
  },
  // a point can come back unless a row (or the keystone) below it would lose what opened it
  canRemove(id) {
    const n = SP_INFO[id];
    if (!n || !this.level(id)) return false;
    if (n.key) return true;
    for (let r = n.r + 1; r <= 3; r++) {
      const used = r === 3 ? !!this.key(n.t) : this.rowPts(n.t, r) > 0;
      if (used && this.above(n.t, r) - 1 < SP_GATES[r]) return false;
    }
    return true;
  },
  // returns a message for the panel ('' = done)
  add(id) {
    const n = SP_INFO[id];
    if (!n) return '';
    if (this.canAdd(id)) {
      if (n.key) { const was = this.key(n.t); this.d.keys[n.t] = id; Shrine.save(); return was ? `Switched to ${n.name}.` : ''; }
      this.d.nodes[id] = this.level(id) + 1; Shrine.save(); return '';
    }
    if (n.key && this.key(n.t) === id) return 'Taken.';
    const q = this.need(id);
    if (q) return `Needs ${q[1]} points in the rows above (you have ${q[0]}).`;
    if (!n.key && this.level(id) >= n.max) return 'This one is full.';
    return this.earned(n.t) ? 'No points left in this style: its feat gives more.' : 'No points here yet: this style\'s feat gives them.';
  },
  remove(id) {
    const n = SP_INFO[id];
    if (!this.canRemove(id)) return this.level(id) ? 'Take back points from the rows below first.' : '';
    if (n.key) delete this.d.keys[n.t]; else { this.d.nodes[id]--; if (!this.d.nodes[id]) delete this.d.nodes[id]; }
    Shrine.save();
    return '';
  },
  resetStyle(t) {
    const n = this.spent(t);
    for (const x of spNodes(t)) delete this.d.nodes[x.id];
    delete this.d.keys[t];
    Shrine.save();
    return n;
  },
  // a page that no longer fits its rules (more spent than earned, a row without what opens it): every point back
  settle() {
    let back = 0;
    for (const t of SP_STYLES) {
      const bad = this.spent(t) > this.earned(t) || [1, 2, 3].some((r) => (r === 3 ? !!this.key(t) : this.rowPts(t, r) > 0) && this.above(t, r) < SP_GATES[r])
        || spNodes(t).some((n) => this.level(n.id) > n.max) || (this.key(t) && !spKeys(t).some((k) => k.id === this.key(t)));
      if (bad) back += this.resetStyle(t);
    }
    return back;
  },
  // a run's end: each survivalmon adds to its style's feat. Returns the styles whose tier went up: [{ t, from, to }]
  addRun(runStats) {
    const C = runStats?.chars || {}, before = Object.fromEntries(SP_STYLES.map((t) => [t, this.tier(t)])), add = {};
    for (const [k, c] of Object.entries(C)) {
      if (k === 'hero' || !c.species) continue;
      const t = atkType(c.species), v = c[FEAT_FROM[t]] || 0;
      if (t && v > 0) add[t] = (add[t] || 0) + v;
    }
    for (const [t, v] of Object.entries(add)) this.d.feat[t] = Math.round(this.feat(t) + v);
    Shrine.save();
    return SP_STYLES.filter((t) => this.tier(t) > before[t]).map((t) => ({ t, from: before[t], to: this.tier(t) }));
  },
};

// ---------------------------------------------------------------- in a run
const L = (id) => Spirit.level(id);
const AREA_R = { aura: 30, slam: 36, lobber: 22 };
// An attack's numbers with its style's tree (q: a copy, already with its tier and this run's type cards)
export function spiritAttack(q, arch, type) {
  if (type === 'shot') {
    q.dmg *= 1 + 0.06 * L('sh_p');
    if (L('sh_f')) q.speed = (q.speed || 150) * (1 + 0.06 * L('sh_f'));
    q.pierce = (q.pierce || 0) + L('sh_a') + (L('sh_k2') ? 2 : 0);
    if (L('sh_b')) q.homing = (q.homing || 1.5) * (1 + 0.1 * L('sh_b')); // (a shot that didn't turn at all starts to)
    q.cd /= (1 + 0.04 * L('sh_c')) * (L('sh_k2') ? 0.85 : 1);
    if (L('sh_d')) q.count = (q.count || 1) + 1;
    if (L('sh_e')) q.critAdd = 0.1;
    if (L('sh_k1')) q.split = true;
    if (L('sh_k2')) q.critMultAdd = 0.5;
  } else if (type === 'chain') {
    q.dmg *= (1 + 0.06 * L('ch_p')) * (L('ch_k1') ? 0.85 : 1);
    q.reach = 1 + 0.06 * L('ch_f') + (L('ch_k1') ? 0.3 : 0);
    q.chains = (q.chains || 3) + L('ch_a') + (L('ch_k1') ? 3 : 0);
    q.stunChance = 0.04 * L('ch_b');
    q.fall = 0.03 * L('ch_c');
    q.fork = !!L('ch_d'); q.over = !!L('ch_e'); q.thunder = !!L('ch_k2');
    q.sp = true; // (its hits count for the Chain feat)
  } else if (type === 'area') {
    q.dmg *= 1 + 0.06 * L('ar_p');
    if (L('ar_f')) q.radius = (q.radius || AREA_R[arch] || 30) * (1 + 0.03 * L('ar_f'));
    if (arch === 'lobber') q.dur = (q.dur || 3) * (1 + 0.1 * L('ar_a')) * (L('ar_k2') ? 2 : 1);
    if (arch === 'slam' && L('ar_b')) q.knock = (q.knock || 200) * (1 + 0.1 * L('ar_b'));
    const slow = Math.max(0.06 * L('ar_c'), L('ar_k2') && arch !== 'slam' ? 0.25 : 0);
    if (slow) q.slowK = slow;
    if (arch === 'slam' && L('ar_d')) q.after = true;
    if (arch === 'aura' && L('ar_e')) q.tick = (q.tick || 0.5) * 0.8;
    if (L('ar_k1') && arch !== 'aura') q.quake = true;
  } else if (type === 'charge') {
    q.dmg *= 1 + 0.06 * L('cg_p');
    if (L('cg_f')) { const k = 1 + 0.04 * L('cg_f'); q.speed = (q.speed || 220) * k; q.time = (q.time || 0.6) / k; } // the same distance, sooner back
    if (L('cg_b')) q.knock = (q.knock || 100) * (1 + 0.1 * L('cg_b'));
    q.rally = 0.01 * L('cg_c'); q.trip = !!L('cg_d'); q.blaze = !!L('cg_k2');
  } else if (type === 'support') {
    const k = 1 + 0.06 * L('su_p'), war = !!L('su_k2'), b = q.bless;
    if (q.heal) q.heal *= k * (war ? 0.7 : 1);
    if (L('su_b')) q.radius = (q.radius || 30) * (1 + 0.1 * L('su_b'));
    q.reachK = 1 + 0.1 * L('su_b');
    if (b) {
      q.bless = { ...b, heal: b.heal * k * (war ? 0.7 : 1), dmg: (b.dmg || 0) * k + (war ? 0.2 : 0), haste: (b.haste || 0) * k + (L('su_e') ? 0.09 : 0), def: (b.def || 0) * k,
        dur: (b.dur || 4) + 0.2 * L('su_f'), cd: b.cd / (1 + 0.04 * L('su_a')), shield: L('su_k1') ? 0.15 : L('su_d') ? 0.05 : 0, shieldHero: !!L('su_k1') };
    }
    q.mend = 0.01 * L('su_c');
  }
  return q;
}
// A survivalmon's HP, Armor and more from the tree of its own style (its first attack's)
export function spiritMon(species) {
  const t = atkType(species), o = { hp: 0, arm: 0, hurtK: 1, tauntK: 1, still: false, pull: false };
  const hpNode = { shot: 'sh_t', chain: 'ch_t', area: 'ar_t', charge: 'cg_t', support: 'su_t' }[t];
  if (hpNode) o.hp = 0.04 * L(hpNode);
  if (t === 'charge') {
    o.arm = 0.02 * L('cg_t');
    o.tauntK = 1 + 0.1 * L('cg_a');
    o.still = !!L('cg_e');
    if (L('cg_k1')) { o.hp += 0.5; o.hurtK = 0.75; o.pull = true; }
  }
  return o;
}
