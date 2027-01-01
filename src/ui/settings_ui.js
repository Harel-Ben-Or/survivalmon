// (1.53) ⚙️ Settings, mixed into UI: every setting on one page (the owner's pick B, Dec 15), in four cards, with
// you, the version and What's new in the panel. It took the place of the town's II box, which mostly copied the
// 📋 Menu. Opens from ⚙️ next to the 📋 Menu in town (or Esc), and from a run's pause (the run waits; ✕ goes back
// to the pause). "All updates" shows every update's notes in the middle, with their gifts.
// A tap on a switch changes the setting at once: there's nothing to save.
import { artURL } from '../gfx/art.js';
import { iconURL } from '../gfx/assets.js';
import { Meta } from '../systems/meta.js';
import { Profiles } from '../systems/profiles.js';
import { Cloud } from '../systems/cloud.js';
import { Ranger } from '../systems/ranger.js';
import { Ranking } from '../systems/ranking.js';
import { Analytics } from '../systems/analytics.js';
import { autoMode } from '../systems/autopick.js';
import { COMMUNITY_URL } from '../systems/community.js';
import { CHANGELOG, gameVersion, unseenUpdates, giftOpen, giftText } from '../content/changelog.js';
import { Audio } from '../core/audio.js';
import { isComputer } from '../core/bigscreen.js';
import { Sky, KINDS, TIMES } from '../systems/sky.js';
import { CITIES, cityName } from '../content/cities.js';
import { TESTER_ON } from '../systems/tester.js';
import { xBtn } from './xbtn.js';
import { PlayStore } from '../systems/playstore.js';
import { STORE } from '../content/store.js';
import { Lang, LANGS } from '../core/lang.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const P = {
  music: 'M5 2h8v3.2H7.2v6.6A2.6 2.6 0 1 1 5 9.3z',
  sound: 'M1.5 5.8h3L9 2.3v11.4L4.5 10.2h-3zM10.8 6h1.6v4h-1.6zM13.3 4.3h1.6v7.4h-1.6z',
  shake: 'M5 2.5h6v11H5zM6.3 4v8h3.4V4zM1.5 5h1.6v6H1.5zM12.9 5h1.6v6h-1.6z',
  full: 'M1.5 1.5h5v2H3.5v3h-2zM9.5 1.5h5v5h-2v-3h-3zM1.5 9.5h2v3h3v2h-5zM12.5 9.5h2v5h-5v-2h3z',
  eye: 'M8 3.2c3.4 0 6 2.4 7.2 4.8C14 10.4 11.4 12.8 8 12.8S2 10.4.8 8C2 5.6 4.6 3.2 8 3.2zM8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8 6.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z',
  pad: 'M4.5 4h7a3.5 3.5 0 0 1 3.3 4.6l-.8 2.6a2 2 0 0 1-3.4.7L9.2 10.5H6.8l-1.4 1.4A2 2 0 0 1 2 11.2l-.8-2.6A3.5 3.5 0 0 1 4.5 4zM4 6.2v1.1H2.9v1.4H4v1.1h1.4V8.7h1.1V7.3H5.4V6.2zm7.4.3a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6zm-1.3 1.9a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6z',
  bulb: 'M8 1.2a4.6 4.6 0 0 1 2.8 8.3v1.6H5.2V9.5A4.6 4.6 0 0 1 8 1.2zM5.4 12.2h5.2v1.3H5.4zM6.4 14.1h3.2v1H6.4z',
  star: 'M8 1.2l2.1 4.4 4.8.6-3.5 3.3.9 4.8L8 12 3.7 14.3l.9-4.8L1.1 6.2l4.8-.6z',
  me: 'M8 1.8a3.1 3.1 0 1 1 0 6.2 3.1 3.1 0 0 1 0-6.2zM2.3 14.5a5.7 5.2 0 0 1 11.4 0z',
  two: 'M5.6 2.6a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8zM11.2 3.8a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM.8 13.6a4.8 4.4 0 0 1 9.6 0zM11 13.6a5.5 5.5 0 0 0-1.4-3.7 3.9 3.9 0 0 1 5.6 3.7z',
  cloud: 'M4.4 13.2a3.6 3.6 0 0 1-.5-7.2 4.6 4.6 0 0 1 8.9.8 3.2 3.2 0 0 1-.5 6.4z',
  cup: 'M4 1.8h8v1.6h2.4v2.2a3.3 3.3 0 0 1-3.2 3.3A3.6 3.6 0 0 1 8.8 11v1.4h2.4v2H4.8v-2h2.4V11a3.6 3.6 0 0 1-2.4-2.1 3.3 3.3 0 0 1-3.2-3.3V3.4H4zM3 4.8v.8a1.9 1.9 0 0 0 1 1.6V4.8zm10 0h-1v2.4a1.9 1.9 0 0 0 1-1.6z',
  chart: 'M1.5 13h13v1.6h-13zM2.6 8h2.6v4H2.6zM6.7 3.5h2.6V12H6.7zM10.8 6h2.6v6h-2.6z',
  play: 'M4 2.2l9.5 5.8L4 13.8z',
  chat: 'M1.5 2.5h13v8.5H8.4L4.8 14v-3h-3.3zM4.5 6v1.6h1.6V6zm2.7 0v1.6h1.6V6zm2.7 0v1.6h1.6V6z',
  info: 'M8 1.2a6.8 6.8 0 1 1 0 13.6A6.8 6.8 0 0 1 8 1.2zM7 7v4.6h2V7zM7 4.2v1.7h2V4.2z',
  bug: 'M5.6 4.4a2.4 2.4 0 0 1 4.8 0zM4.2 5.4h7.6V10a3.8 3.8 0 0 1-7.6 0zM1.2 6.6h2.2V8H1.2zM12.6 6.6h2.2V8h-2.2zM1.2 10.2h2.2v1.4H1.2zM12.6 10.2h2.2v1.4h-2.2z',
  door: 'M3 1.5h8.5v13H3zM8.8 7.3v1.6h1.4V7.3z',
  pen: 'M11.2 1.8l3 3-8.4 8.4-3.8.8.8-3.8z',
  cog: 'M6.9 1h2.2l.4 1.9 1.3.6 1.7-1.1 1.6 1.6-1.1 1.7.6 1.3 1.9.4v2.2l-1.9.4-.6 1.3 1.1 1.7-1.6 1.6-1.7-1.1-1.3.6-.4 1.9H6.9l-.4-1.9-1.3-.6-1.7 1.1-1.6-1.6 1.1-1.7-.6-1.3L.5 9.1V6.9l1.9-.4.6-1.3-1.1-1.7 1.6-1.6 1.7 1.1 1.3-.6zM8 5.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z',
  back: 'M7 2.5 1.5 8 7 13.5V9.7h7.5V6.3H7z',
  fwd: 'M9 2.5 14.5 8 9 13.5V9.7H1.5V6.3H9z',
  sky: 'M8 1.2l1.1 2.2L11.5 3l-.3 2.4 2.3.9-1.7 1.8a3.4 3.4 0 0 0-3.4 1.2A3 3 0 0 0 4 8.6L2.5 6.3l2.3-.9L4.5 3l2.4.4zM5.6 14.4a2.4 2.4 0 1 1 .5-4.7 3 3 0 0 1 5.6.9 2 2 0 0 1 .3 3.8z',
  text: 'M.8 14 4.6 2h2.2l3.8 12H8.5l-.8-2.6H3.7L2.9 14zM4.2 9.6h3L5.7 4.6zM10.4 14l2.1-6.5h1.5L16 14h-1.5l-.4-1.4h-2l-.4 1.4zM12.5 11.2h1.3l-.65-2.2z',
};
export const svS = (k, s = 14) => `<svg viewBox="0 0 16 16" width="${s}" height="${s}" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="${P[k]}"/></svg>`;
const heroPic = (h) => artURL('hero', h) || iconURL('hero', h, 2);
const NEW_IN = '1.53'; // the Sounds switch is marked NEW in this version
// the red dot on ⚙️: an update you haven't read, or a gift waiting on the What's new page
export const newsWaiting = () => unseenUpdates(Meta.data.seenVersion).length > 0 || Meta.giftWaiting();

