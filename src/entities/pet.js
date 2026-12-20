// A survivalmon in a run: trails the hero, fights with every attack skill it has (its own unique
// skill plus any it inherited), carries its passive skills, and has its own HP. It can faint; the
// HP it ends the run with is saved, and the Clinic heals it.
import { CREATURE, creatureMotion, drawCreature, drawStarShine, drawVfx, snap, ANIM_FPS, vfxHitTime } from '../gfx/art.js';
import { legendPower, legendK, RUN_POWER } from '../content/legendary.js';
import { addPoison } from '../content/wcore.js';
import { attackFx } from '../content/attack_fx.js';
import { SPECIES, archType, LEVEL_HP, LEVEL_ATK, MON_DMG } from '../content/species.js';
import { TIER_POWER, PASSIVES } from '../content/skills.js';
import { Box, statShape } from '../systems/collection.js';
import { rand, TAU } from '../core/util.js';
import { Audio } from '../core/audio.js';
import { armorBlock, monSheet, monHpK, GROW } from '../systems/power.js';
import { spiritAttack, spiritMon } from '../systems/spirit.js';

// Shot sprites that turn as they fly (the rest point where they go or stay upright)
const SPINNING = new Set(['p_blade']);

const TEAM0 = { dmg: 0, hp: 0, haste: 0, def: 0, crit: 0, as: 0, arm: 0 };
// A roller's tuck into a ball before it sets off, and its unrolling after (seconds)
const CURL_T = 0.16, UNCURL_T = 0.16;

// A skill's numbers at its tier. S tier also gets a small twist that depends on how it attacks.
export function tiered(sp, t) {
  const q = { ...sp.q }, k = TIER_POWER[t];
  q.dmg *= k;
  if (q.heal) q.heal *= k;
  if (q.burn) q.burn *= k; // (1.61) its burn too, with its grade
  if (q.bless) { const b = q.bless; q.bless = { ...b, heal: b.heal * k, dmg: (b.dmg || 0) * k, haste: (b.haste || 0) * k, def: (b.def || 0) * k }; }
  if (t === 4) {
    if (sp.arch === 'shooter' || sp.arch === 'lobber') q.count = (q.count || 1) + 1;
    else if (sp.arch === 'zapper') q.chains = (q.chains || 3) + 2;
    else if (sp.arch === 'roller') q.cd *= 0.75;
    else if (sp.arch === 'aura') q.radius = (q.radius || 30) + 8;
    else if (sp.arch === 'slam') q.radius = (q.radius || 36) + 10;
    else if (sp.arch === 'support') q.bless = { ...q.bless, cd: q.bless.cd * 0.75 };
  }
  return q;
}

// Type cards picked this run (g.typeUp, systems/loot.js TYPE_CARDS): they make each ATTACK of that type stronger,
// not the survivalmon (its other attacks stay as they are). u.dmg: damage from the cards and the hero's gear
// sets; u.n: cards picked; u.jumps: Chain jumps; u.eff: Support blessings and slows.
export const TYPE_PERK = { area: 0.10, charge: 0.07 }; // per card: an area's size, a charge's roll speed
const AREA_R = { aura: 30, slam: 36, lobber: 22 };
function typedUp(q, arch, type, ups) {
  const u = ups?.[type];
  if (!u?.n && !u?.dmg) return q;
  q.dmg *= 1 + (u.dmg || 0);
  const n = u.n || 0;
  if (type === 'area') q.radius = (q.radius || AREA_R[arch] || 30) * (1 + TYPE_PERK.area * n);
  else if (type === 'charge') { const k = 1 + TYPE_PERK.charge * n; q.speed = (q.speed || 220) * k; q.time = (q.time || 0.6) / k; } // the same distance, sooner back
  else if (type === 'chain') q.chains = (q.chains || 3) + (u.jumps || 0);
  else if (type === 'support') {
    const k = 1 + (u.eff || 0), b = q.bless;
    if (b) q.bless = { ...b, heal: b.heal * k, dmg: (b.dmg || 0) * k, haste: (b.haste || 0) * k, def: (b.def || 0) * k };
    if (q.chill) q.chill *= k;
  }
  return q;
}
// (1.34) Passive skills cards (g.passUp.v): every passive stronger, within these tops
const PASS_TOP = { swift: 0.6, hide: 0.6, wind: 1 };

