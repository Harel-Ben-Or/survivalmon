// Entry point.
import { Game } from './core/game.js';
import { Audio } from './core/audio.js';
import { Update } from './core/update.js';
import { FirstStart } from './systems/firststart.js';
import { Analytics } from './systems/analytics.js';
import { Ranking } from './systems/ranking.js';
import { Meta } from './systems/meta.js';
import { Box } from './systems/collection.js';
import { App } from './core/app.js';
import { PlayStore } from './systems/playstore.js';
import { Cloud } from './systems/cloud.js';
import { Net } from './core/net.js';
import { Lang } from './core/lang.js';
import { Repaint } from './core/repaint.js';

const unlock = () => Audio.unlock();
window.addEventListener('pointerdown', unlock);
window.addEventListener('keydown', unlock);

const game = new Game();
window.game = game; // handy for debugging in the console
// anonymous play stats (systems/analytics.js): only on the live site, with a key, and while allowed.
// Started before loading, so a load that fails or crawls is counted too.
Analytics.init(game.settings);
Analytics.note = () => FirstStart.note;
Ranking.init(game.settings);
const iPhone = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
window.addEventListener('survivalmon-slow', (e) => { Analytics.track('load_slow', { progress: e.detail, iphone: iPhone, again: Net.again, away: Net.away, waiting: Net.waiting }); Analytics.flush(); });
Lang.load().then(() => game.boot()).then(() => { // (1.83) the player's language first
  const returning = Meta.data.runs > 0 || Box.mons.length > 0;
  Analytics.track('$pageview');
  Repaint.init(game); Repaint.back(game); // (1.89) pictures lost while the app was away: see core/repaint.js
  game.ui.applyHold(); // (1.85) the installed app keeps the way the phone is held from the start (a browser tab does once it is full screen)
  Ranking.sync(game.best); // bring this save's ranking row up to date
  Cloud.start(game); // (1.37) cloud save: finish a Google sign-in, or bring the save up to date
  // (1.60) vw/vh: the page's size, to see on which phones the app loses a strip of the screen (screen size is sent with every event)
  Analytics.track('app_open', { returning, runs: Meta.data.runs || 0, mons: Box.mons.length, gates: Meta.gates || 0, vw: innerWidth, vh: innerHeight,
    load_s: Math.round(performance.now() / 1000), again: Net.again, away: Net.away }); // (1.78) how long the start took, how often something had to be asked for again and the page was left
  Analytics.person({ runs: Meta.data.runs || 0, mons: Box.mons.length, gates: Meta.gates || 0, version: globalThis.SURVIVALMON_VERSION || '' },
    { first_source: Analytics.source, first_version: globalThis.SURVIVALMON_VERSION || '', first_seen: new Date().toISOString() });
}).catch((err) => {
  console.error(err);
  const message = String(err?.message || err).slice(0, 200);
  Analytics.track('load_error', { message, progress: window.__loadProgress ? `${window.__loadProgress.done}/${window.__loadProgress.total}` : '', iphone: iPhone });
  Analytics.flush();
  window.dispatchEvent(new CustomEvent('survivalmon-error', { detail: message }));
});
Update.init(game);
App.init(game); // the Android back button in the app
PlayStore.init(game.settings, () => game.saveSettings()); // stars on Google Play, asked for once

// One-tap install: Chrome offers it when the game isn't installed yet; the title screen shows the button.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__install = e;
  if (game.ui?.screen === 'title') game.ui.showTitle();
});
window.addEventListener('appinstalled', () => { window.__install = null; game.ui?.toast?.('Installed! Open Survivalmon from its new icon.'); });

// As an installed app (the https site, not inside another page), keep the game playable offline.
if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* no offline play, the game still runs */ });
}
