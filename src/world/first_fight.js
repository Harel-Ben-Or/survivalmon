// (1.77) The other way a new game can begin (systems/firststart.js): instead of the road to Hearthvale, half a minute in the ruins
// of Brightnest, where the star came down. It plays like a run, only short and simple: ink blobs from all sides, your egg
// hatches after 3 seconds, a wild survivalmon to free, a big one at the end. No EXP, cards or chests, as on the road. It ends by
// itself: when the time is up (it waits a little for a wild one you are still fighting), and if you fall. Either way the next
// thing you see is Hearthvale's gate. Mixed into Game, next to StoryRoad.
import { rand, TAU, dist2 } from '../core/util.js';
import { Box } from '../systems/collection.js';
import { wildMon, wildNews } from '../systems/director.js';
import { Audio } from '../core/audio.js';
import { Analytics } from '../systems/analytics.js';
import { storyArt } from '../ui/story.js';

export const FIGHT = { hatch: 3, all: 7.5, wild: 10, big: 20, end: 30, wait: 18 }; // seconds; wait: how much longer for a wild one that is still out
const BLOBS = [[0, 1.5, 4], [4, 1.05, 8], [12, 0.8, 11], [20, 0.65, 14]]; // from this second on: one every so many seconds, at most so many at once

export const FirstFight = {
  startFirstFight() {
    this.road = { fight: true, done: new Set(), spawnT: 2.2 };
    storyArt().then((A) => { this.roadArt = A; }); // Hollis, lying where you left him
  },
  fightLeft() { return Math.max(0, FIGHT.end - this.time); },
  // a place for one to come from: just off the screen where the clearing allows it, else at the forest's edge
  fightSpot(a = rand(0, TAU)) {
    const P = this.player, V = this.view, far = Math.hypot(Math.cos(a) * V.w, Math.sin(a) * V.h) / 2 + 14;
    for (let r = far; r > 60; r -= 12) { const x = P.x + Math.cos(a) * r, y = P.y + Math.sin(a) * r; if (this.world.walkable(x, y)) return [x, y]; }
    return null;
  },
  fightBlob(opts, a) { const s = this.fightSpot(a); return s ? this.spawnEnemy('blob', s[0], s[1], opts) : null; },

  updateFirstFight(dt) {
    const S = this.road, P = this.player, t = this.time, { crater } = this.roadSpots();
    // each moment once; the play stats get it too, to see where new players stop
    const once = (id, when, fn) => { if (when && !S.done.has(id)) { S.done.add(id); Analytics.track('fight', { at: id, seconds: Math.round(t) }); fn?.(); } };
    if (S.over) return;
    once('moved', Math.hypot(P.x - this.world.spawn.x, P.y - this.world.spawn.y) > 40);
    once('crater', t > 0.5, () => {
      for (let i = 0; i < 3; i++) this.roadBlob(crater.x + rand(-14, 14), crater.y + rand(-4, 8));
      this.feed('Ink blobs are crawling out of the crater!', '#c49aff');
    });
    once('hatch', t >= FIGHT.hatch, () => this.hatchOnTheRoad());
    once('all', t >= FIGHT.all, () => {
      const a0 = rand(0, TAU);
      for (let i = 0; i < 7; i++) this.fightBlob({}, a0 + (i / 8) * TAU); // (one side stays open)
      this.feed('They are coming from all sides!', '#c49aff');
      Audio.play('boss');
    });
    // a wild survivalmon turned by the star, never the kind you just hatched
    once('wild', t >= FIGHT.wild, () => {
      const mine = Box.mons[0]?.species; let sp = wildMon('grass');
      for (let i = 0; i < 20 && sp === mine; i++) sp = wildMon('grass');
      for (let i = 0; i < 12 && !S.wild; i++) { const s = this.fightSpot(); if (s) S.wild = this.spawnEnemy('wild', s[0], s[1], { wild: sp, corrupted: true }); }
      if (!S.wild) return;
      S.wild.maxHp = S.wild.hp = Math.round(S.wild.hp * 0.7); // (there is half a minute, not eight)
      this.feed(...wildNews(sp)); // an arrow at the screen's edge points to it
      Audio.play('combo');
    });
    once('caught', !!S.wild && S.wild.dead && P.caught.length > 0);
    once('big', t >= FIGHT.big, () => {
      this.fightBlob({ elite: true });
      this.feed('A big one! Hold out a little longer!', '#ff8a7a');
      Audio.play('boss');
    });
    if (t >= FIGHT.end && (!S.wild || S.wild.dead || t >= FIGHT.end + FIGHT.wait)) { this.endFirstFight(false); return; }
    // more and more of them, never so many that there's no way out
    S.spawnT -= dt;
    if (S.spawnT <= 0) {
      const [, every, most] = BLOBS.filter(([from]) => t >= from).at(-1);
      S.spawnT = every * rand(0.8, 1.2);
      if (this.enemies.reduce((n, e) => n + (!e.dead && !e.wild), 0) < most) this.fightBlob();
    }
    // smoke still rising from the crater
    if (dist2(P.x, P.y, crater.x, crater.y) < this.view.w ** 2 && Math.random() < dt * 5) {
      this.particles.add({ x: crater.x + rand(-14, 14), y: crater.y - 2, vx: rand(-3, 3), vy: rand(-14, -8), life: rand(1.6, 2.6), color: Math.random() < 0.6 ? '#6a5a78' : '#9a6ab8', size: 2 });
    }
  },
  // fell: your health ran out. That isn't the end here: you get away all the same
  endFirstFight(fell) {
    const S = this.road, P = this.player, run = this.runId;
    if (S.over) return;
    S.over = true;
    if (fell) P.hp = 1;
    P.iframes = 99;
    for (const p of P.pets) { p.hp = p.maxHp; p.fainted = false; } // (the Clinic isn't open yet)
    Analytics.track('fight', { at: 'over', seconds: Math.round(this.time), fell: !!fell });
    Analytics.track('reached_town', { seconds: Math.round(this.time), kills: P.kills, level: P.level });
    this.clearEnemies();
    this.banner(fell ? 'You got away!' : 'You held them off!', '#9af08a', true, 'Now down the road to Hearthvale');
    Audio.play('victory');
    setTimeout(() => {
      if (this.mode !== 'world' || this.runId !== run) return;
      this.ui.el.banners.replaceChildren(); // (it would hang over the welcome)
      this.endRun('arrived');
    }, 2100);
  },
};
