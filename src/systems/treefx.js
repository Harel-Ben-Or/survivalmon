// (1.34) What a hero's skill tree does in a run (content/skilltree.js; points spent in town, systems/ranger.js).
// (Dec 12) Every hero has a tree. The archer's nodes keep their own code (by id, below); the four friends' nodes say
// what they do in n.fx, a small set of effects this file runs for any weapon:
//   fx.w   the weapon's stats (dmgPct, dmgAdd, cdPct, add, mul, step, crit, critDmg)
//   fx.h   the hero's own stats (the same keys as the level-up cards: haste, crit, maxHp, petPower...)
//   fx.c   more weapon damage to some foes (boss, execute, still, moving, crowd, near, far, slowed)
//   fx.o   what a weapon hit does (slowHit, slowCrit, stunCrit, markHit, markCrit, burnHit)
//   fx.t   the team (petHaste, petHasteMove, petDmg, petBoss, petGuard, petRegen, petKillHeal, slowOnPet, petSpeed)
//   fx.p   you (dodge, guard, killRush, reload, dashShots, critEvery, quiver, berry, rerolls, catch, secondWind)
//   fx.u   the ultimate's numbers
// Every tree's second evolve also has an element row (the weapon's final forms). The parts:
//  - treeBowStats: the weapon's stats from the path, the second evolve, its element and the nodes (evolve.js wStats
//    calls it instead of the weapon's run levels: a hero with a tree gets no weapon cards in runs)
//  - treeHeroMods: the hero's own stats from the tree
//  - treeCards: the run cards the tree adds
//  - treeHooks: everything that happens in a run, registered with the gear sets' hooks (systems/setfx.js makeFx)
import { treeOf, nodeVal, WEAPON_TREES } from '../content/skilltree.js';
import { PATH_KEY, EVO_KEY } from '../content/archer_tree.js';
import { wHit, biggestGroup } from '../content/wcore.js';
import { Ranger } from './ranger.js';
import { rand, TAU } from '../core/util.js';
import { Audio } from '../core/audio.js';

export { PATH_KEY, EVO_KEY };

// (Dec 12, the user's OK after the 102-run bench) each path's balance on top of its own numbers: dmg multiplies the
// weapon's damage (its ultimate and everything made from st.dmg follow), trail the magic ground's damage, boss the
// path's hits on bosses. Twin Throw won every run doing 96% of the damage; these five lasted 4:30 to 6:40 where the
// rest lasted 8 to 12 minutes; Sweep outlived everything but couldn't finish the bosses.
export const PATH_TUNE = {
  bo_t: { dmg: 0.75 },            // Rowan, Twin Throw
  wa_t: { dmg: 1.3, trail: 2.5 }, // Lyra, Spark Trail
  l: { dmg: 1.5 },                // You, Longshot
  wa_s: { dmg: 1.4 },             // Lyra, Spark Swarm
  sl_r: { dmg: 1.4 },             // Pip, Boulder
  sp_l: { dmg: 1.4 },             // Bram, Long Thrust
  sp_s: { boss: 1.5 },            // Bram, Sweep
};

// The tree a hero brings to a run (a copy of its ranks that knows whose it is), or null (no tree)
export function treeFor(heroId) {
  if (!Ranger.hasTree(heroId)) return null;
  const B = { ...Ranger.tree(heroId) };
  Object.defineProperty(B, 'hero', { value: heroId, enumerable: false });
  return B;
}
const TT = (B) => treeOf(B?.hero || 'rowan');
// a node's number at the ranks taken (0 when none)
export const tv = (B, id) => { const n = B && B[id] ? TT(B).NODES[id] : null; return n ? nodeVal(n, B[id]) ?? 1 : 0; };
export const pathOf = (B) => (B ? TT(B).paths.find((p) => B[p.id]) || null : null);
export const evoOf = (B) => { const p = pathOf(B); return p ? p.evo.find((e) => B[e.id]) || null : null; };
export const elOf = (B) => { const e = evoOf(B); return e ? e.els.find((x) => B[x.id]) || null : null; };
export const ultOf = (B) => { const p = pathOf(B); return p && B[p.ult.id] ? p : null; };
// the generic effects taken: { w: [[node, v, info]], h: {key: v}, c: {}, o: {}, t: {}, p: {}, u: {} }
const PCT_H = new Set(['haste', 'crit', 'critMult', 'speed', 'area', 'hpPct', 'might', 'armorPct', 'regenPct', 'magnet', 'luck', 'growth', 'petPower', 'projSpeed', 'duration', 'burn', 'lightning', 'petXp']);
export function treeSums(B) {
  const G = { w: [], h: {}, c: {}, o: {}, t: {}, p: {}, u: {} };
  if (!B) return G;
  const T = TT(B);
  for (const id of Object.keys(B)) {
    const n = T.NODES[id], f = n?.fx;
    if (!f || !B[id]) continue;
    const v = nodeVal(n, B[id]) ?? 1;
    if (f.w) G.w.push([n, v, T.INFO[id]]);
    if (f.h) G.h[f.h] = (G.h[f.h] || 0) + (PCT_H.has(f.h) ? v / 100 : v);
    for (const k of ['c', 'o', 't', 'p', 'u']) {
      if (!f[k]) continue;
      if (f[k] === 'critEvery') G.p.critEvery = Math.min(G.p.critEvery || 99, v);
      else G[k][f[k]] = (G[k][f[k]] || 0) + v;
    }
  }
  return G;
}

