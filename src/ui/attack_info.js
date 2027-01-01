// (1.61) The owner (Dec 17): "How much damage? How much heal? For how long? How hard? Concrete numbers."
// An attack's real numbers in words, worked out the way entities/pet.js fights with them: damage a hit, how often,
// how far, burns, slows, stuns, knockback, heals and blessings. Shown on the survivalmon card (the Ranch and the
// Wild team screen: at the start of a run, with your hero) and in a run's pause (Hero & team: right now, with this
// run's cards, levels and boosts). Neither counts crits or monsters' Armor, which change hit by hit.
// The numbers that change with the attack's grade (D to S) are marked: they show in the grade's colour, and the card
// can open a table of them at every grade (the owner: "I could also see the different tiers' numbers if I want").
import { SPECIES, MON_DMG, archType } from '../content/species.js';
import { legendK, RUN_POWER } from '../content/legendary.js';
import { TIERS, TIER_COLOR } from '../content/skills.js';
import { attackFx } from '../content/attack_fx.js';
import { tiered, CHAIN_K, CHAIN_FALL } from '../entities/pet.js';
import { spiritAttack } from '../systems/spirit.js';
import { Box, monStats, statShape, monPassives } from '../systems/collection.js';
import { teamMonStats } from '../systems/stats.js';
import { T } from '../core/lang.js';

const KNOCK_DECAY = 9; // enemy.js: knockback fades as exp(-9 t), so a push of k goes k / 9 px
const NOUN = { p_ember: ['ember', 'embers'], p_leaf: ['leaf', 'leaves'], p_bubble: ['bubble', 'bubbles'], p_ice: ['ice shard', 'ice shards'],
  p_blade: ['blade', 'blades'], p_dark_orb: ['dark orb', 'dark orbs'], p_spore: ['spore', 'spores'], p_boomerang: ['boomerang', 'boomerangs'],
  p_ray: ['ray', 'rays'], p_dragonfire: ['fireball', 'fireballs'], p_mind: ['mind wave', 'mind waves'], p_star: ['star', 'stars'] };

const D = (x) => (x >= 100 ? Math.round(x).toLocaleString('en-US') : x >= 10 ? String(Math.round(x)) : String(Math.round(x * 10) / 10));
const S = (s) => `${s >= 10 ? Math.round(s) : Math.round(s * 10) / 10} s`;
const P = (v) => `${Math.round(v * 100)}%`;
const PX = (v) => `${Math.round(v)} px`;
const an = (w) => `${/^[aeiou]/i.test(w) ? 'An' : 'A'} ${w}`;

