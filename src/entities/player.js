// The player-controlled hero: movement, stats, its main weapon (with evolves) and an off-hand weapon.
import { Input } from '../core/input.js';
import { Audio } from '../core/audio.js';
import { HERO } from '../gfx/assets.js';
import { HERO_ART, drawHero, drawPointer, dir8, DIR8, snap } from '../gfx/art.js';
import { HEROES } from '../content/heroes.js';
import { WEAPONS } from '../content/weapons.js';
import { updateMain, hasTree } from '../content/evolve.js';
import { TAU, rand } from '../core/util.js';
import { armorBlock, heroSheet, GROW, rankAtkK, rankHpK } from '../systems/power.js';
import { Ranger } from '../systems/ranger.js';
import { artOn, artK } from '../systems/artifacts.js';

// The dash: how long it moves you and how fast, how long its animation runs (it ends as you land),
// and how long each after-image takes to fade
const DASH_T = 0.2, DASH_SPEED = 225, DASH_ANIM = 0.3, GHOST_LIFE = 0.24;

export const SLOTS = { weapon: 4, pet: 3 };
// EXP for each hero level (every level is the hero's now; the team has its own berry bar). A strong full
// run passes level 30, enough for 40% weapon cards to take the weapon to level 12.
// (1.32) The hero's level in a run tops out at HERO_MAX_LV. Up to Lv 70 (about 10 minutes, Depth 5) the curve is
// as it was; from Lv 70 each level costs STEEP_K times the one before (1.36: the strongest 8:00 runs end at Lv 68-75).
export const HERO_MAX_LV = 80, STEEP_FROM = 70, STEEP_BASE = 3000, STEEP_K = 1.6;
export const xpFor = (L) => (L >= STEEP_FROM ? Math.round(STEEP_BASE * Math.pow(STEEP_K, L - STEEP_FROM)) : Math.floor(4 + L * 4 + Math.pow(L, 1.75)));
// Past the top level EXP fills this bar again and again: each full bar heals OVER_HEAL of max HP
export const OVER_BAR = 50000, OVER_HEAL = 0.25;

// (1.30) The hero's stats from the sum of their mods: the one formula, for runs and the Stats screen (systems/stats.js)
// (1.34) The new stat system (systems/power.js): the hero's own sheet (heroSheet) grows with their Ranger Rank; the
// Training Hall, gear and run cards each multiply Attack, HP, Armor and Regen (ctx.parts, one mod object each; without
// them everything counts as one part). Attack speed, crit chance and Crit damage add points. Crit chance stops at the
// hero's top (critTop); past 100% it raises the Crit range.
const MULT = ['might', 'hpPct', 'armorPct', 'regenPct'];
export function statsFromMods(m, ctx = {}) {
  const g = (k) => m[k] || 0, H = heroSheet(ctx.hero), rank = Math.max(1, ctx.rank || 1), n = rank - 1, G = GROW.hero;
  const parts = ctx.parts || [m];
  const mult = (k) => parts.reduce((x, p) => x * Math.max(0.05, 1 + ((p && p[k]) || 0)), 1);
  const atkSpeed = Math.min(250, Math.max(25, H.as + G.as * n + 100 * g('haste')));
  return {
    rank,
    maxHp: Math.max(20, Math.round(H.hp * rankHpK(rank) * mult('hpPct') + g('maxHp'))),
    speed: 64 * (H.mv / 100) * Math.min(1.9, 1 + g('speed')),
    haste: g('haste'),
    atkSpeed,
    cooldown: 100 / atkSpeed,
    might: (H.a / 12) * rankAtkK(rank) * mult('might'),
    area: 1 + g('area'),
    amount: Math.round(g('amount')),
    projSpeed: 1 + g('projSpeed'),
    duration: 1 + g('duration'),
    crit: H.cc / 100 + (G.cc / 100) * n + g('crit'),
    critTop: H.cap / 100,
    critMult: H.cd / 100 + (G.cd / 100) * n + g('critMult'),
    magnet: 30 * (1 + g('magnet')),
    luck: 1 + g('luck'),
    growth: 1 + g('growth'),
    petPower: 1 + g('petPower'),
    petXp: 1 + g('petXp'),
    regen: H.rg * rankHpK(rank) * mult('regenPct') + g('regen'),
    armor: Math.max(0, (H.ar + G.ar * n + g('armor')) * mult('armorPct')),
    burnMult: 1 + g('burn'),
    chillChance: g('chill'),
    lightning: 1 + g('lightning'),
    chainBonus: g('chain'),
    thorns: g('thorns'),
    healOnKill: g('healOnKill'),
    heartMult: 1 + g('heart'),
    reviveHp: g('reviveHp'),
  };
}
void MULT;

