// Decides what spawns, when and where over a run.
import { WAVES, EVENTS, ENEMIES, TOUGH } from '../content/creatures.js';
import { weightedChoice, rand, TAU, dist2 } from '../core/util.js';
import { Audio } from '../core/audio.js';
import { SPECIES, LIVE_NEW } from '../content/species.js';
import { ZONES } from '../world/world.js';
import { Infini, DEPTH_TIME, depthMult, bossOf, seedDrop } from './infini.js';
import { Meta } from './meta.js';

// The longest run. Waves, bosses and monster scaling were written for a 25 minute run; PACE
// plays them faster (Game.stage = time * PACE), so the longest run covers their first 20 minutes:
// the Ink King (2:00), the Blighted Elder (4:00), the Star Colossus (6:00) and the Night Lord 30 s before the end.
export const RUN_LENGTH = 8 * 60;
export const PACE = 2.5;
const FINAL_BOSS_AT = RUN_LENGTH - 30;
// Glimmoth only turns up in the wild, and more rarely
const WILD_POOL = ['emberpup', 'leafkit', 'puddlit', 'voltowl', 'pebblet'].map((type) => ({ type, weight: 2 }))
  .concat(['glimmoth', 'duskit', 'snowpip', 'venewt', 'ferrit', ...LIVE_NEW].map((type) => ({ type, weight: 1 })));
// Kills come PACE times faster than they used to, so each pays a bit more EXP to keep levelling up in a short run.
export const XP_PACE = Math.sqrt(PACE);
const MAX_ENEMIES = 320;