export class Pet {
  constructor(g, mon) {
    this.g = g; this.mon = mon;
    this.boost = new Map(); // skill -> extra tiers from level-up cards (this run only)
    this.refresh();
    const P = g.player;
    this.x = P.x + rand(-10, 10); this.y = P.y + rand(-10, 10);
    this.hp = this.maxHp * (mon.hp ?? 1);
    this.fainted = this.hp <= 0;
    this.face = 1; this.anim = rand(0, 2); this.seed = rand(0, 10);
    this.state = 'follow'; this.rollT = 0; this.hits = new Set();
    this.moving = false; this.hopT = 0; this.flash = 0; this.windUsed = false;
    this.atkT = -1;                      // time into its attack animation (-1 = not attacking)
    this.faintT = this.fainted ? 99 : 0; // time since it fainted (already down: show it lying there)
  }
  // Plays the attack animation (if it has one) as a skill fires
  swing() { if (this.art?.anim?.attack) this.atkT = 0; }
  // Re-read species, skills and stats after a level up or evolution.
  refresh() {
    const sp = this.sp = SPECIES[this.mon.species];
    this.species = sp.id;
    this.id = sp.line; // combos refer to the species line (Emberpup, not Cinderhound)
    this.art = CREATURE[sp.id];
    this.pass = {};
    const pk = 1 + (this.g.passUp?.v || 0);
    for (const s of this.mon.skills) if (s.k === 'p') this.pass[s.id] = Math.max(this.pass[s.id] || 0, Math.min(PASS_TOP[s.id] ?? 9, PASSIVES[s.id].vals[this.tierOf(s)] * pk));
    // (an attack keeps its timer when the cards change it: a refresh after every card must not reset them all)
    const old = new Map((this.attacks || []).map((a) => [a.s, a]));
    this.attacks = this.mon.skills.filter((s) => s.k === 'u' && SPECIES[s.sp]).map((s) => {
      const arch = SPECIES[s.sp].arch, type = archType(arch), o = old.get(s);
      return { s, arch, type, q: spiritAttack(typedUp(tiered(SPECIES[s.sp], this.tierOf(s)), arch, type, this.g.typeUp), arch, type), fx: attackFx(s.sp), cd: o ? o.cd : rand(0.5, 1.5), healT: o ? o.healT : rand(2, 5) };
    });
    if (sp.legend && !this.isTower) for (const a of this.attacks) a.q.dmg *= legendK(SPECIES[a.s.sp], sp); // (a Legendary; Tower Defense has its own)
    this.q = this.attacks[0]?.q || {};
    this.ringFx = this.attacks.find((a) => a.fx?.ring)?.fx.ring; // (Dec 19) Iriswyrm's rainbow
    this.guard = this.attacks.some((a) => a.arch === 'aura');
    this.tank = this.attacks[0]?.type === 'charge'; // (Dec 12) a tank: nearby monsters go for it (entities/enemy.js)
    this.shape = statShape(this.mon); // HP, Attack, Speed and Defense by attack type
    const prev = this.maxHp;
    // (1.34) its own sheet (systems/power.js: a basic mon's, or the average of a breed's two parents) and its level:
    // HP and Regen +12% a level up to Lv 30 then +4%, Attack speed +0.2, Crit chance +0.3, Crit damage +0.5, Armor its own
    // (1.56) and the Spirit tree of its own style: Max HP, Armor, Taunt, Unstoppable, Juggernaut (systems/spirit.js)
    const L = this.mon.level, n = L - 1, sh = this.sheet = monSheet(sp.lines), star = Box.starMul(this.mon), T = this.team, spm = this.spm = spiritMon(sp.id);
    this.tauntK = spm.tauntK;
    const hpK = monHpK(L) * (1 + (this.pass.heart || 0)) * Box.speciesMul(sp.id) * star * (1 + T.hp) * (1 + spm.hp);
    this.maxHp = Math.round(sp.hp * this.shape.hp * hpK);
    const hp0 = sp.lines.reduce((a, l) => a + (SPECIES[l]?.hp || sp.hp), 0) / sp.lines.length; // its parents' HP: Regen grows with each evolution too
    this.regen = sh.rg * hpK * (sp.hp / hp0);
    this.atkSpeed = Math.min(250, sh.as + GROW.mon.as * n + 100 * (T.as || 0));
    this.crit = (sh.cc + GROW.mon.cc * n) / 100;
    this.critTop = sh.cap / 100;
    this.critMult = (sh.cd + GROW.mon.cd * n) / 100;
    this.armor = (sh.ar + sh.arG * n) * star * (1 + (T.arm || 0)) * (1 + spm.arm);
    void LEVEL_HP;
    if (prev && this.hp > 0) this.hp = Math.min(this.maxHp, this.hp * (this.maxHp / prev));
  }
  // A skill's tier in this run: its rolled tier plus any level-up boosts (S is the top)
  tierOf(s) { return Math.min(4, s.t + (this.boost?.get(s) || 0)); }
  get team() { return this.g.team || TEAM0; }
  get name() { return this.mon.nick || this.sp.name; }
  get power() {
    return MON_DMG * this.shape.atk * this.growth * (1 + 0.02 * (this.g.player.level - 1)) * (1 + this.team.dmg + (this.g.cry || 0));
  }
  // (1.32) About how much damage a second its attacks do (no foes, crits or areas counted): each attack's
  // damage x shots / cooldown, at its attack speed, times its power. A new Lv 1 basic mon is about 7.
  dpsIndex() {
    const rate = this.attackRate();
    let d = 0;
    for (const a of this.attacks) if (a.q.dmg) d += (a.q.dmg * (a.q.count || 1)) / (a.q.cd || 1);
    return d * rate * this.power;
  }
  // Level and species upgrades, without the attack-type shape (heals use this)
  get growth() { return (1 + LEVEL_ATK * (this.mon.level - 1)) * Box.speciesMul(this.species) * Box.starMul(this.mon); }
  // (1.34) how fast its attacks come: its attack type's pace x its Attack speed (100 = 1x), faster with Quick Feet,
  // this run's team cards and the hero's boost (and the skill tree's Rain Dance, Pack Speed, Rally...)
  attackRate() {
    const k = this.g.fx?.petHasteK ? this.g.fx.petHasteK(this) : 1;
    return (this.shape.spd * ((this.atkSpeed || 100) / 100) * k) / ((1 - (this.pass.swift || 0)) * (1 - Math.min(0.75, this.team.haste)));
  }
  // Added to the hero's stats while this survivalmon is on the team
  passives() {
    let armor = 0, magnet = 0;
    for (const a of this.attacks) { armor += a.q.armor || 0; magnet += a.q.magnet || 0; }
    return { armor, magnet };
  }