export class Player {
  constructor(g, heroId) {
    this.g = g;
    this.hero = HEROES.find((h) => h.id === heroId);
    this.spr = HERO[heroId];
    this.x = 0; this.y = 0; this.r = 5;
    this.dir = 'down'; this.faceAngle = Math.PI / 2; this.anim = 0; this.moving = false;
    this.level = 1; this.xp = 0; this.xpNext = xpFor(1); this.pendingLevels = 0; this.bonusPicks = 0; this.skillPicks = 0;
    this.bonus = {};
    this.main = null; // the hero's own weapon: { id, level 1-12, path: [evolve 1, evolve 2, element], cd }
    this.weapons = []; this.pets = []; // weapons: the off-hand one from gear (plain, levels 1-5)
    this.spells = []; this.artifacts = []; // no longer found in runs
    this.coins = 0; this.kills = 0; this.spirit = 0; // Spirit earned this run, banked at the end
    this.caught = []; // species caught this run
    this.caughtMons = []; // and the survivalmons themselves (their ids), for the run summary
    this.iframes = 0; this.flash = 0;
    this.dashCd = 0; this.dashT = 0; this.dashVx = 0; this.dashVy = 0;
    this.dashA = null; this.ghosts = []; // time into the dash animation; fading after-images left behind
    this.regenBoost = null;
    this.reviveUsed = false;
    this.trail = [];
    this.rank = Ranger.rank(heroId); // (1.34) the hero's Ranger Rank: their stats grow with it
    this.recompute();
    this.hp = this.stats.maxHp;
  }

  // ------------------------------------------------------------ inventory
  find(cat, id) {
    return this.list(cat).find((i) => i.id === id);
  }
  list(cat) { return cat === 'weapon' ? this.weapons : cat === 'pet' ? this.pets : []; }
  has(id) {
    return this.main?.id === id || this.weapons.some((w) => w.id === id) || this.pets.some((p) => p.id === id && !p.fainted);
  }
  // The hero's own weapon: a tree weapon starts at level 1 with no evolves yet
  setMain(id) {
    if (hasTree(id)) this.main = { id, level: 1, path: [], cd: 0.3 };
    else this.addItem('weapon', id);
  }
  addItem(cat, id, levels = 1) {
    const owned = this.find(cat, id);
    const max = WEAPONS[id].max;
    if (owned) owned.level = Math.min(max, owned.level + levels);
    else {
      const item = { id, level: Math.min(max, levels), cd: 0.3 };
      this.list(cat).push(item);
    }
    this.recompute();
  }
  removeItem(cat, id) {
    const L = this.list(cat);
    const i = L.findIndex((x) => x.id === id);
    if (i >= 0) L.splice(i, 1);
    this.recompute();
  }

