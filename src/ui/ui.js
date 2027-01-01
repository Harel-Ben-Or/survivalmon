// DOM overlay: title, hero select, HUD, prompts, banners and all modal screens.
import { App } from '../core/app.js';
import { iconURL, HERO } from '../gfx/assets.js';
import { HEROES } from '../content/heroes.js';
import { WEAPONS } from '../content/weapons.js';
import { wName, wIcon, ELEMENTS, MAX_WLV } from '../content/evolve.js';
import { SPECIES, STONES, TYPES, petXpFor, MAX_PET_LEVEL, ATK_TYPES, atkType } from '../content/species.js';
import { MonsUI } from './mons_ui.js';
import { ShopUI, MerchantUI } from './shop_ui.js';
import { MATERIALS } from '../content/buildings.js';
import { Box, monName } from '../systems/collection.js';
import { HERO_ART, artURL, ICON_ART } from '../gfx/art.js';
import { playEvolve as playEvolveScene } from './cutscene.js';
import { CAT_LABEL, itemDef, nameOf, iconOf } from '../systems/loot.js';
import { SLOTS, HERO_MAX_LV } from '../entities/player.js';
import { formatTime } from '../core/util.js';
import { Infini } from '../systems/infini.js';
import { gateName, gateColor, gateLevel } from '../content/gates.js';
import { Audio } from '../core/audio.js';
import { Input } from '../core/input.js';
import { TouchControls } from './touch.js';
import { TownUI } from './town_ui.js';
import { TDUI } from './td_ui.js';
import { ProfilesUI } from './profiles_ui.js';
import { CloudUI } from './cloud_ui.js';
import { Cloud } from '../systems/cloud.js';
import { RunSave } from '../systems/runsave.js';
import { Analytics } from '../systems/analytics.js';
import { AUTO, autoMode, autoChoose } from '../systems/autopick.js';
import { GuideUI } from './guide_ui.js';
import { HandbookUI } from './handbook_ui.js';
import { CardsUI } from './cards_ui.js';
import { RewardsUI } from './rewards_ui.js';
import { OfflineUI } from './offline_ui.js'; // (1.46)
import { StoreUI } from './store_ui.js';
import { LuckUI } from './luck_ui.js'; // (1.65)
import { FlowUI } from './flow_ui.js'; // (1.65) a new player's way through the town
import { StatsUI } from './stats_ui.js';
import { WardrobeUI } from './wardrobe_ui.js';
import { PresentsUI } from './presents_ui.js';
import { SettingsUI } from './settings_ui.js'; // (1.53)
import { TreeUI, SpiritUI } from './tree_ui.js';
import { MW, mwText, mwDps, mwIconURL } from '../systems/monweapons.js';
import { NPCS } from '../content/npcs.js';
import { attackInfoPet, powerInfoPet, toHTML } from './attack_info.js';
import { legendPower, POWER_NAME } from '../content/legendary.js';

const NPCS_ACT = (id) => !!NPCS[id]?.act;
import { Profiles } from '../systems/profiles.js';
import { T, ZONES } from '../world/world.js';
import { Meta } from '../systems/meta.js';
import { TIERS, TIER_COLOR, PASSIVES } from '../content/skills.js';
import { armorPct } from '../systems/armor.js';
import { cardRows, cardText, changeHTML, HERO_STATS, statNum } from './card_preview.js';
import { cardPattern } from './card_art.js';
import { itemName, itemText, SHOP_CAP } from '../content/shop.js';
import { unseenUpdates, gameVersion } from '../content/changelog.js';
import { COMMUNITY_URL } from '../systems/community.js';
import { Lang, LANGS } from '../core/lang.js';
import { xBtn } from './xbtn.js';
import { walletHTML, reportBody } from './run_report.js';
import { ChestUI } from './chest_ui.js';
import { Chests } from '../systems/chests.js';
// "1:05:12" / "4:30": time left on a town timer
const countdown = (sec) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = Math.floor(sec % 60); return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };

const $ = (sel, root = document) => root.querySelector(sel);
const CONTROL_NAMES = { auto: 'Auto', touch: 'Touch', keys: 'Keyboard' };
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => App.installed || window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (id, s = 3) => iconURL('icon', id, s);
const typePill = (t) => `<span class="rar type-pill" style="background:${TYPES[t].color}">${TYPES[t].name}</span>`;

export class UI {
  constructor(g) { this.g = g; this.root = document.getElementById('ui'); this.frame = 0; }