  hurt(dmg) {
    if (this.fainted || this.g.mode !== 'world') return;
    if (this.spm?.still && this.state === 'roll' && this.rollPhase === 'roll' && !this.rollQ?.leap) return; // (1.56) Unstoppable: not while rolling
    // (1.34) its own Armor (systems/power.js armorBlock), Thick Hide, this run's Team defense cards and blessings
    let d = dmg * (1 - (this.pass.hide || 0)) * (1 - this.team.def) * (1 - this.g.blessed().def) * (1 - armorBlock(this.armor))
      * (this.g.fx?.petHurtK ? this.g.fx.petHurtK(this) : 1) * (this.spm?.hurtK || 1); // (gear sets that shield the team; (1.56) Juggernaut)
    // (1.56) a blessing's shield (the Spirit tree's Shield and Guardian) takes the hit first
    if (this.shield > 0 && this.shieldEnd > this.g.time) { const a = Math.min(this.shield, d); this.shield -= a; d -= a; if (d <= 0) { this.flash = 0.06; return; } }
    this.g.noteChar?.(this, 'taken', Math.min(d, Math.max(0, this.hp)));
    this.hp -= d;
    this.flash = 0.12;
    this.calmT = 0;
    if (this.hp > 0) return;
    if (this.pass.wind && !this.windUsed) {
      this.windUsed = true;
      this.hp = this.maxHp * this.pass.wind;
      this.g.toast(`${this.name} got back up! (Second Wind)`);
      this.g.particles.burst(this.x, this.y - 8, { n: 14, colors: ['#9af08a', '#ffffff'], speed: 50, life: 0.5, up: 20 });
      return;
    }
    this.hp = 0;
    this.fainted = true;
    this.faintT = 0;
    this.atkT = -1;
    this.state = 'follow';
    this.g.toast(`${this.name} fainted! Heal it at the Clinic.`);
    if (this.g.mode === 'world') this.g.ui.tip('faint');
    this.g.player.recompute();
    this.g.applyTeamPassives?.();
    this.g.particles.burst(this.x, this.y - 6, { n: 12, color: '#ffffff', speed: 40, life: 0.5 });
    Audio.play('hurt');
    this.g.fx?.petFaint?.(this);
  }
  // by: the survivalmon whose heal it is (none: the hero's, for the run summary)
  heal(n, by = null) {
    if (this.fainted || n <= 0) return;
    const was = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + n);
    this.g.noteChar?.(by, 'healed', this.hp - was);
  }

  gainXp(n) {
    const g = this.g;
    const levels = Box.addXp(this.mon, n * g.player.stats.petXp);
    if (!levels.length) return;
    this.refresh();
    g.player.recompute();
    g.particles.burst(this.x, this.y - 8, { n: 14, colors: ['#ffe07a', '#ffffff'], speed: 50, life: 0.6, up: 20 });
    g.particles.text(this.x, this.y - (this.art?.ch || 20) - 6, `Lv ${levels[levels.length - 1]}!`, '#ffe07a');
    Audio.play('levelup');
  }

  update(dt, index, inRoom) {
    const g = this.g, P = g.player;
    this.flash = Math.max(0, this.flash - dt);
    if (this.freeT > 0) { this.freeT -= dt; return; } // just freed: its celebration is playing (systems/combat.js)
    // carried off by a Cage Drone: it moves us; we just hang there
    if (this.carriedBy) { if (!this.carriedBy.dead) { if (this.fainted) this.faintT += dt; return; } this.carriedBy = null; }
    if (this.atkT >= 0) { this.atkT += dt; if (this.atkT * ANIM_FPS.attack >= 6) this.atkT = -1; }
    if (this.fainted) this.faintT += dt;
    // out of the fight for a few seconds, a survivalmon slowly gets its breath back
    this.calmT = (this.calmT || 0) + dt;
    if (!this.fainted && g.mode === 'world' && this.calmT > 3 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.03 * dt);
    else if (!this.fainted && g.mode === 'world' && this.regen && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + this.regen * dt); // (1.34) its Regen, in a fight too
    const trail = P.trail;
    const need = (index + 1) * 10;
    const side = P.faceAngle + (index % 2 ? -0.8 : 0.8);
    let tp = trail.length > need ? trail[need]
      : { x: P.x - Math.cos(side) * 22 * (index + 1), y: P.y - Math.sin(side) * 9 * (index + 1) };
    // in a story scene, stand beside the hero (on the trail it can end up right in front, hiding them)
    if (g.scene) tp = { x: P.x + (g.scene.petSide || 1) * (index % 2 ? -1 : 1) * 20 * (1 + (index >> 1)), y: P.y + 3 };
    // an aura survivalmon steps into foes that come close to the hero, so its aura has something to hit
    else if (this.guard && !this.fainted && !inRoom) { const e = g.nearestEnemy(P.x, P.y, 80); if (e) tp = e; }
    // in town and its rooms, the spot "behind" the hero can be inside a building, or at its front corner
    // where the building is drawn over it (stepping out of a door, say): take a free spot beside or below
    // the hero instead
    if (inRoom && !g.scene) {
      const outside = g.mode === 'town' && !g.townRoom ? g.town : null;
      const solids = g.townRoom ? g.townRoom.solids : outside?.solids;
      if (solids?.length) {
        const blocked = (x, y) => solids.some((s) => x - 6 < s.x + s.w && x + 6 > s.x && y - 4 < s.y + s.h && y + 2 > s.y) || !!outside?.hides(x, y);
        if (blocked(tp.x, tp.y)) {
          const sx = (index % 2 ? -1 : 1) * 18 * (1 + (index >> 1));
          tp = [{ x: P.x + sx, y: P.y + 4 }, { x: P.x - sx, y: P.y + 4 }, { x: P.x, y: P.y + 12 + 8 * index }].find((q) => !blocked(q.x, q.y)) || { x: P.x, y: P.y + 2 };
        }
      }
    }
    this.hopT = Math.max(0, this.hopT - dt);
    if (this.state === 'roll' && !this.fainted) { this.updateRoll(dt); return; }
    if (this.ringFx && !inRoom) { const on = !this.fainted && g.nearestEnemy(this.x, this.y, 170); this.ringA = Math.max(0, Math.min(1, (this.ringA || 0) + (on ? 4 : -2) * dt)); }
    const dx = tp.x - this.x, dy = tp.y - this.y;
    const d = Math.hypot(dx, dy);
    this.moving = d > 3;
    if (d > 300) { this.x = tp.x; this.y = tp.y; }
    else if (d > 1) {
      const sp = Math.min(d * 7, Math.max(P.stats.speed * 1.25, d * 4)) * (this.fainted ? 0.6 : 1) * (g.fx?.petSpeedK ? g.fx.petSpeedK(this) : 1);
      this.x += (dx / d) * sp * dt; this.y += (dy / d) * sp * dt;
      if (Math.abs(dx) > 1) this.face = dx > 0 ? 1 : -1;
    }
    this.anim += dt * (this.moving ? 8 : 2);
    if (inRoom || this.fainted) return;
    // (1.56) Juggernaut: pulls the monsters near it in (not bosses)
    if (this.spm?.pull && (this.pullT = (this.pullT || 0) - dt) <= 0) {
      this.pullT = 0.4;
      g.enemiesInRadius(this.x, this.y, 70, (e) => {
        if (e.boss || e.dead) return;
        const dx = this.x - e.x, dy = this.y - e.y, d = Math.hypot(dx, dy) || 1, k = 45 * (1 - (e.knockRes || 0));
        if (d > 14) { e.kbx = (e.kbx || 0) + (dx / d) * k; e.kby = (e.kby || 0) + (dy / d) * k; }
      });
    }
    if (this.sp.legend) legendTick(this, g, dt); // (Dec 19) its special power
    const rate = (g.combo('bestfriends') ? 1.5 : 1) * this.attackRate() / (1 - g.blessed().haste); // (capped: short team boosts from gear sets stack on top)
    for (const a of this.attacks) {
      a.cd -= dt * rate;
      if (a.cd <= 0) a.cd = ARCH[a.arch](this, g, a.q, a.fx || {}) ?? 0.4;
      if (a.q.heal) {
        a.healT -= dt;
        if (a.healT <= 0) {
          a.healT = a.q.healCd || 9;
          const amt = (a.q.heal * this.power) / MON_DMG; // (the damage boost isn't a healing boost)
          P.heal(amt + P.stats.maxHp * (0.03 + (a.q.mend || 0)), this);
          for (const o of P.pets) o.heal(amt * 2, this);
          g.particles.burst(P.x, P.y - 10, { n: 10, color: '#9af08a', speed: 30, life: 0.6, up: 20 });
        }
      }
    }
  }

  updateRoll(dt) {
    const g = this.g, q = this.rollQ || this.q;
    this.moving = true;
    if (this.rollPhase === 'curl') {
      // tucking in on the spot; then off at the foe (wherever it has got to)
      this.phaseT -= dt;
      if (this.phaseT > 0) return;
      const t = this.rollTarget, sp = Math.hypot(this.vx, this.vy);
      if (t && !t.dead && t.hp > 0) { const a = Math.atan2(t.y - this.y, t.x - this.x); this.vx = Math.cos(a) * sp; this.vy = Math.sin(a) * sp; }
      this.face = this.vx >= 0 ? 1 : -1;
      this.rollPhase = 'roll'; this.rollTarget = null;
      g.particles.burst(this.x - this.face * 4, this.y - 1, { n: 6, colors: ['#d8c8a0', '#b8a888'], speed: 40, life: 0.3, up: 6 });
      return;
    }
    if (this.rollPhase === 'uncurl') {
      // the last bit of speed runs out as it unrolls
      this.phaseT -= dt;
      const k = Math.exp(-10 * dt);
      this.vx *= k; this.vy *= k;
      this.x += this.vx * dt; this.y += this.vy * dt;
      this.spinA += (Math.hypot(this.vx, this.vy) * dt) / Math.max(4, this.art.ch / 2);
      if (this.phaseT <= 0) { this.state = 'follow'; this.rollPhase = null; }
      return;
    }
    this.rollT -= dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.anim += dt * 12;
    if (this.spinA != null) {
      // turns as far as it travels, like a real ball, and kicks up dust behind it
      this.spinA += (Math.hypot(this.vx, this.vy) * dt) / Math.max(4, this.art.ch / 2);
      if (Math.random() < 30 * dt) g.particles.add({ x: this.x - this.face * 5 + rand(-2, 2), y: this.y - rand(0, 3), vx: -this.vx * 0.15 + rand(-8, 8), vy: rand(-14, -4), life: 0.35, color: Math.random() < 0.5 ? '#d8c8a0' : '#b8a888', size: Math.random() < 0.3 ? 2 : 1 });
    }
    // (1.56) Blaze trail: fire on the ground behind the roll for 2 s
    if (q.blaze && !q.leap && (this.blazeT = (this.blazeT || 0) - dt) <= 0) {
      this.blazeT = 0.12;
      const dps = q.dmg * this.power * 0.25, me = this;
      g.spawnZone({ kind: 'fire', x: this.x, y: this.y, r: 10, life: 2, tick: 0.35, glow: true, seed: (Math.random() * 1000) | 0,
        onTick: (g2, z) => g2.enemiesInRadius(z.x, z.y, z.r, (e) => g2.damageEnemy(e, dps * 0.35, { pet: true, petRef: me, element: 'fire', noCrit: true, small: true, silent: true })) });
    }
    if (!q.leap) g.enemiesInRadius(this.x, this.y, 12, (e) => {
      if (this.hits.has(e.id)) return;
      this.hits.add(e.id);
      const sp = Math.hypot(this.vx, this.vy) || 1;
      const rockslide = this.id === 'pebblet' && g.combo('rockslide');
      g.damageEnemy(e, q.dmg * this.power, {
        pet: true, petRef: this, knock: q.knock || 100, kx: this.vx / sp, ky: this.vy / sp,
        stun: Math.max(q.stun || 0, rockslide ? 0.6 : 0), chill: q.chill, burn: q.burn,
      });
      if (q.leech) g.player.heal(q.leech, this);
      if (q.rally) this.heal(this.maxHp * q.rally, this); // (1.56) Rally
      // an evolution's charge ends in a big crash on the first foe it smashes into
      if (this.rollFx?.sig && !this.crashed) {
        this.crashed = true;
        landSig(this, g, this.rollFx.sig, e.x, e.y, 40, q.dmg * this.power * 0.5, { ...q, knock: 30, sigK: this.rollFx.sigK });
      } else if (this.rollFx?.crash && !this.crashed) { this.crashed = true; g.playFx(this.rollFx.crash, e.x, e.y, { scale: 0.55 }); }
    });
    if (this.rollT <= 0) {
      // (1.56) Round trip: it rolls back the way it came, hitting again
      if (q.trip && !q.leap && !this.back && this.rollPhase === 'roll') { this.back = true; this.vx = -this.vx; this.vy = -this.vy; this.face = -this.face; this.rollT = q.time || 0.6; this.hits.clear(); return; }
      if (this.rollPhase === 'roll' && this.spinA != null && q.spin && this.art?.anim?.curl) { this.rollPhase = 'uncurl'; this.phaseT = UNCURL_T; }
      else { this.state = 'follow'; this.rollPhase = null; }
      if (q.splash) {
        g.explode(this.x, this.y, q.splash, q.dmg * this.power * 0.5, { pet: true, petRef: this, small: true, element: 'water' });
        g.addEffect({ type: 'ring', x: this.x, y: this.y, R: q.splash, life: 0.3, color: '#8fe0ff' });
      }
    }
  }

  draw(ctx, cam) {
    if (this.freeT > 0) return; // the celebration draws it
    const x = snap(this.x) - cam.x, y = snap(this.y) - cam.y;
    const a = this.art;
    ctx.globalAlpha = 0.28; ctx.fillStyle = '#1a2a10';
    ctx.beginPath(); ctx.ellipse(x, y, a ? Math.max(5, a.cw * 0.34) : 5, a ? Math.max(2, a.cw * 0.12) : 2, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    if (!a) return;
    if (this.fainted) {
      if (a.anim?.faint) {
        // collapses once, then lies there with dizzy stars circling
        const n = a.anim.faint.length, f = Math.floor(this.faintT * ANIM_FPS.faint), down = f >= n;
        drawCreature(ctx, a, x, y, { left: this.face < 0, anim: 'faint', frame: f, alpha: down ? 0.7 : 1 });
        if (down) {
          ctx.fillStyle = '#ffe07a';
          for (let i = 0; i < 3; i++) {
            const ang = this.g.realTime * 4 + (i * TAU) / 3, sx = Math.round(x + Math.cos(ang) * 6), sy = Math.round(y - a.ch * 0.45 - 3 + Math.sin(ang) * 2);
            ctx.fillRect(sx, sy - 1, 1, 3); ctx.fillRect(sx - 1, sy, 3, 1);
          }
        }
        return;
      }
      drawCreature(ctx, a, x, y, { left: this.face < 0, alpha: 0.45, sx: 1.05, sy: 0.8 });
      if (Math.floor(this.g.realTime * 2 + this.seed) % 2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 4, y - a.ch - 2, 2, 1); ctx.fillRect(x + 5, y - a.ch - 3, 1, 1); }
      return;
    }
    // (Dec 19) a Legendary's ring of light on the ground, and the comet round a Legendary that dives
    if (this.ringFx && this.ringA > 0 && (this.g.mode === 'world' || this.isTower)) drawVfx(ctx, this.ringFx, this.g.time, x, y - 2, { scale: (this.q.radius || 46) / 41, alpha: this.ringA * 0.92 });
    if (this.state === 'roll' && this.rollFx?.trail && !this.rollQ?.leap) {
      const left = this.vx < 0, an = Math.atan2(this.vy, this.vx);
      drawVfx(ctx, this.rollFx.trail, this.g.time, x, y - a.ch * 0.45, { scale: this.rollFx.trailK, rot: left ? an - Math.PI : an, flip: left });
    }
    const m = creatureMotion(a.motion, this.g.realTime, this.moving, this.seed, !!a.anim);
    const shine = (this.mon.stars || 0) >= 5; // all five stars: it shines gold
    if (shine) drawStarShine(ctx, x, y, a.ch, this.g.realTime, this.seed, 'glow');
    // drawn frames: flyers always flap, the rest step while moving and breathe while still
    m.anim = a.motion === 'fly' || this.moving || this.state === 'roll' ? 'move' : 'idle';
    m.at = this.g.realTime + this.seed;
    if (this.atkT >= 0 && a.anim?.attack) { m.anim = 'attack'; m.frame = Math.floor(this.atkT * ANIM_FPS.attack); }
    // (1.71) a charge plays its attack pictures over the whole charge (it only walked, and the drawn charges never showed)
    else if (this.state === 'roll' && a.anim?.attack && !this.rollQ?.spin && !this.rollQ?.leap) { const n = a.anim.attack.length; m.anim = 'attack'; m.frame = Math.max(0, Math.min(n - 1, Math.floor((1 - this.rollT / (this.rollQ?.time || 0.6)) * n))); }
    if (this.state === 'roll' && this.rollQ?.hop) m.bob += Math.sin(Math.max(0, this.rollT) / (this.rollQ.time || 0.6) * Math.PI) * (this.rollQ.leap ? 14 : 10);
    if (this.hopT > 0) m.bob += Math.sin(this.hopT / 0.3 * Math.PI) * 8;
    if (this.state === 'roll' && this.rollQ?.spin && a.anim?.ball && this.spinA != null) {
      // tucks in, rolls as a turning ball (bouncing a little over the ground), then unrolls
      const n = a.anim.curl.length, left = this.face < 0;
      if (this.rollPhase === 'curl') drawCreature(ctx, a, x, y, { left, anim: 'curl', frame: Math.floor((1 - this.phaseT / CURL_T) * n) });
      else if (this.rollPhase === 'uncurl') drawCreature(ctx, a, x, y, { left, anim: 'curl', frame: Math.floor((this.phaseT / UNCURL_T) * n) });
      else {
        const i = Math.floor(this.spinA / (TAU / a.anim.ball.length));
        drawCreature(ctx, a, x, y, { left, anim: 'ball', frame: ((i % a.anim.ball.length) + a.anim.ball.length) % a.anim.ball.length, bob: Math.abs(Math.sin(this.spinA * 0.5)) * 1.5 });
      }
    } else if (this.state === 'roll' && this.rollQ?.spin) {
      ctx.save(); ctx.translate(x, Math.round(y - a.ch / 2)); ctx.rotate(this.anim);
      drawCreature(ctx, a, 0, a.ch / 2, { left: this.face < 0 });
      ctx.restore();
    } else drawCreature(ctx, a, x, y, { left: this.face < 0, flash: this.flash > 0, ...m });
    if (shine) drawStarShine(ctx, x, y, a.ch, this.g.realTime, this.seed);
    // a small HP bar once it's been hurt
    if (this.hp < this.maxHp && this.g.mode === 'world') {
      const w = 14, bx = Math.round(x - w / 2), by = Math.round(y + 2);
      ctx.fillStyle = '#2b1d24'; ctx.fillRect(bx - 1, by - 1, w + 2, 3);
      ctx.fillStyle = this.hp / this.maxHp < 0.3 ? '#ff5a5a' : '#9af08a';
      ctx.fillRect(bx, by, Math.max(0, Math.round((w * this.hp) / this.maxHp)), 1);
    }
  }
}

