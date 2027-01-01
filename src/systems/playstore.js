// Stars on Google Play, asked for once, at a happy moment: back in town after winning a run. Who gets what (kind):
//   'card'  the Google Play app from 1.5 (code 7) on: Google's own rating card, opened over the game by the app
//   'rate'  the Google Play app before that: our small window, its button opens the game's page on Google Play
//   'get'   the website on an Android phone: only someone who has had the app can rate it, so the window tells about the app
//   ''      everyone else: nothing, and no button in Settings either. An iPhone or iPad has no Google Play, a computer can't
//           install the app, Amazon's tablets have their own store, and a page inside another page can't open either one
// Google's rules: no question before its card, no button of ours that opens it, no prize for a rating, never forced.
// Google decides whether the card really shows and never tells, so the game doesn't wait for an answer.
import { App } from '../core/app.js';
import { Analytics } from './analytics.js';
import { TESTER_ON } from './tester.js';
import { STORE } from '../content/store.js';

// Until the game's page on Google Play is open to everyone (STORE.open), 'rate' and 'get' stay off. ('card' needs no page:
// in a closed test its stars go to the game's maker only.)
const CARD_FROM = 7; // the app's version code that knows Google's card

const android = () => /Android/i.test(navigator.userAgent) && !/iPhone|iPad|iPod|CrOS|Silk|Windows/i.test(navigator.userAgent);
const framed = () => { try { return window.top !== window; } catch { return true; } };

export const PlayStore = {
  settings: null, // the game's saved settings (this device's, shared by its players): starAsk, getAsk, hadApp
  due: false, // a run was just won: ask in town
  calm: 0, // seconds with nothing else going on in town
  tapWait: false,
  init(settings, save) {
    this.settings = settings; this.save = save;
    // the app and the website in Chrome share one save, so the website knows when the app is on this phone
    if (App.play && android() && !settings.hadApp) { settings.hadApp = 1; save(); }
  },
  // what this player would get here
  get kind() {
    const test = TESTER_ON && this.settings?.starTest;
    if (test) return test === 'none' ? '' : test;
    if (!android() || (framed() && !TESTER_ON)) return '';
    if (App.play) return App.version >= CARD_FROM ? 'card' : this.open ? 'rate' : '';
    return this.open ? 'get' : '';
  },
  get open() { return STORE.open || TESTER_ON; },
  // Settings' own button (never Google's card: its rules want no button for it): 'rate', 'get' or nothing
  get button() {
    const k = this.kind;
    return !k || !this.open ? '' : k === 'get' && !this.settings.hadApp ? 'get' : 'rate';
  },
  // once per phone: 'card' and 'rate' are the same question, 'get' is another one (and not for a phone that has the app)
  get asked() {
    const k = this.kind, st = this.settings;
    return !k || (k === 'get' ? !!(st.getAsk || st.hadApp) : !!st.starAsk);
  },
  mark(k) { this.settings[k === 'get' ? 'getAsk' : 'starAsk'] = Date.now(); this.save(); this.due = false; },
  // the browser whose save the app shares: Chrome itself (Samsung's, Edge, Opera, Brave and the browsers inside other apps keep their own)
  get sameSave() { return !!navigator.userAgentData?.brands?.some((b) => b.brand === 'Google Chrome'); },

  // Game.endRun: a run was won
  won() { if (!this.asked) { this.due = true; this.calm = 0; } },
  // once a second from the game. quiet: in town, nothing open and nobody talking; show(kind): opens our own window
  tick(quiet, show) {
    if (!this.due) return;
    if (!quiet()) { this.calm = 0; return; }
    if (++this.calm < 2) return;
    const k = this.kind;
    if (this.asked || navigator.onLine === false) { this.due = false; return; } // (no connection: after the next win)
    if (k !== 'card') { this.mark(k); show(k); return; }
    // Chrome opens an app only within a few seconds of a tap: now if there was one, or after the next one
    if (navigator.userActivation?.isActive !== false) { this.card(show); return; }
    if (this.tapWait) return;
    this.tapWait = true;
    const tap = () => setTimeout(() => {
      if (!this.due) { off(); return; }
      if (!quiet()) return; // (the tap opened something: wait for another one)
      off(); this.card(show);
    }, 350);
    const off = () => { this.tapWait = false; window.removeEventListener('pointerup', tap, true); };
    window.addEventListener('pointerup', tap, true);
  },
  // Google's card: the app's RateActivity asks Google for it and closes by itself when it is done (or when there is nothing to show)
  card(show) {
    this.mark('card');
    Analytics.track('star_ask', { kind: 'card' });
    if (TESTER_ON && !App.play) { show('test'); return; }
    try { location.href = `intent://rate#Intent;scheme=survivalmon;package=${STORE.id};end`; } catch { /* no card, no harm */ }
  },
};