// ------------------------------------------------------------ the weapon
// s: the weapon's base stats (T.base), changed in place; W: the weapon's own tree (content/trees/*.js)
export function treeBowStats(B, s, W) {
  const T = TT(B);
  if (T.archer) archerBow(B, s, W); else friendWeapon(B, s, W);
  const G = treeSums(B), el = elOf(B);
  if (el) s.el = el.el; // the element row: the weapon's final form
  const PT = PATH_TUNE[pathOf(B)?.id];
  if (PT?.dmg) s.dmg *= PT.dmg;
  if (PT?.trail && s.trailDps) s.trailDps *= PT.trail;
  // what the generic nodes give the weapon's own timing (the hooks read these from the weapon's stats)
  if (G.p.killRush) s.killRush = (s.killRush || 0) + G.p.killRush / 100;
  if (G.p.reload) s.reload = (s.reload || 0) + G.p.reload / 100;
  if (G.p.quiver) s.quiverK = (s.quiverK || 0) + G.p.quiver / 100;
  if (G.p.dashShots) s.dashShots = (s.dashShots || 0) + G.p.dashShots;
  s.tree = B;
  return s;
}
export const treeWeaponStats = treeBowStats;
// the four friends: the path and second evolve are the weapon's own evolves; nodes change its numbers
function friendWeapon(B, s, W) {
  const p = pathOf(B), e = evoOf(B), R1 = p && W.r1[p.key], R2 = e && R1?.r2?.[e.key];
  if (R1) { R1.apply(s); s.r1 = p.key; }
  if (R2) { R2.apply(s); s.r2 = e.key; }
  const G = treeSums(B).w;
  for (const [n, , f] of G) if (n.fx.w === 'step') (f.kind === 'enode' ? R2 : R1)?.steps?.[n.fx.lv]?.apply?.(s);
  for (const [n, v] of G) {
    const k = n.fx.key;
    if (n.fx.w === 'dmgAdd') s.dmg += v;
    else if (n.fx.w === 'add') s[k] = (s[k] || 0) + v;
    else if (n.fx.w === 'crit') s.critAdd = (s.critAdd || 0) + v / 100;
    else if (n.fx.w === 'critDmg') s.critMultAdd = (s.critMultAdd || 0) + v / 100;
  }
  for (const [n, v] of G) {
    const k = n.fx.key;
    if (n.fx.w === 'dmgPct') s.dmg *= 1 + v / 100;
    else if (n.fx.w === 'cdPct') s.cd /= 1 + v / 100;
    else if (n.fx.w === 'mul' && typeof s[k] === 'number') s[k] *= 1 + v / 100;
  }
}
// the archer: the nodes by id (1.34)
function archerBow(B, s, T) {
  const v = (id) => tv(B, id), p = pathOf(B), e = evoOf(B);
  s.dmg *= 1 + v('t_fl') / 100;
  s.range += v('t_lb');
  s.speed *= 1 + v('t_sa') / 100;
  if (!p) return;
  const R1 = T.r1[PATH_KEY[p.id]];
  R1.apply(s);
  s.r1 = PATH_KEY[p.id];
  if (p.id === 'v') {
    s.n += v('v_wf'); s.dmg += v('v_bt'); s.pierce += v('v_pf');
    s.quiverK = v('v_eq') / 100; s.splitN = v('v_sn'); s.rally = v('v_ra') / 100; s.herdK = v('v_th') / 100;
    s.crowdCtl = !!B.v_cc; s.markFan = v('v_mf') / 100; s.reload = v('v_rl') / 100; s.hail = v('v_hl') / 100;
  } else if (p.id === 'l') {
    s.dmg += v('l_hd'); s.r *= 1 + v('l_bh') / 100; s.cd /= 1 + v('l_sd') / 100; s.critMultAdd = (s.critMultAdd || 0) + v('l_sa') / 100;
    s.bounty = v('l_bg') / 100; s.range += v('l_ee'); s.patience = v('l_pt') / 100; s.markPrey = v('l_mp') / 100;
    s.pinned = v('l_pn') / 100; s.skewer = v('l_sk') / 100; s.trophies = !!B.l_tr;
  } else if (p.id === 'q') {
    s.cd /= 1 + v('q_qf') / 100; s.critAdd = (s.critAdd || 0) + v('q_se') / 100; s.dmg *= 1 + v('q_la') / 100;
    if (B.q_ts) s.n += 1;
    s.dashShots = v('q_ds'); s.packSpeed = v('q_ps') / 100; s.killRush = v('q_kr') / 100; s.momentum = v('q_mo') / 100;
  }
  if (e) {
    const R2 = R1.r2[EVO_KEY[e.id]];
    R2.apply(s);
    s.r2 = EVO_KEY[e.id];
    switch (e.id) {
      case 'v_rain': s.rainN += v('r_mr'); if (B.r_dp) s.rainEvery = v('r_dp'); s.rainK = 1 + v('r_hd') / 100; s.rainDance = v('r_dn') / 100; s.soak = v('r_sk') / 100; s.rainR = 1 + v('r_wr') / 100; break;
      case 'v_split': s.shards += v('s_ms'); s.shardK *= 1 + v('s_ss') / 100; s.shardPierce += v('s_ps'); s.shrapnel = v('s_sp') / 100; s.sharedPrey = v('s_sh') / 100; s.chainShatter = v('s_cs') / 100; break;
      case 'v_ring': s.ringN += v('g_br'); s.ringEvery = Math.max(1.5, s.ringEvery - v('g_qr')); s.ringPierce += v('g_rp'); s.ringK = 1 + v('g_hr') / 100; s.guardRing = v('g_gr'); s.ringRest = v('g_rr'); break;
      case 'l_wind': s.knock *= 1 + v('w_gl') / 100; if (B.w_dz) s.daze = v('w_dz'); s.dmg *= 1 + v('w_hw') / 100; s.tailwind = v('w_tw') / 100; s.wallSlam = v('w_ws') / 100; break;
      case 'l_blast': s.blastR *= 1 + v('b_bb') / 100; if (B.b_sb) s.blast2 = true; s.blastK = 1 + v('b_pw') / 100; s.aftershock = v('b_as'); s.cluster = v('b_cl'); s.safeBlast = v('b_sf') / 100; s.blast2R = 1 + v('b_lf') / 100; break;
      case 'l_hunt': s.huntMult += v('h_th') / 100; s.cd /= 1 + v('h_qh') / 100; s.calledShot = v('h_cs') / 100; s.execute = v('h_ex') / 100; s.weakSpot = v('h_ws') / 100; break;
      case 'q_rico': s.bounces += v('c_mb'); s.bounceUp += v('c_bb') / 100; s.bounceK = 1 + v('c_bp') / 100; s.teamBounce = v('c_tb') / 100; s.bounceR = 110 + v('c_lb'); s.bounceCrit = v('c_sb') / 100; break;
      case 'q_luck': s.critAdd = (s.critAdd || 0) + v('k_ls') / 100; if (B.k_dl) s.luckyN = 2; s.critMultAdd = (s.critMultAdd || 0) + v('k_lp') / 100; s.cloverK = 1 + v('k_cl') / 100; s.luckyPack = v('k_pk') / 100; s.luckyFind = v('k_lf') / 100; break;
      case 'q_hawk': s.hawkCap += v('e_hs') / 100; s.dmg *= 1 + v('e_st') / 100; s.cd /= 1 + v('e_fh') / 100; s.hawkCall = v('e_hc') / 100; s.hawkKeep = v('e_kp'); s.talonCrit = v('e_tc') / 100; break;
    }
  }
}