// ---------------------------------------------------------------- fighting styles
// Each takes the skill's numbers (q) and its pictures (fx, see content/attack_fx.js) and returns the
// cooldown until the next attack. An evolution's own skill (fx.sig) is one big animated signature move.
export const ARCH = {
  shooter(pet, g, q, fx) {
    const t = g.petTarget(pet.x, pet.y, q.range || 150);
    if (!t) return 0.3;
    if (fx.sig && !fx.volley) return sigShot(pet, g, q, fx, t);
    let n = q.count || 1;
    if (pet.id === 'emberpup' && g.combo('kindred')) n += 2;
    const freeze = Math.max(q.freeze || 0, pet.id === 'puddlit' && g.combo('tidepool') ? 1.2 : 0);
    const base = Math.atan2(t.y - pet.y, t.x - pet.x);
    // (Dec 19) an evolved Legendary keeps its volley: softer shots, and the first one to hit bursts (together: sigShot's)
    const vol = fx.volley && fx.sig ? { left: 1 } : null, vk = vol ? 0.6 : 1;
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.32;
      const sp = q.speed || 150;
      const zap = q.zapOnHit, boom = q.explode;
      g.spawnProjectile({
        x: pet.x, y: pet.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: q.r || 4, dmg: q.dmg * pet.power * vk,
        life: q.life || 1.6, spr: fx.proj ? undefined : q.proj, fx: fx.proj, fxSpin: fx.spin, scale: fx.scale, seed: Math.random(),
        ...(!fx.proj && SPINNING.has(q.proj) ? { rot: Math.random() * TAU, spin: 16 } : {}), // a blade turns as it flies
        element: q.element || 'phys', burn: q.burn, chill: q.chill, freeze, stun: q.stun,
        homing: q.homing, target: t, pierce: q.pierce || 0, knock: q.knock || 30, pet: true, petRef: pet, z: 6, glow: q.glow,
        critAdd: q.critAdd, critTopAdd: q.critAdd, critMultAdd: q.critMultAdd,
        onHit: boom || zap || q.split || vol ? (g2, p, e) => {
          if (vol?.left) { vol.left = 0; landSig(pet, g2, fx.sig, e.x, e.y - 6, 34, q.dmg * pet.power * n * 0.45, { ...q, knock: 35, sigK: 0.85 * fx.sigK }); }
          if (boom) g2.explode(p.x, p.y, 16, q.dmg * pet.power * 0.5, { element: q.element, pet: true, petRef: pet, small: true, exclude: e });
          if (zap) chain(g2, pet, e, zap, q.dmg * pet.power * 0.4, {}, BOLT_FX);
          if (q.split && !p.splitDone) { p.splitDone = true; splitShot(g2, pet, q, p, e); }
        } : undefined,
      });
    }
    g.noteChar?.(pet, 'shots', n); // (1.56) the Projectile feat
    if (q.element === 'fire') Audio.play('fire'); else Audio.play('shoot');
    pet.swing();
    return vol ? q.cd * 1.15 : q.cd;
  },
  zapper(pet, g, q, fx) {
    const first = g.petTarget(pet.x, pet.y, q.range || 150);
    if (!first) return 0.3;
    const n = (q.chains || 3) + (pet.id === 'voltowl' && g.combo('stormwings') ? 4 : 0);
    const extra = { burn: q.burn, chill: q.chill, stun: q.stun };
    pet.swing();
    Audio.play('zap');
    // (1.56) the Spirit tree: Overcharge (every 5th zap twice as hard) and Thunderhead (no jumps: one blast, 3x)
    const over = q.over && (pet.zapN = (pet.zapN || 0) + 1) % 5 === 0 ? 2 : 1;
    if (q.thunder) {
      const x = first.x, y = first.y, R = 26;
      g.zap([[pet.x, pet.y - 4], [x, y]], 0.25, fx.bolt);
      g.enemiesInRadius(x, y, R, (e) => {
        g.damageEnemy(e, q.dmg * pet.power * CHAIN_K * 3 * over, { pet: true, petRef: pet, element: 'light', small: true, silent: true, ...extra, stun: q.stunChance && Math.random() < q.stunChance ? Math.max(q.stun || 0, 0.3) : q.stun, fromX: x, fromY: y, knock: 40 });
        g.noteChar?.(pet, 'zhits', 1);
      });
      g.addEffect({ type: 'explosion', x, y, R, life: 0.25, color: '#ffe680', glow: true });
      if (fx.hit) g.playFx(fx.hit, x, y - 6);
      return q.cd * (fx.sig ? 1.25 : 1);
    }
    if (fx.sig) {
      // the strike lands on the first foe, then the lightning jumps on from there
      const x = first.x, y = first.y;
      landSig(pet, g, fx.sig, x, y, 34, q.dmg * pet.power * 1.6, { ...q, element: 'light', sigK: fx.sigK }, (g2) => {
        const seen = new Set([first.id]);
        const next = g2.nearestEnemy(x, y, 80, (o) => !seen.has(o.id));
        if (next) chain(g2, pet, next, n, q.dmg * pet.power * over, extra, fx, [[x, y]], seen, q);
      });
      return q.cd * 1.25;
    }
    chain(g, pet, first, n, q.dmg * pet.power * over, extra, fx, [[pet.x, pet.y - 4]], undefined, q);
    return q.cd;
  },
  roller(pet, g, q, fx) {
    const t = g.petTarget(pet.x, pet.y, q.range || 140);
    if (!t) return 0.3;
    const a = Math.atan2(t.y - pet.y, t.x - pet.x);
    pet.state = 'roll'; pet.rollT = q.time || 0.6; pet.hits.clear(); pet.rollQ = q; pet.rollFx = fx; pet.crashed = false; pet.back = false;
    pet.vx = Math.cos(a) * (q.speed || 220); pet.vy = Math.sin(a) * (q.speed || 220);
    pet.face = pet.vx >= 0 ? 1 : -1;
    // one with drawn curl-up frames tucks into a ball first, then sets off at its foe
    if (q.spin && pet.art?.anim?.curl) { pet.rollPhase = 'curl'; pet.phaseT = CURL_T; pet.rollTarget = t; pet.spinA = 0; }
    else { pet.rollPhase = 'roll'; pet.spinA = null; }
    return pet.id === 'pebblet' && g.combo('rockslide') ? q.cd / 2 : q.cd;
  },
  aura(pet, g, q, fx) {
    let hit = false;
    const R = q.radius || 30;
    g.enemiesInRadius(pet.x, pet.y, R, (e) => {
      hit = true;
      const frz = q.freezeChance && Math.random() < q.freezeChance ? 1.2 : 0;
      g.damageEnemy(e, q.dmg * pet.power, { pet: true, petRef: pet, small: true, silent: true, chill: q.chill, burn: q.burn, freeze: frz, slowK: q.slowK });
    });
    for (let i = 0; i < 3; i++) {
      const ang = rand(0, TAU), d = rand(0, R);
      g.particles.add({ x: pet.x + Math.cos(ang) * d, y: pet.y - 4 + Math.sin(ang) * d * 0.7, vx: rand(-6, 6), vy: rand(4, 14), life: 0.6, color: Math.random() < 0.5 ? q.color || '#ffffff' : '#ffffff' });
    }
    // the dust is always on; every few seconds of fighting it gives a visible pulse
    pet.auraT = (pet.auraT || 0) + (q.tick || 0.5);
    if (hit && pet.auraT >= 2.5) { pet.auraT = 0; pet.swing(); }
    // an evolution also bursts out in its big signature move every few seconds
    if (fx.sig) {
      pet.novaT = (pet.novaT || 0) + (q.tick || 0.5);
      if (pet.novaT >= 3.2 && g.petTarget(pet.x, pet.y, R * 1.6)) {
        pet.novaT = 0; pet.swing();
        landSig(pet, g, fx.sig, pet.x, pet.y, R * 1.7, q.dmg * pet.power * 3, { ...q, knock: 30, sigK: fx.sigK });
      }
    }
    return q.tick || 0.5;
  },
  // A support's dust still nicks foes around it; every few seconds it blesses the hero and the team
  support(pet, g, q, fx) {
    ARCH.aura(pet, g, q, fx);
    const b = q.bless, P = g.player, tick = q.tick || 0.5;
    if (!b) return tick;
    pet.blessT = (pet.blessT ?? b.cd * 0.4) - tick;
    const needed = g.nearestEnemy(P.x, P.y, 220 * (q.reachK || 1)) || P.hp < P.stats.maxHp || P.pets.some((o) => !o.fainted && o.hp < o.maxHp);
    if (pet.blessT <= 0 && needed) { pet.blessT = b.cd; bless(pet, g, b, q.color, q.mend); }
    return tick;
  },
  slam(pet, g, q, fx) {
    const R = q.radius || 36;
    if (!g.petTarget(pet.x, pet.y, R * 1.2)) {
      // nobody close: leap onto a foe a little further off; the slam follows right after it lands
      const t = g.petTarget(pet.x, pet.y, 120);
      if (!t) return 0.3;
      const T = 0.5, a = Math.atan2(t.y - pet.y, t.x - pet.x), d = Math.hypot(t.x - pet.x, t.y - pet.y);
      pet.state = 'roll'; pet.rollT = T; pet.hits.clear(); pet.rollQ = { ...q, hop: true, leap: true, time: T }; pet.rollFx = fx; pet.crashed = true;
      pet.vx = (Math.cos(a) * d) / T; pet.vy = (Math.sin(a) * d) / T;
      pet.face = pet.vx >= 0 ? 1 : -1;
      return 0.15;
    }
    if (pet.art?.anim?.attack) pet.swing(); else pet.hopT = 0.3;
    // (1.56) the Spirit tree: Earthquake (every 3rd slam covers twice the area) and Aftershock (a 40% hit 0.5 s later)
    const Rq = q.quake && (pet.quakeN = (pet.quakeN || 0) + 1) % 3 === 0 ? R * Math.SQRT2 : R, x0 = pet.x, y0 = pet.y;
    if (q.after) g.after(0.5, (g2) => { g2.explode(x0, y0, Rq, q.dmg * pet.power * 0.4, { pet: true, petRef: pet, knock: 60, small: true, noFx: true, slowK: q.slowK }); g2.addEffect({ type: 'ring', x: x0, y: y0, R: Rq, life: 0.3, color: '#c4beb4' }); });
    if (fx.sig) {
      landSig(pet, g, fx.sig, pet.x, pet.y, Rq * 1.2, q.dmg * pet.power * 1.1, { ...q, knock: q.knock || 200, sigK: fx.sigK });
      return q.cd;
    }
    g.explode(pet.x, pet.y, Rq, q.dmg * pet.power, { pet: true, petRef: pet, knock: q.knock || 200, stun: q.stun, root: q.root, chill: q.chill, burn: q.burn, small: true, noFx: !!fx.slam, slowK: q.slowK });
    if (fx.slam) g.playFx(fx.slam, pet.x, pet.y, fx.legend ? { scale: Rq / 50 } : {});
    else g.addEffect({ type: 'ring', x: pet.x, y: pet.y, R: Rq, life: 0.35, color: q.root ? '#6cc24e' : q.chill ? '#8fe0ff' : '#c4beb4' });
    if (Rq > R && fx.slam) g.addEffect({ type: 'ring', x: pet.x, y: pet.y, R: Rq, life: 0.35, color: '#c4beb4' });
    g.shake(1.5, 0.12);
    return q.cd;
  },
  lobber(pet, g, q, fx) {
    // an evolution's eruption bursts under some of the foes; the rest still get a lobbed blob
    const n = q.count || 1, big = fx.sig ? Math.max(1, Math.ceil(n / 2)) : 0;
    const targets = g.randomEnemies(pet.x, pet.y, q.range || 140, n);
    if (!targets.length) return 0.3;
    pet.swing();
    // (1.56) Earthquake (the Spirit tree): every 3rd lob's pools cover twice the area
    const big2 = q.quake && (pet.quakeN = (pet.quakeN || 0) + 1) % 3 === 0 ? Math.SQRT2 : 1;
    const pool = (g3, x, y) => g3.spawnZone({
      kind: 'spores', fx: fx.zone, fxA: fx.zoneA, seed: Math.random(), x, y, r: (q.radius || 22) * big2, life: q.dur || 3, tick: q.tick || 0.5,
      onTick: (g4, z) => g4.enemiesInRadius(z.x, z.y, z.r, (e) => g4.damageEnemy(e, q.dmg * pet.power, { pet: true, petRef: pet, small: true, silent: true, stun: q.stun, burn: q.burn, chill: q.chill, slowK: q.slowK })),
    });
    targets.forEach((t, i) => {
      const sx = pet.x, sy = pet.y, tx = t.x, ty = t.y, T = 0.5;
      if (i < big) {
        // the eruption bursts out under the foe, then its pool lingers there
        landSig(pet, g, fx.sig, tx, ty, (q.radius || 22) * 1.5, q.dmg * pet.power * 2.5, { ...q, knock: 15, sigK: fx.sigK }, (g2) => pool(g2, tx, ty));
        return;
      }
      g.spawnProjectile({
        x: sx, y: sy, r: 0, dmg: 0, pierce: Infinity, life: T, spr: fx.glob ? undefined : 'p_spore', fx: fx.glob, fxSpin: true, seed: Math.random(), noHit: true,
        update(g2, p) { const k = Math.min(1, p.age / T); p.x = sx + (tx - sx) * k; p.y = sy + (ty - sy) * k; p.z = 6 + Math.sin(k * Math.PI) * 26; return true; },
        onExpire(g2) { pool(g2, tx, ty); },
      });
    });
    return big ? q.cd * 1.2 : q.cd;
  },
};
const BOLT_FX = { bolt: ['#ffe680', '#ffffff'] };

