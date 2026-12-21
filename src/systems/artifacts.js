// (1.72) Artifacts: which ones you own, their levels, the slots next to Go, and what the equipped ones do in a run.
// The list, their texts and their numbers are in content/chests.js (ARTS); the chests that hold them in systems/chests.js.
// Save: Meta.data.art = { own: { id: level 1-5 }, on: [id or null, ...], isNew: { id: 1 until seen in the Vault } }
// In a run g.art = { id: level } holds the ones equipped as it started (kept with a run left half way). Most of them work
// through the run's effects (artHooks, called by setfx.js makeFx); the rest are read where they matter with artOn/artK:
// Game (dayMinute, Second Moon, Singing Geode, Torn Map), Combat (elites, shards, Dusk Mirror), Director (War Drum, Siren
// Shell, Ink Lantern), Player (Glass Crown, Patchwork Bear), systems/chests.js (Latch, Twin Key, Coin, Tooth, Hammer).
import { Meta } from './meta.js';
import { Chests } from './chests.js';
import { ART, ARTS, ART_MAX, ART_PAST, ART_SLOTS, SLOT_WEST, artValue } from '../content/chests.js';
import { Analytics } from './analytics.js';
import { strongest } from '../content/wcore.js';
import { wStats } from '../content/evolve.js';
import { rand } from '../core/util.js';
import { Audio } from '../core/audio.js';

export const Artifacts = {
  get data() { return (Meta.data.art ||= { own: {}, on: [null, null, null] }); },
  lv(id) { return this.data.own[id] || 0; },
  get count() { return Object.keys(this.data.own).filter((id) => ART[id]).length; },
  get any() { return this.count > 0; },
  // The slots: the first one opens with your first artifact, the others with the West Gate's Lv 1 and Lv 2
  slotOpen(i) { return this.any && Meta.gateWon('west') >= SLOT_WEST[i]; },
  get slots() { return Array.from({ length: ART_SLOTS }, (_, i) => i).filter((i) => this.slotOpen(i)).length; },
  slotNeeds(i) { return i === 0 ? 'Opens with your first artifact' : `Win the West Gate Lv ${SLOT_WEST[i]} to open it`; },
  at(i) { const id = this.slotOpen(i) ? this.data.on[i] : null; return id && this.lv(id) ? id : null; },
  get equipped() { return Array.from({ length: ART_SLOTS }, (_, i) => this.at(i)).filter(Boolean); },
  slotOf(id) { return this.data.on.findIndex((x, i) => x === id && this.slotOpen(i)); },
  freeSlot() { for (let i = 0; i < ART_SLOTS; i++) if (this.slotOpen(i) && !this.at(i)) return i; return -1; },
  // Into a slot (it leaves the one it was in; what was there goes back on its shelf)
  equip(id, i = this.freeSlot()) {
    if (!this.lv(id) || i < 0 || !this.slotOpen(i)) return false;
    const on = this.data.on, was = on.indexOf(id);
    if (was >= 0) on[was] = was !== i && on[i] !== id ? on[i] || null : null;
    on[i] = id;
    Meta.save();
    return true;
  },
  takeOff(i) { this.data.on[i] = null; Meta.save(); },
  // Finding one: new, or a level (the only way to get one), or (already Lv 5) Skyfall Shards. Returns { id, res: 'new'|'level'|'shards', lv, n }
  gain(id) {
    const own = this.data.own, lv = own[id] || 0;
    let out;
    if (lv >= ART_MAX) { const n = ART_PAST[ART[id].t]; Meta.data.shards = (Meta.data.shards || 0) + n; out = { id, res: 'shards', lv, n }; }
    else { own[id] = lv + 1; out = { id, res: lv ? 'level' : 'new', lv: lv + 1 }; if (!lv) (this.data.isNew ||= {})[id] = 1; }
    if (!Meta.isUnlocked('vault')) Meta.unlock('vault');
    Analytics.track('artifact', { id, res: out.res, level: out.lv });
    Meta.save();
    return out;
  },
  seen(id) { if (this.data.isNew?.[id]) { delete this.data.isNew[id]; Meta.save(); } },
  get anyNew() { return Object.keys(this.data.isNew || {}).length > 0; },
  // what a run starts with
  forRun() { return Object.fromEntries(this.equipped.map((id) => [id, this.lv(id)])); },
  ids: ARTS.map((a) => a.id),
};
// An artifact equipped in this run: its level (0: not equipped), and its number at that level
export const artOn = (g, id) => g.art?.[id] || 0;
export const artK = (g, id) => (g.art?.[id] ? artValue(id, g.art[id]) : 0);

const RAIN_EVERY = 45, RAIN_FOR = 8, HONEY_R = 78, COAL_R = 46, VANE_R = 190, MOONT = 0.5;
export const isNight = (g) => (g.dark?.night || 0) >= MOONT;