export class Director {
  constructor(g) {
    this.g = g;
    this.acc = 0;
    this.eventIdx = 0;
    this.eliteT = 22;
    this.catchT = 75 / (g.wildMult || 1);
    this.relocateT = 0;
    this.packT = 0; this.witchT = 0; this.nightSeen = {}; // night creatures (nightSpawns)
    // Infiniwild: a deeper start doesn't set off every event behind its clock at once; past the last one
    // they come again now and then (evT)
    if (g.infini) { const i = EVENTS.findIndex((e) => e.t > g.stage); this.eventIdx = i < 0 ? EVENTS.length : i; this.evT = 45; }
  }
  // Infiniwild: every DEPTH_TIME the monsters grow a Depth stronger and the Depth that ended sends its boss.
  // One boss at a time: the next waits in the queue until the one out there falls.
  infTick(dt) {
    const g = this.g, I = g.infini;
    const d = I.start + Math.floor(g.time / DEPTH_TIME);
    if (d > I.depth) {
      for (let k = I.depth; k < d; k++) I.queue.push(k);
      I.depth = d;
      g.tierMult = depthMult(d); // monsters from now on (and what they pay)
      if (I.boss && !I.boss.dead) g.banner(`Depth ${d}`, '#ff4f6d', true, `The monsters grow stronger. The next boss waits until ${I.boss.def.name} falls`);
      else g.feed(`Depth ${d}: the monsters grow stronger`, '#ff8fa3');
      g.shake(3, 0.3);
    }
    if (I.boss?.dead) I.boss = null;
    if (!I.boss && I.queue.length) {
      // a boss is as strong as its own Depth, even when it had to wait for the one before
      const depth = I.queue[0], now = g.tierMult;
      g.tierMult = depthMult(depth);
      const boss = this.trigger({ type: 'boss', enemy: bossOf(depth), depth });
      g.tierMult = now;
      if (boss) { I.queue.shift(); boss.infDepth = depth; I.boss = boss; }
    }
    if (this.eventIdx >= EVENTS.length && (this.evT -= dt) <= 0) {
      this.evT = rand(40, 60);
      const pool = EVENTS.filter((e) => e.type !== 'boss');
      this.trigger(pool[(Math.random() * pool.length) | 0]);
    }
  }
  // A Depth's boss fell (Game.onBossDeath): the record moves, and the next Depth opens as a start
  infBossDown(e) {
    const g = this.g, I = g.infini, d = e.infDepth;
    if (I.boss === e) I.boss = null;
    if (!d) return;
    const was = Infini.best;
    I.beaten = Math.max(I.beaten, d);
    // Starseeds go straight to the bank (they buy survivalmon levels past 70 at the Ranch)
    const seeds = seedDrop(d, e.type === 'night_lord');
    Meta.addStarseeds(seeds); I.seeds = (I.seeds || 0) + seeds;
    g.feed(`+${seeds} Starseed${seeds > 1 ? 's' : ''}!`, '#ffe9a8');
    g.ui.tip('starseeds');
    Infini.beat(d, g.time);
    g.feed(d > was ? `Depth ${d} cleared! You can start a run at Depth ${d + 1} now` : `Depth ${d} cleared!`, '#ff8fa3');
    if (d > was) g.feed(`New record: Depth ${d}!`, '#ffd84a');
  }
  // Night creatures come out after dark: Moonfang packs once the sun is down, a Nightshade Witch
  // once it's properly dark (about 6:00 of the 8 minute run). Short runs end before night.
  nightSpawns(dt) {
    const g = this.g, d = g.dark;
    if (!d) return;
    const first = (id, text, sub) => {
      if (this.nightSeen[id]) return;
      this.nightSeen[id] = true;
      g.feed(`${text} ${sub}`, '#c49aff');
      Audio.play('boss');
    };
    if (d.sunset >= 0.9) {
      this.packT -= dt;
      if (this.packT <= 0) {
        this.packT = rand(18, 26) * (d.night > 0.9 ? 0.75 : 1);
        const base = this.spawnPos(false);
        if (base) {
          const n = d.night > 0.5 ? 4 : 3;
          for (let i = 0; i < n; i++) {
            const x = base.x + rand(-24, 24), y = base.y + rand(-24, 24);
            if (g.world.walkable(x, y)) g.spawnEnemy('moonfang', x, y);
          }
          first('moonfang', 'Moonfangs hunt in the dusk!', 'Night creatures: your lantern light slows and burns them');
        }
      }
    }
    if (d.night >= 0.55) {
      this.witchT -= dt;
      const witches = g.enemies.filter((e) => e.type === 'witch' && !e.dead).length;
      if (this.witchT <= 0 && witches < 3) {
        this.witchT = rand(28, 38);
        if (this.spawn('witch')) first('witch', 'A Nightshade Witch comes out!', 'She hid from the light all day. Her venom pools hurt: keep moving');
      }
    }
  }
  wave() {
    const t = this.g.stage;
    let w = WAVES[0];
    for (const x of WAVES) if (x.t <= t) w = x;
    return w;
  }
  spawnPos(flyer) {
    const g = this.g, P = g.player;
    const rad = Math.hypot(g.view.w, g.view.h) / 2 + rand(10, 40);
    for (let i = 0; i < 14; i++) {
      const a = rand(0, TAU);
      const x = P.x + Math.cos(a) * rad, y = P.y + Math.sin(a) * rad;
      if (!flyer && !g.world.walkable(x, y)) continue;
      if (!flyer && g.world.flowAt(x, y) > 200) continue;
      return { x, y };
    }
    return null;
  }
  // 'native' in a pool or event means the monster of the zone you're standing in
  native() { const g = this.g; return ZONES[g.world.zoneAtPx(g.player.x, g.player.y)]?.native || 'blob'; }
  spawn(type, opts) {
    if (type === 'native') type = this.native();
    const def = ENEMIES[type];
    const p = this.spawnPos(def.behavior === 'flyer' || def.flying);
    if (!p) return null;
    return this.g.spawnEnemy(type, p.x, p.y, opts);
  }
  update(dt) {
    const g = this.g;
    const t = g.stage;
    while (this.eventIdx < EVENTS.length && EVENTS[this.eventIdx].t <= t) this.trigger(EVENTS[this.eventIdx++]);
    if (g.infini) this.infTick(dt);
    else if (!this.finalBoss && g.runLength >= RUN_LENGTH && g.time >= FINAL_BOSS_AT) {
      this.finalBoss = true;
      this.trigger({ type: 'boss', enemy: 'night_lord' });
    }
    const w = this.wave();
    const bossAlive = g.enemies.some((e) => e.boss && !e.dead);
    if (g.enemies.length < MAX_ENEMIES) {
      this.acc += w.rate * TOUGH.spawns * (g.tierMult?.spawns || 1) * dt * (bossAlive ? 0.55 : 1); // (Infiniwild: more each Depth)
      const pool = Object.entries(w.pool).map(([type, weight]) => ({ type, weight }));
      while (this.acc >= 1) {
        this.acc -= 1;
        this.spawn(weightedChoice(pool).type);
      }
    } else this.acc = 0;
    this.nightSpawns(dt);
    this.eliteT -= dt;
    if (this.eliteT <= 0) {
      this.eliteT = 20;
      const pool = Object.keys(w.pool);
      this.spawn(pool[(Math.random() * pool.length) | 0], { elite: true }); // 'native' resolves in spawn()
    }
    // Once your first egg has hatched, a wild survivalmon turns up now and then
    this.catchT -= dt;
    if (this.catchT <= 0 && g.canCatch) {
      this.catchT = rand(120, 180) / (g.wildMult || 1);
      if (!g.enemies.some((e) => e.wild && !e.dead)) {
        // most wild survivalmons belong to the zone you're in
        const zone = ZONES[g.world.zoneAtPx(g.player.x, g.player.y)];
        const sp = Math.random() < 0.65 ? zone.mons[(Math.random() * zone.mons.length) | 0] : weightedChoice(WILD_POOL).type;
        // the star turned every survivalmon strange: beat one to free it
        if (this.spawn('wild', { wild: sp, corrupted: true })) {
          g.feed(`A ${SPECIES[sp].name} turned by the star! Beat it to free it`, '#c8a0ff'); // an arrow at the screen's edge points to it
          g.ui.tip('wild');
          Audio.play('combo');
        } else this.catchT = 2; // no free spot right now: try again shortly
      }
    }
    // Keep the pressure on: enemies left far behind get moved back near the player
    this.relocateT -= dt;
    if (this.relocateT <= 0) {
      this.relocateT = 0.5;
      const P = g.player, far = (Math.max(g.view.w, g.view.h) * 0.95) ** 2;
      for (const e of g.enemies) {
        if (e.boss || e.dead || e.fainted || e.carry || dist2(e.x, e.y, P.x, P.y) < far) continue;
        const p = this.spawnPos(e.flying);
        if (p) { e.x = p.x; e.y = p.y; }
      }
    }
  }
  trigger(ev) {
    const g = this.g, P = g.player;
    if (ev.type === 'boss' && g.infini && !ev.depth) return null; // Infiniwild's bosses come by Depth (infTick)
    if (ev.type === 'boss' && this.finalBoss && ev.enemy !== 'night_lord') return; // the Night Lord is the run's last boss
    if (ev.type === 'boss' && ev.enemy === 'night_lord' && g.enemies.some((e) => e.type === 'night_lord')) return; // only one at a time
    if (ev.type === 'boss') {
      const p = this.spawnPos(!!ENEMIES[ev.enemy].flying) || { x: P.x + 150, y: P.y };
      const boss = g.spawnEnemy(ev.enemy, p.x, p.y);
      g.bossBar(boss);
      if (ev.depth) g.banner(`Depth ${ev.depth} boss: ${ENEMIES[ev.enemy].name}!`, '#ff4f6d', true, ev.depth > Infini.best ? `Beat it to start at Depth ${ev.depth + 1} next time` : 'Beat it to go on');
      else g.banner(`${ENEMIES[ev.enemy].name} appears!`, '#ff6a5a', true);
      Audio.play('boss');
      g.ui.tip('boss');
      return boss;
    }
    if (ev.type === 'turned') { this.turned(); return; }
    if (ev.msg) g.feed(ev.msg, '#ffd84a');
    const enemy = ev.enemy === 'native' ? this.native() : ev.enemy;
    if (ev.type === 'ring') {
      const R = 175, gap = Math.floor(rand(0, ev.count));
      for (let i = 0; i < ev.count; i++) {
        if ((i - gap + ev.count) % ev.count < Math.max(2, ev.count / 8)) continue; // leave an escape gap
        const a = (i / ev.count) * TAU;
        const x = P.x + Math.cos(a) * R, y = P.y + Math.sin(a) * R * 0.8;
        if (g.world.walkable(x, y)) g.spawnEnemy(enemy, x, y);
      }
    } else if (ev.type === 'swarm') {
      const base = this.spawnPos(true);
      if (!base) return;
      for (let i = 0; i < ev.count; i++) {
        const x = base.x + rand(-40, 40), y = base.y + rand(-40, 40);
        const def = ENEMIES[enemy];
        if (def.behavior === 'flyer' || def.flying || g.world.walkable(x, y)) g.spawnEnemy(enemy, x, y);
      }
    }
  }
  // A survivalmon the star turned strange comes for you (once your first egg has hatched): beat it to free it
  turned() {
    const g = this.g, base = this.spawnPos(false);
    if (!base || !g.canCatch) return;
    const zone = ZONES[g.world.zoneAtPx(g.player.x, g.player.y)];
    const sp = Math.random() < 0.6 ? zone.mons[(Math.random() * zone.mons.length) | 0] : weightedChoice(WILD_POOL).type;
    g.spawnEnemy('wild', base.x, base.y, { wild: sp, corrupted: true });
    g.feed(`A ${SPECIES[sp].name} turned by the star attacks! Beat it to free it`, '#c8a0ff');
    Audio.play('combo');
    g.ui.tip('wild');
  }
}