// A blessing: heals the hero and the team, then boosts everyone for a few seconds (damage, attack
// speed or defense; several supports keep the best of each)
// (1.56) mend: the Spirit tree's Mend (more of the hero's HP back); b.shield: its Shield (the team) or Guardian (the hero too)
function bless(pet, g, b, color = '#9af0c8', mend = 0) {
  const P = g.player, amt = b.heal * pet.growth;
  P.heal(amt + P.stats.maxHp * (0.02 + mend), pet);
  for (const o of P.pets) o.heal(amt * 1.5, pet);
  if (b.shield) {
    for (const o of P.pets) if (!o.fainted) { o.shield = Math.max(o.shieldEnd > g.time ? o.shield : 0, o.maxHp * b.shield); o.shieldEnd = g.time + 6; }
    if (b.shieldHero) { P.spShield = Math.max(P.spShieldEnd > g.time ? P.spShield : 0, P.stats.maxHp * b.shield); P.spShieldEnd = g.time + 6; }
  }
  g.bless(b);
  pet.swing();
  g.addEffect({ type: 'ring', x: P.x, y: P.y, R: 28, life: 0.5, color });
  for (const o of [P, ...P.pets]) if (!o.fainted) g.particles.burst(o.x, o.y - 8, { n: 8, colors: [color, '#ffffff'], speed: 26, life: 0.7, up: 24 });
  Audio.play('heal');
}