// The effects that live in the run's own hooks (systems/setfx.js on/every/buff...). Returns true when there are any.
export function artHooks(g, on, { say, ring, buff, around, pets }) {
  const A = g.art || {}, P = () => g.player;
  if (!Object.keys(A).length) return false;
  const v = (id) => artValue(id, A[id]);
  const timer = (sec, fn, first = sec) => { let t = first; on('tick', (dt) => { if ((t -= dt) <= 0) { t = sec; fn(); } }); };

  if (A.horseshoe) timer(v('horseshoe'), () => {
    let n = 0;
    for (const k of g.pickups) if (!k.taken && k.kind !== 'buried') { k.fly = true; k.magnet = true; k.t = Math.max(k.t, 0.3); n++; }
    if (n) { ring(P().x, P().y - 4, 70, '#8fd0ff', 0.4); Audio.play('swing'); }
  });
  if (A.bell) on('boss', () => { buff('bell', 'haste', 0.3, v('bell')); say('Your team speeds up!', '#ffd84a'); Audio.play('combo'); });
  if (A.honey) on('tick', () => { // (the monsters' own slow: the strongest one counts, for as long as they're close)
    const k = v('honey'), p = P();
    around(p.x, p.y, HONEY_R, (e) => { if (e.slowT > 0.06 && (e.slowK || 0) > k) return; e.slowK = k; e.slowT = 0.06; });
  });
  if (A.rain) {
    let t = RAIN_EVERY, wet = 0;
    const drops = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), s: 0.7 + Math.random() * 0.6 }));
    on('tick', (dt) => {
      if (wet > 0) {
        wet -= dt;
        const k = v('rain') * dt;
        P().hp = Math.min(P().stats.maxHp, P().hp + P().stats.maxHp * k);
        for (const p of pets()) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * k);
        if (Math.random() < dt * 9) { const L = [P(), ...pets()], o = L[(Math.random() * L.length) | 0]; g.particles.add({ x: o.x + rand(-6, 6), y: o.y - rand(2, 14), vx: 0, vy: -14, life: 0.6, color: '#9af08a' }); }
      } else if ((t -= dt) <= 0) { t = RAIN_EVERY; wet = RAIN_FOR; say('It starts to rain', '#7fd8ff'); Audio.play('heal'); }
    });
    on('draw', (ctx) => {
      if (wet <= 0) return;
      const V = g.view, a = Math.min(1, wet, RAIN_FOR - wet + 0.2), T = g.time;
      ctx.save(); ctx.globalAlpha = 0.5 * a; ctx.fillStyle = '#bfe6ff';
      for (const d of drops) { const y = ((d.y + T * 1.6 * d.s) % 1) * (V.h + 20) - 10, x = ((d.x - T * 0.22 * d.s) % 1 + 1) % 1 * (V.w + 20) - 10; ctx.fillRect(Math.round(x), Math.round(y), 1, 6); }
      ctx.restore();
    });
  }
  if (A.coal) on('kill', (e, o) => {
    if (o.coal || !(o.petRef || o.by) || Math.random() >= v('coal')) return;
    const x = e.x, y = e.y - 4, k = (e.maxHp / (e.boss ? 20 : e.elite ? 9 : 1)) * 0.6, by = o.petRef || o.by;
    g.addEffect({ type: 'explosion', x, y, R: COAL_R, life: 0.35, color: '#f6702a', glow: true });
    g.particles.burst(x, y, { n: 18, colors: ['#ffe07a', '#f6a03a', '#e0483e'], speed: 90, life: 0.5, size: 2 });
    around(x, y, COAL_R, (f) => { if (f !== e) g.damageEnemy(f, k, { raw: true, small: true, silent: true, element: 'fire', by, coal: true }); });
    Audio.play('fire');
  });
  if (A.vane) timer(v('vane'), () => {
    const p = P(), e = strongest(g, p.x, p.y, VANE_R);
    if (!e) return;
    const dmg = (p.main ? wStats(p.main).dmg : 10) * 8;
    g.zap([[e.x + rand(-14, 14), e.y - 150], [e.x + rand(-8, 8), e.y - 80], [e.x, e.y - 4]], 0.25);
    g.addEffect({ type: 'flashring', x: e.x, y: e.y, R: 34, life: 0.3, color: '#cfefff' });
    g.particles.burst(e.x, e.y - 6, { n: 16, colors: ['#ffffff', '#cfefff', '#9fdcff'], speed: 90, life: 0.4 });
    g.damageEnemy(e, dmg, { element: 'light', noCrit: true });
    Audio.play('zap'); g.shake(2, 0.12);
  }, 4);
  if (A.petal) on('tick', () => {
    for (const p of P().pets) {
      if (!p.fainted || p.carriedBy || p.faintT < v('petal')) continue;
      p.fainted = false; p.hp = p.maxHp * 0.5; p.faintT = 0;
      P().recompute(); g.applyTeamPassives?.();
      g.particles.burst(p.x, p.y - 8, { n: 20, colors: ['#ffb3f0', '#ffffff', '#c9a0ff'], speed: 60, life: 0.6, up: 20 });
      g.feed(`${p.name} is back on its feet!`, '#ffb3f0'); Audio.play('heal');
    }
  });
  if (A.tooth) { // once a run, some time from 1:30 on, as soon as there's a chest it can be
    let t = 90 + Math.random() * 200;
    on('tick', () => {
      if (g.artUsed.tooth || g.time < t || g.runOver || g.boss) return;
      if (Chests.mimic(g)) g.artUsed.tooth = 1; else t = g.time + 5;
    });
  }
  if (A.crown) on('dmgK', (e, o) => (o.pet || o.petRef || o.by ? 1 + v('crown') : 1));
  if (A.cup) on('heart', () => { for (const p of pets()) { p.heal(p.maxHp * v('cup')); g.particles.burst(p.x, p.y - 8, { n: 6, colors: ['#ff7a8a', '#ffffff'], speed: 40, life: 0.5, up: 16 }); } });
  return true;
}