  // ------------------------------------------------------------ stats
  recompute() {
    const prevMax = this.stats?.maxHp;
    this.stats = this.statsWith();
    if (prevMax && this.stats.maxHp > prevMax) this.hp += this.stats.maxHp - prevMax;
    if (this.hp > this.stats.maxHp) this.hp = this.stats.maxHp;
    this.g.refreshCombos?.();
  }
  // The hero's stats, with extra mods added on top (the level-up cards use it to show what a card would do)
  // (1.34) Attack, HP, Armor and Regen multiply by part: the Training Hall, the gear and sets worn, and the run (cards,
  // the hero's own perks, the team's passives). this.parts is set as the run starts (Game.startRun).
  statsWith(extra) {
    const m = {}, run = {};
    const add = (mods, to = m) => { for (const [k, v] of Object.entries(mods || {})) to[k] = (to[k] || 0) + v; };
    add(this.hero.mods);
    add(this.bonus);
    for (const p of this.pets) if (!p.fainted) add(p.passives());
    if (extra) add(extra);
    let parts = null;
    if (this.parts) {
      const base = this.baseBonus || {};
      for (const [k, v] of Object.entries(m)) run[k] = v - (base[k] || 0);
      parts = [this.parts.train, this.parts.gear, this.parts.tree, this.parts.cards, run];
    }
    const st = statsFromMods(m, { hero: this.hero.id, rank: this.rank, parts });
    if (artOn(this.g, 'crown')) st.maxHp = Math.max(1, Math.round(st.maxHp / 2)); // (1.72) the Glass Crown
    return st;
  }

  addXp(n) {
    if (this.g.storyRun) return; // (1.34) no EXP on the road to Hearthvale: the hero stays Lv 1 there
    this.xp += n * this.stats.growth;
    while (this.level < HERO_MAX_LV && this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = this.level >= HERO_MAX_LV ? OVER_BAR : xpFor(this.level);
      this.pendingLevels++;
      if (this.level >= HERO_MAX_LV) this.g.ui?.tip?.('maxlevel');
    }
    // (1.32) at the top level the bar keeps filling: each full bar heals the hero
    while (this.level >= HERO_MAX_LV && this.xp >= OVER_BAR) {
      this.xp -= OVER_BAR;
      this.xpNext = OVER_BAR;
      this.heal(this.stats.maxHp * OVER_HEAL);
      this.g.feed?.('Max level: a full EXP bar healed you', '#9af08a');
    }
  }

  // by: the survivalmon whose heal it is (none: the hero's own, for the run summary)
  heal(n, by = null) {
    if (n <= 0) return;
    const before = this.hp;
    this.hp = Math.min(this.stats.maxHp, this.hp + n);
    this.g.noteChar?.(by, 'healed', this.hp - before);
    const healed = Math.round(this.hp - before);
    if (healed >= 1) this.g.particles.number(this.x, this.y - 6, healed, 'heal');
  }

  hurt(dmg, src) {
    if (this.iframes > 0 || this.dashT > 0 || this.g.mode !== 'world') return false;
    const F = this.g.fx; // gear sets: a shield that blocks the hit, or one that softens it
    if (F?.block?.(dmg)) { this.iframes = 0.6; return false; }
    let d = Math.max(1, Math.round(dmg * (1 - armorBlock(this.stats.armor)) * (1 - this.g.blessed().def) * (F?.hurtK ? F.hurtK() : 1)));
    // (1.56) Guardian (the Spirit tree): a blessing's shield takes the hit first
    if (this.spShield > 0 && this.spShieldEnd > this.g.time) { const a = Math.min(this.spShield, d); this.spShield -= a; d -= a; if (d <= 0) { this.iframes = 0.3; return false; } }
    this.g.noteChar?.(null, 'taken', Math.min(d, Math.max(0, this.hp)));
    this.hp -= d;
    this.iframes = 0.6; this.flash = 0.15;
    this.g.particles.number(this.x, this.y - 4, d, 'hurt');
    this.g.particles.burst(this.x, this.y - 8, { n: 6, color: '#ff5a5a', speed: 60, life: 0.3 });
    this.g.shake(3, 0.15);
    this.g.runStats.taken += d;
    Audio.play('hurt');
    if (this.hp > 0 && this.hp < this.stats.maxHp * 0.35) this.g.ui.tip('lowhp');
    if (this.hp <= 0) {
      if (this.stats.reviveHp > 0 && !this.reviveUsed) {
        this.reviveUsed = true;
        this.hp = Math.round(this.stats.maxHp * Math.min(1, this.stats.reviveHp));
        this.iframes = 2.5;
        this.g.feed('Phoenix Feather! You rise again!', '#f6a03a');
        this.g.explode(this.x, this.y, 110, 200, { element: 'fire', big: true, knock: 300 });
      } else if (artOn(this.g, 'bear') && !this.g.artUsed.bear) { // (1.72) the Patchwork Bear falls for you, once a run
        this.g.artUsed.bear = 1;
        this.hp = Math.max(1, Math.round(this.stats.maxHp * artK(this.g, 'bear')));
        this.iframes = 3;
        this.g.banner('The bear fell for you!', '#ffc890', false, 'You are back on your feet');
        this.g.particles.burst(this.x, this.y - 10, { n: 34, colors: ['#c98a5a', '#ffe0b0', '#ffffff'], speed: 100, life: 0.8, up: 40 });
        this.g.explode(this.x, this.y, 100, 0, { raw: true, small: true, knock: 320 });
        Audio.play('heal');
      } else {
        this.hp = 0;
        this.g.gameOver();
      }
    }
    void src;
    return true;
  }

