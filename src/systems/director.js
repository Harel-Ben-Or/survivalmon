// Decides what spawns, when and where over a run.
import { WAVES, EVENTS, ENEMIES, TOUGH } from '../content/creatures.js';
import { weightedChoice, choice, rand, TAU, dist2 } from '../core/util.js';
import { Audio } from '../core/audio.js';
import { SPECIES, LIVE_NEW, BASE_IDS } from '../content/species.js';
import { ZONES, RARE_LAND } from '../world/world.js';
import { LEGENDS, LEGEND, LEGEND_BASE } from '../content/legendary.js';
import { Infini, seedDrop } from './infini.js';
import { Meta } from './meta.js';
import { artOn, artK } from './artifacts.js';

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
// (1.84) No more new monsters while this many are alive (it was 320, and a phone could not draw them all: 8 to 13 pictures a
// second). A team that keeps up never has that many around it: only one that is overrun does. Fewer once the Night Lord is
// here, so he can be seen and reached.
const MAX_ENEMIES = 200, MAX_WITH_LORD = 140;
// (1.65) Wild survivalmons come by chance: 0.7% every second (one about every 2:20 on average), times every "appear more
// often" bonus (g.wildMult) and Beginner's Luck. Before, a clock brought one at 1:15 and then every 2 to 3 minutes.
export const WILD_CHANCE = 0.007;

// Which survivalmon a wild one is, in a zone: `own` of the time one that lives there, else any basic mon. In the rare land
// nobody lives for good, and 1 in 10 is a Legendary (the owner's rule), however it came: by chance, or called by a Lure Horn.
export function wildMon(zoneId, own = 0.65, any = () => weightedChoice(WILD_POOL).type) {
  if (ZONES[zoneId]?.rare && LEGENDS.live && Math.random() < LEGEND.wild) return LEGEND_BASE[(Math.random() * LEGEND_BASE.length) | 0];
  const mons = ZONES[zoneId]?.mons || [];
  return mons.length && Math.random() < own ? mons[(Math.random() * mons.length) | 0] : any();
}
// The line that says it's here: a Legendary gets its own
export const wildNews = (sp, comes = '') => (SPECIES[sp].legend ? [`A LEGENDARY: ${SPECIES[sp].name}! Beat it to free it`, '#ffd84a'] : [`A ${SPECIES[sp].name} turned by the star${comes}! Beat it to free it`, '#c8a0ff']);