// ------------------------------------------------------------ the hero
export function treeHeroMods(B) {
  if (!B) return {};
  const v = (id) => tv(B, id), m = {};
  const add = (k, x) => { if (x) m[k] = (m[k] || 0) + x; };
  if (TT(B).archer) {
    add('haste', v('t_sh') / 100); add('crit', v('t_ke') / 100); add('critMult', v('t_st') / 100); add('maxHp', v('t_sv'));
    add('speed', v('v_rp') / 100 + v('q_ff') / 100);
  }
  for (const [k, x] of Object.entries(treeSums(B).h)) add(k, x);
  return m;
}

// ------------------------------------------------------------ run cards the tree adds
// (shown among the hero cards; `max` times a run at most). key/base: like content/heroes.js UPGRADES.
export const TREE_CARDS = {
  v_qc: { id: 'tc_quiver', name: 'Extra Quiver', icon: 'bag', base: 1, key: 'amount', round: true, noRarity: true, w: 6, max: 1, fmt: (v) => `+${v} arrow` },
  v_rc: { id: 'tc_rapid', name: 'Rapid Volley', icon: 'it_swift', base: 0.10, key: 'haste', w: 7, max: 3, fmt: (v) => `+${Math.round(v * 100)}% attack speed` },
  l_bc: { id: 'tc_biggame', name: 'Big Game', icon: 'it_power', base: 0.15, key: 'bossDmg', w: 7, max: 3, fmt: (v) => `+${Math.round(v * 100)}% damage to bosses` },
  l_dc: { id: 'tc_deadeye', name: 'Deadeye', icon: 'up_crit', base: 0.04, key: 'crit', w: 7, max: 3, fmt: (v) => `+${Math.round(v * 100)}% crit chance` },
  q_hc: { id: 'tc_hair', name: 'Hair Trigger', icon: 'it_swift', base: 0.08, key: 'haste', w: 7, max: 3, fmt: (v) => `+${Math.round(v * 100)}% attack speed` },
  q_sc: { id: 'tc_sharp', name: 'Sharpshooter', icon: 'mirror', base: 0.05, key: 'crit', w: 7, max: 3, fmt: (v) => `+${Math.round(v * 100)}% crit chance` },
};
// a friend's card (n.card): { name, icon, key, base, max, w, fmt: '+{v}% attack speed' }
const cardOf = (n) => {
  const c = n.card, pct = /%/.test(c.fmt || '');
  return { id: 'tc_' + n.id, name: c.name, icon: c.icon || 'it_power', base: c.base, key: c.key, w: c.w || 7, max: c.max || 3,
    round: !pct, noRarity: !pct, fmt: (v) => (c.fmt || '+{v}').replace('{v}', pct ? String(Math.round(v * 100)) : String(+(+v).toFixed(2))) };
};
export const treeCards = (B) => {
  if (!B) return [];
  const T = TT(B), out = [];
  for (const id of Object.keys(B)) { if (!B[id]) continue; if (T.archer && TREE_CARDS[id]) out.push(TREE_CARDS[id]); else if (T.NODES[id]?.card) out.push(cardOf(T.NODES[id])); }
  return out;
};

// ------------------------------------------------------------ the ultimates
// The meter fills by hits (yours and your mons'); a full meter lets you fire it (the ★ button, Q, or Auto).
// (1.34, round 8 bots) and never faster than ULT_WAIT seconds from the last ultimate's end (Charge makes both quicker):
// late in a run the hits alone filled it 4-9 times a minute, so the ultimate was on most of the time.
export const ULT_HITS = 260, ULT_WAIT = 30;
export const STAMPEDE_SAFE = 2; // (1.34) Stampede keeps you from all harm only for its first 2 s
export const ULTS = {
  v: { name: 'Pack Volley', dur: 8, color: '#74c95a' },
  l: { name: 'Trophy Hunt', dur: 10, color: '#62b4f2' },
  q: { name: 'Stampede', dur: 6, color: '#ffa04a' },
};
// (Dec 12) the friends' ultimates: what each kind shows (effects in content/vfx_data.js) and its weapon's shot
const ULT_FX = {
  storm: { burst: 'evo_aurorafae' }, giant: { burst: 'slam_cragowl' }, pack: { burst: 'evo_solarfly' },
  rain: { burst: 'evo_stardustwing', hit: 'evo_asteron' }, quake: { burst: 'evo_mossgiant', hit: 'evo_titanowl' },
  spin: { burst: 'evo_nightbramble', hit: 'mw_claw' }, guard: { burst: 'mw_shield_break', loop: 'mw_shield', hit: 'slam_anchorfin' },
  party: { burst: 'evo_daybloom', hit: 'mw_halo' }, frenzy: { burst: 'evo_glimmerwyrm' }, field: { burst: 'evo_reverimoth', loop: 'zone_hypnewt' },
};
const SHOT = { bow: 'p_arrow', boomerang: 'p_boomerang', sling: 'p_pebble', emberwand: 'p_imp_fire', pitchfork: 'p_arrow' };
// what lands in a rain: the weapon's own look (a small rain: a pebble's hit)
const RAIN_HIT = { pitchfork: 'evo_celestowl', emberwand: 'evo_asteron', sling: 'zap_metal', boomerang: 'evo_asteron', bow: 'evo_asteron' };
// an ultimate's numbers with its upgrades: p (the spec's params) + fx.u nodes. Sizes and damage grow by v%,
// percentages (def, heal, regen, haste, dmg, slow) and counts and seconds add v, `every` comes v% more often.
const U_MUL = new Set(['k', 'R', 'size', 'r']), U_ADD = new Set(['def', 'heal', 'regen', 'haste', 'dmg', 'slow']);
function ultParams(B, p) {
  const P = { ...(p.ult.p || {}) }, u = treeSums(B).u;
  for (const [k, v] of Object.entries(u)) {
    if (k === 'every') P.every = (P.every || 1) / (1 + v / 100);
    else if (U_MUL.has(k)) P[k] = (P[k] || 1) * (1 + v / 100);
    else if (U_ADD.has(k)) P[k] = (P[k] || 0) + v;
    else P[k] = (P[k] || 0) + v;
  }
  return P;
}

