// (1.89) The pictures the game keeps ready live in the graphics chip's memory. A phone that is short of memory may empty it while
// the app is in the background: the game then came back with bare ground, without the hero, the survivalmons and the buildings,
// until it was closed for good. So each time the game is back in front it looks at a few of its pictures. If they are gone, the
// game loads again by itself and goes straight back to where you were: the run (paused, as it always is after you leave), the
// town, or the Tower Defense game at the wave you last cleared.
import { SPR } from '../gfx/assets.js';
import { HERO_ART, CREATURE } from '../gfx/art.js';
import { RunSave } from '../systems/runsave.js';
import { Meta } from '../systems/meta.js';
import { Box } from '../systems/collection.js';
import { Analytics } from '../systems/analytics.js';

const BACK = 'survivalmon.back', LAST = 'survivalmon.repaint', PICKED = 'survivalmon.picked';
const S = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* fine */ } }, drop(k) { try { sessionStorage.removeItem(k); } catch { /* fine */ } } };
const isCanvas = (c) => c instanceof HTMLCanvasElement && c.width > 1 && c.height > 1;
const lostCtx = (c) => !!c.getContext('2d')?.isContextLost?.();

export const Repaint = {
  watched: [], // pictures that had something on them when they were picked
  eye: null,   // a tiny canvas to look at them with (kept in normal memory, so it can't get lost with them)

  init(g) {
    this.g = g;
    const e = document.createElement('canvas');
    e.width = e.height = 8;
    this.eye = e.getContext('2d', { willReadFrequently: true });
    setTimeout(() => this.pick(), 1500);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.lookSoon(); });
    window.addEventListener('pageshow', (ev) => { if (ev.persisted) this.lookSoon(); });
    // the screen itself: once it can be drawn on again it needs its settings back
    g.canvas.addEventListener('contextrestored', () => { g.resize(); this.lookSoon(); });
  },
  // is there anything on this picture? (shrunk to 8 x 8)
  empty(c) {
    const x = this.eye;
    x.clearRect(0, 0, 8, 8);
    try { x.drawImage(c, 0, 0, 8, 8); } catch { return true; }
    const d = x.getImageData(0, 0, 8, 8).data;
    for (let i = 3; i < d.length; i += 4) if (d[i]) return false;
    return true;
  },
  // the biggest buildings and trees, your heroes and a few creatures
  pick() {
    const big = Object.values(SPR).map((s) => s?.frames?.[0]).filter(isCanvas).sort((a, b) => b.width * b.height - a.width * a.height).slice(0, 12);
    const art = [...Object.values(HERO_ART).map((h) => h?.dirs?.south), ...Object.values(CREATURE).slice(0, 40).map((s) => s?.R)].filter(isCanvas).slice(0, 12);
    this.watched = [...new Set([...big, ...art])].filter((c) => !lostCtx(c) && !this.empty(c));
  },
  lookSoon() { for (const t of [250, 1500, 4000]) setTimeout(() => this.look(), t); },
  look() {
    if (document.hidden || !this.watched.length) return false;
    const gone = this.watched.filter((c) => lostCtx(c) || this.empty(c)).length;
    if (!gone) return false;
    this.again(gone);
    return true;
  },
  // load the game again, once a minute at most (so it can never go round and round)
  again(gone) {
    const g = this.g, now = Date.now();
    if (now - (+S.get(LAST) || 0) < 60000) return;
    S.set(LAST, String(now)); S.set(PICKED, '1');
    const where = RunSave.live(g) ? 'run' : g.mode === 'td' && Meta.data.tdSave ? 'td' : g.mode === 'town' || g.mode === 'td' ? 'town' : '';
    if (where) S.set(BACK, where); else S.drop(BACK);
    Analytics.track('pictures_lost', { where: where || g.mode, gone, of: this.watched.length });
    Analytics.flush();
    g.saveOnHide();
    this.reload();
  },
  reload() { location.reload(); }, // (tests stop it)

  // The game has just loaded: back to where it was, if it loaded itself again
  back(g) {
    const where = S.get(BACK);
    S.drop(BACK);
    if (!where || !Box.mons.length) return;
    const run = where === 'run' && RunSave.peek(), td = where === 'td' && Meta.data.tdSave;
    if (run) { g.startRun(run.hero, { resume: run }); g.ui.openPause(); }
    else if (td) { g.startTD(td.picks, td.level || 1, td); g.ui.openTDPause(); }
    else g.toTown();
  },
};