// Evolved shooters: one or two big animated missiles that burst where they land
function sigShot(pet, g, q, fx, t) {
  const count = q.count || 1, n = count >= 3 ? 2 : 1;
  const dmg = (q.dmg * pet.power * count) / n;
  const base = Math.atan2(t.y - pet.y, t.x - pet.x), sp = (q.speed || 150) * 0.85;
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * 0.25;
    g.spawnProjectile({
      x: pet.x, y: pet.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 7, dmg: dmg * 0.45, life: (q.range || 150) / sp + 0.25,
      fx: fx.missile, spr: fx.missile ? undefined : q.proj, scale: fx.missile ? undefined : 2, seed: Math.random(),
      element: q.element || 'phys', homing: Math.max(q.homing || 0, 6), target: t, pierce: 0, knock: 40, pet: true, petRef: pet, z: 8, glow: q.glow,
      critAdd: q.critAdd, critTopAdd: q.critAdd, critMultAdd: q.critMultAdd,
      onExpire: (g2, p) => { landSig(pet, g2, fx.sig, p.x, p.y, 34, dmg * 0.45, { ...q, knock: 35 }); if (q.split) splitShot(g2, pet, q, p, null); },
    });
  }
  g.noteChar?.(pet, 'shots', count); // (1.56) the Projectile feat (a missile carries its shots' worth)
  if (q.element === 'fire') Audio.play('fire'); else Audio.play('shoot');
  pet.swing();
  return q.cd * 1.15;
}