// A number that changes with the grade: wrapped in marks (\u0001 … \u0002) that toHTML() colours and toText() drops.
// label: its column in the grade table (none: shown in colour, no column of its own); v: the table's value (default:
// the text itself)
const MARK = /\u0001([^\u0002]*)\u0002/g;
function marker(vals) {
  return (text, label, v = text) => { if (label) vals.push([label, v]); return `\u0001${text}\u0002`; };
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const toText = (s) => s.replace(MARK, '$1');
export const toHTML = (s, t = 2) => esc(s).replace(MARK, `<b class="ag" style="--gc:${TIER_COLOR[t]}">$1</b>`);

// What its hits do to a foe besides the damage. c.burnK: a burn's damage a second per 1 of q.burn (a survivalmon's burn
// grows with its own Attack: systems/combat.js); c.durK: the hero's boost to how long effects last
function effects(q, c, out, mk) {
  if (q.burn) out.push(`burns ${mk(D(q.burn * c.burnK), 'Burn/s')} damage a second for ${S(3 * c.durK)}`);
  if (q.chill) out.push(`slows foes 50% for ${S(q.chill * c.durK)}`);
  if (q.slowK) out.push(`slows foes ${P(q.slowK)} for 1 s`);
  if (q.freeze) out.push(`freezes foes for ${S(q.freeze)}`);
  if (q.freezeChance) out.push(`${P(q.freezeChance)} chance to freeze for 1.2 s`);
  if (q.stun) out.push(`stuns for ${S(q.stun)} (not bosses)`);
  if (q.root) out.push(`roots foes for ${S(q.root)} (85% slower)`);
}
const knock = (q, out, base) => { const kn = q.knock || base; if (kn >= 100) out.push(`knocks foes back ${PX(kn / KNOCK_DECAY)}`); };

// One attack's numbers as short parts (joined with " · "), with its grade-dependent numbers marked; vals collects the
// labelled ones for the grade table.
// q: the attack's numbers (grade, Spirit tree and, in a run, cards included); arch: how it attacks; spId: whose attack
// (its look: an evolution's big move); c: { dmg: damage a hit per 1 of q.dmg, healP: a heal's power, rate: attack pace
// (1 = normal), grow: a blessing's heal per 1 of b.heal, burnK, durK }
export function attackParts(q, arch, spId, c, vals = []) {
  const fx = attackFx(spId) || {}, sig = !!fx.sig, out = [], mk = marker(vals);
  // (1.62) the hero's element boosts (systems/combat.js damageEnemy): fire hits x burnMult (a fire shooter's shots, a
  // lobber's fire burst, a roller's fire trail), light hits x lightning (every zap)
  const fireK = c.fireK || 1, fireShot = q.element === 'fire' ? fireK : 1;
  const dmg = q.dmg * c.dmg * (arch === 'zapper' ? c.lightK || 1 : arch === 'shooter' ? fireShot : 1), every = (cd) => S(cd / c.rate);
  if (arch === 'shooter') {
    const n = q.count || 1, [one, many] = NOUN[q.proj] || ['shot', 'shots'];
    if (sig) {
      const m = n >= 3 ? 2 : 1, per = (dmg * n) / m;
      out.push(`${mk(m === 1 ? 'A homing missile' : '2 homing missiles', 'Missiles', String(m))} every ${every(q.cd * 1.15)}: ${mk(D(per * 0.45), 'Hit')} damage on the hit, then a blast of ${mk(D(per * 0.45))} to every foe within 34 px`);
    } else {
      out.push(`${mk(n === 1 ? an(one) : `${n} ${many}`, 'Shots', String(n))} every ${every(q.cd)}: ${mk(D(dmg), 'Hit')} damage${n > 1 ? ' each' : ''}`);
      if (q.homing) out.push('homes in on its foe');
      if (q.pierce) out.push(`goes through ${q.pierce} ${q.pierce === 1 ? 'foe' : 'foes'}`);
      if (q.explode) out.push(`bursts on a hit: ${mk(D(dmg * 0.5))} to foes within 16 px`);
      if (q.zapOnHit) out.push(`a spark jumps to ${q.zapOnHit} more ${q.zapOnHit === 1 ? 'foe' : 'foes'} (${mk(D(dmg * 0.4 * CHAIN_K))} damage)`);
      knock(q, out, 30);
    }
    if (q.split) out.push(`splits into 2 shots of ${mk(D(dmg * 0.4))} damage`);
    effects(q, c, out, mk);
    out.push(`reach ${PX(q.range || 150)}`);
  } else if (arch === 'zapper') {
    const n = q.chains || 3, fall = Math.min(0.99, CHAIN_FALL + (q.fall || 0)), reach = 80 * (q.reach || 1), first = dmg * CHAIN_K;
    if (q.thunder) out.push(`Every ${every(q.cd * (sig ? 1.25 : 1))}: one blast of ${mk(D(first * 3), 'Blast')} damage to every foe within 26 px`);
    else if (sig) out.push(`Every ${every(q.cd * 1.25)}: a strike of ${mk(D(dmg * 1.6), 'Strike')} damage to every foe within 34 px, then lightning jumps to ${mk(String(n), 'Jumps')} more foes up to ${PX(reach)} apart: ${mk(D(first), 'Zap')} damage, ${P(1 - fall)} less each jump`);
    else out.push(`Lightning every ${every(q.cd)}: ${mk(D(first), 'Zap')} damage to a foe, then it jumps to ${mk(String(n - 1), 'Jumps')} more up to ${PX(reach)} apart, ${P(1 - fall)} less each jump`);
    if (q.fork && !q.thunder) out.push('the first jump splits in two');
    if (q.over) out.push('every 5th zap hits twice as hard');
    if (q.stunChance) out.push(`${P(q.stunChance)} chance to stun a foe for 0.3 s`);
    effects(q, c, out, mk);
    out.push(`reach ${PX(q.range || 150)}`);
  } else if (arch === 'roller') {
    const dist = (q.speed || 220) * (q.time || 0.6);
    out.push(`Rolls at a foe every ${mk(every(q.cd), 'Every')}: ${mk(D(dmg), 'Hit')} damage to each foe it rolls through (about ${PX(dist)} of road)`);
    if (sig) out.push(`ends in a crash: ${mk(D(dmg * 0.5), 'Crash')} to foes within 40 px`);
    if (q.trip) out.push('rolls back the same way, hitting again');
    if (q.blaze) out.push(`leaves fire behind for 2 s (${mk(D(dmg * 0.25 * 0.35 * fireK))} every 0.35 s)`);
    if (q.splash) out.push(`a splash at the end: ${mk(D(dmg * 0.5))} within ${PX(q.splash)}`);
    if (q.leech) out.push(`heals you ${D(q.leech)} for each foe it hits`);
    if (q.rally) out.push(`heals itself ${P(q.rally)} of its max HP for each foe it hits`);
    knock(q, out, 100);
    effects(q, c, out, mk);
    out.push(`reach ${PX(q.range || 140)}`);
  } else if (arch === 'aura' || arch === 'support') {
    const R = q.radius || 30, tick = (q.tick || 0.5) / c.rate;
    out.push(`Hurts every foe within ${arch === 'aura' ? mk(PX(R), 'Area') : PX(R)}: ${mk(D(dmg), 'Hit')} damage every ${S(tick)} (${mk(D(dmg / tick))} a second)`);
    if (sig) out.push(`every ${S(3.2 / c.rate)} in a fight, a burst of ${mk(D(dmg * 3), 'Burst')} within ${PX(R * 1.7)}`);
    effects(q, c, out, mk);
    if (q.magnet) out.push(`+${P(q.magnet)} pickup range for you`);
    if (q.armor) out.push(`+${D(q.armor)} Armor for you`);
    const b = q.bless;
    if (arch === 'support' && b) {
      const heal = b.heal * c.grow, boosts = [];
      if (b.dmg) boosts.push(`${mk(`+${P(b.dmg)}`, '+Damage')} damage`);
      // (1.89) never more than the game gives: 50% attack speed and 60% less damage are the most (Game.bless)
      if (b.haste) boosts.push(`${mk(`+${P(Math.min(0.5, b.haste))}`, '+Speed')} attack speed`);
      if (b.def) boosts.push(`${mk(P(Math.min(0.6, b.def)), '-Taken')} less damage taken`);
      out.push(`Every ${mk(S(b.cd / c.rate), 'Every')} in a fight: heals you ${mk(D(heal), 'Heal you')} + ${P(0.02 + (q.mend || 0))} of your max HP and each teammate ${mk(D(heal * 1.5), 'Heal each')}${boosts.length ? `, then everyone gets ${boosts.join(', ')} for ${S(b.dur)}` : ''}`);
      if (b.shield) out.push(`and a shield of ${P(b.shield)} of max HP for 6 s on the team${b.shieldHero ? ' and you' : ''}`);
    }
  } else if (arch === 'slam') {
    const R = q.radius || 36;
    out.push(sig ? `Every ${every(q.cd)}: a big slam of ${mk(D(dmg * 1.1), 'Hit')} damage to every foe within ${mk(PX(R * 1.2), 'Area')}` : `Every ${every(q.cd)}: slams ${mk(D(dmg), 'Hit')} damage into every foe within ${mk(PX(R), 'Area')}`);
    if (q.quake) out.push('every 3rd slam covers twice the area');
    if (q.after) out.push(`an aftershock 0.5 s later: ${mk(D(dmg * 0.4))}`);
    knock(q, out, 200);
    effects(q, c, out, mk);
    out.push('leaps at foes up to 120 px away');
  } else if (arch === 'lobber') {
    const n = q.count || 1, R = q.radius || 22, dur = q.dur || 3, tick = q.tick || 0.5, big = Math.ceil(n / 2);
    out.push(`Every ${every(q.cd * (sig ? 1.2 : 1))}: lobs ${mk(`${n} ${n === 1 ? 'blob' : 'blobs'}`, 'Blobs', String(n))} at foes up to ${PX(q.range || 140)} away`);
    if (sig) out.push(`${n === 1 ? 'it bursts' : big === 1 ? '1 of them bursts' : `${big} of them burst`} first: ${mk(D(dmg * 2.5 * fireShot), 'Burst')} damage within ${PX(R * 1.5)}`);
    out.push(`each leaves a pool for ${S(dur)}: ${mk(D(dmg), 'Hit')} damage every ${S(tick)} to every foe within ${PX(R)} (${mk(D(dmg * Math.floor(dur / tick)), 'In all')} in all)`);
    if (q.quake) out.push('every 3rd lob makes pools twice the size');
    effects(q, c, out, mk);
  }
  // a healing attack (Leafkit's line): every few seconds, not sped up by attack speed
  if (q.heal) {
    const amt = (q.heal * (c.healP ?? c.dmg)) / MON_DMG; // (pet.js: power, without the hero's boost to the team's damage)
    out.push(`Every ${S(q.healCd || 9)}: heals you ${mk(D(amt), 'Heal you')} + ${P(0.03 + (q.mend || 0))} of your max HP and each teammate ${mk(D(amt * 2), 'Heal each')}`);
  }
  return out.map(T); // (1.83) each part in the player's language
}

// How a survivalmon's numbers come out at the start of a run with your hero: its level, stars, upgrades and the
// Spirit tree, plus the hero's bonuses for the team (gear, training: ev = systems/stats.js evalTown, as the card's
// Power counts them) and the team's Battle Cry. Without ev: the survivalmon on its own.
function monCtx(m, s, ev) {
  const own = s.atk / 100, St = ev?.stats || {}, T = ev?.team || {};
  const cry = ev ? Box.team().reduce((n, x) => n + (monPassives(x).cry || 0), 0) : 0;
  const team = 1 + (T.dmg || 0) + cry, petP = St.petPower || 1, dmg = own * team * petP;
  return {
    dmg, healP: own * team, rate: ev ? teamMonStats(m, St, T).spd / 100 : s.spd / 100, grow: own / (MON_DMG * statShape(m).atk),
    burnK: (St.burnMult || 1) * dmg, durK: St.duration || 1, fireK: St.burnMult || 1, lightK: St.lightning || 1,
  };
}
const monQ = (k, t, m) => { const sp = SPECIES[k.sp], arch = sp.arch, q = spiritAttack(tiered(sp, t), arch, archType(arch)); if (sp.legend) q.dmg *= legendK(sp, SPECIES[m.species]); return q; };

// A survivalmon's attack skill k (from its skills) on its card, marked (toHTML / toText). This run's cards and the
// hero's levels come later (attackInfoPet).
export function attackInfoMon(m, k, s = monStats(m), ev = null) {
  const sp = SPECIES[k.sp];
  if (!sp?.q) return '';
  return attackParts(monQ(k, k.t, m), sp.arch, k.sp, monCtx(m, s, ev)).join(' · ');
}

// The same attack at every grade, D to S: { cols: labels, rows: [{ t, name, vals }] } with only the numbers that
// differ between grades (the card's grade table)
export function attackGrades(m, k, s = monStats(m), ev = null) {
  const sp = SPECIES[k.sp];
  if (!sp?.q) return null;
  const c = monCtx(m, s, ev), rows = [];
  for (let t = 0; t < TIERS.length; t++) {
    const vals = [];
    attackParts(monQ(k, t, m), sp.arch, k.sp, c, vals);
    rows.push({ t, name: TIERS[t], vals: new Map(vals.map(([l, v]) => [l, toText(v)])) });
  }
  const cols = [...new Set(rows.flatMap((r) => [...r.vals.keys()]))].filter((l) => new Set(rows.map((r) => r.vals.get(l) ?? '–')).size > 1);
  return { cols, rows: rows.map((r) => ({ t: r.t, name: r.name, vals: cols.map((l) => r.vals.get(l) ?? '–') })) };
}

// The same for a survivalmon in this run, right now (pet: entities/pet.js Pet; a: one of pet.attacks), marked
export function attackInfoPet(pet, a) {
  const St = pet.g.player?.stats || {}, combo = (id) => !!pet.g.combo?.(id);
  // the team combos that change one basic mon's attack (entities/pet.js ARCH)
  let q = a.q;
  if (pet.id === 'emberpup' && combo('kindred') && a.arch === 'shooter' && !attackFx(a.s.sp)?.sig) q = { ...q, count: (q.count || 1) + 2 }; // (1.62 fix: not on missiles)
  if (pet.id === 'voltowl' && combo('stormwings') && a.arch === 'zapper') q = { ...q, chains: (q.chains || 3) + 4 };
  if (pet.id === 'puddlit' && combo('tidepool') && a.arch === 'shooter') q = { ...q, freeze: Math.max(q.freeze || 0, 1.2) };
  if (pet.id === 'pebblet' && combo('rockslide') && a.arch === 'roller') q = { ...q, cd: q.cd / 2, stun: Math.max(q.stun || 0, 0.6) };
  const rate = pet.attackRate() * (combo('bestfriends') ? 1.5 : 1), dmg = pet.power * (St.petPower || 1);
  return attackParts(q, a.arch, a.s.sp, { dmg, healP: pet.power, rate, grow: pet.growth, burnK: (St.burnMult || 1) * dmg, durK: St.duration || 1, fireK: St.burnMult || 1, lightK: St.lightning || 1 }).join(' · ');
}

// (1.65) a Legendary's special power in words (entities/pet.js legendTick): k: damage for each 1 of its numbers
const powerText = (p, sp, k) => T(powerEn(p, sp, k));
const powerEn = (p, sp, k) => {
  const W = RUN_POWER[p], n = sp.form, dmg = (v) => D(v * sp.rel * k);
  if (p === 'bolt') return `Every ${W.every[n]} s: lightning strikes the strongest foe on the screen for ${dmg(W.dmg)} damage and stuns it for ${S(W.stun)} (not bosses)`;
  if (p === 'wave') return `Every ${W.every[n]} s, with foes close to you: a wave of starry water rolls out ${PX(W.R[n])}, pushes every foe back, slows them for ${S(W.slow)} and hits for ${dmg(W.dmg)} damage`;
  return `Every ${W.every[n]} s: a rainbow over the whole team for ${W.t[n]} s. Every survivalmon's hit also burns, slows or poisons`;
};
export const powerInfoMon = (m, p, s = monStats(m), ev = null) => powerText(p, SPECIES[m.species], monCtx(m, s, ev).dmg);
export const powerInfoPet = (pet, p) => powerText(p, pet.sp, pet.power * (pet.g.player?.stats?.petPower || 1));

// The grade table under an attack on the card (G: attackGrades), its grade now (cur) lit
export function gradeHTML(G, cur) {
  if (!G?.cols.length) return '';
  return `<table class="ag-t"><tr><th>Grade</th>${G.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>${G.rows.map((r) => `<tr class="${r.t === cur ? 'cur' : ''}" style="--gc:${TIER_COLOR[r.t]}"><td><b>${r.name}</b></td>${r.vals.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table>`;
}
