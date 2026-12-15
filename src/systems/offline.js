// (1.46) The Offline reward: time away from the game pays a little, like a share of a run at your furthest gate.
// The game counts it by the clock: Meta.data.seenAt is the last second the game was open (kept in the save, so a
// cloud save carries it). A gap of 5 minutes or more (the game closed, or the phone put away) goes into the reward,
// which holds 12 hours at most. Each hour pays 1/8 of a full 8:00 run (12 hours = 1.5 runs: the user's "light" pick,
// Dec 14), at the furthest gate you can take (the Hall of Fame's), or past it at your best Infiniwild Depth.
// It waits in Meta.data.off = { t: seconds held, show: the window opens once you're free in town } until collected.
// Coins and materials get your coin and material bonuses; there are no Shards and no EXP (the Ranch trains, eggs warm).
import { Meta } from './meta.js';
import { tierMult, gateName } from '../content/gates.js';
import { Infini, depthMult } from './infini.js';

export const OFF_MIN = 5 * 60; // seconds away before it counts
export const OFF_MAX = 12 * 3600; // the most it holds
export const OFF_RUNS = 1.5; // what 12 hours pay, in full runs
// one full 8:00 run at North Gate Lv 1 before bonuses (Dec 14: real players' runs paid ~8,400 coins there; a test run
// 692 Spirit Drops and 80 materials: 31 wood, 22 stone, 19 clay, 8 iron); a gate or Depth grows them as in a run
const RUN = { coins: 8000, spirit: 700, mats: { wood: 31, stone: 22, clay: 19, iron: 8 } };
const SAVE_EVERY = 30000;

// What k full 8:00 runs pay at your furthest gate (or Depth), with your coin and material bonuses (whole numbers).
// (1.48) Tower Defense pays its wins with it too.
export function runPay(k) {
  const { m } = Offline.where(), hb = Meta.heroTeamBonus(Meta.hero) || {};
  const mats = {};
  for (const [key, n] of Object.entries(RUN.mats)) mats[key] = Math.floor(n * m.mats * (1 + (hb.mats || 0)) * k);
  return {
    coins: Math.floor(RUN.coins * m.coins * Meta.coinMult() * (1 + (hb.coins || 0)) * k),
    spirit: Math.floor(RUN.spirit * m.spirit * k),
    mats,
  };
}

export const Offline = {
  // once a second from Game.update (not while loading). Returns the seconds just added, if the game was away.
  tick(now = Date.now()) {
    const D = Meta.data;
    if (!D) return 0;
    const last = D.seenAt || 0;
    D.seenAt = now;
    if (!last || now < last) { Meta.save(); return 0; } // a new save, or a clock turned back: nothing
    const gap = (now - last) / 1000;
    if (gap < OFF_MIN) { if (now - (this.savedAt || 0) > SAVE_EVERY) { this.savedAt = now; Meta.save(); } return 0; }
    const o = (D.off ||= { t: 0 });
    o.t = Math.min(OFF_MAX, (o.t || 0) + gap);
    o.show = true;
    this.savedAt = now; Meta.save();
    return gap;
  },
  get secs() { return Meta.data?.off?.t || 0; },
  get ready() { return this.secs >= 60; },
  // the window waits for this (shown once a return, then it stays in the Menu)
  get waiting() { return !!Meta.data?.off?.show && this.ready; },
  seen() { if (Meta.data.off) { Meta.data.off.show = false; Meta.save(); } },
  // where the reward comes from: the furthest gate, or past West Gate Lv 4 your best Depth
  where() {
    const d = Infini.best;
    if (d > 0) return { name: `Infiniwild Depth ${d}`, depth: d, m: depthMult(d) };
    const t = Meta.topTier();
    return { name: gateName(t), tier: t, m: tierMult(t) };
  },
  // what `secs` away pays (whole numbers)
  pay(secs = this.secs) { return runPay((secs / OFF_MAX) * OFF_RUNS); },
  // gives it all and empties the reward; returns what it gave (or null)
  claim() {
    if (!this.ready) return null;
    const secs = this.secs, p = this.pay(secs);
    Meta.data.coins += p.coins;
    Meta.data.spirit = (Meta.data.spirit || 0) + p.spirit;
    for (const [k, n] of Object.entries(p.mats)) Meta.data.mats[k] = (Meta.data.mats[k] || 0) + n;
    Meta.data.off = { t: 0 };
    Meta.save();
    return { ...p, secs };
  },
};