// (1.56) Split shot (the Spirit tree): a shot's first hit (or a missile's landing, e = null) sends 2 small shots on,
// each 40% of the shot's damage
function splitShot(g, pet, q, p, e) {
  const a0 = Math.atan2(p.vy || 0, p.vx || 1), sp = Math.max(120, Math.hypot(p.vx || 0, p.vy || 0) || q.speed || 150), missile = !e;
  for (const da of [-0.6, 0.6]) {
    const a = a0 + da;
    const c = g.spawnProjectile({
      x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 3, dmg: q.dmg * pet.power * 0.4, life: 0.6,
      spr: missile ? q.proj || 'p_bubble' : p.spr, fx: missile ? undefined : p.fx, fxSpin: p.fxSpin, scale: missile ? 1 : (p.scale || 1) * 0.7, seed: Math.random(),
      element: q.element || 'phys', pierce: 0, knock: 15, pet: true, petRef: pet, z: 6, glow: q.glow, splitDone: true,
      critAdd: q.critAdd, critTopAdd: q.critAdd, critMultAdd: q.critMultAdd,
    });
    if (e) c.hitSet.add(e.id);
  }
}

// An evolution's big move: plays its animation at (x, y) and deals the damage the moment it lands
export function landSig(pet, g, id, x, y, R, dmg, q, then) {
  if (!g.playFx(id, x, y, q.sigK ? { scale: q.sigK } : {})) {
    g.addEffect({ type: 'ring', x, y, R, life: 0.4, color: '#ffffff' });
  }
  g.after(vfxHitTime(id), (g2) => {
    g2.explode(x, y, R, dmg, {
      pet: true, petRef: pet, small: true, noFx: true, element: q.element, burn: q.burn, chill: q.chill, stun: q.stun,
      root: q.root, freeze: q.freeze || (q.freezeChance && Math.random() < q.freezeChance ? 1.2 : 0), knock: q.knock || 70,
    });
    g2.shake(1.5, 0.12);
    Audio.play('explode');
    then?.(g2);
  });
}