export const SettingsUI = {
  // view: 'all' (the settings) or 'news' (every update's notes). Opening it counts as reading What's new:
  // the panel shows the newest update's headlines, marked NEW for this visit.
  showSettings(view = 'all') {
    const fresh = this.screen !== 'settings';
    if (fresh) {
      this.setUnseen = new Set(unseenUpdates(Meta.data.seenVersion).map((e) => e.v));
      if (this.setUnseen.size) { Meta.data.seenVersion = gameVersion(); Meta.save(); if (this.last) this.last.tmenu = null; }
      this.setRun = this.g.mode === 'world' || this.g.mode === 'house'; // from a run's pause: the run waits
      this.toggleTDrop?.(false);
    }
    if (view === 'news' && this.setView !== 'news') Analytics.track('news_open', { unseen: this.setUnseen.size });
    this.setView = view;
    const run = this.setRun;
    const grid = view === 'news'
      ? `<div class="u5-g st5-news">${this.setNewsHTML()}</div>`
      : `<div class="u5-g st5-cards">${this.setCards().map((c) => `<section class="st5-card"><h4>${svS(c.icon, 12)}${c.name}</h4>${c.rows.map((r) => this.setRowHTML(r)).join('')}</section>`).join('')}</div>`;
    const title = view === 'news'
      ? `<button class="u5-b gh sm st5-back" data-mact="set-view" data-v="all">${svS('back', 10)} Settings</button><span>What's new</span>`
      : `${svS('cog', 15)} Settings`;
    const mid = `<span class="u5-mu">${view === 'news' ? 'every update, newest first' : run ? 'the run waits while you look' : 'everything in one place'}</span>`;
    this.page5('settings', { title, mid, grid, panel: this.setPanelHTML() });
    this.el.select.querySelector('.u5-bd')?.classList.toggle('st5-run', run);
    if (run) { const x = this.el.select.querySelector('.u5-x'); if (x) x.setAttribute('aria-label', 'Back to the pause'); }
  },
  // back from Settings opened in a run: the run's screen and its pause come back
  setBackRun() {
    this.setRun = false;
    this.screen = 'hud'; // (1.86: it was null, and the clock, level, coins and map stood still for the rest of the run)
    this.el.select.classList.add('hidden');
    this.el.select.classList.remove('as-page');
    this.el.select.innerHTML = '';
    this.el.hud.classList.remove('hidden');
    this.touch?.setVisible(this.g.touchMode);
    this.openPause();
  },

  // ------------------------------------------------------------ the rows
  setCards() {
    const g = this.g, st = g.settings, run = this.setRun, ctl = st.controls || 'auto';
    const fs = this.fsAllowed(), ios = this.iosCanAdd();
    const sound = [
      // (1.83) the game's language (core/lang.js): a small list, then the page loads again in it
      { icon: 'chat', name: 'Language', line: `<span data-raw>${LANGS.find((l) => l.id === Lang.id).name}</span>`, btn: 'Change', act: 'set-lang' },
      { icon: 'music', name: 'Music', line: 'The songs in town and in runs', sw: 'music', on: st.music !== false },
      { icon: 'sound', name: 'Sounds', line: 'Hits, coins, level ups', sw: 'sfx', on: st.sfx !== false, isNew: gameVersion() === NEW_IN },
      { icon: 'shake', name: 'Screen shake', line: 'The screen shakes on big hits', sw: 'shake', on: st.shake !== false },
    ];
    if (fs) sound.push({ icon: 'full', name: 'Fullscreen', line: "Hides the browser's bars", btn: document.fullscreenElement ? 'Leave' : 'Go fullscreen', act: 'set-fs' });
    else if (ios) sound.push({ icon: 'full', name: 'Full screen', line: 'Add the game to your Home Screen', btn: 'How', act: 'set-ios' });
    const play = [
      { icon: 'pad', name: 'Controls', line: ctl === 'auto' ? `Auto picks ${g.touchMode ? 'touch' : g.mouse ? 'keyboard and mouse' : 'keyboard'} here` : ctl === 'touch' ? 'The stick and buttons on screen' : 'Keyboard: WASD or arrows', seg: [['auto', 'Auto'], ['touch', 'Touch'], ['keys', 'Keys']], on: ctl },
      // (1.60) a tester asked for bigger words and buttons: menus, dialogs and tips grow (Game.applyTextSize)
      { icon: 'text', name: 'Text size', line: 'Menus, tips and their buttons', seg: [['normal', '<i class="st5-a" style="font-size:9px">A</i>', 'Normal'], ['large', '<i class="st5-a" style="font-size:11.5px">A</i>', 'Large'], ['larger', '<i class="st5-a" style="font-size:14px">A</i>', 'Larger']], on: st.textSize || 'normal', act: 'set-ts' },
      // (1.89) players on tablets asked to zoom out (Game.resize)
      ...(!g.farHelps ? [] : [{ icon: 'eye', name: 'Camera', line: 'Far shows more of the land', seg: [['normal', 'Normal'], ['far', 'Far']], on: st.camera || 'normal', act: 'set-cam', isNew: gameVersion() === '1.89' }]),
      // (1.85) cards that pick themselves (systems/autopick.js), and which way up a phone keeps the game
      { icon: 'star', name: 'Auto-pick cards', line: autoMode(g).line, btn: autoMode(g).name, act: 'set-auto' },
      { icon: 'bulb', name: "Moss's tips", line: 'A tip the first time you open something', sw: 'guide', on: Meta.guideOn },
      { icon: 'star', name: 'Ultimate on its own', line: 'Your ★ fires as soon as its meter is full', sw: 'ultAuto', on: !!st.ultAuto },
    ];
    // (1.87) on a computer: a run goes on while you are in another window or tab (Game.autoPause); off = it pauses, as before
    if (isComputer()) play.splice(play.findIndex((r) => r.act === 'set-auto') + 1, 0, { icon: 'play', name: 'Play in the background', line: 'A run goes on in another window or tab', sw: 'keepOn', on: !!st.keepOn, isNew: gameVersion() === '1.87' });
    if (this.canHold()) play.unshift({ icon: 'full', name: 'Hold the phone', line: 'Upright, sideways, or however you hold it', tall: true, seg: [['any', 'Any'], ['up', 'Upright'], ['side', 'Sideways']], on: st.hold || 'any', act: 'set-hold' });
    const you = [];
    if (!run) you.push({ icon: 'two', name: 'Players', line: `${Profiles.list.length} on this device · ${esc(Profiles.active.name)} is playing`, btn: 'Switch', act: 'set-players' });
    if (!run && Cloud.visible) you.push({ icon: 'cloud', name: 'Cloud save', line: Cloud.on ? 'On: your game is saved online' : 'Keep your save on Google, play anywhere', btn: 'Open', act: 'set-cloud' });
    you.push({ icon: 'cup', name: 'Hall of Fame', line: 'Show me on the boards', sw: 'rank', on: st.rank !== false });
    you.push({ icon: 'chart', name: 'Share play stats', line: 'Anonymous, no names: helps make the game better', sw: 'stats', on: st.stats !== false });
    const help = [];
    if (!run) help.push({ icon: 'play', name: 'Watch the opening', line: 'The story from the start', btn: 'Watch', act: 'set-opening' });
    // Google Play: stars from the app, the app itself for the website on an Android phone; nothing on an iPhone or a computer
    const gp = PlayStore.button;
    if (gp) help.push({ icon: 'star', name: gp === 'rate' ? 'Rate the game' : 'Get the app', line: gp === 'rate' ? 'Your stars help others find it' : 'On Google Play: free, no ads', btn: 'Open', link: STORE.url, act: 'store-go' });
    help.push({ icon: 'chat', name: 'Community', line: 'Our Discord server: news, tips, bugs', btn: 'Open', link: COMMUNITY_URL });
    help.push({ icon: 'info', name: 'About the game', line: 'What it is, questions and answers', btn: 'Open', link: 'about.html' }); // (1.73)
    help.push({ icon: 'bug', name: 'Copy bug info', line: 'For a bug report: your version and device', btn: 'Copy', act: 'set-bug' });
    if (!run) help.push({ icon: 'door', name: 'Title screen', line: 'Back to the start screen', btn: 'Go', act: 'set-title' });
    return [
      { id: 'sound', name: 'Sound and screen', icon: 'sound', rows: sound },
      { id: 'play', name: 'Playing', icon: 'pad', rows: play },
      { id: 'sky', name: "The town's sky", icon: 'sky', rows: this.skyRows() },
      { id: 'you', name: 'You and your save', icon: 'me', rows: you },
      { id: 'help', name: 'Help and more', icon: 'chat', rows: help },
    ];
  },
  // (1.75) the town's sky (systems/sky.js): the real weather and the real day and night of your city, and which city
  skyRows() {
    const st = this.g.settings, own = st.skyZone, src = Sky.data?.src;
    const rows = [
      { icon: 'cloud', name: 'Weather', line: `${esc(Sky.say())}${src ? `. Data: ${esc(src)}` : ''}`, seg: [['real', 'Real'], ['mix', "Town's own"], ['off', 'Clear']], on: st.skyWeather || 'real', act: 'set-skyw' },
      { icon: 'bulb', name: 'Day and night', line: st.skyTime === 'day' ? 'The town is always bright' : "Follows your city's sunrise and sunset", seg: [['real', 'Real'], ['day', 'Always day']], on: st.skyTime || 'real', act: 'set-skyt' },
      { icon: 'info', name: 'City', line: own ? `${esc(cityName(own))}, your pick` : `${esc(Sky.city || 'Unknown')}, from this device's clock. Your location is never asked for`, btn: 'Change', act: 'set-city' },
    ];
    if (TESTER_ON) { // the test link and the dev page: try every sky
      const T = st.skyTest || {};
      rows.push({ icon: 'sky', name: 'Test: weather', line: 'Only on the test link', seg: [['', 'Off'], ...Object.entries(KINDS)], on: T.kind || '', act: 'set-trykind' });
      rows.push({ icon: 'sky', name: 'Test: hour', line: 'Only on the test link', seg: [['', 'Off'], ...Object.entries(TIMES)], on: T.time || '', act: 'set-trytime' });
      rows.push({ icon: 'sky', name: 'Test: Christmas', line: 'Only on the test link', seg: [['', 'By date'], ['on', 'On'], ['off', 'Off']], on: T.xmas || '', act: 'set-tryxmas' });
      rows.push({ icon: 'heart', name: 'Test: first start', line: 'For the next new player on this device. Only on the test link', seg: [['', 'By chance'], ['walk', 'Walk'], ['fight', 'Fight']], on: st.firstStart || '', act: 'set-firststart' });
    }
    if (TESTER_ON) rows.push({ icon: 'star', name: 'Test: Google Play', line: 'Who you are: then win a run and go back to town. Only on the test link', seg: [['', 'This device'], ['card', 'New app'], ['rate', 'Old app'], ['get', 'Android website'], ['none', 'iPhone, computer']], on: st.starTest || '', act: 'set-trystar' });
    for (const r of rows) if (r.seg) r.tall = true; // (its choices go under the words, so both can be read)
    return rows;
  },
  // (1.83) 🌐 the languages the game has: a tap keeps the pick and opens the game again in it (a run that's going on
  // waits, as when the game is closed)
  showLangPick() {
    this.openModal(`<div class="modal-box panel cp lang-pick">${xBtn('data-act="lang-close"')}<div class="u5-bldt">🌐 <span data-raw>Language · ภาษา · Ngôn ngữ</span></div>
      <div class="cp-list" data-raw>${LANGS.map((l) => `<button class="cp-b${l.id === Lang.id ? ' on' : ''}" data-act="lang" data-v="${l.id}" lang="${l.id}"><b>${l.name}</b></button>`).join('')}</div></div>`);
    this.modalKind = 'up5'; // (closes like the other small windows: ✕ or Esc)
  },
  // pick the city whose sky the town has: type a few letters, or go back to the device's own
  showCityPick() {
    const list = (q) => {
      const s = q.trim().toLowerCase(), all = Object.keys(CITIES).map((z) => [z, cityName(z)]).filter(([z, n]) => !s || n.toLowerCase().includes(s) || z.toLowerCase().includes(s)).sort((a, b) => a[1].localeCompare(b[1]));
      return all.length ? all.map(([z, n]) => `<button class="cp-b${z === this.g.settings.skyZone ? ' on' : ''}" data-mact="set-pickcity" data-v="${z}"><b>${esc(n)}</b><small>${esc(z.split('/')[0])}</small></button>`).join('') : '<p class="u5-none">No city with that name here. Try the biggest city near you.</p>';
    };
    this.openModal(`<div class="modal-box panel cp">${xBtn('data-mact="m5-close"')}<div class="u5-bldt">Whose sky?</div>
      <div class="cp-top"><input class="name-input" type="search" placeholder="Type a city" aria-label="Type a city" autocomplete="off" spellcheck="false"><button class="u5-b sm" data-mact="set-pickcity" data-v="">Use this device's</button></div>
      <div class="cp-list">${list('')}</div></div>`);
    this.modalKind = 'up5'; // (closes like the other small windows: ✕ or Esc)
    const inp = this.el.modal.querySelector('input');
    inp.addEventListener('input', () => { this.el.modal.querySelector('.cp-list').innerHTML = list(inp.value); });
  },
  setRowHTML(r) {
    let c;
    if (r.sw) c = `<button class="st5-sw ${r.on ? 'on' : ''}" role="switch" aria-checked="${r.on}" aria-label="${esc(r.name)}" data-mact="set-sw" data-k="${r.sw}"><i></i><b>${r.on ? 'On' : 'Off'}</b></button>`;
    else if (r.seg) c = `<span class="st5-seg" role="radiogroup" aria-label="${esc(r.name)}">${r.seg.map(([v, n, lab]) => `<button class="${v === r.on ? 'on' : ''}" role="radio" aria-checked="${v === r.on}"${lab ? ` aria-label="${lab}" title="${lab}"` : ''} data-mact="${r.act || 'set-ctl'}" data-v="${v}">${n}</button>`).join('')}</span>`;
    else if (r.link) c = `<a class="u5-b sm st5-bt" href="${r.link}" target="_blank" rel="noopener"${r.link === COMMUNITY_URL ? ' data-act="community"' : r.act ? ` data-act="${r.act}" data-v="settings"` : ''}>${r.btn}</a>`;
    else c = `<button class="u5-b sm st5-bt" data-mact="${r.act}">${r.btn}</button>`;
    return `<div class="st5-row${r.tall ? ' tall' : ''}"><span class="st5-ic">${svS(r.icon)}</span><div class="st5-ri"><div><b>${r.name}</b>${r.isNew ? '<em class="st5-new">NEW</em>' : ''}</div><small>${r.line}</small></div>${c}</div>`;
  },

  // ------------------------------------------------------------ the panel: you, the version, What's new
  setPanelHTML() {
    const h = Meta.hero, run = this.setRun, top = CHANGELOG.find((e) => e.v === gameVersion()) || CHANGELOG[0];
    const you = `<div class="st5-you"><img class="px" src="${heroPic(h)}" alt=""><div><b>${esc(Meta.playerName)}</b><span class="u5-mu">${h === 'rowan' || h === 'rowanf' ? '' : `${esc(Meta.heroName(h))} · `}Rank ${Ranger.rank(h)}</span></div>${run ? '' : `<button class="u5-b gh sm st5-pen" data-mact="set-rename" aria-label="Your character: name, boy or girl">${svS('pen', 12)}</button>`}</div>`;
    const isNew = top && this.setUnseen?.has(top.v), more = [...(this.setUnseen || [])].filter((v) => v !== top?.v).length;
    const gift = Meta.giftWaiting();
    const heads = (top?.notes || []).filter((n) => typeof n !== 'string').slice(0, 3).map((n) => `<span>${esc(n.h)}</span>`).join('');
    const news = this.setView === 'news' ? '' : `<div class="st5-nw ${isNew || gift ? 'new' : ''}"><div class="st5-nh"><b>✨ What's new</b>${isNew ? '<i class="st5-tag">NEW</i>' : ''}</div>
      ${heads}${more ? `<span class="u5-mu st5-more">and ${more} more update${more === 1 ? '' : 's'} since you last looked</span>` : ''}
      ${gift ? '<span class="st5-gift">🎁 A gift is waiting for you</span>' : ''}
      <button class="u5-b gh sm st5-all" data-mact="set-view" data-v="news">All updates ${svS('fwd', 10)}</button></div>`;
    return `${you}<div class="th5-line"></div><div class="st5-ver"><b class="st5-logo">Survivalmon</b><span class="u5-mu">Version ${esc(gameVersion())}${top?.date ? ` · ${esc(top.date)}` : ''}</span></div>${news}`;
  },
  // every update's notes, newest first; the ones that were new when Settings opened are marked NEW
  setNewsHTML() {
    const unseen = this.setUnseen || new Set();
    const art = (n) => (n.img ? `<img class="st5-img" src="${n.img}" alt="" loading="lazy" onerror="this.remove()">` : '')
      + (n.icons ? `<div class="st5-icons">${n.icons.map((id) => `<img class="px" src="${iconURL('icon', id, 3)}" alt="">`).join('')}</div>` : '');
    const big = (n) => (typeof n === 'string' ? '' : `<div class="st5-nb"><b>${esc(n.h)}</b>${art(n)}<p>${esc(n.t)}</p></div>`);
    const gift = (e) => {
      const got = Meta.data.gifts?.[e.v];
      if (got) return `<div class="st5-gf got"><b>🎁 Gift claimed</b><span>${esc(got.join(' · '))}</span></div>`;
      if (!giftOpen(e)) return '';
      return `<div class="st5-gf"><b>🎁 A gift with this update</b><span>${esc(giftText(e.gift))}</span><button class="u5-b y sm" data-mact="set-gift" data-v="${esc(e.v)}">Claim</button></div>`;
    };
    const list = CHANGELOG.filter((e, i) => unseen.has(e.v) || i < 8 || (giftOpen(e) && !Meta.data.gifts?.[e.v]));
    if (!list.length) return `<p class="u5-none">This is Survivalmon ${esc(gameVersion())}. Every update from here on shows up here.</p>`;
    return list.map((e) => {
      const smalls = e.notes.filter((n) => typeof n === 'string');
      return `<section class="st5-v ${unseen.has(e.v) ? 'new' : ''}"><div class="st5-vh"><b>Version ${esc(e.v)}</b><span class="u5-mu">${esc(e.date || '')}</span>${unseen.has(e.v) ? '<i class="st5-tag">NEW</i>' : ''}</div>
        ${gift(e)}${e.notes.map(big).join('')}${smalls.length ? `<ul>${smalls.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}</section>`;
    }).join('');
  },

  // ------------------------------------------------------------ taps (data-mact="set-...")
  setAct(act, el) {
    const g = this.g, st = g.settings;
    switch (act) {
      case 'set-sw': {
        const k = el.dataset.k;
        if (k === 'guide') Meta.setGuide(!Meta.guideOn);
        else if (k === 'rank') { st.rank = st.rank === false; g.saveSettings(); (st.rank ? Ranking.submit(g.best) : Ranking.leave()).catch?.(() => {}); }
        else if (k === 'stats') { st.stats = st.stats === false; g.saveSettings(); }
        else if (k === 'sfx') { st.sfx = st.sfx === false; g.saveSettings(); Audio.setSfx(st.sfx); }
        else if (k === 'music') { st.music = st.music === false; g.saveSettings(); } // Game.updateMusic follows the setting
        else if (k === 'shake') { st.shake = st.shake === false; g.saveSettings(); }
        else if (k === 'keepOn') { st.keepOn = !st.keepOn; g.saveSettings(); }
        else if (k === 'ultAuto') { st.ultAuto = !st.ultAuto; if (g.ult) g.ult.auto = st.ultAuto; g.saveSettings(); }
        this.showSettings(this.setView);
        return true;
      }
      case 'set-ctl': {
        if ((st.controls || 'auto') !== el.dataset.v) { st.controls = el.dataset.v; g.saveSettings(); g.applyControls(); }
        this.showSettings(this.setView);
        if (this.setRun) this.touch?.setVisible(false); // (the page is up: the stick comes back with the pause)
        return true;
      }
      case 'set-hold': {
        st.hold = el.dataset.v; g.saveSettings();
        if (this.fsAllowed() && !document.fullscreenElement) this.enterFullscreen(); else this.applyHold(); // (a browser tab only turns while it is full screen)
        this.showSettings(this.setView);
        return true;
      }
      case 'set-auto': this.showAutoPick('settings'); return true;
      case 'set-ts': {
        if ((st.textSize || 'normal') !== el.dataset.v) { st.textSize = el.dataset.v; g.saveSettings(); g.applyTextSize(); }
        this.showSettings(this.setView);
        return true;
      }
      case 'set-cam': {
        if ((st.camera || 'normal') !== el.dataset.v) { st.camera = el.dataset.v; g.saveSettings(); g.resize(); }
        this.showSettings(this.setView);
        return true;
      }
      case 'set-skyw': case 'set-skyt': {
        st[act === 'set-skyw' ? 'skyWeather' : 'skyTime'] = el.dataset.v; g.saveSettings(); Sky.refresh();
        this.showSettings(this.setView);
        return true;
      }
      case 'set-city': Audio.play('click'); this.showCityPick(); return true;
      case 'set-lang': Audio.play('click'); this.showLangPick(); return true;
      case 'set-pickcity': {
        if (el.dataset.v) st.skyZone = el.dataset.v; else delete st.skyZone;
        g.saveSettings(); Audio.play('click'); this.closeModal(); this.showSettings(this.setView);
        return true;
      }
      case 'set-trystar': st.starTest = el.dataset.v || ''; delete st.starAsk; delete st.getAsk; delete st.hadApp; g.saveSettings(); this.showSettings(this.setView); return true; // (asks again)
      case 'set-firststart': st.firstStart = el.dataset.v || null; g.saveSettings(); this.showSettings(this.setView); return true;
      case 'set-trykind': case 'set-trytime': case 'set-tryxmas': {
        st.skyTest = { ...(st.skyTest || {}), [act.slice(7)]: el.dataset.v || null }; g.saveSettings();
        this.showSettings(this.setView);
        return true;
      }
      case 'set-view': this.toSettings = false; this.showSettings(el.dataset.v === 'news' ? 'news' : 'all'); this.el.select.querySelector('.u5-g')?.scrollTo?.(0, 0); return true;
      case 'set-gift': {
        const v = el.dataset.v, got = Meta.claimGift(v);
        if (got) { Analytics.track('gift_claim', { v }); Audio.play('chest'); this.toast?.(`Gift claimed: ${got.join(', ')}`); }
        this.showSettings('news');
        return true;
      }
      case 'set-fs': this.toggleFullscreen(); setTimeout(() => { if (this.screen === 'settings') this.showSettings(this.setView); }, 400); return true;
      case 'set-ios': this.showIosFullscreen(); return true;
      case 'set-players': this.toSettings = true; this.showProfiles(); return true;
      case 'set-cloud': this.toSettings = true; this.showCloud(); return true;
      case 'set-rename': this.openCreator(true).then(() => { if (this.g.mode === 'town') this.showSettings(); }); return true;
      case 'set-opening': this.replayOpening(); return true;
      case 'set-bug': this.copyBugInfo(); return true;
      case 'set-title': g.toTitle(); return true;
      default: return false;
    }
  },
};