// ------------------------------------------------------------ in a run
// on(kind, fn) registers a hook (see makeFx); X: makeFx's helpers. Returns true when the tree does anything.
export function treeHooks(g, on, X) {
  const B = g.player?.main?.tree;
  if (!B) return false;
  const T = TT(B), G = treeSums(B);
  const v = (id) => tv(B, id), P = () => g.player, now = () => g.time;
  const pets = () => P().pets.filter((p) => !p.fainted && !p.carriedBy);
  const slow = (e, k, t = 1) => { if (k <= 0) return; e.slowK = Math.max(e.slowT > 0 ? e.slowK || 0 : 0, Math.min(0.8, k)); e.slowT = Math.max(e.slowT || 0, t); };
  const ult = ultOf(B);
  const C = G.c, O = G.o, TM = G.t, PP = G.p;
  // how many foes are within r of you (counted at most 4 times a second)
  let cN = 0, cT = -1, cR = 0;
  const crowd = (r) => { if (now() - cT < 0.25 && cR === r) return cN; cT = now(); cR = r; let n = 0; g.enemiesInRadius(P().x, P().y, r, (e) => { if (!e.hidden && !e.fainted) n++; }); return (cN = n); };
  g.treeCrowd = crowd;

  // --- your survivalmons' hits: marks, stacks and Lucky Pack (dmgK runs for every hit; o.pet = a mon's)
  const packHunt = v('t_ph') / 100 + (O.markHit || 0) / 100, herding = v('t_hd') / 100 + (TM.slowOnPet || 0) / 100;
  const dist = (e) => Math.hypot(e.x - P().x, e.y - P().y), bossTune = PATH_TUNE[pathOf(B)?.id]?.boss || 0;
  on('dmgK', (e, o) => {
    if (!(o.pet || o.petRef)) {
      let k = 1;
      if (o.src === 'main') {
        e.arrowT = now();
        if (P().bonus.bossDmg && e.boss) k *= 1 + P().bonus.bossDmg;
        // (Dec 12) the friends' damage nodes (the archer's are in its bow code)
        if (C.boss && (e.boss || e.elite)) k *= 1 + C.boss / 100;
        if (bossTune && e.boss) k *= bossTune;
        if (C.execute && e.hp < 0.25 * (e.maxHp || e.hp)) k *= 1 + C.execute / 100;
        if (C.still && P().stillT >= 1) k *= 1 + C.still / 100;
        if (C.moving && P().moveT > 0) k *= 1 + Math.min(C.moving, Math.floor(P().moveT)) / 100;
        if (C.crowd && crowd(90) >= 10) k *= 1 + C.crowd / 100;
        if (C.near && dist(e) < 60) k *= 1 + C.near / 100;
        if (C.far && dist(e) > 140) k *= 1 + C.far / 100;
        if (C.slowed && (e.slowT > 0 || e.stun > 0 || e.freeze > 0 || e.chill > 0)) k *= 1 + C.slowed / 100;
        const U = g.ult;
        if (U?.on && U.kind === 'frenzy') k *= 1 + (U.P.k || 0) / 100;
      }
      return k;
    }
    e.petT = now();
    if (herding) slow(e, herding, 1);
    let k = 1;
    if (packHunt && e.arrowT > now() - 2) k *= 1 + packHunt;
    if (e.markT > now()) k *= 1 + (e.markK || 0);
    if (e.soakT > now()) k *= 1 + (e.soakK || 0);
    if (e.preyT > now()) k *= 1 + (e.preyK || 0);
    if (e.calledT > now()) k *= 1 + (e.calledK || 0);
    if (e.hawkK && e.hawk && now() - e.hawk.t < 2) k *= 1 + e.hawkK;
    if (e.trophyT > now()) k *= 1 + (g.ult?.packInstinct || 0);
    const pr = o.petRef;
    if (pr && pr.luckT > now()) k *= 1 + (pr.luckK || 0);
    if (g.ult?.on && g.ult.p === 'q' && o.trample) k *= 1 + (g.ult.hooves || 0);
    if (TM.petDmg) k *= 1 + TM.petDmg / 100;
    if (TM.petBoss && (e.boss || e.elite)) k *= 1 + TM.petBoss / 100;
    if (g.ult?.on && g.ult.kind === 'party') k *= 1 + (g.ult.P.dmg || 0) / 100;
    return k;
  });
  // every hit from you and your mons fills the ultimate's meter
  if (ult) on('dmgK', () => { const U = g.ult; if (U && !U.on && U.m < U.need) U.m = Math.min(U.need, U.m + 1, (U.need * (now() - U.from)) / U.wait); return 1; });

  // --- what a weapon hit does (the friends' fx.o)
  if (O.slowHit || O.slowCrit || O.stunCrit || O.markCrit || O.burnHit) {
    on('hit', (e, res, dmg, st, x) => {
      if (x?.fx || !e || e.dead) return;
      if (O.slowHit) slow(e, O.slowHit / 100, 1);
      if (res?.crit) {
        if (O.slowCrit) slow(e, O.slowCrit / 100, 1.5);
        if (O.stunCrit && !e.boss) e.stun = Math.max(e.stun || 0, O.stunCrit);
        if (O.markCrit) { e.markK = Math.max(e.markT > now() ? e.markK || 0 : 0, O.markCrit / 100); e.markT = now() + 3; }
      }
      if (O.burnHit && Math.random() < O.burnHit / 100 && !e.burn) e.burn = { dps: 0.25 * dmg * P().stats.burnMult, t: 3 * P().stats.duration };
    });
  }

  // --- the hero: Field Medic, Lucky Draw, Evasive and Second Wind, Dash Shot, Kill Rush, Momentum, Patience
  g.berryHealK = 1 + v('t_fm') / 100 + (PP.berry || 0) / 100;
  P().rerolls = v('t_ld') + (PP.rerolls || 0); // (Dec 12) extra hero card rerolls a run
  const dodge = v('q_ev') / 100 + (PP.dodge || 0) / 100, wind2 = v('q_sw');
  const safe = () => !!(g.ult?.on && g.ult.p === 'q' && g.ult.dur - g.ult.t < STAMPEDE_SAFE);
  let windUsed = false;
  on('block', (dmg) => {
    if (safe()) return true; // Stampede's first 2 s: nothing can hurt you
    if (PP.secondWind && !windUsed && P().hp <= dmg) { // once a run, a hit that would down you
      windUsed = true; P().hp = Math.max(1, (P().stats.maxHp * PP.secondWind) / 100);
      X.say('Second wind!', '#9af08a'); X.ring(P().x, P().y, 40, '#9af08a', 0.5);
      return true;
    }
    if (!dodge || Math.random() >= dodge) return false;
    X.say('Dodge!', '#ffffff'); if (wind2) P().heal(wind2);
    return true;
  });
  if (ult?.id === 'q' && T.archer) on('speedK', () => (g.ult?.on && g.ult.p === 'q' ? 1.5 : 1)); // Stampede: +50% move speed
  let guardStrike = () => {};
  if (PP.guard || (ult && !T.archer)) on('hurtK', () => {
    let k = 1 - Math.min(0.6, (PP.guard || 0) / 100);
    const U = g.ult;
    if (U?.on && U.kind === 'guard') { k *= 1 - Math.min(0.8, (U.P.def || 0) / 100); guardStrike(); }
    return k;
  });
  if (TM.petGuard || (ult && !T.archer)) on('petHurtK', () => {
    let k = 1 - Math.min(0.6, (TM.petGuard || 0) / 100);
    if (g.ult?.on && g.ult.kind === 'guard') k *= 1 - Math.min(0.8, (g.ult.P.def || 0) / 100);
    return k;
  });
  on('dash', () => {
    const w = P().main; if (!w) return;
    if (w.st?.dashShots) w.dashShots = w.st.dashShots;
    if (wind2) P().heal(wind2);
  });
  on('kill', (e, o) => {
    const mine = !o.pet && !o.petRef && !o.by;
    const st = P().main?.st;
    if (!mine || !st) return;
    if (st.killRush) { const K = (g.killRush ||= { n: 0, t: 0 }); K.n = Math.min(Math.round(0.2 / st.killRush), (K.t > now() ? K.n : 0) + 1); K.t = now() + 3; }
    if (st.reload && !P().main.reloaded) { P().main.reloaded = true; P().main.cd -= st.cd * P().stats.cooldown * st.reload; }
    if (st.trophies && e.elite) g.spawnPickup('berry', e.x, e.y);
    if (o.free && st.luckyFind && Math.random() < st.luckyFind) g.spawnPickup('berry', e.x, e.y);
    if (e.trophyT > now() && g.ult?.trophy === e) trophyDown(e);
    if (TM.petKillHeal) { const hurt = pets().filter((p) => p.hp < p.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]; if (hurt) hurt.heal(TM.petKillHeal); }
  });
  // every Nth attack a sure crit (critEvery)
  let nAtk = 0;
  if (PP.critEvery) on('pre', (w, st) => (nAtk + 1 >= PP.critEvery ? { ...st, critAdd: (st.critAdd || 0) + 1 } : null));
  on('fired', (w, st, ok) => {
    w.reloaded = false; if (w.dashShots > 0) w.dashShots--;
    if (PP.critEvery && ok !== false) nAtk = nAtk + 1 >= PP.critEvery ? 0 : nAtk + 1;
  });
  // the boomerang's catch: +v% attack speed for 2 s each, up to +30%
  if (PP.catch) on('caught', () => { const K = (g.catchRush ||= { k: 0, t: 0 }); K.k = Math.min(0.3, (K.t > now() ? K.k : 0) + PP.catch / 100); K.t = now() + 2; });
  on('cdK', () => {
    const w = P().main, st = w?.st;
    if (!st) return 1;
    let k = 1;
    if (w.dashShots > 0) k *= 0.5;
    if (st.killRush && g.killRush?.t > now()) k /= 1 + g.killRush.n * st.killRush;
    if (st.quiverK && crowd(150) >= 15) k /= 1 + st.quiverK;
    if (g.catchRush?.t > now()) k /= 1 + g.catchRush.k;
    const U = g.ult;
    if (U?.on && U.p === 'q') k /= 3; // Stampede: arrows fire 3 times as fast
    if (U?.on && U.kind === 'frenzy') k /= U.P.x || 2;
    return k;
  });
  // a frenzy's extra shots
  if (ult && !T.archer) on('pre', (w, st) => (g.ult?.on && g.ult.kind === 'frenzy' && g.ult.P.n ? { ...st, n: (st.n || 1) + g.ult.P.n } : null));

  // --- team speed: Rain Dance, Pack Speed, Tailwind, Rally, Afterglow (petHasteK: x attack speed of a mon)
  on('petHasteK', (pet) => {
    const st = P().main?.st; if (!st) return 1;
    let k = 1;
    if (st.rainDance && g.rainAt && g.rainAt.t > now() && (pet.x - g.rainAt.x) ** 2 + (pet.y - g.rainAt.y) ** 2 < g.rainAt.r ** 2) k *= 1 + st.rainDance;
    if (st.packSpeed && P().moving) k *= 1 + st.packSpeed;
    if (g.rallyT > now()) k *= 1 + (g.rallyN || 0) * 0.01;
    if (g.afterglowT > now()) k *= 1 + (g.afterglowK || 0);
    if (TM.petHaste) k *= 1 + TM.petHaste / 100;
    if (TM.petHasteMove && P().moving) k *= 1 + TM.petHasteMove / 100;
    const U = g.ult;
    if (U?.on && U.kind === 'party') k *= 1 + (U.P.haste || 0) / 100;
    if (U?.on && U.kind === 'field' && (pet.x - U.x) ** 2 + (pet.y - U.y) ** 2 < (U.P.R || 55) ** 2) k *= 1 + (U.P.haste || 0) / 100;
    return k;
  });
  on('petSpeedK', () => (g.tailwindT > now() ? 1 + (P().main?.st?.tailwind || 0) : 1) * (g.ult?.on && g.ult.p === 'q' ? 1.5 : 1) * (1 + (TM.petSpeed || 0) / 100));
  if (TM.petRegen) on('tick', (dt) => { for (const p of pets()) if (p.hp < p.maxHp) p.heal(TM.petRegen * dt); });

  // --- Mark Prey (every 5 s the next arrow marks the toughest foe)
  if (B.l_mp) X.every(5, () => { const w = P().main; if (w) w.markNext = true; });
  // --- Guard Ring: a half ring from your survivalmons too (bow.js ringBurst asks g.treeGuardRing)
  g.treeGuardRing = (st) => pets().slice(0, st.guardRing || 0);

  // --- the ultimate
  if (ult) {
    const ch = 1 + v(ult.ult.id.replace(/_ult$/, '_uch')) / 100;
    if (T.archer) {
      const U = g.ult = { p: ult.id, name: ULTS[ult.id].name, color: ULTS[ult.id].color, m: 0, need: ULT_HITS / ch, wait: ULT_WAIT / ch, from: now(), on: false, t: 0, auto: !!g.settings?.ultAuto };
      U.dur = ULTS[ult.id].dur + (ult.id === 'v' ? v('v_ulo') : ult.id === 'l' ? v('l_ulo') : v('q_ulo'));
      U.packK = 1 + v('v_usp') / 100; U.bond = v('v_ubd'); U.packInstinct = v('l_upi') / 100; U.spoils = v('l_usp') / 100;
      U.hooves = v('q_uth') / 100; U.afterglow = v('q_uag') / 100;
    } else {
      const UP = ultParams(B, ult);
      g.ult = { kind: ult.ult.kind, P: UP, name: ult.ult.n, color: ult.c, m: 0, need: ULT_HITS / ch, wait: ULT_WAIT / ch, from: now(), on: false, t: 0, dur: UP.dur || 8, auto: !!g.settings?.ultAuto };
    }
    const U = g.ult;
    let hitT = 0;
    guardStrike = () => { // Iron Wall: each hit you take strikes back around you (at most 3 times a second)
      if (now() < hitT) return; hitT = now() + 0.33;
      const st = P().main?.st; if (!st) return;
      g.playFx(ULT_FX.guard.hit, P().x, P().y, { scale: (U.P.R || 70) / 70 });
      g.enemiesInRadius(P().x, P().y, U.P.R || 70, (e) => { if (!e.hidden && !e.fainted) wHit(g, e, st.dmg * (U.P.k || 1.5), st, { small: true, silent: true, fx: true, knock: 80 }); });
    };
    on('tick', (dt) => {
      if (!U.on) { if (U.auto && U.m >= U.need && g.nearestEnemy(P().x, P().y, 200)) fireUlt(g); return; }
      U.t -= dt;
      if (U.p === 'v') packVolleyTick(g, U, dt);
      else if (U.p === 'l') trophyTick(g, U, dt);
      else if (U.p === 'q') stampedeTick(g, U, dt);
      else friendUltTick(g, U, dt);
      if (U.t <= 0) endUlt(g);
    });
  }
  const trophyDown = (e) => {
    const U = g.ult; if (!U) return;
    e.trophyT = 0; U.trophy = null;
    U.m = Math.min(U.need, U.m + U.need / 2);
    for (const p of pets()) p.heal(p.maxHp * 0.25);
    P().heal(P().stats.maxHp * 0.25);
    g.spawnPickup('berry', e.x, e.y);
    if (U.spoils) P().coins += Math.max(1, Math.round(10 * U.spoils * (g.tierMult?.coins || 1)));
    X.say('Trophy!', '#62b4f2');
    U.t = Math.min(U.t, 0.5);
  };
  return true;
}