// Lightning that jumps from one foe to the next nearest it hasn't hit yet, in the breed's colours.
// (1.34, round 8 bots: chain teams fell far behind deep in Infiniwild) 20% more damage, and each jump hits
// 10% softer than the one before (was 15%). (Dec 12 bench, the user's OK: still the weakest damage type, +15% more)
export const CHAIN_K = 1.2 * 1.15, CHAIN_FALL = 0.9;
// (1.56) sq: a Chain attack's numbers with the Spirit tree (reach, stun chance, less loss a jump, Fork); its hits
// count for the Chain feat
function chain(g, pet, first, n, dmg, extra, fx = {}, pts = [[first.x, first.y]], seen = new Set(), sq = null) {
  let cur = first, fork = !!sq?.fork;
  dmg *= CHAIN_K;
  const reach = 80 * (sq?.reach || 1), fall = Math.min(0.99, CHAIN_FALL + (sq?.fall || 0));
  while (cur && n-- > 0) {
    seen.add(cur.id); pts.push([cur.x, cur.y]);
    const stun = sq?.stunChance && Math.random() < sq.stunChance ? Math.max(extra.stun || 0, 0.3) : extra.stun;
    g.damageEnemy(cur, dmg, { pet: true, petRef: pet, element: 'light', ...extra, stun });
    if (sq) g.noteChar?.(pet, 'zhits', 1);
    dmg *= fall;
    if (fx.hit) g.playFx(fx.hit, cur.x, cur.y - 6);
    const from = cur;
    cur = g.nearestEnemy(from.x, from.y, reach, (o) => !seen.has(o.id));
    // Fork: the first jump splits in 2, the second branch jumping on as far as the first
    if (fork && cur && n > 0) {
      fork = false;
      seen.add(cur.id);
      const other = g.nearestEnemy(from.x, from.y, reach, (o) => !seen.has(o.id));
      if (other) chain(g, pet, other, n, dmg / CHAIN_K, extra, fx, [[from.x, from.y]], seen, { ...sq, fork: false });
    }
  }
  if (pts.length > 1) g.zap(pts, fx.wide ? 0.34 : 0.2, fx.bolt, fx.wide);
}

// ---------------------------------------------------------------- (Dec 19) the Legendaries' special powers
// content/legendary.js RUN_POWER has the numbers. Each one waits until there is something to use it on.
function legendTick(pet, g, dt) {
  const n = pet.sp.form, P = g.player, T = (pet.legT ||= {}), unit = pet.sp.rel * pet.power;
  for (const p of legendPower(pet.sp)) {
    const W = RUN_POWER[p];
    T[p] = (T[p] ?? W.every[n] * (p === 'prism' ? 0.5 : p === 'wave' ? 0.35 : 0.25)) - dt;
    if (T[p] > 0) continue;
    T[p] = 0.3; // (nothing to do: look again soon)
    if (p === 'bolt') {
      // the strongest foe on screen: bosses and elites first, then the most HP left
      const V = g.view || { w: 320, h: 180 }, cam = g.cam || { x: P.x - V.w / 2, y: P.y - V.h / 2 };
      let best = null, bs = -1;
      for (const e of g.enemies) {
        if (e.dead || e.hidden || e.fainted || e.x < cam.x || e.y < cam.y + 10 || e.x > cam.x + V.w || e.y > cam.y + V.h) continue;
        const s = e.hp * (e.boss ? 1e6 : e.elite ? 1e3 : 1);
        if (s > bs) { bs = s; best = e; }
      }
      if (!best) continue;
      T[p] = W.every[n]; pet.swing();
      const fx = g.playFx('lp_bolt', best.x, best.y, { scale: best.boss ? 1.15 : [0.75, 0.85, 1][n], followE: best });
      Audio.play('zap');
      g.after(fx ? vfxHitTime('lp_bolt') : 0, (g2) => {
        if (fx) fx.followE = null; // (it stays where it struck)
        if (best.dead) return;
        g2.damageEnemy(best, W.dmg * unit, { pet: true, petRef: pet, element: 'light', stun: W.stun });
        g2.shake(2, 0.15);
      });
    } else if (p === 'wave') {
      let k = 0; for (const e of g.enemies) if (!e.dead && Math.hypot(e.x - P.x, e.y - P.y) < 80) k += e.boss ? 3 : e.elite ? 2 : 1;
      if (k < 3) continue;
      T[p] = W.every[n]; pet.swing();
      const R = W.R[n], fx = g.playFx('lp_wave', P.x, P.y, { scale: R / 102 }), hit = new Set(), x = P.x, y = P.y, dur = fx?.maxLife || 1;
      Audio.play('bubble');
      // the front of the picture is at 9 + 93 (1 - (1 - t)^1.7) art-halves: a foe is pushed as it reaches it
      (g.seaWaves ||= []).push({ age: 0, dur, step(g2, age) {
        const t = Math.min(1, age / (dur * 0.93)), r = ((9 + 93 * (1 - (1 - t) ** 1.7)) * R) / 102;
        for (const e of g2.enemies) {
          if (e.dead || e.hidden || e.fainted || hit.has(e)) continue;
          const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy / 0.8) || 1;
          if (d > r + 4) continue;
          hit.add(e);
          g2.damageEnemy(e, W.dmg * unit, { pet: true, petRef: pet, element: 'water', small: true, silent: true, chill: W.slow, knock: W.knock * (1.15 - 0.45 * Math.min(1, d / R)), kx: dx / d, ky: dy / d });
        }
      } });
    } else if (p === 'prism') {
      if (g.prism || !g.nearestEnemy(P.x, P.y, 190)) continue;
      T[p] = W.every[n]; pet.swing();
      const life = W.t[n], inn = g.playFx('lp_rainbow_in', P.x, P.y, { follow: true, oy: 8, alpha: 0.85 });
      g.prism = { t: life, by: pet, W, unit, fx: inn, loop: null };
      Audio.play('heal');
    }
  }
}
// once a frame: the waves on their way out and the rainbow over the team (game.js update)
export function legendRun(g, dt) {
  if (g.seaWaves?.length) { for (const w of g.seaWaves) { w.age += dt; w.step(g, w.age); } g.seaWaves = g.seaWaves.filter((w) => w.age < w.dur); }
  const R = g.prism;
  if (!R) return;
  R.t -= dt;
  const P = g.player;
  if (!R.loop && (!R.fx || R.fx.age >= R.fx.maxLife - 0.02)) R.loop = g.playFx('lp_rainbow', P.x, P.y, { follow: true, oy: 8, life: Math.max(0.1, R.t), alpha: 0.85 }) || {};
  if (R.t < 0.35 && R.loop?.maxLife) R.loop.alpha = Math.max(0, 0.85 * (R.t / 0.35));
  if (R.t <= 0) g.prism = null;
}
// a survivalmon's hit under the rainbow: it also burns, chills or poisons (one at random)
const PRISM_C = ['#ff8a3c', '#7ad8ff', '#8ae060'];
export function prismHit(g, e, o) {
  const { W, unit } = g.prism, k = (Math.random() * 3) | 0;
  if (Math.random() < 0.5 && g.effects.length < 140) g.particles.add({ x: e.x + rand(-4, 4), y: e.y - 6 + rand(-4, 2), vx: rand(-14, 14), vy: rand(-26, -10), life: 0.4, color: PRISM_C[k], size: Math.random() < 0.4 ? 2 : 1 });
  if (k === 0) return o.burn > W.burn ? o : { ...o, burn: W.burn };
  if (k === 1) return { ...o, chill: Math.max(o.chill || 0, W.slow) };
  addPoison(e, (W.poison * unit) / 5, 1, 5);
  return o;
}