  init() {
    this.root.innerHTML = `
      <div id="title" class="screen hidden"></div>
      <div id="select" class="screen hidden"></div>
      <div id="hud" class="hidden"></div>
      <div id="prompt" class="bubble hidden"><span class="bang">!</span><span class="txt"></span></div>
      <div id="banners"></div>
      <div id="toasts"></div>
      <div id="modal" class="modal hidden"></div>
      `;
    this.el = {
      title: $('#title'), select: $('#select'), hud: $('#hud'), prompt: $('#prompt'),
      banners: $('#banners'), toasts: $('#toasts'), modal: $('#modal'),
    };
    this.touch = new TouchControls(this.g, this.root);
    this.el.prompt.addEventListener('pointerdown', (e) => { e.preventDefault(); Input.press('KeyE'); });
    this.root.addEventListener('click', (e) => this.onClick(e));
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  hideScreens() {
    for (const k of ['title', 'select', 'hud']) this.el[k].classList.add('hidden');
    this.el.select.classList.remove('as-page');
    this.el.hud.classList.remove('td-side');
    document.body.classList.remove('in-town');
    this.touch?.setVisible(false);
    this.closeModal();
    this.prompt(null);
  }

  // screens where you walk around with the stick
  walking() { return this.screen === 'hud' || this.screen === 'town'; }
  // Back out of a screen: to town when you came from there, else to the title
  back() {
    if (this.setRun && this.screen === 'settings') { this.setBackRun(); return; } // (1.53) Settings from a run's pause
    this.toSettings = false; // (1.54) Players and Cloud save are Settings' own pages now: their ← Settings goes back there, ✕ to town
    if (this.statsBack && this.screen === 'bag' && this.g.mode === 'town' && this.reopenPage5(this.statsBack)) return; // (1.53) Stats from ⚡ Power: back to that page
    if (this.g.mode === 'town') this.showTown();
    else { this.selIdx = 0; this.showTitle(); }
  }

  musicLabel() { return `🎵 Music: ${this.g.settings.music ? 'On' : 'Off'}`; }
  // anonymous play stats (systems/analytics.js), on unless the player turns them off
  statsLabel() { return `📊 Share play stats: ${this.g.settings.stats === false ? 'Off' : 'On'}`; }
  controlsLabel() {
    const s = this.g.settings.controls;
    return s === 'auto' ? `Controls: Auto (${this.g.touchMode ? 'touch' : 'keyboard'})` : `Controls: ${CONTROL_NAMES[s]}`;
  }
  cycleControls() {
    const order = ['auto', 'touch', 'keys'];
    const s = this.g.settings;
    s.controls = order[(order.indexOf(s.controls) + 1) % order.length];
    this.g.saveSettings();
    this.g.applyControls();
    this.toast(this.controlsLabel());
  }
  toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else this.enterFullscreen(true);
  }
  // The page's own Fullscreen button only in a browser tab (1.43): the installed app (home-screen or
  // Google Play) is already full screen, and asking again put Chrome's page fullscreen on top of it,
  // which hides the Android back/home buttons 0.2 s after a swipe shows them, too fast to press
  fsAllowed() { return !!document.fullscreenEnabled && !App.installed; }
  // Fullscreen in a browser tab, and the way the phone is held (applyHold; both work on Android, an iPhone has neither).
  // navigationUI 'show' keeps the Android back/home buttons on screen: with 'hide', Chrome hides them
  // again 0.2 s after a swipe brings them up, so they could never be pressed.
  enterFullscreen(loud = false) {
    const el = document.documentElement;
    if (!this.fsAllowed() || document.fullscreenElement || !el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: 'show' })
      .then(() => this.applyHold())
      .catch(() => { if (loud) this.toast('Fullscreen is not available here'); });
  }
  // (1.85) The game plays upright and sideways: 'any' follows the phone, 'up' and 'side' keep it that way (Settings, Hold the phone).
  // Whoever played before 1.85 was always turned sideways, so for them it starts there. Only Android lets a page do this.
  canHold() { return this.g.touchMode && !!screen.orientation?.lock; }
  applyHold() {
    const st = this.g.settings, o = screen.orientation;
    if (!this.canHold()) return;
    if (!st.hold) { st.hold = (Meta.data.runs || 0) > 2 ? 'side' : 'any'; this.g.saveSettings(); }
    try { if (st.hold === 'any') o.unlock(); else o.lock(st.hold === 'up' ? 'portrait' : 'landscape').catch(() => {}); } catch { /* not in fullscreen */ }
  }

  // ------------------------------------------------------------ title & select
  // The first screen: the poster's painting, the logo, your team (or the three starters, for someone
  // new), a welcome and one big Play button. Everything else is a small pill along the bottom.
  showTitle() {
    this.hideScreens();
    const b = this.g.best, fresh = Box.isEmpty && !Box.eggs.length;
    let team = fresh ? ['emberpup', 'leafkit', 'puddlit'] : Box.team().map((m) => m.species);
    if (!fresh && !team.length) team = Box.mons.slice(0, 3).map((m) => m.species);
    const pics = team.map((sp) => artURL('creature', sp)).filter(Boolean);
    const n = Box.mons.length;
    const stats = fresh ? '' : [`${n} survivalmon${n === 1 ? '' : 's'}`, b.time > 0 ? `best run ${formatTime(b.time)}` : '', b.wins ? `${b.wins} win${b.wins > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
    const hello = fresh ? 'Welcome, ranger! Your adventure starts here.' : Meta.named ? `Welcome back, ${esc(Meta.playerName)}!` : 'Welcome back!';
    const news = unseenUpdates(Meta.data.seenVersion).length > 0 || Meta.giftWaiting(); // (updates not read yet, or a gift to claim)
    this.el.title.innerHTML = `
      <div class="title-ver">v${esc(gameVersion())}</div>
      <div class="title-main">
        <div class="logo">SURVIVALMON</div>
        <div class="title-sub">A creature-catching survival adventure</div>
        ${pics.length ? `<div class="title-team">${pics.map((src, i) => `<img class="px" src="${src}" alt="" style="--d:${(i * 0.22).toFixed(2)}s">`).join('')}</div>` : ''}
        <div class="title-hello">${hello}</div>
        ${stats ? `<div class="title-stats">${stats}</div>` : ''}
        <button class="btn title-play" data-act="play">${fresh ? 'Start your adventure' : '▶ Play'} <span class="key">Enter</span></button>
      </div>
      <div class="title-bar">
        <button class="t-pill" data-act="lang-pick" aria-label="Language">🌐 <span data-raw>${LANGS.find((l) => l.id === Lang.id).name}</span></button>
        <button class="t-pill" data-act="help">📖 Guide</button>
        <button class="t-pill news-pill ${news ? 'glow' : ''}" data-act="news">✨ What's new</button>
        <a class="t-pill" href="${COMMUNITY_URL}" target="_blank" rel="noopener" data-act="community">💬 Community</a>
        <button class="t-pill" data-act="profiles">👤 ${esc(Profiles.active.name)}</button>
        ${Cloud.visible ? `<button class="t-pill ${Cloud.conflict ? 'glow' : ''}" data-act="cloud">${this.cloudLabel()}</button>` : ''}
        <button class="t-pill" data-act="controls">📱 ${this.controlsLabel()}</button>
        ${this.fsAllowed() && !standalone() ? '<button class="t-pill" data-act="fullscreen">⛶ Fullscreen</button>' : ''}
        ${window.__install && !standalone() ? '<button class="t-pill go" data-act="install">📲 Install app</button>' : ''}
        ${this.iosCanAdd() ? '<button class="t-pill go" data-act="iosfs">📲 Full screen</button>' : ''}
      </div>`;
    this.el.title.classList.remove('hidden');
    this.screen = 'title';
  }

  showSelect() {
    this.hideScreens();
    this.screen = 'select';
    this.selIdx = this.selIdx ?? 0;
    this.el.select.innerHTML = `${xBtn('data-act="back"', { label: 'Back', screen: true })}
      <h2>Choose your hero</h2>
      <div class="hero-grid">
        ${HEROES.map((h, i) => `
          <div class="hero-card panel clickable" data-hero="${h.id}" data-idx="${i}">
            <canvas class="px" width="64" height="64"></canvas>
            <div class="name">${esc(Meta.heroName(h.id))}</div><div class="role">${h.title}</div>
            <div class="desc">${esc(h.desc)}</div>
            <div class="weapon"><img class="px" width="24" height="24" src="${icon(WEAPONS[h.weapon].icon, 2)}">${wName({ id: h.weapon, level: 1, path: [] }) || WEAPONS[h.weapon].name}</div>
            <ul>${h.perks.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
            <span class="key">${i + 1}</span>
          </div>`).join('')}
      </div>
      <div class="team-strip panel">
        <span>Your team</span>
        ${Box.team().map((m) => `<img class="px" title="${esc(monName(m))} Lv ${m.level}" src="${artURL('creature', m.species)}"><b>Lv ${m.level}</b>`).join('') || '<em>No critters yet</em>'}
        <button class="btn small secondary" data-act="box">Edit team</button>
        <button class="btn small secondary" data-act="back">Back</button>
      </div>`;
    this.el.select.classList.remove('hidden');
    this.heroCanvases = [...this.el.select.querySelectorAll('canvas')];
  }

  drawSelect() {
    const t = this.g.realTime;
    const dirs = ['south', 'east', 'north', 'west'];
    this.heroCanvases.forEach((cv, i) => {
      const ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#6dbd48'; ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#5fae3e'; for (let k = 0; k < 14; k++) ctx.fillRect((k * 23 + i * 7) % 62, (k * 13 + 5) % 62, 2, 2);
      ctx.fillStyle = 'rgba(26,42,16,.3)'; ctx.beginPath(); ctx.ellipse(32, 56, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
      const art = HERO_ART[HEROES[i].id];
      if (art) {
        const img = art.dirs[dirs[Math.floor(t / 1.6) % 4]] || art.dirs.south;
        const bob = Math.abs(Math.sin(t * 6)) * 2;
        ctx.drawImage(img, Math.round(32 - art.ax), Math.round(57 - art.ay - bob));
      } else {
        const spr = HERO[HEROES[i].id];
        ctx.drawImage(spr.dirs.down[Math.floor(t * 8) % 4], 23, 32, 18, 24);
      }
    });
    this.el.select.querySelectorAll('.hero-card').forEach((c, i) => c.classList.toggle('sel', i === this.selIdx));
  }

  // iPhone Safari can't put a web page full screen (only videos); added to the Home Screen, the game
  // opens without Safari's bars, like an app (manifest.webmanifest: display fullscreen)
  iosCanAdd() { return isIOS() && !standalone(); }
  showIosFullscreen() {
    const share = '<svg class="ios-share" viewBox="0 0 20 24" aria-hidden="true"><path d="M10 2v13M5.5 6.5 10 2l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 10H3.5v12h13V10H14" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
    this.openModal(`
      <div class="modal-box panel ios-fs">${xBtn('data-act="close"')}
        <h2>Play full screen on iPhone</h2>
        <p>Safari can't hide its bars for a game, but on your Home Screen Survivalmon opens full screen, like an app.</p>
        <ol>
          <li>Tap <b>Share</b> ${share} in Safari's bar. On newer iPhones it's in the <b>⋯</b> menu next to the address.</li>
          <li>Tap <b>Add to Home Screen</b> (scroll down if you don't see it), then <b>Add</b>.</li>
          <li>Open <b>Survivalmon</b> from its new icon.</li>
        </ol>
        <p class="ios-note">The Home Screen game keeps its own save, apart from Safari's.</p>
        <button class="btn" data-act="close">Got it</button>
      </div>`);
    this.modalKind = 'iosfs';
  }

  // (1.37) A run left before its end is waiting (systems/runsave.js): continue it, or start over. Starting over ends it
  // as End run does: everything it earned comes home and its run summary shows (Run again starts the new run).
  // heroId: a new run was just asked for (at a gate); null: the game was just opened (or the town's ▶ button)
  showRunWaiting(heroId = null, sure = false) {
    const s = RunSave.peek();
    if (!s) return;
    const g = this.g, m = s.sum || {}, fmt = (n) => Math.floor(n || 0).toLocaleString('en-US');
    this.runAsk = heroId;
    const line = [m.where, formatTime(m.time || 0), `hero Lv ${m.level || 1}`, `${fmt(m.kills)} KO`, `${fmt(m.coins)} coins`].filter(Boolean).join(' · ');
    this.openModal(sure ? `
      <div class="modal-box panel rw-box">${xBtn('data-act="rw-back"')}
        <h2>End that run?</h2>
        <p>The run you left (${esc(line)}) ends now, as with End run. Everything it earned so far is yours, but you can't continue it.</p>
        <div class="rw-acts"><button class="btn rw-lose" data-act="rw-new-yes">End it</button><button class="btn secondary" data-act="rw-back">Back</button></div>
      </div>` : `
      <div class="modal-box panel rw-box">${xBtn('data-act="close"')}
        <h2>You have a run going</h2>
        <p class="rw-line">${esc(line)}</p>
        <p>Continue it where you left off, or start over: that run ends and everything it earned is yours.</p>
        <div class="rw-acts"><button class="btn go-btn" data-act="rw-go">▶ Continue the run</button><button class="btn secondary" data-act="rw-new">Start over</button></div>
      </div>`);
    this.modalKind = 'runwait';
    if (g.mode === 'town') g.modal = 'runwait';
  }
  runWaitAct(act) {
    const g = this.g, s = RunSave.peek();
    if (act === 'rw-back') { this.showRunWaiting(this.runAsk); return; }
    if (act === 'rw-new') { this.showRunWaiting(this.runAsk, true); return; }
    const hero = this.runAsk;
    this.closeModal(); g.modal = null;
    if (act === 'rw-go' && s) { Box.save(); if (g.touchMode) this.enterFullscreen(); g.startRun(s.hero, { resume: s }); return; }
    if (act === 'rw-new-yes') {
      // the waiting run is put back without a sound and ended at once, as End run would: its coins, Spirit, shards,
      // materials, team EXP and Ranger EXP come home, and its run summary shows (Run again starts a new run)
      Analytics.track('run_drop', { seconds: Math.round(s?.time || 0) });
      if (!s) { RunSave.clear(); this.updateRunChip?.(); return; }
      try { Box.save(); g.startRun(s.hero, { resume: s, silent: true }); g.endRun('quit'); }
      catch (e) { console.error(e); RunSave.clear(); if (hero) g.startRun(hero, { fresh: true }); else this.updateRunChip?.(); }
    }
  }

  showHelp() {
    const controls = this.g.touchMode
      ? `${document.body.classList.contains('upright') ? '<b>One thumb</b> — drag anywhere to move, tap twice fast to dash' : '<b>Left thumb</b> — drag anywhere on the left side to move, tap twice fast to dash'}<br>
          <b>!</b> button — enter houses, search chests, crates, shelves (or tap the speech bubble) &nbsp;·&nbsp; walk out the door to leave<br>
          <b>DASH</b> — quick dodge &nbsp;·&nbsp; <b>II</b> — pause, team & stats<br><br>`
      : `<span class="key">W</span><span class="key">A</span><span class="key">S</span><span class="key">D</span> / arrows — move &nbsp;·&nbsp; <span class="key">Space</span> — dash<br>
          <span class="key">E</span> — enter houses, search chests, crates, shelves &nbsp;·&nbsp; walk out the door to leave<br>
          <span class="key">Esc</span> — pause, team & stats &nbsp;·&nbsp; <span class="key">M</span> — mute<br>
          <b>Mouse</b> — hold the left button to walk to the cursor &nbsp;·&nbsp; right-click to dash &nbsp;·&nbsp; click a door or a person near you<br><br>`;
    this.openModal(`
      <div class="modal-box panel">${xBtn('data-act="close"')}
        <h2>How to play</h2>
        <div class="help">
          ${controls}
          • Your hero's weapons fire on their own, and your <b>survivalmons</b> fight beside you with their own skills.<br>
          • Kill monsters, grab the blue gems and level up: pick a boost for your hero or for your survivalmons.<br>
          • <b>Inside a house the clock stops</b>: search it for coins, berries, materials, eggs, evolution stones and gear.<br>
          • Stand at a tree, rock or clay spot to gather materials for upgrading buildings.<br>
          • A rare <b>wild survivalmon</b> may appear: defeat it within 25 seconds to catch it.<br>
          • If you fall, you are back in town with everything you found: upgrade, heal, breed and go again.<br>
          • <b>Treasure chests</b> open after the run. You keep them all, however it ends.<br>
          • Bosses arrive around 2:00, 4:00 and 6:00, and the Night Lord at 7:30. <b>Defeat the Night Lord</b> to win: the night doesn't end until it falls.
          <div class="help-note">The Hall of Fame in town ranks every player by game name and best results. You can hide yourself there.</div>
          <div class="help-note">The game shares anonymous play stats (no names, no saves) so it can get better. Turn them off in the town menu: 📊 Share play stats.</div>
        </div>
        <button class="btn" data-act="close">Got it</button>
      </div>`);
    this.modalKind = 'help';
  }

  // ------------------------------------------------------------ HUD
  showHUD() {
    this.hideScreens();
    this.screen = 'hud';
    const P = this.g.player;
    // The run HUD keeps the screen clear: a thin EXP line and one strip of small text along the top
    // (level and items left, the clock middle, coins / Spirit / KO right), a small radar with the zone
    // you're in under it, HP under the hero and each survivalmon (drawn in the world), and news in a
    // short feed instead of popups. Materials and the team's details are on the pause screen.
    document.body.classList.remove('mapbig'); // a new HUD starts with the small map
    this.el.hud.innerHTML = `
      <div class="xpbar"><div class="fill"></div></div><div class="teambar hidden"><div class="fill"></div></div>
      <div class="hud-strip">
        <div class="hs-left"><span class="hs-lv">Lv 1</span><span class="hs-boosts"></span>${this.luckChip('luck-chip hs-luck')}<span class="hs-items"></span></div>
        <div class="hs-mid"><span class="timer"><span class="t">00:00</span><small></small></span><span class="phase"></span><span class="paused-chip hidden">⏸ paused</span></div>
        <div class="hs-right"><span class="cnt ch-chip hidden" title="Treasure chests: opened after the run"></span><span class="cnt"><img class="px" src="${icon('coin', 2)}" alt="Coins"><b class="coins">0</b></span><span class="cnt hs-spirit"><img class="px" src="${icon('spirit', 2)}" alt="Spirit Drops"><b class="spirit">0</b></span><span class="cnt">KO <b class="kills">0</b></span></div>
      </div>
      <div class="bossbar hidden"><div class="name"></div><div class="bar"><div></div></div></div>
      <div class="minimap" title="Tap to make the map bigger"><canvas class="px" width="112" height="112"></canvas><div class="zone-chip"><div class="zt"></div><div class="zn"></div></div></div>
      <div class="feed"></div>
      <button class="bag-btn" aria-label="Bag (B)"><img class="px" src="${icon('bag', 2)}" alt=""><b class="bag-n"></b></button>
      <div class="catch-card hidden"></div>
      <div class="hud-bottom">
        <div class="dash"><div class="pip"><div></div></div><span>SPACE</span></div>
      </div>
      <div class="combos-chip"></div>`;
    this.el.hud.classList.remove('hidden');
    const q = (s) => this.el.hud.querySelector(s);
    this.h = {
      xp: q('.xpbar .fill'), lv: q('.hs-lv'), xpbar: q('.xpbar'), team: q('.teambar .fill'), teambar: q('.teambar'), items: q('.hs-items'),
      coins: q('.coins'), spirit: q('.spirit'), kills: q('.kills'),
      time: q('.timer .t'), phase: q('.phase'), paused: q('.paused-chip'), boss: q('.bossbar'), bossName: q('.bossbar .name'), bossFill: q('.bossbar .bar div'),
      mini: q('.minimap canvas'), minimap: q('.minimap'), zone: q('.zone-chip'), zoneName: q('.zone-chip .zn'), zoneLeft: q('.zone-chip .zt'), feed: q('.feed'), catchCard: q('.catch-card'),
      boosts: q('.hs-boosts'), chest: q('.ch-chip'), bag: q('.bag-btn'), bagN: q('.bag-n'),
      spells: [...this.el.hud.querySelectorAll('.spell')], dash: q('.dash .pip div'), combos: q('.combos-chip'),
    };
    // tap the radar for a bigger map
    this.h.minimap.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); document.body.classList.toggle('mapbig', this.h.minimap.classList.toggle('big')); if (this.g.world) this.drawMinimap(); });
    this.el.hud.querySelector('.hs-luck').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.luckInfo(); }); // (1.65)
    this.h.bag.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (this.g.modal === 'bag') this.closeBag(); else if (!this.g.modal) this.openBag(); });
    this.zoneShown = null;
    this.invSig = '';
    this.last = {};
    this.h.spells.forEach((el, i) => el.addEventListener('pointerdown', (e) => { e.preventDefault(); Input.press(`Digit${i + 1}`); }));
    this.touch.setVisible(this.g.touchMode);
  }

  set(key, el, prop, val) {
    if (this.last[key] === val) return;
    this.last[key] = val;
    if (prop === 'text') el.textContent = val; else if (prop === 'html') el.innerHTML = val; else if (prop === 'class') el.className = val; else el.style[prop] = val;
  }

  updateHUD() {
    const g = this.g, P = g.player, S = P.stats, H = this.h;
    if (!H) return;
    this.set('xp', H.xp, 'width', `${Math.min(100, (P.xp / P.xpNext) * 100).toFixed(1)}%`);
    // the gold line is your hero's EXP (gems); the thin teal line under it is the team's berry bar
    this.set('lv', H.lv, 'text', P.level >= HERO_MAX_LV ? `Lv ${P.level} MAX` : `Lv ${P.level}`);
    this.set('xpk', H.xpbar, 'class', 'xpbar next-hero');
    const teamOn = P.pets.length > 0;
    this.set('teamOn', H.teambar, 'class', teamOn ? 'teambar' : 'teambar hidden');
    if (teamOn) this.set('team', H.team, 'width', `${Math.min(100, ((P.berries || 0) / (P.teamNext || 5)) * 100).toFixed(1)}%`);
    this.set('coins', H.coins, 'text', String(Math.floor(P.coins)));
    this.set('spirit', H.spirit, 'text', String(Math.floor(P.spirit || 0)));
    this.set('kills', H.kills, 'text', String(P.kills));
    this.updateChestChip(); // (1.72) this run's treasure chests (chest_ui.js)
    // items from the bag still working: their icon and seconds left; the bag button shows how many you carry
    const boosts = Object.values(g.boosts || {}).filter((b) => b.end > g.time);
    this.set('boosts', H.boosts, 'html', boosts.map((b) => `<span class="hs-boost"><img class="px" src="${icon(b.icon, 2)}" alt="">${Math.ceil(b.end - g.time)}</span>`).join(''));
    const bagN = Meta.bagSize();
    this.set('bagN', H.bagN, 'text', bagN ? String(bagN) : '');
    // the zone you're in, under the radar; it glows for a moment when you cross into a new one
    const zid = g.zoneNow, Z = ZONES[zid];
    if (Z && this.zoneShown !== zid) {
      const first = this.zoneShown == null;
      this.zoneShown = zid;
      H.zoneName.textContent = Z.name; H.zone.style.setProperty('--zc', Z.color);
      if (!first) { H.zone.classList.remove('pulse'); void H.zone.offsetWidth; H.zone.classList.add('pulse'); }
    }
    // (1.84) the rare land: how long it stays
    const left = zid === 'vale' && g.world.valeT > 0 && !g.world.valeOver ? Math.ceil(g.world.valeT) : 0;
    this.set('zoneLeft', H.zoneLeft, 'text', left ? `⏳ ${formatTime(left)}` : '');
    H.zoneLeft.classList.toggle('low', left > 0 && left <= 15);
    const I = g.infini;
    H.time.parentElement.classList.toggle('inf', !!I);
    // the story's road has no clock: how far it still is to Hearthvale instead. (1.65) The clock counts up
    // from 0:00 and keeps going until the Night Lord falls; the label names him once he is out, and an Infiniwild Depth
    this.set('time', H.time, 'text', g.road?.fight && g.storyRun ? formatTime(Math.ceil(g.fightLeft())) : g.storyRun ? `${g.roadLeft()} m` : formatTime(g.time));
    this.set('timeLbl', H.time.parentElement.querySelector('small'), 'text', g.road?.fight && g.storyRun ? (!g.fightLeft() && g.road.wild && !g.road.wild.dead ? 'free it!' : 'hold out') : g.storyRun ? 'to Hearthvale' : g.moonEnd ? `Second Moon ${formatTime(Math.max(0, g.moonEnd - g.time))}` : g.finalStand ? 'defeat the Night Lord' : I ? `Depth ${I.depth}` : '');
    H.time.parentElement.classList.toggle('final', !!g.finalStand && !g.moonEnd);
    const m = g.dayMinute;
    const blight = Math.round(((g.dark?.dmg ?? 1) - 1) * 10) * 10; // how much harder monsters hit, to the nearest 10%
    this.set('phase', H.phase, 'text', `${m < 11 ? '☀' : m < 16 ? '🌅' : '☾'} ${blight === 0 ? '' : `${blight > 0 ? '+' : '−'}${Math.abs(blight)}%`}`.trim());
    H.phase.title = `${m < 6 ? 'Morning' : m < 11 ? 'Afternoon' : m < 16 ? 'Sunset' : m < 21 ? 'Dusk' : 'Night'}: monsters hit ${blight >= 0 ? `${blight}% harder` : `${-blight}% softer`}`;
    H.phase.classList.toggle('dark', blight >= 20);

    const sig = `${P.main ? `${P.main.id}${P.main.level}${P.main.path.join('')}` : ''}|${P.weapons.map((i) => `${i.id}${i.level}`).join(',')}|${P.pets.map((p) => p.species + p.mon.level).join(',')}|${g.mw ? g.mw.owned.map((o) => o.id + o.lv).join(',') : ''}`;
    if (sig !== this.invSig) { this.invSig = sig; this.rebuildInventory(); }

    this.set('dash', H.dash, 'width', `${(100 * (1 - P.dashCd / (2 * S.cooldown))).toFixed(0)}%`);

    if (g.boss && !g.boss.dead) {
      H.boss.classList.remove('hidden');
      this.set('bossn', H.bossName, 'text', g.boss.def.name);
      this.set('bossf', H.bossFill, 'width', `${Math.max(0, (g.boss.hp / g.boss.maxHp) * 100).toFixed(1)}%`);
    } else H.boss.classList.add('hidden');

    if (this.frame % 6 === 0) this.drawMinimap();
  }

  rebuildInventory() {
    const g = this.g, P = g.player, H = this.h;
    // weapons, then artifacts: small icons with their level, in the strip
    const pip = (id, lvl, max, title) => `<span class="hs-item" title="${esc(title)} Lv ${lvl}"><img class="px" src="${icon(id, 2)}" alt=""><b>${lvl >= max ? 'M' : lvl}</b></span>`;
    const main = P.main ? `<span class="hs-item hs-main" title="${esc(wName(P.main))} Lv ${P.main.level}"><img class="px" src="${icon(wIcon(P.main), 2)}" alt=""><b>${P.main.level >= MAX_WLV ? 'M' : P.main.level}</b></span>` : '';
    // (1.34) the mon weapons the team taught: the mon's face, the weapon's color, its level
    const mw = (g.mw?.owned || []).map((o) => `<span class="hs-item hs-mw" style="--c:${MW[o.id].c}" title="${esc(MW[o.id].n)} Lv ${o.lv}"><img class="px" src="${mwIconURL(o.id)}" alt=""><b>${o.lv >= 10 ? 'M' : o.lv}</b></span>`).join('');
    H.items.innerHTML = main + mw + P.weapons.map((w) => pip(WEAPONS[w.id].icon, w.level, WEAPONS[w.id].max, WEAPONS[w.id].name)).join('');
    H.spells.forEach((el) => el.classList.add('hidden')); // spells are gone from runs
    H.combos.innerHTML = '';
  }

  // Radar of the land around you (one pixel per tile): zones, water, houses, gathering spots,
  // chests, bosses and wild survivalmons. The ground is repainted every few tiles you move.
  // (1.42) Each mine is a dot of its material's colour; on the big map (tap it) the canvas has 3 pixels a
  // tile and each mine is a little badge with its material's picture, so you can run to the one you need.
  drawMinimap() {
    const g = this.g, W = g.world, cv0 = this.h.mini, big = this.h.minimap.classList.contains('big'), S = big ? 3 : 1;
    if (cv0.width !== 112 * S) cv0.width = cv0.height = 112 * S;
    const ctx = cv0.getContext('2d');
    ctx.setTransform(S, 0, 0, S, 0, 0);
    const P = g.mode === 'house' ? { x: g.house.doorX, y: g.house.doorY } : g.player;
    const R = 56, ptx = Math.floor(P.x / 16), pty = Math.floor(P.y / 16);
    if (!this.radar || this.radarWorld !== W || this.radarV !== W.mapV || Math.abs(ptx - this.radarX) >= 3 || Math.abs(pty - this.radarY) >= 3) {
      const cv = this.radar || (this.radar = Object.assign(document.createElement('canvas'), { width: R * 2, height: R * 2 }));
      const rc = cv.getContext('2d'), img = rc.createImageData(R * 2, R * 2), d = img.data;
      const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
      const zc = {}; for (const [k, z] of Object.entries(ZONES)) zc[k] = hex(z.color);
      const fixed = { [T.DIRT]: hex('#e3c48c'), [T.FARM]: hex('#8a5a36'), [T.WATER]: hex('#3d8fd0'), [T.STONE]: hex('#cfc8b8'),
        [T.SAND]: hex('#f0dca0'), [T.ASH]: hex('#4a4446'), [T.GRAVEL]: hex('#9c988e'), [T.FROST]: hex('#e2f0f8'), [T.BLOSSOM]: hex('#f4b4d4'), [T.HOLLOW]: hex('#7e6cb4'), [T.CLOUD]: hex('#ff2ee6') };
      const skinCol = { [`${T.WATER}:1`]: hex('#f06a1e'), [`${T.WATER}:2`]: hex('#a8dcf0'), [`${T.DARK}:1`]: hex('#8a3a1c'), [`${T.DARK}:2`]: hex('#7a9aae'),
        [`${T.SAND}:3`]: hex('#2f7468'), [`${T.DARK}:3`]: hex('#22483a'), [`${T.GRAVEL}:4`]: hex('#cfc3a8'), [`${T.DARK}:4`]: hex('#5c5e60'),
        [`${T.DARK}:6`]: hex('#2e6a24'), [`${T.DARK}:7`]: hex('#4a2c40'), [`${T.DARK}:8`]: hex('#1e2c5a'),
        [`${T.WATER}:9`]: hex('#3ad8cc'), [`${T.SAND}:9`]: hex('#f2d48e'), [`${T.DARK}:9`]: hex('#b8903e'),
        [`${T.DARK}:10`]: hex('#a020ff'), [`${T.WATER}:10`]: hex('#ffffff') }; // (1.65) the rare land: hot pink, violet and white, far from every other land's colours
      for (let y = 0; y < R * 2; y++) for (let x = 0; x < R * 2; x++) {
        const tx = ptx - R + x, ty = pty - R + y, t = W.tileAt(tx, ty);
        const sk = W.skinAt ? W.skinAt(tx, ty) : 0; // (1.64) lava, ice and each land's own forest floor
        let c = (sk && skinCol[`${t}:${sk}`]) || fixed[t];
        if (!c) { const z = zc[W.zoneAt(tx, ty)]; c = t === T.DARK ? [z[0] * 0.62, z[1] * 0.62, z[2] * 0.62] : z; }
        const i = (y * R * 2 + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
      }
      rc.putImageData(img, 0, 0);
      this.radarX = ptx; this.radarY = pty; this.radarWorld = W; this.radarV = W.mapV;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#245f2b'; ctx.fillRect(0, 0, R * 2, R * 2);
    ctx.drawImage(this.radar, this.radarX - ptx, this.radarY - pty);
    const at = (px, py) => [Math.floor(px / 16) - ptx + R, Math.floor(py / 16) - pty + R];
    if (!big) for (const o of W.nodes) { const [x, y] = at(o.x, o.y); ctx.fillStyle = '#2b1d24'; ctx.fillRect(x - 2, y - 2, 5, 5); ctx.fillStyle = MATERIALS[o.node.kind].col; ctx.fillRect(x - 1, y - 1, 3, 3); }
    if (big) { // the mines' badges, about 12 px across on screen however big the map is drawn
      const r = Math.max(9, Math.round(6 * cv0.width / (cv0.clientWidth || 200)));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (const o of W.nodes) {
        const [tx, ty] = at(o.x, o.y), x = tx * S + 1, y = ty * S + 1;
        if (x < -r || y < -r || x > cv0.width + r || y > cv0.height + r) continue;
        const M = MATERIALS[o.node.kind], art = ICON_ART[M.icon]?.full;
        ctx.fillStyle = '#2b1d24'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = M.col; ctx.lineWidth = Math.max(1.5, r / 6); ctx.beginPath(); ctx.arc(x, y, r - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke();
        if (art) { const n = Math.round(r * 1.5); ctx.drawImage(art, Math.round(x - n / 2), Math.round(y - n / 2), n, n); }
      }
      ctx.setTransform(S, 0, 0, S, 0, 0);
    }
    for (const hs of W.houses) {
      const [x, y] = at(hs.px + hs.B.tw * 8, hs.py + 32);
      ctx.fillStyle = '#2b1d24'; ctx.fillRect(x - 2, y - 2, 5, 5);
      ctx.fillStyle = hs.looted ? '#8a8a8a' : hs.visited ? '#f4f1e4' : '#ffd84a';
      ctx.fillRect(x - 1, y - 1, 3, 3);
    }
    for (const k of g.pickups) {
      if (k.kind === 'tchest' || k.kind === 'egg') { const [x, y] = at(k.x, k.y); ctx.fillStyle = '#ffb030'; ctx.fillRect(x, y, 2, 2); }
      if (k.kind === 'buried') { // (1.72) the Torn Map: an X where the chest is buried, on the radar's edge while it's far
        const [bx, by] = at(k.x, k.y), x = Math.round(Math.max(4, Math.min(107, bx))), y = Math.round(Math.max(4, Math.min(107, by)));
        for (const [c, w] of [['#2b1d24', 4], ['#ff5a4a', 2]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y + 3); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x - 3, y + 3); ctx.stroke(); }
      }
    }
    for (const e of g.enemies) {
      if (!(e.boss || e.elite || e.wild) || e.dead) continue;
      const [x, y] = at(e.x, e.y), s = e.boss ? 4 : 3;
      ctx.fillStyle = e.wild ? '#5ae8ff' : e.boss ? '#ff3a3a' : '#ff9a3a';
      ctx.fillRect(x - 1, y - 1, s, s);
    }
    ctx.fillStyle = '#2b1d24'; ctx.fillRect(R - 2, R - 2, 5, 5);
    ctx.fillStyle = Math.floor(g.realTime * 4) % 2 ? '#ffffff' : '#5ae8ff';
    ctx.fillRect(R - 1, R - 1, 3, 3);
  }

  setPaused(on) { this.h?.paused.classList.toggle('hidden', !on); }
  bossBar(e) { if (!e && this.h) this.h.boss.classList.add('hidden'); }

  // ------------------------------------------------------------ prompt, banners, toasts
  prompt(label, wx, wy) {
    const el = this.el.prompt;
    if (!label || this.g.modal || this.guide) {
      if (this.promptLabel !== null) this.touch?.setAction(null);
      el.classList.add('hidden'); this.promptLabel = null; this.promptAt = null; return;
    }
    if (this.promptLabel !== label) {
      el.querySelector('.txt').innerHTML = this.g.touchMode ? esc(label) : `<span class="key">E</span> ${esc(label)}`;
      this.promptLabel = label;
      this.touch?.setAction(label === 'Leave' ? null : label);
      if (this.g.pad?.active) this.g.pad.labels(); // (1.67) a controller player sees A from the first moment
    }
    if (label === 'Leave') el.querySelector('.txt').textContent = '↓ Leave';
    const p = this.g.worldToUi(wx, wy); this.promptAt = { x: wx, y: wy };
    el.style.left = `${p.x}px`; el.style.top = `${p.y}px`;
    el.classList.remove('hidden');
  }
  banner(text, color = '#ffffff', big = false, sub = '') {
    const b = document.createElement('div');
    b.className = `banner${big ? ' big' : ''}`;
    b.style.color = color;
    b.innerHTML = `${esc(text)}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}`;
    // one big moment at a time: a new banner replaces the last
    while (this.el.banners.firstChild) this.el.banners.firstChild.remove();
    this.el.banners.appendChild(b);
    setTimeout(() => b.remove(), 3000);
  }
  // In a run, news goes to a short feed at the top-left instead of popups: a few small lines that fade.
  // The same line again within a few seconds just counts up (×2) instead of adding another.
  feed(text, color = '#eef6f0') {
    const box = this.h?.feed;
    if (!box || (this.screen !== 'hud' && this.screen !== 'td')) { this.toast(text); return; }
    const now = performance.now();
    const same = [...box.children].find((el) => el.dataset.text === text);
    if (same) {
      same.dataset.n = String((+same.dataset.n || 1) + 1);
      const n = same.querySelector('i') || same.appendChild(document.createElement('i'));
      n.textContent = `×${same.dataset.n}`;
      same.dataset.fade = String(now + 3600);
      same.classList.remove('out');
      return;
    }
    const el = document.createElement('div');
    // (data-fade, not data-until: the building countdowns rewrite every [data-until] to 'done!')
    el.className = 'feed-line'; el.dataset.text = text; el.dataset.fade = String(now + 3600);
    el.style.color = color;
    el.innerHTML = `${esc(text)}<i></i>`;
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
  }
  tickFeed() {
    const box = this.h?.feed;
    if (!box) return;
    const now = performance.now();
    for (const el of [...box.children]) {
      const left = +el.dataset.fade - now;
      if (left < 0) el.remove(); else el.classList.toggle('out', left < 600);
    }
    const cc = this.h.catchCard;
    if (cc && !cc.classList.contains('hidden') && now > this.catchUntil) cc.classList.add('hidden');
  }
  // A new catch: its picture, level and every skill's grade, for a few seconds at the right edge
  catchCard(mon, { joined = false, freed = false, label = null } = {}) {
    const cc = this.h?.catchCard;
    if (!cc) return;
    const sp = SPECIES[mon.species];
    const skills = mon.skills.map((k) => `<span class="cc-sk"><b class="tier t${k.t}">${TIERS[k.t]}</b>${esc(k.k === 'u' ? SPECIES[k.sp].unique.name : PASSIVES[k.id].name)}</span>`).join('');
    cc.innerHTML = `<img class="px" src="${artURL('creature', mon.species)}" alt="">
      <div class="cc-main"><div class="cc-top"><b>${sp.legend ? '<i class="cc-leg">Legendary</i> ' : ''}${label || (freed ? 'Freed' : 'Caught')}: ${esc(sp.name)}</b><span>Lv ${mon.level}</span></div>
        <div class="cc-skills">${skills}</div>
        <div class="cc-where">${joined ? 'Joined your team' : 'Waits at your Ranch'}</div></div>`;
    cc.classList.toggle('leg', !!sp.legend);
    cc.classList.remove('hidden', 'pop'); void cc.offsetWidth; cc.classList.add('pop');
    this.catchUntil = performance.now() + (sp.legend ? 9000 : 4500);
  }
  toast(text) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = text;
    this.el.toasts.appendChild(t);
    while (this.el.toasts.children.length > 3) this.el.toasts.firstChild.remove();
    setTimeout(() => t.remove(), 2700);
  }

  // ------------------------------------------------------------ modals
  openModal(html) {
    this.el.modal.innerHTML = html;
    this.el.modal.classList.remove('hidden', 'talk-modal', 'sheet-modal', 'drawer', 'card-modal', 'u5m', 'luck-modal'); // (a sheet adds its drawer look after this)
  }
  closeModal() {
    this.el.modal.classList.add('hidden');
    this.el.modal.classList.remove('talk-modal', 'sheet-modal', 'drawer', 'card-modal', 'u5m', 'luck-modal');
    this.el.modal.innerHTML = '';
    this.modalKind = null;
    Input.endFrame();
  }

  showLevelUp(cards, onPick, kind = 'hero', level = 0) {
    this.modalKind = 'levelup';
    this.levelCards = cards; this.onPick = onPick;
    this.levelKind = kind; this.levelNum = level;
    this.renderLevelUp();
  }
  renderLevelUp() {
    const g = this.g, P = g.player;
    const rrPool = this.rerollPool(), rrLeft = this.rerollsLeft(rrPool);
    // Every card: a band on top saying who it's for (the hero, the team, a survivalmon, the weapon), the
    // card's color for its rarity (gold for a weapon), a faint pattern of every hero / mon / weapon, its
    // name and icon, and the change as "140% ──+8%──▶ 148%". No rarity label: the color says it.
    const face = (src) => (src ? `<img class="px" src="${src}" alt="">` : '');
    const heroFace = artURL('hero', P.hero.id), monFace = P.pets[0] ? artURL('creature', P.pets[0].species) : '';
    const card = (i, { who, cls = '', style = '', title, img, badge = '', lv = '', mid = '', num = '' }) => {
      const pat = cardPattern(who) ? '<div class="xc-pat"></div>' : '';
      return `<div class="card up-card k-${who} ${cls} clickable" data-pick="${i}" ${style ? `style="${style}"` : ''}>${pat}${mid.band || ''}
        <div class="title">${esc(title)}</div>${img ? badge ? `<span class="xc-icw"><img class="px xc-ic" src="${img}" alt="">${badge}</span>` : `<img class="px xc-ic" src="${img}" alt="">` : ''}${lv ? `<span class="xc-lv">${esc(lv)}</span>` : ''}
        ${mid.html || ''}${num ? `<div class="xc-num">${num}</div>` : ''}<span class="key kb">${i + 1}</span></div>`;
    };
    const band = (inner, bg = '') => ({ band: `<div class="xc-band"${bg ? ` style="background:${bg}"` : ''}>${inner}</div>` });
    const text = (t) => (t ? `<div class="xc-txt">${esc(t)}</div>` : '');
    const cards = this.levelCards.map((c, i) => {
      if (c.kind === 'wcard') {
        const w = c.w, ev = c.next.evolve, rows = ev ? [] : cardRows(g, c);
        return card(i, { who: 'wpn', cls: ev ? 'evo' : 'wpn', title: wName(w), img: icon(wIcon(w), 4), lv: `Lv ${w.level} → ${c.next.to}`,
          mid: { ...band(`${face(icon(wIcon(w), 2))}${ev ? 'Evolve' : 'Weapon'}`), html: ev ? text(ev === 3 ? 'Evolve the weapon: choose its element' : 'Evolve the weapon') : rows.length ? '' : text(c.next.text) },
          num: changeHTML(rows) });
      }
      if (c.kind === 'mw') { // (1.34) a mon weapon: new, or a level (systems/monweapons.js)
        const W = MW[c.id], pts = g.mw?.pts[c.id] || 0, k = (P.stats.might || 1) * (1 + g.blessed().dmg);
        const was = c.to > 1 ? Math.round(mwDps(pts, c.to - 1) * k) : 0, now = Math.round(mwDps(pts, c.to) * k);
        // (Dec 12) the weapon's own icon, with the mon that teaches it as a badge on its corner (was a band on top)
        const who = esc(SPECIES[c.id]?.name || c.id);
        return card(i, { who: 'wpn', cls: 'wpn mw', style: `--rc:${W.c}`, title: W.n, img: mwIconURL(c.id), badge: `<img class="px xc-badge" src="${artURL('creature', c.id)}" alt="" title="${who}'s weapon">`, lv: c.to === 1 ? `New · ${who}'s` : `Lv ${c.to - 1} → ${c.to}`,
          mid: { html: text(mwText(c.id, c.to)) },
          num: changeHTML([['Damage a second', c.to > 1 ? String(was) : '', String(now)], ['Weapon points', '', (Math.round(pts * 10) / 10).toString()]], '') });
      }
      if (c.kind === 'wpath') {
        const el = c.el ? ELEMENTS[c.el] : null;
        return card(i, { who: 'wpn', cls: 'evo', style: el ? `--rc:${el.color}` : '', title: c.name, img: icon(wIcon(c.w), 4), lv: `${wName(c.w)} · Lv ${[4, 8, 12][c.tier - 1]}`,
          mid: { ...band(`${face(icon(wIcon(c.w), 2))}${el ? el.name : `Evolve ${c.tier}`}`, el ? el.color : ''), html: text(el ? c.desc.replace(`${el.name}: `, '') : c.desc) } });
      }
      if (c.kind === 'skill') {
        const s = c.skill, name = s.k === 'u' ? SPECIES[s.sp].unique.name : PASSIVES[s.id].name, u = s.k === 'u' ? ' u' : '';
        return card(i, { who: 'team', cls: 'skill', style: `--rc:${TIER_COLOR[c.from + 1]}`, title: name, img: artURL('creature', c.pet.species),
          mid: { ...band(`${face(artURL('creature', c.pet.species))}${esc(c.pet.name)}`),
            html: `<div class="grade-up"><b class="tier t${c.from}${u}">${TIERS[c.from]}</b><i>➜</i><b class="tier t${c.from + 1}${u}">${TIERS[c.from + 1]}</b></div>` },
          num: changeHTML(cardRows(g, c)) });
      }
      // a stat card: named after the stat it raises; its change in the same words
      const team = c.kind === 'team', txt = cardText(g, c);
      return card(i, { who: team ? 'team' : 'hero', cls: c.rarity.id, title: txt.title, img: icon(c.up.icon, 4),
        mid: { ...band(team ? `${face(monFace)}Team` : `${face(heroFace)}${esc(Meta.heroName(P.hero.id))}`), html: text(txt.note || (txt.rows.length ? '' : txt.val)) },
        num: changeHTML(txt.rows, txt.title) });
    }).join('');
    const kind = this.levelKind || 'hero';
    const head = kind === 'team' ? `Team upgrade! <small>Berry bar ${this.levelNum}</small>`
      : kind === 'evolve' ? `${esc(P.main ? wName(P.main) : 'Weapon')} evolves! <small>${this.levelNum === 3 ? 'Choose its element' : `Evolve ${this.levelNum}`}</small>`
      : kind === 'bonus' || kind === 'house' ? 'Treasure! <small>Bonus pick</small>'
      : kind === 'skill' ? 'Boss defeated! <small>Skill up</small>'
      : `${esc(Meta.heroName(P.hero.id))} levels up! <small>Lv ${this.levelNum}</small>`;
    const sub = kind === 'team' ? 'Your berries filled the team bar. Pick an upgrade for your survivalmons.'
      : kind === 'evolve' ? (this.levelNum === 3 ? 'Pick one element. It works on every hit and gives your weapon its final form.' : 'Pick how your weapon evolves. Each choice changes what comes next.')
      : kind === 'house' ? 'From the chest: pick one. Move speed, pickup range and EXP gain only come from chests like this one.'
      : kind === 'bonus' ? 'From the chest: pick one, for your hero or your team.'
      : kind === 'skill' ? 'Pick one skill to go up a grade for the rest of this run. Each skill can go up once per run.'
      : 'Pick an upgrade for your hero.';
    this.openModal(`
      <div class="modal-box panel lvl-${kind}">
        <h2 class="lvl-head">${head}</h2>
        <div class="lvl-sub">${sub}</div>
        <div class="cards">${cards}</div>
        <div class="reroll ${kind === 'evolve' ? 'hidden' : ''}"><button class="btn small secondary" data-act="reroll" ${rrLeft > 0 ? '' : 'disabled'}>${rrLeft > 0 ? `Reroll · ${rrLeft} left` : 'No rerolls left'}</button>
        ${kind === 'skill' ? '' : '<button class="btn small secondary ap-btn" data-act="auto-pick">Auto</button>'}
        <span style="font-size:calc(14px * var(--ts));color:var(--muted)">${rrPool === 'team' ? 'Team' : 'Hero'} card rerolls this run<span class="hint-keys"> · press <span class="key">1</span><span class="key">2</span><span class="key">3</span></span></span></div>
      </div>`);
    this.modalKind = 'levelup';
    this.levelAt = performance.now();
  }
  pickLevel(i) {
    const c = this.levelCards?.[i];
    if (!c || this.modalKind !== 'levelup') return;
    if (document.body.classList.contains('upright') && performance.now() - this.levelAt < 350) return; // (1.85: the thumb that was walking is right where the cards come up)
    Audio.play('click');
    this.closeModal();
    this.onPick(c);
  }
  // (Dec 12) rerolls: hero cards (level-ups, chests) and team cards (the berry bar, a boss's skill up) each have 3 a
  // run, free; the skill tree's Lucky Draw adds hero ones (P.rerolls, spent first). Then none. (Before: coins, no end.)
  rerollPool(kind = this.levelKind || 'hero') { return kind === 'team' || kind === 'skill' ? 'team' : 'hero'; }
  rerollsLeft(pool) {
    const g = this.g, R = (g.rr ||= { hero: 3, team: 3 });
    return pool === 'team' ? R.team : R.hero + (g.player.rerolls || 0);
  }
  spendReroll(kind) {
    const g = this.g, P = g.player, pool = this.rerollPool(kind), R = (g.rr ||= { hero: 3, team: 3 });
    if (this.rerollsLeft(pool) <= 0) return false;
    if (pool === 'team') R.team--;
    else if (P.rerolls > 0) P.rerolls--;
    else R.hero--;
    return true;
  }
  // (1.85) Cards that pick themselves (systems/autopick.js): the list of ways, from the Auto button under the cards, the pause
  // screen or Settings. Picked under the cards, it takes one of those three at once.
  showAutoPick(from = this.modalKind === 'levelup' ? 'cards' : 'pause') {
    const g = this.g, on = autoMode(g).id;
    this.autoFrom = from;
    Audio.play('click');
    this.openModal(`<div class="modal-box panel ap-box">${xBtn('data-act="auto-back"')}
      <h2>Auto-pick cards</h2><div class="lvl-sub">Level-up, berry and chest cards pick themselves, so your run never stops. A boss's cards are always yours to pick.</div>
      <div class="ap-list">${AUTO.map((m) => `<button class="ap-o ${m.id === on ? 'on' : ''}" data-act="auto-set" data-m="${m.id}">${m.icon ? `<img class="px" src="${icon(m.icon, 3)}" alt="">` : '<i>✋</i>'}<span><b>${m.name}</b><small>${m.line}</small></span></button>`).join('')}</div></div>`);
    this.modalKind = 'autopick';
  }
  setAutoPick(m) {
    const g = this.g, from = this.autoFrom;
    if (m) { g.settings.autoCards = m; g.saveSettings(); Analytics.track('auto_cards', { m, from }); }
    Audio.play('click');
    if (from === 'pause') { this.closeModal(); this.openPause(); return; }
    if (from === 'settings') { this.closeModal(); this.showSettings(this.setView); return; }
    if (!m || m === 'off') { this.renderLevelUp(); return; }
    const card = autoChoose(g, this.levelCards, null), done = this.onPick;
    this.closeModal();
    g.feed(`Auto-pick: ${autoMode(g).name}`, '#ffd84a');
    done(card);
  }
  reroll() {
    const g = this.g, kind = this.levelKind || 'hero';
    if (kind === 'evolve' || this.modalKind !== 'levelup') return;
    if (!this.spendReroll(kind)) return;
    this.levelCards = g.rerollLevelUp();
    Audio.play('coin');
    this.renderLevelUp();
  }

  showLoot(items, title, onDone) {
    this.lootQueue = [...items];
    this.lootTitle = title;
    this.lootDone = onDone;
    this.nextLoot();
  }
  nextLoot() {
    if (!this.lootQueue.length) { this.closeModal(); this.lootDone?.(); return; }
    this.lootItem = this.lootQueue.shift();
    this.renderLoot();
  }
  renderLoot() {
    const g = this.g, P = g.player, it = this.lootItem;
    this.modalKind = 'loot';
    if (it.cat === 'egg') {
      this.openModal(`
        <div class="modal-box panel">
          <h2>${esc(this.lootTitle)}</h2>
          <div class="card loot-card">
            <span class="rar" style="background:#9af08a">Egg</span>
            <img class="px" src="${icon('egg', 4)}" style="width:64px;height:64px">
            <div class="title">Survivalmon Egg</div>
            <div class="small">It's wiggling! It will hatch in your Hatchery after some time in the wild.</div>
          </div>
          <div class="loot-actions"><button class="btn" data-act="hatch">Send it to the Hatchery <span class="key">E</span></button></div>
        </div>`);
      return;
    }
    const def = itemDef(it.cat, it.id);
    const owned = P.find(it.cat, it.id);
    const from = owned ? owned.level : 0;
    const to = Math.min(def.max, from + it.levels);
    const desc = it.cat === 'artifact' ? def.desc(to) : def.desc;
    const stats = '', combos = '';
    const full = !owned && P.list(it.cat).length >= SLOTS[it.cat];
    const xpGain = 20 + 15 * it.levels;
    let actions;
    if (owned) actions = `<button class="btn" data-act="take">Upgrade to Lv ${to} <span class="key">E</span></button>`;
    else if (!full) actions = `<button class="btn" data-act="take">Take it <span class="key">E</span></button>`;
    else actions = `<div style="font-size:calc(15px * var(--ts))">Your ${CAT_LABEL[it.cat].toLowerCase()} slots are full (${SLOTS[it.cat]}). Swap with:</div>
      <div class="swap-list">${P.list(it.cat).map((o) => { const d = itemDef(it.cat, o.id); return `<button data-swap="${o.id}"><img class="px" src="${icon(d.icon, 3)}">${esc(d.name)}<span>Lv ${o.level}</span></button>`; }).join('')}</div>`;
    this.openModal(`
      <div class="modal-box panel">
        <h2>${esc(this.lootTitle)}</h2>
        <div class="card loot-card">
          <span class="rar" style="background:${it.cat === 'weapon' ? '#ffb07a' : it.cat === 'spell' ? '#c8a8ff' : '#7ad8ff'}">${CAT_LABEL[it.cat]}</span>
          <img class="px" src="${icon(def.icon, 5)}" style="width:80px;height:80px">
          <div class="title">${esc(def.name)}</div>
          <div class="cat">${owned ? `Lv ${from} → ${to}` : `Lv ${to}`}${it.cat === 'spell' ? ' · cast with 1/2/3' : it.cat === 'weapon' ? ' · fires automatically' : ' · passive'}</div>
          <div class="small">${esc(desc)}</div>
          ${stats ? `<div class="stats">${esc(stats)}</div>` : ''}
          ${combos}
        </div>
        <div class="loot-actions">${actions}<button class="btn secondary" data-act="salvage">Leave it (+${xpGain} EXP)</button></div>
      </div>`);
  }
  lootTake() {
    const it = this.lootItem, P = this.g.player;
    if (it.cat === 'egg') return this.hatch();
    const owned = P.find(it.cat, it.id);
    if (!owned && P.list(it.cat).length >= SLOTS[it.cat]) return;
    P.addItem(it.cat, it.id, it.levels);
    Audio.play('levelup');
    this.nextLoot();
  }
  lootSwap(oldId) {
    const it = this.lootItem, P = this.g.player;
    P.removeItem(it.cat, oldId);
    P.addItem(it.cat, it.id, it.levels);
    Audio.play('levelup');
    this.nextLoot();
  }
  lootSalvage() {
    const it = this.lootItem;
    this.g.player.addXp(20 + 15 * (it.levels || 1));
    Audio.play('gem');
    this.nextLoot();
  }
  // An egg found in a house goes to the Hatchery.
  hatch() {
    this.g.findEgg(this.g.player.x, this.g.player.y);
    this.nextLoot();
  }

  // ------------------------------------------------------------ evolution
  // ask: the one-time question after a run, which says it won't come again
  showEvolve(mon, onDone, ask = false) {
    this.evoMon = mon; this.evoDone = onDone;
    const sp = SPECIES[mon.species], evo = Box.evoInfo(mon), into = SPECIES[evo.into];
    this.modalKind = 'evolve';
    this.openModal(`
      <div class="modal-box panel evo-box">${xBtn('data-act="evolve-later"', { label: 'Not now' })}
        <h2>${esc(monName(mon))} is ready to evolve!</h2>
        <div class="evo-stage">
          <img class="px creature-big" src="${artURL('creature', mon.species)}">
          <span class="evo-arrow">→</span>
          <img class="px creature-big mystery" src="${artURL('creature', into.id)}">
        </div>
        <div class="small" style="text-align:center">Lv ${mon.level} · uses 1 <b>${STONES[evo.item].name}</b> <img class="px inline-ic" src="${icon(STONES[evo.item].icon, 2)}"> (you have ${Box.itemCount(evo.item)})</div>
        <div class="loot-actions">
          <button class="btn" data-act="evolve-go">Evolve! <span class="key">E</span></button>
          <button class="btn secondary" data-act="evolve-later">Not now</button>
        </div>
        ${ask ? '<div class="small evo-note">Not now keeps it as it is, and you won&#39;t be asked again. You can evolve it any time from its page at the Ranch.</div>' : ''}
      </div>`);
  }
  playEvolve() {
    const g = this.g, mon = this.evoMon;
    const from = SPECIES[mon.species], into = SPECIES[from.evo];
    const isNew = !Box.known(into.id);
    this.modalKind = 'evolving';
    const box = this.el.modal.querySelector('.modal-box');
    box.classList.add('cut-box');
    box.innerHTML = `
      <h2>What? ${esc(from.name)} is evolving!</h2>
      <canvas class="cut" aria-label="${esc(from.name)} evolving"></canvas>
      <div class="cut-skip">Tap to skip</div>`;
    playEvolveScene(box.querySelector('canvas'), from.id, into.id).then(() => {
      if (this.modalKind !== 'evolving') return;
      g.doEvolve(mon);
      this.modalKind = 'evolved';
      box.classList.remove('cut-box');
      const sig = into.unique;
      box.innerHTML = `
        <h2>${esc(from.name)} evolved into ${esc(into.name)}!</h2>
        <div class="card loot-card pet-reveal">
          ${isNew ? '<span class="new-badge">New!</span>' : ''}
          ${typePill(into.type)}
          <img class="px creature-big" src="${artURL('creature', into.id)}">
          <div class="title">${esc(into.name)}</div>
          <div class="small">${esc(into.desc)}</div>
          <div class="small"><b>Its skill grows: ${esc(sig.name)}</b> · ${esc(sig.desc)}</div>
        </div>
        <div class="loot-actions"><button class="btn" data-act="evolve-close">Amazing! <span class="key">E</span></button></div>`;
      g.particles.burst(g.player?.x ?? 0, g.player?.y ?? 0, { n: 30, colors: ['#ffe07a', '#ffffff', '#c88aff'], speed: 120, life: 0.7 });
    });
  }
  closeEvolve() {
    this.closeModal();
    this.evoDone?.();
    if (this.screen === 'ranch') this.showRanch();
  }

  openPause() {
    const g = this.g, P = g.player, S = P.stats, T = g.team || { dmg: 0, haste: 0, def: 0, hp: 0 };
    g.modal = 'pause';
    this.prompt(null);
    const mainRow = (P.main ? `<div class="inv-item"><img class="px" src="${icon(wIcon(P.main), 2)}">${esc(wName(P.main))} <b>${P.main.tree ? 'from your skill tree' : `Lv ${P.main.level}`}</b></div>` : '')
      + (g.mw?.owned || []).map((o) => `<div class="inv-item"><img class="px" src="${mwIconURL(o.id)}">${esc(MW[o.id].n)} <b>Lv ${o.lv}</b> <small style="color:var(--muted)">${Math.round(g.runStats.mw?.[o.id] || 0).toLocaleString()} damage</small></div>`).join('');
    const row = (cat, list) => list.length ? list.map((i) => {
      const d = itemDef(cat, i.id);
      return `<div class="inv-item"><img class="px" src="${icon(d.icon, 2)}">${esc(d.name)} <b>Lv ${i.level}</b></div>`;
    }).join('') : '<span style="color:var(--muted);font-size:calc(14px * var(--ts))">— empty —</span>';
    const pets = P.pets.length ? P.pets.map((p) => {
      const need = petXpFor(p.mon.level);
      const ready = Box.canEvolve(p.mon);
      const skills = p.mon.skills.map((k) => { const t = p.tierOf(k); return `${esc(k.k === 'u' ? SPECIES[k.sp].unique.name : PASSIVES[k.id].name)} <b style="color:${TIER_COLOR[t]}">${TIERS[t]}</b>${k.k === 'u' ? ` <small style="color:${ATK_TYPES[atkType(k.sp)].color}">${ATK_TYPES[atkType(k.sp)].name}</small>` : ''}`; }).join(' · ');
      // (1.61) every attack's and passive's numbers right now (this run's cards and boosts included)
      const det = [...p.attacks.map((a) => `<div class="pet-det"><b>${esc(SPECIES[a.s.sp].unique.name)}:</b> ${toHTML(attackInfoPet(p, a), p.tierOf(a.s))}</div>`),
        ...legendPower(p.sp).map((w) => `<div class="pet-det"><b>${POWER_NAME[w]}:</b> ${esc(powerInfoPet(p, w))}</div>`),
        ...Object.entries(p.pass).map(([id, v]) => `<div class="pet-det"><b>${esc(PASSIVES[id].name)}:</b> ${esc(PASSIVES[id].desc(v))}</div>`)].join('');
      return `<div class="inv-item pet-item ${p.fainted ? 'fainted' : ''}"><img class="px" src="${artURL('creature', p.species)}"><div><div class="pet-name"><b>${esc(p.name)}</b><span>Lv ${p.mon.level}${p.fainted ? ' · fainted' : ''}</span></div><div class="pet-skills">${skills}</div>${det}<div class="xp"><div style="width:${Math.min(100, (p.mon.xp / need) * 100).toFixed(0)}%"></div></div></div>${ready ? `<button class="btn small" data-evolve="${p.mon.id}">Evolve</button>` : ''}</div>`;
    }).join('') : '<span style="color:var(--muted);font-size:calc(14px * var(--ts))">— hatch your egg or catch wild survivalmons —</span>';
    const pct = (v) => `${Math.round(v * 100)}%`;
    // the same names and numbers as the level-up cards (HERO_STATS in card_preview.js)
    const hs = (k) => { const st = HERO_STATS[k]; return [st.name, st.show(statNum(st, S, g))]; };
    const stats = [
      hs('maxHp'), hs('regen'), ['Armor', `${Math.round(S.armor)} (-${armorPct(S.armor)}% damage)`], hs('speed'),
      hs('might'), hs('haste'), hs('area'), hs('amount'),
      hs('crit'), hs('critMult'), hs('magnet'),
      hs('growth'), hs('petPower'), ['Team attack speed', `+${pct(T.haste)}`],
      ['Team defense', `+${pct(T.def)}`], ['Team max HP', `+${pct(T.hp)}`],
    ].map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('');
    const st = g.settings;
    // (1.27) two tabs: This run (the run report, as on the end screen: ui/run_report.js) and Hero & team
    // (weapons, team, stats); the last one looked at opens next time
    const tab = this.pauseTab || 'run';
    this.openModal(`
      <div class="modal-box panel pause-box${tab === 'run' ? ' rr' : ''}">${xBtn('data-act="resume"', { label: 'Resume' })}
        <div class="pause-head"><h2>Paused</h2>
          <div class="rr-tabs"><button class="${tab === 'run' ? 'sel' : ''}" data-act="ptab" data-t="run">This run</button><button class="${tab === 'build' ? 'sel' : ''}" data-act="ptab" data-t="build">Hero &amp; team</button><button class="${tab === 'stats' ? 'sel' : ''}" data-act="ptab" data-t="stats">📊 Stats</button></div></div>
        <div class="pause-body">
        ${tab === 'run' ? `${walletHTML(g, false)}${reportBody(g, { zone: ZONES[g.zoneNow] })}` : tab === 'stats' ? this.pauseStatsHTML() : `<div class="pause-grid">
          <div class="pause-sec">
            <h3>Weapons</h3><div class="inv-row">${mainRow}${P.weapons.length ? row('weapon', P.weapons) : ''}</div>
            <h3 class="pause-team-h">Team ${P.pets.length}/${Box.teamSize()}</h3><div class="inv-row pet-row">${pets}</div>
          </div>
          <div class="pause-sec pause-stats"><h3>Stats</h3><div class="stat-list">${stats}</div></div>
        </div>`}
        </div>
        <div class="pause-foot">
          <div class="loot-actions pause-actions"><button class="btn" data-act="resume">Resume <span class="key">Esc</span></button><button class="btn secondary" data-act="quit">End run</button></div>
          <div class="toggles pause-opts">
            <button class="btn small secondary" data-act="auto-pick">Auto-pick: ${autoMode(g).name}</button>
            <button class="btn small secondary" data-act="p-settings">⚙️ Settings</button>
            <button class="btn small secondary" data-act="hb-pause">📖 Guide</button>
          </div>
        </div>
      </div>`);
    this.modalKind = 'pause';
    this.el.modal.querySelectorAll('[data-set]').forEach((cb) => cb.addEventListener('change', () => {
      st[cb.dataset.set] = cb.checked;
      if (cb.dataset.set === 'ultAuto' && g.ult) g.ult.auto = cb.checked;
      g.saveSettings(); // music on or off: Game.updateMusic follows the setting
    }));
  }
  closePause() {
    this.closeModal();
    this.g.modal = null;
  }
  openBag() {
    const g = this.g;
    g.modal = 'bag';
    this.prompt(null);
    const list = Meta.bagList();
    // (1.25) up to SHOP_CAP of each kind a run: how many are left this run shows under the count
    const left = (id) => SHOP_CAP - (g.itemUses?.[id] || 0);
    const rows = list.map((x) => `<button class="bag-item" data-use="${x.key}" ${left(x.id) > 0 ? '' : 'disabled'}><img class="px" src="${icon(x.item.icon, 3)}" alt=""><span class="bi-main"><b>${esc(itemName(x.id, x.g))}</b><span class="small">${esc(itemText(x.id, x.g))}</span></span><b class="bi-n">×${x.n}<small>${left(x.id) > 0 ? `${left(x.id)} left this run` : 'none left this run'}</small></b></button>`).join('');
    this.openModal(`
      <div class="modal-box panel bag-box">
        <div class="bag-head"><img class="px" src="${icon('bag', 2)}" alt=""><b>Bag</b><span class="small">Tap one to use it, up to ${SHOP_CAP} of each kind a run. The run waits while the bag is open.</span><button class="btn small secondary" data-act="bag-close">✕ <span class="key">B</span></button></div>
        <div class="bag-list">${rows || '<p class="sub-note">Your bag is empty. Buy goods from the Merchant in town.</p>'}</div>
      </div>`);
    this.modalKind = 'bag';
    this.el.modal.querySelectorAll('[data-use]').forEach((b) => b.addEventListener('click', () => { const used = g.useItem(b.dataset.use); if (used) this.closeBag(); }));
  }
  closeBag() {
    if (this.modalKind === 'bag') this.closeModal();
    this.modalKind = null;
    this.g.modal = null;
  }

  // Run summary (1.27: ui/run_report.js): what you have now and what the run added, the run's numbers, who did
  // what, the gear and finds, and where to go next. The body scrolls on a small screen; the buttons stay.
  // kind: 'timeup' | 'won' | 'died' | 'quit'; earned = coins banked from this run
  showEnd(kind, rec, newBest, earned) {
    const g = this.g, P = g.player;
    this.prompt(null);
    this.touch.setVisible(false);
    this.h?.paused.classList.add('hidden');
    const won = kind === 'won', quit = kind === 'quit';
    const I = g.infini;
    const title = I ? (won ? `Depth ${I.depth} won!` : `Infiniwild: Depth ${I.depth}`) : { won: 'You defeated the Night Lord!', timeup: "Time's up!", quit: 'Run ended', died: 'You were overwhelmed...' }[kind];
    const color = won || kind === 'timeup' ? '#9af08a' : quit ? 'var(--gold)' : '#ff8a7a';
    const news = [
      g.gateOpened?.length && `<div class="end-gate" style="color:${gateColor(g.gateOpened[0])}">${g.gateOpened.length > 1 ? `You beat the Night Lord! Every gate's Lv ${gateLevel(g.gateOpened[0])} is open now: pick any gate and level.` : `You beat the Night Lord! The ${gateName(g.gateOpened[0])} is open to you now.`}</div>`,
      g.allGates && '<div class="end-gate" style="color:#ffd84a">You beat every gate at Lv 4: every gate is conquered! The road to the Scar is open: Infiniwild.</div>',
      I && `<div class="end-gate" style="color:#ff8fa3">${I.beaten ? `You beat Depth ${I.beaten}'s Night Lord!${I.record ? ` New record: Depth ${I.beaten + 1} is open now.` : ''}` : `Depth ${I.depth}'s Night Lord still stands.`} Your record: ${Infini.best ? `Depth ${Infini.best}` : 'none yet'}.</div>`,
    ].filter(Boolean).join('');
    const report = () => {
      if (g.mode !== 'end') return;
      this.openModal(`
        <div class="modal-box panel end-box rr">
          <div class="rr-head">
            <img class="px rr-hero" src="${artURL('hero', P.hero.id) || iconURL('hero', P.hero.id, 5)}" alt="">
            <div class="rr-title">
              <h2 style="color:${color}">${title}</h2>
              <div class="rr-sub">${esc(Meta.heroName(P.hero.id))} · ${formatTime(rec.time)} survived${I ? ` · <span style="color:#ff4f6d">Infiniwild Depth ${I.depth}</span>` : g.tier ? ` · <span style="color:${gateColor(g.tier)}">${gateName(g.tier)}</span>` : ''}${newBest ? ' <span class="end-best">New best!</span>' : ''}</div>
              ${news}
            </div>
          </div>
          ${walletHTML(g, true)}
          ${reportBody(g, { ended: true, time: rec.time, level: rec.level, kills: rec.kills })}
          <div class="end-actions">
            <button class="btn" data-act="town">Back to town <span class="key">Enter</span></button>
            <button class="btn secondary" data-act="again">Run again</button>
            <button class="btn secondary" data-act="title">Title</button>
          </div>
        </div>`);
      this.modalKind = 'end';
      setTimeout(() => this.animateTeamExp(), 450);
      const one = Meta.flowOn && Meta.guideOn && ['end', 'monpool', 'meter'].find((t) => !Meta.tipSeen(t) && (t !== 'monpool' || g.poolShare)); // (1.65) a new player: one a run
      if (one) { this.tip(one); return; }
      this.tip('end');
      if (g.poolShare) this.tip('monpool'); // waits its turn after 'end' (a player who saw 'end' before the EXP split still gets it)
      this.tip('meter');
    };
    setTimeout(() => {
      if (g.mode !== 'end') return;
      if (g.chestsGot) this.chestRoom({ last: true, done: report }); else report(); // (1.72) the run's treasure chests first, then the report with everything in it
    }, won || kind === 'timeup' ? 600 : quit ? 150 : 900);
  }

  // The run summary's EXP bars: each survivalmon's share of the team's EXP pours in, the bar fills, and
  // every time it's full the level goes up with a pop (and a level-up sound, at most every 0.3 s).
  // More levels take a little longer, up to 2.6 s; the buttons work all along.
  animateTeamExp() {
    const g = this.g, before = g.poolShare?.before;
    if (!before || this.modalKind !== 'end') return;
    const pos = (lv, xp) => (lv >= MAX_PET_LEVEL ? MAX_PET_LEVEL : lv + Math.min(0.999, xp / petXpFor(lv)));
    const jobs = [];
    for (const row of this.el.modal.querySelectorAll('.rr-row[data-mon]')) {
      const id = +row.dataset.mon, b = before.get(id), mon = Box.get(id);
      if (!b || !mon) continue;
      const from = pos(b.level, b.xp), to = pos(mon.level, mon.xp);
      if (to <= from) continue;
      jobs.push({ from, to, lv: b.level, dur: Math.min(2.6, 0.8 + 0.5 * (mon.level - b.level)), fill: row.querySelector('.rr-xp > i'), bar: row.querySelector('.rr-xp'), lvEl: row.querySelector('.rr-lv') });
    }
    if (!jobs.length) return;
    const t0 = performance.now();
    let lastSound = 0;
    const step = (now) => {
      if (this.modalKind !== 'end' || !jobs[0].fill.isConnected) return; // the summary was closed
      let running = false;
      for (const j of jobs) {
        const k = Math.min(1, (now - t0) / 1000 / j.dur), e = 1 - (1 - k) ** 3; // eases out
        const v = j.from + (j.to - j.from) * e, lv = Math.floor(v);
        if (lv > j.lv) {
          j.lv = lv;
          j.lvEl.querySelector('b').textContent = lv >= MAX_PET_LEVEL ? 'MAX' : String(lv);
          j.lvEl.classList.remove('up'); void j.lvEl.offsetWidth; j.lvEl.classList.add('up');
          j.bar.classList.remove('flash'); void j.bar.offsetWidth; j.bar.classList.add('flash');
          if (now - lastSound > 300) { lastSound = now; Audio.play('levelup'); }
        }
        j.fill.style.width = `${(lv >= MAX_PET_LEVEL ? 100 : (v - lv) * 100).toFixed(1)}%`;
        if (k < 1) running = true;
      }
      if (running) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ------------------------------------------------------------ input
  onClick(e) {
    const t = e.target.closest('[data-guide],[data-cha],[data-act],[data-hero],[data-pick],[data-swap],[data-starter],[data-evolve],[data-buy],[data-pickhero],[data-mact],[data-pact],[data-cact],[data-talk],[data-hb-go],[data-hb-sec]');
    if (!t) return;
    Audio.unlock();
    const g = this.g;
    if (t.dataset.guide) { Audio.play('click'); this.guideAct(t.dataset.guide); return; }
    if (this.guide) return; // the guide's box is open: it has to be answered first
    if (this.tDropOpen && t.closest('.t-list')) this.toggleTDrop(false); // (1.30) picked from the town's Menu: it closes
    if (t.dataset.cha) { this.chestAct(t.dataset.cha, t); return; } // (1.72) treasure chests and artifacts
    if (t.dataset.hbGo || t.dataset.hbSec != null) { this.handbookTap(t); return; } // inside the Guide
    if (t.dataset.hero) {
      Audio.play('click');
      if (g.touchMode) this.enterFullscreen();
      g.startRun(t.dataset.hero);
      return;
    }
    if (t.dataset.pick !== undefined) { this.pickLevel(+t.dataset.pick); return; }
    if (t.dataset.buy) { this.buyTraining(t.dataset.buy); return; }
    if (t.dataset.pickhero) { this.pickHero(t.dataset.pickhero); return; }
    if (t.dataset.swap) { this.lootSwap(t.dataset.swap); return; }
    if (t.dataset.starter) { this.chooseStarter(t.dataset.starter); return; }
    if (t.dataset.mact) { Audio.play('click'); this.monsAct(t.dataset.mact, t); return; }
    if (t.dataset.pact) { Audio.play('click'); this.profAct(t.dataset.pact, t); return; }
    if (t.dataset.cact) { Audio.play('click'); this.cloudAct(t.dataset.cact, t); return; } // (1.37) ☁️ Cloud save
    if (t.dataset.talk) { Audio.play('click'); this.talkAct(t.dataset.talk); return; }
    if (t.dataset.evolve) {
      const mon = Box.get(+t.dataset.evolve);
      if (!mon) return;
      if (g.modal === 'pause') { this.closePause(); g.openEvolve(mon); }
      else this.showEvolve(mon, null);
      return;
    }
    Audio.play('click');
    switch (t.dataset.act) {
      case 'profiles': this.closeModal(); this.showProfiles(); break;
      case 'cloud': this.closeModal(); this.showCloud(); break; // (1.37)
      case 'rename-player': this.closeModal(); this.openCreator(true); break;
      case 'opening': this.replayOpening(); break;
      case 'goals': this.toggleTDrop?.(false); this.showRewards('goals'); break; // (1.53) Goals live in Rewards
      case 'tdrop': this.toggleTDrop(); break;
      case 'rewards': this.toggleTDrop?.(false); this.showRewards(); break; // (1.53) one page: Login, Daily, Weekly, Big gifts, Goals, Offline
      case 'offline': this.toggleTDrop?.(false); this.showRewards('offline'); break;
      case 'tset': this.toggleTDrop?.(false); this.showSettings(); break; // (1.53) ⚙️ next to the 📋 Menu
      case 'off-claim': this.claimOffline(); break;
      case 'store-go': this.storeOpened(t.dataset.v); break; // (a real link: the phone opens Google Play itself)
      case 'luck-go': this.closeLuck(); break; // (1.65)
      case 'luck-info': this.luckInfo(); break;
      case 'mystats': this.toggleTDrop?.(false); this.openStats(); break; // (1.53) Stats is in the Bag
      case 'stx-tab': case 'stx-hero': this.stxAct(t.dataset.act, t); break;
      case 'tree': if (this.modalKind === 'townmenu') this.closeModal(); this.openTree(); break;
      case 'mybag': this.toggleTDrop?.(false); if (this.b6 && this.b6.sec === 'stats') this.b6.sec = 'wallet'; if (Meta.data.costumes?.fresh) { this.b6 ||= { sec: 'wallet', pick: {}, n: 1 }; this.b6.sec = 'wardrobe'; } this.statsBack = null; this.showBag(); break; // (1.42) the Bag
      case 'tr-node': case 'tr-plus': case 'tr-minus': case 'tr-reset': case 'tr-hero': this.treeAct(t.dataset.act, t); break;
      case 'rank': Audio.play('click'); this.openRanking(); break;
      case 'rank-tab': case 'rank-mon': case 'rank-back': case 'rank-retry': case 'rank-toggle': this.rankAct(t.dataset.act, t); break;
      case 'news': this.closeModal(); this.showSettings('news'); break; // (1.53) What's new is in Settings
      case 'gift': this.claimNewsGift(t.dataset.v); break;
      case 'community': this.communityOpened(); break; // (a real link: the browser opens the Discord invite itself)
      case 'buginfo': this.copyBugInfo(); break;
      case 'goal-claim': this.claimGoal(t.dataset.id); break;
      case 'install': {
        const p = window.__install;
        if (p) { p.prompt(); p.userChoice.finally(() => { window.__install = null; if (this.screen === 'title') this.showTitle(); }); }
        break;
      }
      case 'play':
        if (g.touchMode) this.enterFullscreen();
        if (Box.isEmpty && !Box.eggs.length) this.startOpening(); else if (g.escapeWaits) g.startRun(Meta.hero); /* (1.77) closed on the way out: not to town without a survivalmon */ else { g.toTown(); if (RunSave.has() && !this.modalKind && !g.modal && !this.guide && !document.querySelector('.story')) this.showRunWaiting(null); } // (1.37) a run left before its end
        break;
      case 'box': this.showRanch(); break;
      case 'town': g.toTown(true); break;
      case 'go': Box.save(); g.startRun(Meta.hero); break;
      case 'rw-go': case 'rw-new': case 'rw-new-yes': case 'rw-back': this.runWaitAct(t.dataset.act); break; // (1.37) a run left to continue
      case 'run-wait': this.closeModal(); this.showRunWaiting(null); break;
      case 'leave': this.closeModal(); g.modal = null; break;
      case 'evolve-go': this.playEvolve(); break;
      case 'evolve-later': case 'evolve-close': this.closeEvolve(); break;
      case 'help': this.toggleTDrop?.(false); this.openHandbook(this.screen === 'title' && Box.isEmpty ? 'start' : null); break;
      case 'hb-pause': this.openHandbook('runs', 'pause'); break;
      case 'p-settings': this.closeModal(); this.showSettings(); break; // (1.53) the run stays paused
      case 'hb-close': this.closeHandbook(); break;
      case 'close': this.closeModal(); if (g.mode === 'town') g.modal = null; break;
      case 'back': this.back(); break;
      case 'reroll': this.reroll(); break;
      case 'take': this.lootTake(); break;
      case 'salvage': this.lootSalvage(); break;
      case 'hatch': this.hatch(); break;
      case 'next': this.nextLoot(); break;
      case 'resume': this.closePause(); break;
      case 'ptab': this.pauseTab = t.dataset.t; this.openPause(); break;
      case 'bag-close': this.closeBag(); break;
      case 'quit': // ask once more so a stray tap can't throw a run away
        t.dataset.act = 'quit-yes'; t.textContent = 'Tap again to end the run'; t.classList.add('danger');
        break;
      case 'quit-yes': this.closePause(); g.endRun('quit'); break;
      case 'again': g.runAgain(); break;
      case 'choose': g.toTitle(); this.showSelect(); break;
      case 'title': g.toTitle(); break;
      case 'lang-pick': Audio.play('click'); this.showLangPick(); break; // (1.83) 🌐 on the title
      case 'lang-close': Audio.play('click'); this.closeModal(); break;
      case 'lang': {
        const id = t.dataset.v; this.closeModal();
        if (id === Lang.id) break;
        Audio.play('click'); Lang.set(id); g.saveOnHide(); location.reload();
        break;
      }
      case 'controls':
        this.cycleControls();
        t.textContent = `📱 ${this.controlsLabel()}`;
        break;
      case 'fullscreen': this.toggleFullscreen(); break;
      case 'iosfs': this.closeModal(); this.showIosFullscreen(); break;
      case 'guide': this.toggleGuide(t); break;
      case 'music': g.settings.music = !g.settings.music; g.saveSettings(); t.textContent = this.musicLabel(); break;
      case 'stats': g.settings.stats = g.settings.stats === false; g.saveSettings(); t.textContent = this.statsLabel(); break;
      case 'auto-pick': this.showAutoPick(); break;
      case 'auto-set': this.setAutoPick(t.dataset.m); break;
      case 'auto-back': this.setAutoPick(null); break;
    }
  }
  onKey(e) {
    const k = e.code;
    if (this.guide) { // the guide's box takes the keys while it's open
      if (e.repeat) return;
      if (k === 'KeyE' || k === 'Enter' || k === 'NumpadEnter' || k === 'Space') { e.preventDefault(); this.guideAct('next'); } else if (k === 'Escape') this.guideAct('skip');
      return;
    }
    if (e.repeat && this.modalKind) return;
    if (this.chestKey(e)) return; // (1.72)
    if (this.presentKey(e)) return; // (1.76)
    if (this.screen === 'profiles' && !this.modalKind) {
      if (e.target.classList?.contains('prof-input')) { if (k === 'Enter' || k === 'NumpadEnter') this.profAct('save-name', e.target); else if (k === 'Escape') this.showProfiles(); return; }
      if (k === 'Escape') this.back();
      return;
    }
    if (this.screen === 'cloud' && !this.modalKind) { if (k === 'Escape') this.back(); return; } // (1.37)
    if (this.modalKind === 'autopick') { if (k === 'Escape') this.setAutoPick(null); return; } // (1.85)
    if (this.modalKind === 'card') { if (k === 'Escape' || k === 'Enter') this.closeCard(); else if (k === 'ArrowLeft' || k === 'ArrowRight') this.cardStep(k === 'ArrowLeft' ? -1 : 1); return; }
    if (this.modalKind === 'pack') { if (k === 'Escape') this.packAct('pack-done'); else if (k === 'Enter' || k === 'Space') { e.preventDefault(); if (this.el.modal.querySelector('.pk-row')) this.packAct('pack-all'); else this.packTear(); } return; }
    if (this.modalKind === 'dexsheet') {
      if (k === 'Escape') this.closeDexSheet();
      else if (k === 'ArrowLeft' || k === 'ArrowRight') this.stepDex(k === 'ArrowLeft' ? -1 : 1);
      return;
    }
    if (this.modalKind === 'monsheet') {
      if (e.target.classList?.contains('mon-name-input')) { if (k === 'Enter' || k === 'NumpadEnter') { e.preventDefault(); this.monsAct('mon-rename-save', { dataset: { id: String(this.sheetId) } }); } else if (k === 'Escape') this.showMonSheet(this.sheetId); return; }
      if (k === 'Escape') this.closeMonSheet();
      else if (k === 'ArrowLeft' || k === 'ArrowRight') this.monsAct('sheet-step', { dataset: { d: k === 'ArrowLeft' ? '-1' : '1' } }); // (1.40) like ‹ ›
      return;
    }
    if (['bld5', 'up5', 'hero5'].includes(this.modalKind)) { if (k === 'Escape') this.monsAct('m5-close', { dataset: {} }); return; } // (1.40)
    if (this.modalKind === 'trinfo') { if (k === 'Escape') this.monsAct('tr-close', { dataset: {} }); return; } // (1.62) back to the card or the Ranch
    if (this.modalKind === 'bag') return; // Esc and B close it (Game.update)
    if (this.modalKind === 'luck') { if (k === 'Escape' || k === 'Enter' || k === 'KeyE' || k === 'Space') { e.preventDefault(); this.closeLuck(); } return; } // (1.65)
    if (this.modalKind === 'store') { if (k === 'Escape') { this.closeModal(); this.g.modal = null; } return; } // (the Android back button too)
    if (this.modalKind === 'help') { if (k === 'Escape' || k === 'Enter') { this.closeModal(); if (this.g.mode === 'town') this.g.modal = null; } return; }
    if (this.modalKind === 'handbook') { this.handbookKey(e); return; }
    if (this.modalKind === 'levelup') {
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(k);
      if (i >= 0) this.pickLevel(i);
      else if (k === 'KeyR') this.reroll();
      return;
    }
    if (this.modalKind === 'loot' && (k === 'KeyE' || k === 'Enter' || k === 'Space')) {
      e.preventDefault();
      const it = this.lootItem;
      if (it.cat === 'egg') this.hatch();
      else if ($('[data-act="take"]', this.el.modal)) this.lootTake();
      Input.endFrame();
      return;
    }
    const ok = k === 'KeyE' || k === 'Enter' || k === 'Space';
    if (this.modalKind === 'hatched' && ok) { e.preventDefault(); this.nextLoot(); Input.endFrame(); return; }
    if (this.modalKind === 'hatched-mon' && ok) { e.preventDefault(); this.hatchNext(); Input.endFrame(); return; }
    if (this.modalKind === 'evolving' || this.modalKind === 'hatching') { e.preventDefault(); Input.endFrame(); return; }
    if (this.modalKind === 'evolve' && ok) { e.preventDefault(); this.playEvolve(); Input.endFrame(); return; }
    if (this.modalKind === 'evolved' && ok) { e.preventDefault(); this.closeEvolve(); Input.endFrame(); return; }
    if (this.modalKind === 'end' && k === 'Enter') { this.g.toTown(true); return; }
    if ((this.modalKind === 'training' || this.modalKind === 'townmenu') && k === 'Escape') { this.closeModal(); this.g.modal = null; return; }
    if (this.modalKind === 'naming') {
      if (k === 'Enter' || k === 'NumpadEnter') { e.preventDefault(); this.nameAct('name-ok'); }
      else if (k === 'Escape' && this.namingFromMenu) this.nameAct('name-cancel');
      return;
    }
    if (this.modalKind === 'naming-done') { if (k === 'Enter' || k === 'KeyE' || k === 'Escape') this.nameAct('name-done'); return; }
    if (this.modalKind === 'talkseq') { if (k === 'Enter' || k === 'KeyE' || k === 'Space') { e.preventDefault(); this.seqNext?.(); } return; }
    if (this.modalKind === 'creator') { if (k === 'Enter' || k === 'NumpadEnter') { e.preventDefault(); this.creatorAct('creator-ok'); } else if (k === 'Escape' && this.creatorFromMenu) this.creatorAct('creator-cancel'); return; }
    if (this.modalKind === 'talk') {
      if (k === 'Escape') this.talkAct('bye');
      else if (k === 'KeyE' || k === 'Enter') this.talkAct(this.talk && NPCS_ACT(this.talk.n.id) && !this.gateBlocked(this.talk.n.id) ? 'act' : 'chat');
      else if (k === 'Space') this.talkAct('chat');
      else if (k === 'KeyU') this.talkAct('upgrade'); // (1.75) the keeper's building
      return;
    }
    if (this.lvOpen && !this.modalKind && k === 'Escape') { const l = this.lvOpen; this.lvOpen = null; this.relist(l); return; } // the sort/filter drawer closes first
    if (this.screen === 'team' && !this.modalKind && k === 'Escape') { this.showTown(); return; }
    if (this.screen === 'team' && !this.modalKind && k === 'Enter') { Box.save(); this.g.startRun(Meta.hero); return; }
    if (this.screen === 'title' && !this.modalKind && k === 'Enter' && this.g.mode === 'title') { Audio.unlock(); if (Box.isEmpty && !Box.eggs.length) this.startOpening(); else this.g.toTown(); return; }
    if (['ranch', 'starter', 'hatchery', 'clinic', 'survilection', 'shrine', 'workshop', 'merchant', 'training', 'bag', 'rewards', 'fame', 'vault'].includes(this.screen) && k === 'Escape' && !this.modalKind) { this.back(); return; }
    if (this.screen === 'gatemap' && k === 'Escape' && !this.modalKind) { this.monsAct('gm-close', { dataset: {} }); return; } // (1.54) the gate map is a page: back to the team
    if (this.screen === 'settings' && this.g.mode === 'town' && k === 'Escape' && !this.modalKind) { this.back(); return; } // (1.53; in a run, Game's Esc goes back to the pause)
    if (this.screen === 'select' && this.g.mode !== 'world') {
      const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(k);
      if (i >= 0) { Audio.unlock(); this.g.startRun(HEROES[i].id); return; }
      if (k === 'ArrowRight' || k === 'KeyD') this.selIdx = (this.selIdx + 1) % HEROES.length;
      if (k === 'ArrowLeft' || k === 'KeyA') this.selIdx = (this.selIdx + HEROES.length - 1) % HEROES.length;
      if (k === 'Enter' || k === 'Space') { Audio.unlock(); this.g.startRun(HEROES[this.selIdx].id); }
      if (k === 'Escape') this.showTitle();
    }
  }

  tick(dt) {
    this.frame++;
    if ((this.cdT = (this.cdT || 0) - dt) <= 0) {
      this.cdT = 0.5;
      document.querySelectorAll('[data-until]').forEach((el) => { const left = Math.max(0, (+el.dataset.until - Date.now()) / 1000); el.textContent = left > 0 ? countdown(left) : 'done!'; });
    }
    if (this.screen === 'select' && this.heroCanvases) this.drawSelect();
    if (this.g.mode === 'town' && this.screen === 'town') {
      this.updateTownHUD();
      if (this.g.touchMode) this.touch.update(); // the DASH button's cooldown (it used to keep the last run's fill)
    }
    this.tickLuck(); // (1.65) Beginner's Luck: the chip that counts down
    this.updatePlaceArrow(); // the arrow to the next place in town (hides itself everywhere else)
    if ((this.g.mode === 'world' || this.g.mode === 'house') && this.screen === 'hud') {
      this.updateHUD();
      this.tickFeed();
      if (this.g.touchMode) this.touch.update();
    }
    this.touch?.updateUlt?.(); // (1.34) the ultimate's ★ button
    if (this.g.mode === 'td' && this.screen === 'td') this.tickFeed();
    void dt;
  }
}

Object.assign(UI.prototype, TownUI, MonsUI, ShopUI, ProfilesUI, CloudUI, GuideUI, HandbookUI, TDUI, CardsUI, RewardsUI, OfflineUI, StoreUI, LuckUI, FlowUI, StatsUI, TreeUI, MerchantUI, SettingsUI, SpiritUI, ChestUI, WardrobeUI, PresentsUI);

export { iconOf };