// Fire the ultimate (the ★ button): only with a full meter
export function fireUlt(g) {
  const U = g.ult;
  if (!U || U.on || U.m < U.need || g.mode !== 'world') return false;
  U.on = true; U.m = 0; U.t = U.dur; U.tick = 0;
  const P = g.player;
  g.banner?.(U.name + '!', U.color, false);
  Audio.play('levelup');
  if (U.kind) { startFriendUlt(g, U); return true; }
  // (1.34) the ultimates' own pictures (PixelLab effects, assets/sprites/vfx/new/ult_*); the plain ring without them
  const burst = U.p === 'v' ? 'ult_volley_burst' : U.p === 'q' ? 'ult_stampede_burst' : null;
  if (!(burst && g.playFx(burst, P.x, P.y))) g.addEffect({ type: 'ring', x: P.x, y: P.y, R: 70, life: 0.5, color: U.color });
  if (U.p === 'l') {
    let best = null, bv = -1;
    g.enemiesInRadius(P.x, P.y, 320, (e) => { if (e.hidden || e.fainted || e.dead) return; const val = e.hp + (e.boss ? 1e9 : e.elite ? 1e6 : 0); if (val > bv) { bv = val; best = e; } });
    U.trophy = best;
    if (best) { best.trophyT = g.time + U.dur; best.critAll = g.time + U.dur; U.markFx = g.playFx('ult_trophy_mark', best.x, best.y, { followE: best, life: U.dur, scale: best.boss ? 1.6 : best.elite ? 1.25 : 1 }); }
  }
  return true;
}
function endUlt(g) {
  const U = g.ult;
  U.on = false;
  U.from = g.time - (U.wait * U.m) / U.need; // the wait starts now (a Trophy's half refill counts as half of it)
  if (U.trophy) { U.trophy.trophyT = 0; U.trophy.critAll = 0; U.trophy = null; }
  if (U.markFx) { U.markFx.age = U.markFx.maxLife; U.markFx = null; }
  if (U.loopFx) { U.loopFx.age = U.loopFx.maxLife; U.loopFx = null; }
  for (const p of U.blades || []) p.dead = true;
  U.blades = null;
  if (U.p === 'q' && U.afterglow) { g.afterglowT = g.time + 5; g.afterglowK = U.afterglow; }
}
// Pack Volley: every survivalmon shoots your volley once a second; Bond heals them while it lasts
function packVolleyTick(g, U, dt) {
  const P = g.player, w = P.main, st = w?.st;
  if (!st) return;
  if (U.bond) for (const p of P.pets) if (!p.fainted) p.heal(U.bond * dt);
  if ((U.tick -= dt) > 0) return;
  U.tick = 1;
  for (const p of P.pets) {
    if (p.fainted || p.carriedBy) continue;
    const t = g.nearestEnemy(p.x, p.y, st.range || 250);
    if (!t) continue;
    g.packShot?.(p, t, st, U.packK);
  }
}
// Trophy Hunt: a free Longshot at the trophy every 0.5 s
function trophyTick(g, U, dt) {
  const e = U.trophy;
  if (!e || e.dead || e.hidden) { U.t = Math.min(U.t, 0.3); return; }
  if ((U.tick -= dt) > 0) return;
  U.tick = 0.5;
  g.trophyShot?.(e);
}
// Stampede: your survivalmons run beside you and trample everything they pass
function stampedeTick(g, U, dt) {
  const P = g.player;
  if ((U.tick -= dt) > 0) return;
  U.tick = 0.2;
  // (1.34) dust kicked up behind the hero and every survivalmon (every other tick, so it doesn't pile up)
  if ((U.dust = !U.dust)) { g.playFx('ult_stampede_puff', P.x, P.y + 2); }
  P.pets.forEach((p, i) => {
    if (p.fainted || p.carriedBy) return;
    const a = P.faceAngle + Math.PI / 2 + (i % 2 ? Math.PI : 0), d = 14 + 8 * Math.floor(i / 2);
    p.x = P.x + Math.cos(a) * d; p.y = P.y + Math.sin(a) * d;
    if (U.dust) g.playFx('ult_stampede_puff', p.x, p.y + 2, { scale: 0.8 });
    g.enemiesInRadius(p.x, p.y, 16, (e) => { if (!e.hidden && !e.fainted && !(e.trampleT > g.time)) { e.trampleT = g.time + 0.4; g.damageEnemy(e, (p.q?.dmg || 10) * p.power, { pet: true, petRef: p, trample: true, small: true, silent: true, knock: 120, fromX: p.x, fromY: p.y }); } });
  });
}