  // ------------------------------------------------------------ update
  update(dt, solids) {
    const g = this.g, S = this.stats;
    this.iframes = Math.max(0, this.iframes - dt);
    this.flash = Math.max(0, this.flash - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    if (this.dashA != null && (this.dashA += dt) >= DASH_ANIM) this.dashA = null;
    for (const gh of this.ghosts) gh.t += dt;
    while (this.ghosts.length && this.ghosts[0].t > GHOST_LIFE) this.ghosts.shift();

    const mv = Input.moveVector();
    this.moving = !!(mv.x || mv.y);
    if (this.moving) { this.moveT = (this.moveT || 0) + dt; this.stillT = 0; } else { this.stillT = (this.stillT || 0) + dt; this.moveT = 0; } // (1.34) the skill tree's Patience and Momentum
    if (this.moving) {
      this.faceAngle = Math.atan2(mv.y, mv.x);
      if (Math.abs(mv.x) > Math.abs(mv.y) + 0.01) this.dir = mv.x > 0 ? 'right' : 'left';
      else this.dir = mv.y > 0 ? 'down' : 'up';
      // Turn the sprite only once the stick is clearly past the halfway line between two of the
      // 8 facings, so a thumb resting near the line doesn't flick the hero back and forth.
      const cur = this.d8 ? DIR8.indexOf(this.d8) * (Math.PI / 4) : null;
      const off = cur === null ? Infinity : Math.abs(((this.faceAngle - cur + 3 * Math.PI) % TAU) - Math.PI);
      if (off > Math.PI / 8 + 0.15) this.d8 = dir8(this.faceAngle);
    }
    if (Input.wasPressed('Space') && this.dashCd <= 0 && this.dashT <= 0) {
      const a = this.faceAngle;
      this.dashT = DASH_T; this.dashCd = 2.0 * S.cooldown * (g.fx?.dashK ?? 1); this.dashA = 0; this.ghostT = 0;
      this.dashVx = Math.cos(a) * DASH_SPEED; this.dashVy = Math.sin(a) * DASH_SPEED;
      this.d8 = dir8(a); // faces the way it dashes
      g.particles.burst(this.x - Math.cos(a) * 4, this.y - 1, { n: 7, colors: ['#d8c8a0', '#ffffff'], speed: 35, life: 0.3, up: 6 });
      Audio.play('dash');
      if (!solids) g.fx?.dash?.(); // (gear sets that do something on a dash; not inside a building)
    }
    const sk = !solids && g.fx?.speedK ? g.fx.speedK() : g.mode === 'town' && !g.townRoom ? 1.3 : 1; // (1.75: a quicker step through the bigger town)
    let vx = mv.x * S.speed * sk, vy = mv.y * S.speed * sk;
    if (this.netT > 0) {
      this.netT = Math.max(0, this.netT - dt);
      vx *= 0.45; vy *= 0.45;
      if (Math.random() < 12 * dt) g.particles.add({ x: this.x + rand(-5, 5), y: this.y - rand(2, 14), vx: 0, vy: 8, life: 0.3, color: '#d8c8a0', size: 1 });
    }
    if (this.dashT > 0) {
      this.dashT -= dt;
      vx = this.dashVx; vy = this.dashVy;
      if ((this.ghostT -= dt) <= 0) { this.ghostT = 0.045; this.ghosts.push({ x: this.x, y: this.y, d8: this.d8, a: this.dashA, t: 0 }); }
      if (Math.random() < 60 * dt) g.particles.add({ x: this.x + rand(-3, 3), y: this.y - rand(2, 14), vx: 0, vy: 0, life: 0.25, color: '#ffffff', size: 1 });
    }
    if (solids) moveInRoom(this, vx * dt, vy * dt, solids);
    else g.world.move(this, vx * dt, vy * dt, this.r);
    // step rate follows how fast you actually go (half-pushed stick, speed boosts)
    this.anim = this.moving ? this.anim + dt * 9 * Math.max(0.55, Math.min(1.4, Math.hypot(mv.x, mv.y) * S.speed / 64)) : 0;

    // trail for following pets
    const last = this.trail[0];
    if (!last || Math.hypot(last.x - this.x, last.y - this.y) > 2) {
      this.trail.unshift({ x: this.x, y: this.y });
      if (this.trail.length > 120) this.trail.pop();
    }
    if (solids) return;

    // regen
    let regen = S.regen;
    if (this.regenBoost) { regen += this.regenBoost.amount; this.regenBoost.t -= dt; if (this.regenBoost.t <= 0) this.regenBoost = null; }
    if (regen > 0) { const was = this.hp; this.hp = Math.min(S.maxHp, this.hp + regen * dt); g.noteChar?.(null, 'healed', this.hp - was); }

    // the main weapon (with its evolves), then the off-hand weapon
    const hk = g.heroZoneK ? g.heroZoneK() : 1; // (1.32) the danger bonus
    if (this.main) { this.main.hk = hk; updateMain(g, this.main, dt); }
    for (const w of this.weapons) {
      const def = WEAPONS[w.id];
      const st0 = def.stats(w.level), st = hk > 1 && st0.dmg ? { ...st0, dmg: st0.dmg * hk } : st0;
      if (def.update) { def.update(g, w, st, dt); continue; }
      w.cd -= dt;
      if (w.cd <= 0) {
        const r = def.fire(g, w, st);
        w.cd = r === false ? 0.15 : st.cd * S.cooldown;
      }
    }
  }

  // top: (1.59) the second time in a frame, over the attacks and effects (game.js renderWorld): the hero alone, no shadow or after-images
  draw(ctx, cam, top = false) {
    const s = this.spr, art = HERO_ART[this.hero.id];
    const frame = this.moving ? Math.floor(this.anim) % 4 : 0;
    const x = snap(this.x) - cam.x, y = snap(this.y) - cam.y;
    if (!top) {
      ctx.globalAlpha = 0.3; ctx.fillStyle = '#1a2a10';
      ctx.beginPath(); ctx.ellipse(x, y, art ? 8 : 6, art ? 3 : 2.5, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    const dashing = art && this.dashA != null && art.dash[this.d8 || dir8(this.faceAngle)];
    // after-images trail the dash, fading out
    if (art && !top) for (const gh of this.ghosts) {
      if (!art.dash[gh.d8]) continue;
      ctx.globalAlpha = 0.55 * (1 - gh.t / GHOST_LIFE);
      drawHero(ctx, art, snap(gh.x) - cam.x, snap(gh.y) - cam.y, gh.d8, { dash: (gh.a / DASH_ANIM) * art.dash[gh.d8].length });
    }
    ctx.globalAlpha = 1;
    if (this.iframes > 0 && this.flash <= 0 && Math.floor(this.iframes * 20) % 2 === 0) ctx.globalAlpha = 0.45;
    if (dashing) drawHero(ctx, art, x, y, this.d8 || dir8(this.faceAngle), { flash: this.flash > 0, dash: (this.dashA / DASH_ANIM) * dashing.length });
    else if (art) {
      // Walk cycle frames when we have them (frame 0 doubles as the standing pose so the size never
      // pops); otherwise a small step bounce stands in.
      const d8 = this.d8 || dir8(this.faceAngle), step = Math.sin(this.anim * Math.PI / 2);
      const breathe = { bob: 0, sx: 1, sy: 1 + Math.sin(this.g.realTime * 2.2) * 0.015 };
      const m = art.walk[d8] ? (this.moving ? { walk: this.anim * 0.8 } : { walk: 0, ...breathe })
        : this.moving ? { bob: Math.abs(step) * 1.5, sx: 1, sy: 1 + Math.abs(step) * 0.02 } : breathe;
      drawHero(ctx, art, x, y, d8, { flash: this.flash > 0, ...m });
    } else {
      const set = this.flash > 0 ? s.flash : s.dirs;
      ctx.drawImage(set[this.dir][frame], x - s.ax, y - s.ay);
    }
    ctx.globalAlpha = 1;
  }

  // (1.84) In a crowd (k: how thick, 0 to 1): the hero's outline and an arrow over their head, over everything else
  drawMark(ctx, cam, k) {
    const art = HERO_ART[this.hero.id];
    if (!art) return;
    const x = snap(this.x) - cam.x, y = snap(this.y) - cam.y, d8 = this.d8 || dir8(this.faceAngle), dashing = this.dashA != null && art.dash[d8];
    ctx.globalAlpha = k;
    if (dashing) drawHero(ctx, art, x, y, d8, { line: true, dash: (this.dashA / DASH_ANIM) * dashing.length });
    else {
      const step = Math.abs(Math.sin(this.anim * Math.PI / 2)), breathe = { sy: 1 + Math.sin(this.g.realTime * 2.2) * 0.015 };
      drawHero(ctx, art, x, y, d8, { line: true, ...(art.walk[d8] ? (this.moving ? { walk: this.anim * 0.8 } : { walk: 0, ...breathe }) : this.moving ? { bob: step * 1.5, sy: 1 + step * 0.02 } : breathe) });
    }
    drawPointer(ctx, x, y - 31, '#7af08a', this.g.time, 0.9);
    ctx.globalAlpha = 1;
  }

  drawHpBar(ctx, cam) {
    // the hero's HP lives here (not in a panel): always shown under the feet, flashing when low
    const S = this.stats, f = Math.max(0, this.hp / S.maxHp);
    const w = 22, x = snap(this.x) - cam.x - w / 2, y = snap(this.y) - cam.y + 3;
    ctx.fillStyle = '#2b1d24'; ctx.fillRect(x - 1, y - 1, w + 2, 5);
    ctx.fillStyle = '#5a2a2a'; ctx.fillRect(x, y, w, 3);
    ctx.fillStyle = f < 0.3 ? (Math.floor(this.g.realTime * 6) % 2 ? '#ff5a5a' : '#ffd0c8') : '#7af08a';
    ctx.fillRect(x, y, Math.round(w * f), 3);
  }
}

// Circle vs list of rects (interiors)
export function moveInRoom(ent, dx, dy, rects) {
  const r = ent.r;
  const step = (axis, d) => {
    ent[axis] += d;
    for (const R of rects) {
      const nx = Math.max(R.x, Math.min(ent.x, R.x + R.w));
      const ny = Math.max(R.y, Math.min(ent.y, R.y + R.h));
      const ox = ent.x - nx, oy = ent.y - ny;
      const d2 = ox * ox + oy * oy;
      if (d2 >= r * r) continue;
      if (d2 === 0) {
        // the middle is inside the box (it never should be, but if so): out the shortest way, so you
        // can't get stuck in it
        const l = ent.x - R.x, rr = R.x + R.w - ent.x, t = ent.y - R.y, b = R.y + R.h - ent.y, m = Math.min(l, rr, t, b);
        if (m === l) ent.x = R.x - r; else if (m === rr) ent.x = R.x + R.w + r; else if (m === t) ent.y = R.y - r; else ent.y = R.y + R.h + r;
        continue;
      }
      const dd = Math.sqrt(d2);
      ent.x = nx + (ox / dd) * r; ent.y = ny + (oy / dd) * r;
    }
  };
  step('x', dx); step('y', dy);
}