export class Director {
  constructor(g) {
    this.g = g;
    this.acc = 0;
    this.eventIdx = 0;
    this.eliteT = 22;
    this.catchT = 0; // seconds before a wild survivalmon may come (Game.startRun)
    this.wildDue = false; // one is sure to come once catchT runs out
    this.relocateT = 0;
    this.packT = 0; this.witchT = 0; this.nightSeen = {}; // night creatures (nightSpawns)
  }
  // The chance that a wild survivalmon comes within the next dt seconds
  wildChance(dt) {
    const g = this.g, rare = g.world?.vale && g.world.zoneAtPx(g.player.x, g.player.y) === 'vale' ? RARE_LAND.wild : 1; // (5 times as often in the rare land)
    const perSec = Math.min(0.9, WILD_CHANCE * (g.wildMult || 1) * Meta.luckMult() * rare);
    return 1 - Math.pow(1 - perSec, dt);
  }
  // (1.36) A boss fell in Infiniwild (Game.onBossDeath): its Starseeds go straight to the bank (they buy survivalmon
  // levels past 70 at the Ranch). The Night Lord wins the Depth: a new record opens the next one as a start.
  infBossDown(e) {
    const g = this.g, I = g.infini, d = I.depth, lord = e.type === 'night_lord';
    const seeds = seedDrop(d, lord);
    Meta.addStarseeds(seeds); I.seeds = (I.seeds || 0) + seeds;
    g.feed(`+${seeds} Starseed${seeds > 1 ? 's' : ''}!`, '#ffe9a8');
    g.ui.tip('starseeds');
    if (!lord) return;
    const was = Infini.best;
    I.beaten = d; I.record = d > was;
    Infini.beat(d, g.time);
    if (I.record) g.feed(`New record: Depth ${d} won! Depth ${d + 1} is open`, '#ffd84a');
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
  // (1.64) a redrawn land has a few of its own: one of them, picked at random
  native() {
    const g = this.g, n = ZONES[g.world.zoneAtPx(g.player.x, g.player.y)]?.native || 'blob';
    return Array.isArray(n) ? n[(Math.random() * n.length) | 0] : n;
  }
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
    if (!this.finalBoss && g.runLength >= RUN_LENGTH && g.time >= FINAL_BOSS_AT) {
      this.finalBoss = true;
      this.trigger({ type: 'boss', enemy: 'night_lord' });
    }
    const w = this.wave();
    const bossAlive = g.enemies.some((e) => e.boss && !e.dead);
    if (g.enemies.length < (this.finalBoss && bossAlive ? MAX_WITH_LORD : MAX_ENEMIES)) {
      this.acc += w.rate * TOUGH.spawns * (g.tierMult?.spawns || 1) * dt * (bossAlive ? 0.55 : 1); // (Infiniwild: more every Depth)
      const pool = Object.entries(w.pool).map(([type, weight]) => ({ type, weight }));
      while (this.acc >= 1) {
        this.acc -= 1;
        this.spawn(weightedChoice(pool).type);
      }
    } else this.acc = 0;
    this.nightSpawns(dt);
    this.eliteT -= dt;
    if (this.eliteT <= 0) {
      this.eliteT = artOn(g, 'lantern') ? 10 : 20; // (1.72) the Ink Lantern: twice as many
      const pool = Object.keys(w.pool);
      this.spawn(pool[(Math.random() * pool.length) | 0], { elite: true }); // 'native' resolves in spawn()
    }
    // Once your first egg has hatched, wild survivalmons turn up by chance, one at a time: while one is out, no other comes
    if (this.catchT > 0) this.catchT -= dt;
    if (this.catchT <= 0 && g.canCatch && (this.wildDue || Math.random() < this.wildChance(dt))) {
      if (!g.enemies.some((e) => e.wild && !e.dead)) {
        // most wild survivalmons belong to the zone you're in
        const sp = wildMon(g.world.zoneAtPx(g.player.x, g.player.y));
        // the star turned every survivalmon strange: beat one to free it
        if (this.spawn('wild', { wild: sp, corrupted: true })) {
          g.feed(...wildNews(sp)); // an arrow at the screen's edge points to it
          g.ui.tip('wild');
          Audio.play('combo');
          this.wildDue = false;
          this.wildFriend();
        } else { this.catchT = 2; this.wildDue = true; } // no free spot right now: try again shortly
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
    if (ev.type === 'boss' && this.finalBoss && ev.enemy !== 'night_lord') return; // the Night Lord is the run's last boss
    if (ev.type === 'boss' && ev.enemy === 'night_lord' && !ev.solo && g.enemies.some((e) => e.type === 'night_lord')) return; // only one at a time (ev.solo: a run coming back, runsave.js)
    if (ev.type === 'boss') {
      const p = this.spawnPos(!!ENEMIES[ev.enemy].flying) || { x: P.x + 150, y: P.y };
      const boss = g.spawnEnemy(ev.enemy, p.x, p.y);
      if (artOn(g, 'drum') && !ev.solo) { // (1.72) the War Drum: a second one comes along (Game.onBossDeath)
        const two = g.spawnEnemy(ev.enemy, p.x + 34, p.y + 14);
        two.drumK = artK(g, 'drum');
        two.maxHp *= two.drumK; two.hp = two.maxHp;
        boss.pair = two; two.pair = boss;
      }
      g.bossBar(boss);
      g.banner(`${ENEMIES[ev.enemy].name} appears!`, '#ff6a5a', true, boss.pair ? 'The War Drum called a second one' : '');
      Audio.play('boss');
      g.fx?.boss?.(boss);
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
  // (1.72) the Siren Shell: some wild survivalmons bring a friend (any basic mon of this land, never a rare one)
  wildFriend() {
    const g = this.g;
    if (!artOn(g, 'shell') || Math.random() >= artK(g, 'shell')) return;
    let sp = wildMon(g.world.zoneAtPx(g.player.x, g.player.y));
    if (SPECIES[sp].legend) sp = choice(BASE_IDS);
    if (this.spawn('wild', { wild: sp, corrupted: true })) g.feed(`It brought a friend: ${SPECIES[sp].name}!`, '#c8a0ff');
  }
  // A survivalmon the star turned strange comes for you (once your first egg has hatched): beat it to free it
  turned() {
    const g = this.g, base = this.spawnPos(false);
    if (!base || !g.canCatch) return;
    const sp = wildMon(g.world.zoneAtPx(g.player.x, g.player.y), 0.6);
    g.spawnEnemy('wild', base.x, base.y, { wild: sp, corrupted: true });
    g.feed(...wildNews(sp, ' attacks'));
    this.wildFriend();
    Audio.play('combo');
    g.ui.tip('wild');
  }
}