// ------------------------------------------------------------ the friends' ultimates (Dec 12)
// U.kind: storm | giant | pack | rain | quake | spin | guard | party | frenzy | field; U.P its numbers (ultParams)
const live = (e) => e && !e.dead && !e.hidden && !e.fainted;
function startFriendUlt(g, U) {
  const P = g.player, F = ULT_FX[U.kind] || {}, Q = U.P;
  if (!(F.burst && g.playFx(F.burst, P.x, P.y, { scale: 0.8 }))) g.addEffect({ type: 'ring', x: P.x, y: P.y, R: 70, life: 0.5, color: U.color });
  U.x = P.x; U.y = P.y;
  if (F.loop) U.loopFx = g.playFx(F.loop, P.x, P.y - 4, { follow: true, oy: -4, life: U.dur + 0.2, scale: U.kind === 'field' ? (Q.R || 55) / 50 : 1.3, alpha: 0.8 });
  if (U.kind === 'storm') {
    // N of your weapon's shots circle you, hitting what they touch (each foe at most every 0.35 s)
    const st = P.main?.st; if (!st) return;
    const n = Math.max(2, Math.round(Q.n || 8)), R = Q.R || 70;
    U.blades = [];
    for (let i = 0; i < n; i++) {
      const b = g.spawnProjectile({ x: P.x, y: P.y, r: 7, dmg: 0, pierce: 1e9, life: U.dur + 0.3, spr: SHOT[P.main.id] || 'p_arrow', scale: 1, spin: 16, src: 'ult', hitCd: 0.35, knock: 40 });
      b.update = (g2, q) => { const a = g2.time * 3.2 + (i * TAU) / n, rr = R * (0.85 + 0.15 * Math.sin(g2.time * 2)); q.x = g2.player.x + Math.cos(a) * rr; q.y = g2.player.y + Math.sin(a) * rr * 0.8; return true; };
      b.hit = (g2, q, e) => wHit(g2, e, (g2.player.main?.st?.dmg || st.dmg) * (Q.k || 0.6), g2.player.main?.st || st, { small: true, silent: true, fx: true, knock: 40 });
      U.blades.push(b);
    }
  } else if (U.kind === 'party') {
    // a feast: the team heals at once and keeps healing; the hero too
    for (const p of P.pets) if (!p.fainted) { p.heal((p.maxHp * (Q.heal || 40)) / 100); g.playFx(F.hit, p.x, p.y, { scale: 0.5 }); }
    P.heal((P.stats.maxHp * (Q.heal || 40)) / 200);
  }
}
function friendUltTick(g, U, dt) {
  const P = g.player, w = P.main, st = w?.st, Q = U.P, F = ULT_FX[U.kind] || {};
  if (!st) return;
  U.x = P.x; U.y = P.y;
  const hit = (e, k, x = {}) => wHit(g, e, st.dmg * k, st, { small: true, silent: true, fx: true, ...x });
  switch (U.kind) {
    case 'giant': { // every `every` s your weapon attacks once, much bigger and stronger
      if ((U.tick -= dt) > 0) return;
      U.tick = Q.every || 1.2;
      const WT = WEAPON_TREES[w.id], z = Q.size || 2;
      const big = { ...st, dmg: st.dmg * (Q.k || 3) };
      for (const k of ['r', 'scale', 'blastR', 'reach', 'w']) if (typeof big[k] === 'number') big[k] *= z;
      g.charging = true; WT.fire(g, w, big); g.charging = false;
      if (Q.stun) g.enemiesInRadius(P.x, P.y, 60 * z, (e) => { if (live(e) && !e.boss) e.stun = Math.max(e.stun || 0, Q.stun * 0.5); });
      return;
    }
    case 'pack': { // every survivalmon makes your attack once a second, jumping on to more foes
      if ((U.tick -= dt) > 0) return;
      U.tick = 1;
      for (const p of P.pets) {
        if (p.fainted || p.carriedBy) continue;
        const t = g.nearestEnemy(p.x, p.y, 240, live);
        if (t) packBolt(g, st, p.x, p.y, t, Q.k || 0.7, Math.round(Q.jumps || 0), SHOT[w.id] || 'p_arrow', new Set());
      }
      return;
    }
    case 'rain': { // something falls on a foe (or the biggest group) every `every` s
      if ((U.tick -= dt) > 0) return;
      U.tick = Q.every || 0.4;
      const R = Q.R || 200, t = Q.group ? biggestGroup(g, P.x, P.y, R) : g.randomEnemies(P.x, P.y, R, 1)[0];
      if (!live(t)) return;
      const x = t.x + rand(-6, 6), y = t.y + rand(-6, 6), r = Q.r || 30, small = r < 20;
      g.addEffect({ type: 'ring', x, y, R: r, life: 0.3, color: U.color });
      g.after(0.3, (g2) => {
        g2.playFx(small ? RAIN_HIT.sling : RAIN_HIT[w.id] || F.hit, x, y, { scale: Math.max(0.35, r / (small ? 18 : 60)) });
        g2.enemiesInRadius(x, y, r, (e) => { if (live(e)) hit(e, Q.k || 2, { knock: 60, kx: 0, ky: 1, stun: Q.stun || 0 }); });
      });
      return;
    }
    case 'quake': { // a shockwave around you every `every` s
      if ((U.tick -= dt) > 0) return;
      U.tick = Q.every || 1;
      const R = Q.R || 90;
      g.playFx(F.hit, P.x, P.y, { scale: R / 100 });
      g.enemiesInRadius(P.x, P.y, R, (e) => { if (live(e)) hit(e, Q.k || 1.5, { knock: 120, stun: Q.stun || 0 }); });
      return;
    }
    case 'spin': { // a whirl around you: hits everything every 0.3 s and pulls foes in
      if ((U.tick -= dt) > 0) return;
      U.tick = 0.3;
      const R = Q.R || 90;
      U.rot = (U.rot || 0) + 2.1;
      g.playFx(F.hit, P.x, P.y - 4, { rot: U.rot, scale: R / 80, alpha: 0.9 });
      g.enemiesInRadius(P.x, P.y, R, (e) => {
        if (!live(e)) return;
        hit(e, Q.k || 0.6, { knock: 0 });
        if (!e.boss) { const d = Math.hypot(e.x - P.x, e.y - P.y) || 1, pull = Math.min(d - 18, 10); if (pull > 0) { e.x -= ((e.x - P.x) / d) * pull; e.y -= ((e.y - P.y) / d) * pull; } }
      });
      return;
    }
    case 'party': { // the team heals a little every second
      for (const p of P.pets) if (!p.fainted) p.heal(((p.maxHp * (Q.regen || 3)) / 100) * dt);
      return;
    }
    case 'field': { // a magic zone under you: damage every 0.5 s and a slow
      if ((U.tick -= dt) > 0) return;
      U.tick = 0.5;
      const R = Q.R || 55;
      g.addEffect({ type: 'ring', x: P.x, y: P.y, R, life: 0.45, color: U.color });
      g.enemiesInRadius(P.x, P.y, R, (e) => { if (!live(e)) return; hit(e, Q.k || 0.4, { knock: 0 }); e.slowK = Math.max(e.slowT > 0 ? e.slowK || 0 : 0, Math.min(0.8, (Q.slow || 40) / 100)); e.slowT = Math.max(e.slowT || 0, 0.6); });
      return;
    }
    default: return; // guard and frenzy work through the hooks (hurtK, petHurtK, cdK, pre, dmgK)
  }
}
// a small shot from (x, y) at t that jumps on to `jumps` more foes within 100 px (pack)
function packBolt(g, st, x, y, t, k, jumps, spr, seen) {
  seen.add(t);
  const a = Math.atan2(t.y - y, t.x - x), sp = 260;
  const p = g.spawnProjectile({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 4, dmg: 0, pierce: 0, life: 1.2, spr, scale: 0.8, spin: spr === 'p_arrow' ? 0 : 20, src: 'ult', homing: 10, target: t, knock: 20 });
  p.hit = (g2, q, e) => {
    const r = wHit(g2, e, st.dmg * k, st, { small: true, silent: true, fx: true });
    if (jumps > 0) {
      let next = null, bd = 1e9;
      g2.enemiesInRadius(e.x, e.y, 100, (o) => { if (!live(o) || seen.has(o) || o === e) return; const d = (o.x - e.x) ** 2 + (o.y - e.y) ** 2; if (d < bd) { bd = d; next = o; } });
      if (next) packBolt(g2, st, e.x, e.y, next, k, jumps - 1, spr, seen);
    }
    return r;
  };
  return p;
}
