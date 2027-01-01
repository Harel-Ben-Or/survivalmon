// Town screens, mixed into UI: the town HUD, "Choose your team" at Enter the Wild (drag or tap
// survivalmons into the slots), the Training Hall and the town menu.
import { T } from '../core/lang.js';
import { Sky } from '../systems/sky.js';
import { Presents } from '../systems/presents.js';
import { screenRect } from '../core/bigscreen.js';
import { iconURL, SPR } from '../gfx/assets.js';
import { artURL, npcFaceURL, setHeroLook, heroLookURL } from '../gfx/art.js';
import { NPCS, npcLines, npcStage } from '../content/npcs.js';
import { playOpening, playEnding } from './story.js';
import { gateArrivalScene, friendTownScene, endingScene } from '../content/story_scenes.js';
import { gateSide } from '../content/gates.js';
import { HEROES } from '../content/heroes.js';
import { SPECIES, DEX_IDS } from '../content/species.js';
import { Box, monName } from '../systems/collection.js';
import { Shrine } from '../systems/shrine.js';
import { Goals } from '../systems/goals.js';
import { Daily } from '../systems/daily.js';
import { packsHeldTotal } from '../systems/cardpacks.js';
import { svS, newsWaiting } from './settings_ui.js';
import { bugInfo } from '../systems/community.js';
import { MATERIALS, BUILDINGS, buildingCost } from '../content/buildings.js';
import { homeBuilding, bldLine, countdown, upArrow } from './build_ui.js';
import { ITEMS } from '../content/shop.js';
import { pickTile, skillName, viewMons, gridTile, listTools, lvDrawer, starBadge, stars, skillChips, statBars } from './mons_ui.js';
import { Ranking, CARD_SCORE_MAX } from '../systems/ranking.js';
import { Cloud } from '../systems/cloud.js';
import { RunSave } from '../systems/runsave.js';
import { Offline } from '../systems/offline.js';
import { TIERS } from '../content/skills.js';
import { HERO_BOOST, HERO_UNLOCK } from '../content/gear.js';

import { Meta, TRAINING } from '../systems/meta.js';
import { GATE_SIDES, gateName, gateColor, tierOf } from '../content/gates.js';
import { Audio } from '../core/audio.js';
import { Input } from '../core/input.js';
import { Analytics } from '../systems/analytics.js';
import { FirstStart } from '../systems/firststart.js';
import { xBtn } from './xbtn.js';
import { gateMapSVG, gateInfo } from './gate_map.js';
import { plan, affordCoins, times, BUY_NS } from './bulk.js';
import { bigNum } from './shop_ui.js';
import { Infini } from '../systems/infini.js';
import { rude } from '../core/names.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (id, s = 3) => iconURL('icon', id, s);

// The Hall of Fame's boards (1.23): what orders the players (bigger first; later numbers break ties),
// what each row shows, and which players are listed at all. The top 3 stand on a podium.
const RANK_SHOW = 50;
const RANK_TABS = [
  { id: 'player', name: 'Strongest player', has: (r) => r.teamPower > 0, by: (r) => [r.teamPower], val: (r) => `Team Power ${r.teamPower.toLocaleString()}`,
    sub: (r) => `${r.team.hero === 'rowan' ? 'Their hero' : HEROES[r.team.hero]?.name || 'Hero'} + ${r.team.team.length} survivalmons`, empty: 'No one has a Team Power yet: it counts from your next run.' },
  // Infiniwild's deepest boss beaten (1.32: only the Depth counts, not how long it took); players not there
  // yet follow by their furthest gate
  { id: 'depth', name: 'Best Depth', by: (r) => [r.depth, r.gate, r.level], val: (r) => (r.depth ? `Depth ${r.depth}` : gateName(r.gate)),
    sub: (r) => (r.depth ? 'the deepest boss they beat' : 'not in Infiniwild yet'), empty: 'No one is in the Hall of Fame yet.' },
  { id: 'mon', name: 'Strongest mon', has: (r) => !!r.mon, by: (r) => [r.power], title: (r) => r.mon.nick || SPECIES[r.mon.sp].name, val: (r) => `Power ${r.power.toLocaleString()}`,
    sub: (r) => `${r.name} · Lv ${r.mon.level}${r.mon.stars ? ` · ${'★'.repeat(r.mon.stars)}` : ''}`, empty: 'No survivalmons in the Hall of Fame yet.' },
  { id: 'dex', name: 'Survilection', by: (r) => [r.dex], val: (r) => `${r.dex} / ${DEX_IDS.length}`, sub: () => 'survivalmons found', empty: 'No one is in the Hall of Fame yet.' },
  { id: 'cards', name: 'Cards', has: (r) => r.cards > 0, by: (r) => [r.cards], val: (r) => `${r.cards.toLocaleString()} / ${CARD_SCORE_MAX.toLocaleString()}`,
    sub: () => 'card score: rarity x frame', empty: 'No one has a card yet.' },
];

// What the arrow says about each stop of the tour
const PLACE_WHY = { training: 'Spend coins on upgrades', hatchery: 'Granny Wren is waiting', ranch: 'Where your survivalmons rest' };
const placeWhy = (id) => PLACE_WHY[id];

// (1.51) an upgrade row's "now → next" in few words: the numbers, then the rest of the line ("+45% → +48% Max HP")
const STEP_NUM = /[+−-]?\d[\d,.]*%?/;
function trainStep(a, b) {
  const mb = b.match(STEP_NUM);
  if (!mb) return `${esc(a)} → <b>${esc(b)}</b>`;
  const ma = a && a.match(STEP_NUM);
  return `${ma ? esc(ma[0]) : '0'} → <b>${esc(mb[0])}</b> <span>${esc(b.slice(mb.index + mb[0].length).trim())}</span>`;
}

// (1.54) the Hall of Fame's boards on the rail
const FAME_IC = (id) => ({ player: 'team_power', depth: 'starseed', mon: 'fang', dex: 'egg' }[id] ? `<img class="px" src="${iconURL('icon', { player: 'team_power', depth: 'starseed', mon: 'fang', dex: 'egg' }[id], 3)}" alt="">`
  : '<svg viewBox="0 0 16 16" width="22" height="22" aria-hidden="true"><rect x="3" y="1.5" width="10" height="13" rx="1.6" fill="#f6e7b0" stroke="#c79a3c"/><rect x="4.6" y="3.2" width="6.8" height="5.6" rx=".8" fill="#6fb0d8"/><path d="M5 10.4h6M5 12.2h4" stroke="#c79a3c" stroke-width="1"/></svg>'); // (drawn when the page opens: the icons are ready by then)
const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
const T5_ROOM = '<span class="t5-room" aria-hidden="true"></span>';

export const TownUI = {
  // ------------------------------------------------------------ town HUD
  showTown() {
    this.hideScreens();
    this.screen = 'town';
    this.g.modal = null;
    this.g.syncTownPets?.();
    document.body.classList.add('in-town');
    const team = Box.team().map((m) => `<span class="t-mon ${m.hp <= 0 ? 'fainted' : ''}" title="${esc(monName(m))}"><img class="px" src="${artURL('creature', m.species) || icon('egg', 2)}" alt=""><b>${m.level}</b></span>`).join('');
    // (1.54, the owner's pick A) the menus' black bar across the top of the town too: your hero and Rank, everything you
    // have, ⚡ Power, and ⚙️ + 📋 Menu at its right end (in the room bar5 leaves there). The team stays under it.
    this.el.hud.innerHTML = `
      <div class="u5 t5-bar">${this.bar5('town', T5_ROOM)}</div>
      <div class="town-hud">
        <div class="town-chip panel t-team">${team || '<em>No team yet</em>'}</div>
      </div>
      <div class="t-chips t5">
        <div class="t-row t-top">
        <button class="town-chip panel t-set" data-act="tset" aria-label="Settings">${svS('cog', 18)}<i class="t-set-dot" hidden></i></button>
        <div class="t-dd">
          <button class="town-chip panel t-menu" data-act="tdrop" aria-expanded="false" aria-haspopup="true">📋 Menu <b class="t-menu-n"></b><i class="t-caret">▾</i></button>
          <div class="t-list panel" hidden>
            <button class="t-item t-bag" data-act="mybag"><span class="t-me">${svS('me', 18)}</span><em>Player<small>your things and stats</small></em><b></b></button>
            <button class="t-item t-rw" data-act="rewards"><span>🎁</span><em>Rewards<small>goals, gifts, offline</small></em><b></b></button>
            <button class="t-item t-guide" data-act="help"><span>📖</span><em>Guide</em><b></b></button>
          </div>
        </div>
        </div>
        <button class="town-chip panel t-runwait" data-act="run-wait" hidden>▶ Continue run</button>
        ${this.luckChip('luck-chip t-luck')}
      </div>`;
    this.tDropOpen = false;
    this.el.hud.classList.remove('hidden');
    if (!this.t5rs) { this.t5rs = true; addEventListener('resize', () => { if (this.screen === 'town') this.fitT5(); }); } // (1.54) a turned phone: the bar fits again
    this.th = { bar: this.el.hud.querySelector('.t5-bar'), rw: this.el.hud.querySelector('.t-rw'), bag: this.el.hud.querySelector('.t-bag'), set: this.el.hud.querySelector('.t-set'), menu: this.el.hud.querySelector('.t-menu') };
    this.last = {};
    this.updateCloudItem(); // (1.37) ☁️ Cloud save, once it's there
    this.updateRunChip(); // (1.37) ▶ Continue run, while a run left before its end waits
    this.touch.setVisible(this.g.touchMode);
    Input.endFrame();
  },
  updateRunChip() {
    const b = this.el.hud.querySelector('.t-runwait');
    if (b) b.hidden = !RunSave.has();
  },
  // The arrow to the next place to go (Meta.nextPlace): over its door, with its name, or at the edge
  // of the screen pointing the way when it's off screen. Hidden while anything else is going on.
  updatePlaceArrow() {
    const g = this.g, id = Meta.nextPlace() || (this.treeArrow?.() ? 'training' : null);
    const hide = () => { if (this.placeArrow) this.placeArrow.hidden = true; };
    // (1.25) on the road to Hearthvale (the first run) it points to the town's gate the whole way
    if (g.storyRun && g.mode === 'world') {
      if (!g.world?.story || g.road?.fight || g.road?.done.has('arrive') || g.modal || this.guide || this.modalKind) return hide();
      const { cx, gateY } = g.roadSpots();
      return this.showPlaceArrow('road', [cx, gateY + 16], 'Hearthvale', `${g.roadLeft()} m, follow the arrow`);
    }
    if (!id || g.mode !== 'town' || this.screen !== 'town' || g.townRoom || g.scene || g.modal || this.guide || this.modalKind) return hide();
    let at = null, name = '', why = '';
    if (id.startsWith('gate')) {
      const side = { gate: 'north', gate_e: 'east', gate_s: 'south', gate_w: 'west' }[id], n = g.town.npcs.find((x) => NPCS[x.id]?.gate === side);
      if (n) { at = [n.x, n.y - 30]; name = `${NPCS[n.id].name}, ${side[0].toUpperCase()}${side.slice(1)} Gate`; why = this.flowWhy(id) || 'Head out on a run'; }
    } else {
      const d = g.town.doors.find((x) => x.id === id);
      if (d) { at = [d.x, d.py - 4]; name = d.name; why = (id === 'training' && this.treeArrow?.() && !Meta.data.tour?.includes('training') ? this.treePtsWhy() : this.flowWhy(id) || placeWhy(id)) || 'Just opened!'; }
    }
    if (!at) { Meta.visitPlace(id); if (id === 'training') Meta.data.treePtsSeen = this.treePtsAll?.() ?? 0; return hide(); } // nowhere to point (no such door): skip it
    this.showPlaceArrow(id, at, name, why);
  },
  // (1.51) the arrow's line when it points to the Training Hall for the Skill tree
  treePtsWhy() { const n = this.treeLeft(); return `${n} skill point${n === 1 ? '' : 's'} to spend`; },
  // the arrow over a spot in the world (x, y in world pixels), or at the screen's edge pointing to it
  showPlaceArrow(id, at, name, why) {
    const g = this.g;
    let el = this.placeArrow;
    if (!el) {
      el = this.placeArrow = document.createElement('div');
      el.className = 'place-arrow';
      el.innerHTML = '<span class="pa-name"><b></b><small></small></span><span class="pa-tip">▼</span>';
      this.root.appendChild(el);
    }
    el.hidden = false;
    if (el.dataset.id !== id) { el.dataset.id = id; el.querySelector('b').textContent = name; }
    const small = el.querySelector('small'); if (small.textContent !== why) small.textContent = why;
    const p = g.worldToUi(at[0], at[1]), W = this.root.clientWidth, H = this.root.clientHeight;
    // kept clear of the HUD: the chips along the top, and taller stacks in the top corners
    const mx = 70, bottom = H - 70, safeTop = (sx) => (sx < 140 || sx > W - 140 ? 92 : 50);
    const on = p.x > 24 && p.x < W - 24 && p.y - 52 > safeTop(p.x) && p.y < H - 40;
    let x = p.x, y = p.y;
    if (!on) { x = Math.max(mx, Math.min(W - mx, x)); y = Math.max(safeTop(x) + 22, Math.min(bottom, y)); }
    el.classList.toggle('edge', !on);
    el.style.left = `${Math.round(x)}px`; el.style.top = `${Math.round(y)}px`;
    // off screen, the tip sits on the side of the label facing the place, and points at it
    if (on) { el.style.setProperty('--rot', '0deg'); el.style.setProperty('--dx', '0px'); el.style.setProperty('--dy', '0px'); }
    else {
      const a = Math.atan2(p.y - y, p.x - x), w = el.querySelector('.pa-name').offsetWidth / 2 + 10, h = 26;
      el.style.setProperty('--rot', `${Math.round(a * 180 / Math.PI - 90)}deg`);
      el.style.setProperty('--dx', `${Math.round(Math.cos(a) * w)}px`); el.style.setProperty('--dy', `${Math.round(Math.sin(a) * h)}px`);
    }
  },
  // ------------------------------------------------------------ what's new (content/changelog.js)
  // Every update's notes, newest first; the ones the player hasn't read yet are marked NEW. Opening
  // the page counts as reading them, so the button goes away until the next update.
  // Claims the gift that came with version v (once per save), then shows the page again with what it gave
  // (1.53) What's new lives in ⚙️ Settings: under the version, and All updates for every note (settings_ui.js)
  openNews() { this.showSettings('news'); },

  // ------------------------------------------------------------ the Menu dropdown at the top (1.30, the owner's ask:
  // Rewards, Goals, Stats, Guide and What's new in one list instead of a row of buttons). It closes when you
  // pick something or tap anywhere else.
  toggleTDrop(open = !this.tDropOpen) {
    const list = this.el.hud.querySelector('.t-list'), btn = this.th?.menu;
    if (!list || !btn) { this.tDropOpen = false; return; }
    this.tDropOpen = open;
    list.hidden = !open;
    btn.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    if (open) Audio.play('click');
    if (open && !this.tDropHooked) {
      this.tDropHooked = true;
      document.addEventListener('pointerdown', (e) => { if (this.tDropOpen && !e.target.closest?.('.t-dd')) this.toggleTDrop(false); }, true);
      addEventListener('keydown', (e) => { if (this.tDropOpen && e.key === 'Escape') this.toggleTDrop(false); }, true);
    }
  },

  // ------------------------------------------------------------ goals (systems/goals.js)
  // (1.53) Goals are a tab of the Rewards page (rewards_ui.js)
  openGoals() { this.showRewards('goals'); },
  claimGoal(id) { this.rw5Act('rw5-goal', { dataset: { id } }); },
  // ------------------------------------------------------------ Hall of Fame (systems/ranking.js)
  // Every player's best results, one board per tab, the top 3 on a podium with their hero and team.
  // Your own row is marked, and shown again under the list when you're further down. In Strongest mon,
  // tapping a player opens that survivalmon's card. A copy that can't reach the board shows a preview
  // with made-up players around you.
  // (1.54, the owner's pick A) a page in the new look, not a pop-up: the boards on the rail, the podium and the list in
  // the middle, and You in the panel (your place on this board, Hide me / Show me)
  openRanking(force = false) {
    const look = this.look5('fame', 'b_hall');
    this.prompt?.(null);
    if (this.modalKind) { this.closeModal(); this.modalKind = null; }
    if (!RANK_TABS.some((t) => t.id === this.rankTab)) this.rankTab = 'player';
    this.rankMon = null; this.rankRows = null; this.rankState = 'loading'; this.rankSample = false;
    if (!Ranking.ready) { this.rankRows = Ranking.sample(this.g.best); this.rankSample = true; this.rankState = 'ok'; }
    this.renderRanking();
    if (this.g.mode === 'town') this.tip('b_hall');
    look('fame154');
    if (this.rankSample) return;
    const ask = this.rankAsk = (this.rankAsk || 0) + 1;
    const still = () => ask === this.rankAsk && this.fameOpen();
    (async () => {
      await Ranking.submit(this.g.best); // your newest results first, so you see them in the list
      try { const rows = await Ranking.list(force); if (still()) { this.rankRows = rows; this.rankState = 'ok'; this.renderRanking(); } }
      catch { if (still()) { this.rankState = 'error'; this.renderRanking(); } }
    })();
  },
  fameOpen() { return this.screen === 'fame' && !this.el.select.classList.contains('hidden'); },
  renderRanking() {
    const tab = RANK_TABS.find((t) => t.id === this.rankTab) || RANK_TABS[0], sample = this.rankSample;
    const me = sample ? this.rankRows.at(-1).id : Ranking.myId;
    const on = Ranking.on;
    const rail = `<nav class="u5-rail th5-rail" aria-label="Hall of Fame boards">${RANK_TABS.map((t) => `<button class="${t.id === tab.id ? 'on' : ''}" data-act="rank-tab" data-t="${t.id}" aria-pressed="${t.id === tab.id}">${FAME_IC(t.id)}<span>${esc(t.name)}</span></button>`).join('')}</nav>`;
    this.page5('fame', { title: `🏆 ${esc(tab.name)}`, mid: `<span class="u5-mu">Hall of Fame${sample ? ' · <b class="hf-preview">preview</b>' : ''}</span>`, rail,
      grid: '<div class="u5-g hf5-blk"><div class="rank-body"></div></div>', panel: '<div class="hf5-me"></div>' });
    const pg = this.el.select.querySelector('.pg-fame'), body = pg.querySelector('.rank-body');
    // You: your hero, your place on this board, and whether the others see you
    const you = (place) => {
      pg.querySelector('.hf5-me').innerHTML = `<div class="th5-st">You</div>
        <div class="hf5-you"><img class="px" src="${artURL('hero', Meta.hero) || icon('egg', 3)}" alt=""><div><b>${esc(Meta.playerName)}</b><small>${esc(HEROES[Meta.hero]?.name || '')}</small></div></div>
        <div class="hf5-pl"><span class="u5-mu">Your place</span><b>${place ? ordinal(place) : '–'}</b>${place ? '' : `<small>${this.rankState === 'ok' ? 'not on this board yet' : ''}</small>`}</div>
        ${sample ? '<small class="hf5-note">A preview with made-up players. The real Hall of Fame is in the online game, at harel-ben-or.github.io/survivalmon.</small>'
          : `<small class="hf5-note">${on ? 'Everyone sees your game name and best results.' : "You're hidden: the others don't see you."}</small><button class="u5-b gh hf5-go" data-act="rank-toggle">${on ? 'Hide me' : 'Show me'}</button>`}`;
    };
    you(null);
    if (this.rankState === 'loading') { body.innerHTML = '<p class="rank-msg">Loading the Hall of Fame…</p>'; return; }
    if (this.rankState === 'error') { body.innerHTML = '<p class="rank-msg">Couldn\'t reach the Hall of Fame. Check your connection, then <button class="u5-b y sm" data-act="rank-retry">Try again</button></p>'; return; }
    const rows = this.rankRows.filter(tab.has || (() => true));
    rows.sort((a, b) => { const x = tab.by(a), y = tab.by(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return a.name.localeCompare(b.name); });
    // equal results share a place: 1, 1, 3
    let pos = 0;
    rows.forEach((r, i) => { if (!i || String(tab.by(r)) !== String(tab.by(rows[i - 1]))) pos = i + 1; r.pos = pos; });
    you(rows.find((r) => r.id === me)?.pos);
    // a survivalmon's card (Strongest mon)
    const pick = this.rankMon && this.rankRows.find((r) => r.id === this.rankMon);
    if (pick?.mon) {
      const m = pick.mon, name = m.nick || SPECIES[m.sp].name;
      body.innerHTML = `<div class="rank-card">
        <button class="btn small secondary" data-act="rank-back">‹ Back</button>
        <div class="rank-card-top"><img class="px" src="${artURL('creature', m.sp) || icon('egg', 3)}" alt="">
          <div><h3>${esc(name)}</h3><div class="small">${m.nick ? `${esc(SPECIES[m.sp].name)} · ` : ''}Lv ${m.level} ${stars(m)}</div>
          <div class="small">${esc(pick.name)}${pick.id === me ? ' (you)' : ''} · Power <b>${pick.power.toLocaleString()}</b></div></div></div>
        ${statBars(m.stats)}
        <div class="rank-skills">${skillChips(m)}</div>
      </div>`;
      return;
    }
    if (!rows.length) { body.innerHTML = `<p class="rank-msg">${tab.empty}</p>`; return; }
    const isMon = tab.id === 'mon', tap = (r) => (isMon ? `data-act="rank-mon" data-id="${esc(r.id)}"` : '');
    // a player's hero (drawn once the picture is ready: an outfit loads the first time it's shown)
    const heroImg = (r, cls) => { const h = tab.id === 'player' ? r.team : r; return `<img class="px ${cls}" data-look="${esc(`${h.hero}|${r.gender}|${h.set || ''}`)}" alt="">`; };
    const monImg = (sp, cls) => `<img class="px ${cls}" src="${artURL('creature', sp) || icon('egg', 2)}" alt="">`;
    const figure = (r) => {
      if (isMon) return `<div class="hf-fig">${heroImg(r, 'hf-small')}${monImg(r.mon.sp, 'hf-big')}</div>`;
      if (tab.id === 'player') return `<div class="hf-fig">${heroImg(r, 'hf-hero')}</div><div class="hf-team">${r.team.team.map((sp) => monImg(sp, '')).join('')}</div>`;
      return `<div class="hf-fig">${heroImg(r, 'hf-hero')}${r.mon ? monImg(r.mon.sp, 'hf-mon') : ''}</div>`;
    };
    const col = (r, place) => (r ? `<div class="hf-col c${place}${r.id === me ? ' me' : ''}${isMon ? ' tap' : ''}" ${tap(r)}>
        <span class="hf-name">${r.pos === 1 ? '<span class="hf-crown">👑</span>' : ''}${esc(tab.title ? tab.title(r) : r.name)}</span>
        <span class="hf-val">${esc(tab.val(r))}</span>
        ${isMon ? `<span class="hf-who">${esc(r.name)} · Lv ${r.mon.level}</span>` : ''}
        ${figure(r)}
        <div class="hf-step">${r.pos}</div>
      </div>` : `<div class="hf-col c${place} empty"><div class="hf-step">${place}</div></div>`);
    const sparks = [[33, 52], [67, 46], [4, 90], [96, 84], [36, 104], [64, 112]].map(([x, y]) => `<i class="hf-spark" style="left:${x}%;top:${y}px">✦</i>`).join('');
    const row = (r) => `<div class="rank-row ${r.id === me ? 'me' : ''} ${isMon ? 'tap' : ''}" ${tap(r)}>
        <b class="rank-pos ${r.pos <= 3 ? `p${r.pos}` : ''}">${r.pos}</b>
        ${isMon ? monImg(r.mon.sp, 'rank-pic') : heroImg(r, 'rank-pic')}
        <span class="rank-name"><b>${esc(tab.title ? tab.title(r) : r.name)}${r.id === me ? '<i class="rank-you">you</i>' : ''}</b><small>${esc(tab.sub(r))}</small></span>
        <b class="rank-val">${esc(tab.val(r))}</b>
      </div>`;
    const rest = rows.slice(3, RANK_SHOW), mine = rows.find((r) => r.id === me);
    body.innerHTML = `<div class="hf-pod">${sparks}${col(rows[1], 2)}${col(rows[0], 1)}${col(rows[2], 3)}</div>
      ${rest.map(row).join('')}${mine && rows.indexOf(mine) >= RANK_SHOW ? `<div class="rank-gap">⋯</div>${row(mine)}` : ''}`;
    for (const img of body.querySelectorAll('img[data-look]')) {
      const [hero, gender, set] = img.dataset.look.split('|');
      heroLookURL(hero, gender, set || null).then((url) => { if (url) img.src = url; else img.style.visibility = 'hidden'; });
    }
  },
  rankAct(act, el) {
    if (act === 'rank-tab') { this.rankTab = el.dataset.t; this.rankMon = null; Audio.play('click'); this.renderRanking(); }
    else if (act === 'rank-mon') { this.rankMon = el.dataset.id; Audio.play('click'); this.renderRanking(); }
    else if (act === 'rank-back') { this.rankMon = null; this.renderRanking(); }
    else if (act === 'rank-retry') this.openRanking(true);
    else if (act === 'rank-toggle') {
      const g = this.g;
      g.settings.rank = g.settings.rank === false; g.saveSettings();
      Audio.play('click');
      (g.settings.rank ? Ranking.submit(g.best) : Ranking.leave()).finally(() => { if (this.fameOpen()) this.openRanking(true); });
    }
  },

  updateTownHUD() {
    // (1.54) the black bar: drawn again when anything you have changes (and the room for ⚙️ + Menu fits their width)
    const have = `${Meta.coins},${Meta.shards},${Meta.spirit},${Meta.starseeds},${Object.values(Meta.data.mats || {}).join(',')}`;
    if (this.th.bar && this.last.tbar !== have) { if (this.last.tbar != null) this.th.bar.innerHTML = this.bar5('town', T5_ROOM); this.last.tbar = have; this.fitT5(); }
    // the Goals button lights up with how many are ready to claim
    const ready = Goals.ready();
    // (1.53) ⚙️ Settings gets a red dot while there's an update the player hasn't read, a gift to claim, or two cloud saves to choose from
    const news = newsWaiting(), dot = news || !!Cloud.conflict;
    if (this.th.set && this.last.tset !== dot) { this.last.tset = dot; this.th.set.querySelector('.t-set-dot').hidden = !dot; this.th.set.classList.toggle('ready', dot); }
    // (1.53) the shorter-Menu tip is only for players who knew the old Menu (checked once, before this visit's tips)
    // (1.54) the town's black bar: its tip only for players who knew the old town (a run done before this visit)
    if (!this.m154) { this.m154 = true; if (!(Meta.data.runs > 0)) for (const t of ['town154', 'town175']) if (!Meta.tipSeen(t)) Meta.markTip(t); }
    if (!this.m153) { this.m153 = true; if (!Meta.tipSeen('menu153') && !['rewards', 'mystats', 'goals', 'news', 'handbook', 'offline'].some((k) => Meta.tipSeen(k))) Meta.markTip('menu153'); }
    // (1.34) never during a story scene: the box covered Granny Wren's welcome on a new player's first visit
    const free = this.screen === 'town' && !this.g.modal && !this.g.scene;
    // (1.65) a new player's 📋 Menu comes with the first run home
    const dd = this.th.menu?.parentElement, first = this.flowFirst();
    if (dd && dd.hidden !== first) { dd.hidden = first; this.fitT5(); }
    // (1.34) a run home after walking in: the road to Hearthvale (and a road closed half way) doesn't count
    const realRun = (Meta.data.runs || 0) > (Meta.data.arriveRuns || 0);
    // (each check skips a tip already seen, so a prize or news still waiting doesn't hold up the tips after it)
    if (Meta.data.luck === 'wait') { if (free && this.luckReady()) this.showLuck(); } // (1.65) the 24-hour wild gift: a new player's comes right after the first talks (other tips wait for it)
    else if (free && !this.guide && !this.guideQ?.length && !this.arriving && Presents.bigReady) { if (SPR.xpresent || performance.now() - (this.bpT ||= performance.now()) > 8000) this.openBigPresent(); } // (1.79) the big Christmas present, before anything else talks
    else if (news && free && !Meta.tipSeen('news') && realRun) this.tip('news'); // (1.65: a new player's first real run comes first, so nothing talks right after the gift)
    else if (free && !this.guide && !Meta.tipSeen('menu153')) this.tip('menu153'); // (1.53) the shorter Menu, for players who knew the old one
    else if (free && !this.guide && !Meta.tipSeen('town154')) this.tip('town154'); // (1.54) the black bar in town
    else if (free && !this.guide && !Meta.tipSeen('town175')) this.tip('town175'); // (1.75) the new town
    else if (free && !this.guide && Sky.christmas() && realRun && !Meta.tipSeen('xmas')) this.tip('xmas'); // (1.75) Christmas in town
    else if (Meta.data.evoNudge && free && !this.guide) { Meta.data.evoNudge = false; Meta.save(); this.tip('evonudge'); } // (1.25) 3 gate losses, nobody evolved (Game.endRun)
    else if (this.rwReady > 0 && !Meta.tipSeen('rewards') && realRun && free && !this.guide) this.tip('rewards'); // (1.30) after the first run, once (1.34: the first real one, not the road)
    else if (this.g.mouse && !this.g.touchMode && Meta.data.runs >= 2 && free && !this.guide && !Meta.tipSeen('computer')) this.tip('computer'); // (1.67) the mouse and the controller, on a computer only
    else if (Meta.data.leftRun && this.g.mouse && !this.g.touchMode && !this.g.settings.keepOn && free && !this.guide && !Meta.tipSeen('keepon')) this.tip('keepon'); // (1.87) a run paused because you left the window
    else if (Meta.data.runs >= 3 && free && !this.guide && !Meta.tipSeen('handbook')) this.tip('handbook');
    else if (this.treeLeft?.() > 0 && !Meta.tipSeen('tree') && realRun && free && !this.guide) this.tip('tree'); // (1.34) points to spend in the Skill tree
    else if (Cloud.visible && !Cloud.on && Meta.data.runs >= 6 && free && !this.guide && !Meta.tipSeen('cloud')) this.tip('cloud'); // (1.37) keep the game safe online
    else if (Meta.data.runs >= 4 && free && !this.guide) this.tip('mystats'); // (1.30) once the Guide tip has been shown // the Guide, once a player knows the basics
    // (1.30) the Rewards button: how many prizes wait (the login prize, missions, big gifts)
    const now = performance.now();
    if (this.last.trw == null || now - (this.rwAt || 0) > 1000) { this.rwAt = now; this.rwReady = Daily.ready(); } // (counted once a second)
    // (1.46) the Offline reward counts as one
    const off = Offline.ready ? 1 : 0;
    // (1.53) Rewards holds Goals and the Offline reward too: everything waiting there, added up
    const rw = this.rwReady, waiting = (ready || 0) + (rw || 0) + off;
    if (this.th.rw && this.last.trw !== waiting) { this.last.trw = waiting; this.th.rw.classList.toggle('ready', waiting > 0); this.th.rw.querySelector('b').textContent = waiting ? String(waiting) : ''; }
    // (1.42) the Bag: how many card packs wait in it (just the number, no glow)
    const pk = packsHeldTotal();
    if (this.th.bag && this.last.tbag !== pk) { this.last.tbag = pk; this.th.bag.querySelector('b').textContent = pk ? String(pk) : ''; }
    // (1.30) the Menu button at the top: the prizes waiting in Rewards (1.51: the Skill tree is in the Training Hall now;
    // 1.53: What's new is in ⚙️ Settings, which has its own dot)
    if (this.th.menu && this.last.tmenu !== waiting) { this.last.tmenu = waiting; this.th.menu.classList.toggle('ready', waiting > 0); this.th.menu.querySelector('b').textContent = waiting ? String(waiting) : ''; this.fitT5(); }
  },
  // (1.54) the bar keeps room at its right end as wide as ⚙️ + 📋 Menu, so its numbers never sit under them
  fitT5() {
    const top = this.el.hud.querySelector('.t-chips.t5 .t-top'), room = this.el.hud.querySelector('.t5-room');
    if (!top || !room) return;
    const w = Math.ceil(screenRect(top, this.g.uiK).width / this.g.uiK);
    if (!w) { requestAnimationFrame(() => this.fitT5()); return; }
    room.style.width = `${w + 6}px`;
    // on a small screen, what doesn't fit whole is left out (never half a number): it's all in 👤 Player
    const box = this.el.hud.querySelector('.t5-bar .u5-gcs'), end = box?.getBoundingClientRect().right;
    box?.querySelectorAll('.u5-gc').forEach((c) => c.classList.toggle('t5-cut', c.getBoundingClientRect().right > end + 0.5));
  },

  // ------------------------------------------------------------ Enter the Wild: choose your team
  // side: the gate you head out by picks its newest level ("Run again" keeps the last one)
  showTeam(side) {
    const lv = GATE_SIDES.includes(side) ? Meta.gateOpen(side) : 0;
    if (lv) { Meta.data.gateTier = tierOf(side, lv); Meta.save(); }
    if (Infini.on) Infini.on = false; // (1.24) a gate is always a gate run: Infiniwild is through the portal
    this.heroOpen = false;
    this.renderTeam();
    if (Meta.gates >= GATE_SIDES.length) this.tip('gatecircle'); // (1.26: a new tip, so players who saw the old one learn the circle)
  },
  // (1.24) The Starfall Tower's keeper: the same team screen, set for Infiniwild, with the Depth to start at
  showInfini() {
    if (!Infini.open) return;
    Infini.on = true;
    this.heroOpen = false;
    this.renderTeam();
    this.tip('infini3');
  },
  // (1.40) the Wild screen (mons_ui.js renderWild5): every survivalmon on the left, the team and what it brings on the right
  renderTeam() { this.renderWild5(); },
  // The gate for the next run (1.26): a small copy of the gate map with the picked gate's name and what it's
  // like; tap it for the big map (showGateMap). Infiniwild shows its Depth instead.
  gateChooser() {
    if (Infini.on) return `<div class="t2-gate"><span class="small">Infiniwild · start at</span><div class="gc-row gc-irow">${this.depthPicker()}</div><div class="small gc-note">${this.depthNote()}</div></div>`;
    const t = Meta.pickedTier(), info = gateInfo(t);
    return `<button class="t2-gate gm-inline" data-mact="gate-map" style="--gc:${gateColor(t)}" aria-label="Gate map: pick a gate">
      <span class="gm-thumb">${gateMapSVG({ mini: true, picked: t })}</span>
      <span class="gm-txt"><b>${esc(gateName(t))} ›</b><span class="small">${esc(info.status)}</span><span class="small">${esc(info.tough)}</span></span></button>`;
  },
  // The gate map (gate_map.js): the 16 gate levels on a road spiralling out from Hearthvale. Tap one you've
  // opened to pick it for the next run; the map stays open to show what it's like.
  // (1.54) a page in the new look: the map in the middle, the picked gate in the panel; ✕ goes back to the team
  showGateMap() {
    const t = Meta.pickedTier(), info = gateInfo(t);
    this.page5('gatemap', { title: 'Gates', mid: '<span class="u5-mu">tap a gate you\'ve opened to pick it</span>',
      grid: `<div class="u5-g gm5-blk"><div class="gm-map gm5-map">${gateMapSVG({ picked: t })}</div></div>`,
      panel: `<div class="th5-st">Next run</div>
        <div class="gm-info gm5-info" style="--gc:${gateColor(t)}"><b>${esc(gateName(t))}</b><span>${esc(info.status)}</span><span>${esc(info.tough)}</span></div>
        <small class="gm5-note">They open in a circle round Hearthvale: North, East, South, West, then North again a level up.</small>
        <div class="gm-legend small"><span class="won">Won</span><span class="next">Next</span><span class="locked">Locked</span></div>
        <span class="u5-sp"></span><button class="u5-b y gm5-go" data-mact="gm-close">Back to your team</button>`,
      end: `<button class="u5-x" data-mact="gm-close" aria-label="Back to your team"><svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M3.4 2 8 6.6 12.6 2 14 3.4 9.4 8l4.6 4.6-1.4 1.4L8 9.4 3.4 14 2 12.6 6.6 8 2 3.4z"/></svg></button>` });
  },
  pickGateMap(t) {
    if (!Meta.tierOpen(t)) { this.toast(`${gateName(t)} opens after the ${gateName(t - 1)}.`); return; }
    Infini.on = false;
    Meta.data.gateTier = t; Meta.save();
    this.renderTeam();
    this.showGateMap();
  },
  // (1.32) Infiniwild's start: any Depth from 1 to one past the record. « and » jump to the ends.
  depthPicker() {
    const d = Infini.start(), top = Infini.deepest;
    const b = (to, lbl, aria, on) => `<button class="gc-b gc-dp" data-mact="inf-depth" data-d="${on ? to : ''}" style="--gc:#ff4f6d" ${on ? '' : 'disabled'} aria-label="${aria}">${lbl}</button>`;
    return (top > 2 ? b(1, '«', 'Start at Depth 1', d > 1) : '') + b(d - 1, '−', 'Start shallower', d > 1)
      + `<b class="gc-depth">Depth ${d}</b>`
      + b(d + 1, '+', 'Start deeper', d < top) + (top > 2 ? b(top, '»', 'Start at the deepest Depth', d < top) : '');
  },
  // (1.36) a Depth is an 8:00 run; a record from before then was counted again (Meta.migrate)
  depthNote() {
    const old = Meta.data.inf?.oldBest;
    return `Beat the Night Lord (he comes at 7:30) to win · Record: ${Infini.best ? `Depth ${Infini.best}` : 'none yet'}${old ? ` (old Depth ${old})` : ''}`;
  },
  heroToggle() { this.heroOpen = !this.heroOpen; Audio.play('click'); this.renderTeam(); },
  pickHero(id) {
    if (!Meta.isHeroUnlocked(id)) { this.toast(`${HERO_UNLOCK[id].text}.`); return; }
    Meta.setHero(id);
    Audio.play('click');
    this.heroOpen = false;
    if (this.modalKind === 'hero5') this.closeModal(); // (1.40) the hero picker over the Wild screen
    this.renderTeam();
  },

  // ------------------------------------------------------------ Training Hall
  // (1.51, the owner's pick) the Training Hall in the new look (page5): the rail holds Upgrades, then each hero's
  // 🌳 Skill tree (ui/tree_ui.js). Upgrades are rows with a price button on each: one tap buys ×1 / ×5 / ×10 (as many
  // as you can pay for); the panel adds up everything the hall gives your hero now, and the hall's own level.
  showTraining(tab, heroId) {
    this.prompt(null);
    const was = this.screen === 'training' && !this.el.select.classList.contains('hidden'), knew = Meta.tipSeen('b_training'); // (this.screen stays set after a page closes)
    // no tab asked for: the one you were on, or (from Coach Hale) a Skill tree when the arrow pointed here for new points
    const tree = tab === 'tree' || (tab == null && (was ? this.trainTab === 'tree' : this.treeArrow() && !(Meta.flowOn && !Meta.tipSeen('tree')))); // (1.65: a new player buys an upgrade first)
    if (tree && (!was || this.trainTab !== 'tree' || heroId)) this.treeStart(heroId);
    this.trainTab = tree ? 'tree' : 'up';
    this.renderTraining();
    if (!was && this.g.mode === 'town' && Meta.guideOn) { if (knew) this.tip('train151'); else if (!Meta.tipSeen('train151')) Meta.markTip('train151'); } // the new look, for players who knew the old hall
    if (tree) this.treeShown();
  },
  renderTraining() {
    if (this.trainTab === 'tree') { this.treePage(); return; }
    const sel = TRAINING.some((u) => u.id === this.trainSel) ? this.trainSel : null, lv = Meta.buildingLevel('training');
    const N = this.buyN || 1, buyPlan = (u) => plan(N, Meta.level(u.id), (L) => Meta.cost(u.id, L), affordCoins);
    const coin = (n, short) => `<span class="u5-pc ${short ? 'short' : ''}"><img class="px" src="${icon('coin', 2)}" alt="">${bigNum(n)}</span>`;
    const rows = TRAINING.map((u) => {
      const L = Meta.level(u.id), maxed = Meta.cost(u.id) === null, p = buyPlan(u), top = Meta.maxLevel(u);
      const line = maxed ? esc(u.desc(L)) : trainStep(L ? u.desc(L) : '', u.desc(L + Math.max(1, p.k)));
      return `<div class="th5-row${u.id === sel ? ' on' : ''}${maxed ? ' mx' : ''}" data-mact="train-sel" data-u="${u.id}"><img class="px" src="${icon(u.icon, 3)}" alt="">
        <div class="th5-ri"><div><b>${esc(u.name)}</b> <span class="th5-lv">${maxed ? 'MAX' : top === Infinity ? `Lv ${L}` : `${L}/${top}`}</span></div><small>${line}</small></div>
        ${maxed ? '<span class="th5-buy th5-mx">MAX</span>' : `<button class="u5-b y th5-buy${p.k ? '' : ' no'}" data-buy="${u.id}" ${p.k ? '' : 'aria-disabled="true"'} aria-label="${times('Buy', Math.max(1, p.k))}: ${esc(u.name)}, ${p.cost.toLocaleString()} coins">${p.k > 1 ? `<em>×${p.k}</em>` : ''}${coin(p.cost, !p.k)}</button>`}</div>`;
    }).join('');
    const ladders = TRAINING.filter((u) => u.ladder).map((u) => u.name);
    const sum = TRAINING.map((u) => { const L = Meta.level(u.id); return `<div class="th5-sl${u.id === sel ? ' on' : ''}${L ? '' : ' no'}"><img class="px" src="${icon(u.icon, 2)}" alt=""><span>${esc(L ? u.desc(L) : `${u.name}: not trained yet`)}</span></div>`; }).join('');
    this.page5('training', {
      title: 'Upgrades', mid: '<span class="u5-mu">for every hero, for good</span>',
      tools: `<span class="qty-bar th5-qty" role="group" aria-label="How many to buy at once">${BUY_NS.map((k) => `<button class="u5-b gh sm${k === N ? ' on' : ''}" data-mact="buy-n" data-n="${k}" aria-pressed="${k === N}">×${k}</button>`).join('')}</span>`,
      rail: this.trainRail(),
      grid: `<div class="u5-g th5-rows">${rows}</div>`,
      panel: `<div class="th5-st">From the Training Hall</div><div class="th5-sum">${sum}</div>
        ${bldLine('training', lv >= 5 ? `${ladders.slice(0, -1).join(', ')} and ${ladders.at(-1)} have no top level` : `Lv ${lv + 1} raises the top levels`)}`,
    });
    this.el.select.querySelector('.pg-training .u5-pn')?.classList.add('th5-upn');
  },
  buyTraining(id) {
    let n = 0;
    while (n < (this.buyN || 1) && Meta.buy(id)) n++; // up to ×N levels, while you can pay
    Audio.play(n ? 'levelup' : 'click');
    this.trainSel = id;
    this.renderTraining();
    if (n) this.flowTrained(); // (1.65) a new player's first upgrade: the Skill tree is next
  },

  // ------------------------------------------------------------ talking to the villagers
  // The talk box: their face, name and a line, with the building's button (keepers), Chat and Bye
  // A gate's guard turns you back until you've beaten the Night Lord past the gate before
  gateBlocked(id) { const def = NPCS[id]; return !!def.blocked && (def.gate ? !Meta.gateOpen(def.gate) : !Meta.isUnlocked(def.home)); }, // a gate's guard, or Vesper at the sealed Starfall Tower
  talkLines(id) { return this.gateBlocked(id) ? NPCS[id].blocked : npcLines(id, this.talkStage()); },
  openTalk(n) {
    const def = NPCS[n.id], lines = this.talkLines(n.id), blocked = this.gateBlocked(n.id);
    const i = def.hello && !blocked ? -1 : blocked ? 0 : Math.floor(Math.random() * lines.length);
    this.talk = { n, i, text: this.withName(i < 0 ? def.hello : lines[i] || '...') };
    this.g.modal = 'talk';
    this.prompt(null);
    this.renderTalk();
  },
  talkStage() { return npcStage(Meta.data.bestTime || 0, Box.mons.length); },
  withName(t) { return T(t).replace(/\{name\}/g, Meta.heroName(Meta.hero)); },
  renderTalk() {
    const { n, text } = this.talk, def = NPCS[n.id], first = this.flowFirst() && def.gate === 'north'; // (1.65) a new player's first time out: one button
    this.openModal(`
      <div class="talk-box panel">${xBtn('data-talk="bye"', { label: 'Bye' })}
        <img class="px talk-face" src="${npcFaceURL(n.id)}" alt="">
        <div class="talk-main">
          <div class="talk-name"><b>${esc(def.name)}</b><span>${esc(def.role)}</span></div>
          <p class="talk-text">${esc(text)}</p>
          <div class="talk-actions">
            ${def.act && !this.gateBlocked(n.id) ? `<button class="btn small" data-talk="act">${esc(first ? 'Head to the wild' : def.act[0])} <span class="key">E</span></button>` : ''}
            ${first ? '' : `<button class="btn small secondary" data-talk="chat">Chat${def.act && !this.gateBlocked(n.id) ? '' : ' <span class="key">E</span>'}</button>
            <button class="btn small secondary" data-talk="bye">Bye <span class="key">Esc</span></button>${this.upgradeBtn(n.id)}`}
          </div>
        </div>
      </div>`);
    this.modalKind = 'talk';
    this.el.modal.classList.add('talk-modal');
  },
  // (1.75) The one way to upgrade a building: its keeper's Upgrade button, in the same place for every building (the right
  // end of the talk box's row). It says where the building is: the next level, how long it still builds, or the top level.
  upgradeBtn(npc) {
    const id = homeBuilding(npc);
    if (!id) return '';
    const L = Meta.buildingLevel(id), job = Meta.building(id), c = buildingCost(id, L), can = !job && c && Meta.canAfford(c);
    const say = job ? `<b>Building</b><i data-until="${job.done}">${countdown(Math.max(0, (job.done - Date.now()) / 1000))}</i>` : c ? `<b>Upgrade</b><i>Lv ${L} → ${L + 1}</i>` : `<b>Lv ${L}</b><i>Top level</i>`;
    return `<button class="btn small tk-up${can ? ' can' : ''}${c || job ? '' : ' top'}" data-talk="upgrade" aria-label="${esc(BUILDINGS[id].name)}, level ${L}${c ? ': upgrade' : ''}">${upArrow(12)}<span>${say}</span> <span class="key">U</span></button>`;
  },
  // a building just got done: its keeper's talk box, or its window, shows the new level at once
  builtNow(ids) {
    if (this.modalKind === 'talk' && this.talk && ids.includes(homeBuilding(this.talk.n.id))) this.renderTalk();
    else if (this.modalKind === 'bld5' && ids.includes(this.bld5)) this.showBld5(this.bld5);
  },
  talkAct(what) {
    if (what.startsWith('name-')) { this.nameAct(what); return; }
    if (what.startsWith('look-') || what.startsWith('creator-')) { this.creatorAct(what); return; }
    if (what === 'seq-next') { this.seqNext?.(); return; }
    if (!this.talk) return;
    const { n } = this.talk, def = NPCS[n.id];
    if (what === 'upgrade') {
      const id = !this.flowFirst() && homeBuilding(n.id);
      if (!id) return;
      Audio.play('click');
      this.bldTalk = this.talk; // closing the building's window goes back to the talk
      this.showBld5(id);
      return;
    }
    if (what === 'chat') {
      const lines = this.talkLines(n.id);
      this.talk.i = (this.talk.i + 1) % lines.length;
      this.talk.text = this.withName(lines[this.talk.i] || '...');
      this.renderTalk();
      return;
    }
    this.closeModal();
    this.el.modal.classList.remove('talk-modal');
    this.modalKind = null; this.talk = null;
    n.talking = false;
    this.g.modal = null;
    Input.endFrame();
    if (what === 'act' && def.act && !this.gateBlocked(n.id)) this[def.act[1]]?.(def.gate);
  },

  // ------------------------------------------------------------ the player's name
  // Ollie at the gate asks who you are, the first time you come to town as the main character;
  // the town menu can ask again. The name is used everywhere the main character's name shows.
  openNaming(fromMenu = false) {
    this.g.modal = 'naming';
    this.prompt(null);
    this.namingFromMenu = fromMenu;
    this.openModal(`
      <div class="talk-box panel">
        <img class="px talk-face" src="${npcFaceURL('ollie')}" alt="">
        <div class="talk-main">
          <div class="talk-name"><b>Ollie</b><span>Gate guard</span></div>
          <p class="talk-text">${fromMenu ? 'A new name? Go on, tell me.' : (Meta.data.runs || 0) <= 1 ? 'Halt! You came up the crater road? Then you have seen it: the wild is not safe any more. What do they call you, traveller?' : 'Halt! A new face. What do they call you, traveller?'}</p>
          <div class="talk-actions name-row">
            <input class="name-input" maxlength="14" value="${esc(Meta.playerName)}" aria-label="Your name" autocomplete="off" spellcheck="false" enterkeyhint="done">
            <button class="btn small" data-talk="name-ok">That's me</button>
            ${fromMenu ? '<button class="btn small secondary" data-talk="name-cancel">Cancel</button>' : ''}
          </div>
        </div>
      </div>`);
    this.modalKind = 'naming';
    this.el.modal.classList.add('talk-modal');
    const inp = this.el.modal.querySelector('.name-input');
    setTimeout(() => { inp?.focus(); inp?.select(); }, 60);
  },
  nameAct(what) {
    if (what === 'name-ok') {
      const first = !this.namingFromMenu;
      const name = Meta.setName(this.el.modal.querySelector('.name-input')?.value);
      Audio.play('levelup');
      this.nameNote();
      this.el.modal.querySelector('.talk-text').textContent = first
        ? `Welcome to the village, ${name}! Granny Wren keeps the eggs at the Hatchery. Off you go, and mind the Blight.`
        : `${name} it is. I will tell the others.`;
      this.el.modal.querySelector('.name-row').innerHTML = '<button class="btn small" data-talk="name-done">Bye <span class="key">E</span></button>';
      this.modalKind = 'naming-done';
      return;
    }
    // name-cancel or name-done
    this.closeModal();
    this.el.modal.classList.remove('talk-modal');
    this.modalKind = null;
    this.g.modal = null;
    Input.endFrame();
    if (what === 'name-done' && !this.namingFromMenu) this.tip('town'); // Moss shows a new player round
  },

  // ------------------------------------------------------------ who you are: a boy or a girl, and a name
  // Asked at the start of every new game (a new player), and again from the town menu. Your friends and
  // everything you've earned stay; only your look and name change.
  openCreator(fromMenu = false) {
    return new Promise((resolve) => {
      this.creatorDone = resolve;
      this.creatorFromMenu = fromMenu;
      this.creatorLook = Meta.gender || 'boy';
      this.g.modal = 'creator';
      this.prompt(null);
      this.renderCreator();
    });
  },
  renderCreator() {
    const look = (gd, label) => `<button class="creator-look ${this.creatorLook === gd ? 'sel' : ''}" data-talk="look-${gd}"><img class="px" src="${artURL('hero', gd === 'girl' ? 'you_girl' : 'you_boy')}" alt=""><span>${label}</span></button>`;
    const name = this.el.modal.querySelector('.name-input')?.value ?? (Meta.data.name || '');
    this.openModal(`
      <div class="modal-box panel creator-box">${this.creatorFromMenu ? xBtn('data-talk="creator-cancel"') : ''}
        <h2>${this.creatorFromMenu ? 'Your character' : 'Who are you?'}</h2>
        <div class="lvl-sub">A ranger trainee from Brightnest. Are you a boy or a girl?</div>
        <div class="creator-looks">${look('boy', 'Boy')}${look('girl', 'Girl')}</div>
        <div class="name-row creator-name"><span>Your name</span><input class="name-input" maxlength="14" value="${esc(name)}" placeholder="Your name" aria-label="Your name" autocomplete="off" spellcheck="false" enterkeyhint="done"></div>
        <div class="loot-actions"><button class="btn" data-talk="creator-ok">${this.creatorFromMenu ? 'Done' : 'Begin'} <span class="key">Enter</span></button>${this.creatorFromMenu ? '<button class="btn secondary" data-talk="creator-cancel">Cancel</button>' : ''}</div>
      </div>`);
    this.modalKind = 'creator';
  },
  // (1.89) a rude name stays yours, but nobody else has to read it (core/names.js)
  nameNote() { if (rude(Meta.playerName)) this.toast('Other players see "Ranger" in the Hall of Fame.'); },
  creatorAct(what) {
    if (what === 'look-boy' || what === 'look-girl') { this.creatorLook = what.slice(5); this.renderCreator(); return; }
    if (what === 'creator-ok') {
      const v = this.el.modal.querySelector('.name-input')?.value;
      Meta.setGender(this.creatorLook);
      Meta.setName(v || Meta.data.name || 'Ranger');
      this.nameNote();
      setHeroLook(Meta.gender);
      this.g.dressHeroes();
      Audio.play('levelup');
    }
    this.closeModal();
    this.modalKind = null;
    this.g.modal = null;
    Input.endFrame();
    const done = this.creatorDone; this.creatorDone = null;
    if (this.g.mode === 'town') this.showTown();
    done?.(what === 'creator-ok');
  },

  // ------------------------------------------------------------ story scenes in the talk box
  // lines: [{ who: an NPC id, a hero id, 'you' or 'crowd', text }] shown one at a time
  talkSeq(lines, done) {
    let i = 0;
    this.g.modal = 'talkseq';
    this.prompt(null);
    const show = () => {
      const L = lines[i], who = L.who;
      const npc = NPCS[who], hero = who === 'you' ? 'rowan' : HEROES.some((h) => h.id === who) ? who : null;
      const face = npc ? npcFaceURL(who) : hero ? artURL('hero', hero) : npcFaceURL(L.face || 'tib');
      const name = who === 'you' ? Meta.playerName : npc ? npc.name : hero ? Meta.heroName(hero) : L.name || 'Townsfolk';
      const role = L.role ?? (npc ? npc.role : hero && who !== 'you' ? 'Your friend' : who === 'you' ? 'You' : 'A crowd at the gate');
      this.openModal(`
        <div class="talk-box panel">
          <img class="px talk-face" src="${face}" alt="">
          <div class="talk-main">
            <div class="talk-name"><b>${esc(name)}</b><span>${esc(role)}</span></div>
            <p class="talk-text">${esc(this.withName ? this.withName(L.text) : L.text)}</p>
            <div class="talk-actions"><button class="btn small" data-talk="seq-next">${i < lines.length - 1 ? 'Next' : 'OK'} <span class="key">E</span></button></div>
          </div>
        </div>`);
      this.el.modal.classList.add('talk-modal');
      this.modalKind = 'talkseq';
    };
    this.seqNext = () => {
      i++;
      if (i < lines.length) { show(); return; }
      this.seqNext = null;
      this.closeModal();
      this.el.modal.classList.remove('talk-modal');
      this.modalKind = null;
      this.g.modal = null;
      Input.endFrame();
      done?.();
    };
    show();
  },
  // On arriving in town: the story's next beat, if there is one. Returns true when one started.
  storyBeats(found = []) {
    const after = (fn) => () => { Meta.save(); fn(); };
    // an old save that has no look yet: ask once
    if (!Meta.gender && Meta.data.runs) { this.openCreator(false).then(() => this.storyBeats(found)); return true; }
    // the first time at Hearthvale: the townsfolk gather round you at the gate, Hollis's name, Granny Wren
    if (!Meta.data.metWren && Meta.data.sawOpening && ((Meta.data.runs || 0) <= 2 || this.g.fromRoad)) {
      this.g.fromRoad = false;
      Meta.data.metWren = true;
      this.flowBegin(); // (1.65) the arrow: out through the North Gate first; the rest of the town comes over the next runs (flow_ui.js)
      Meta.data.luck ||= 'wait'; delete Meta.data.luckOld; this.arriving = true; // (1.65) the welcome gift pops up once the talks are over (updateTownHUD)
      Meta.data.arriveRuns = Meta.data.runs || 0; // (1.34) the runs counted on walking in (the road, or a road closed half way): later tips wait for one more
      this.g.playScene(gateArrivalScene(this.g)).then(after(() => { if (!this.storyBeats(found)) this.tip('town'); this.arriving = false; }));
      return true;
    }
    // a friend found past a gate walks in with you
    if (found.length) {
      const id = found[0];
      this.g.playScene(friendTownScene(this.g, id, gateSide(this.g.tier || 0))).then(after(() => { this.storyBeats(found.slice(1)); }));
      return true;
    }
    // past the West Gate Lv 4: the Scar, then Granny Wren comes to meet you
    if (Meta.data.allGates && !Meta.data.sawEnding) {
      Meta.data.sawEnding = true;
      this.g.modal = 'story';
      playEnding({ root: this.root }).then(() => {
        this.g.modal = null; this.showTown();
        this.g.playScene(endingScene(this.g, gateSide(this.g.tier || 0))).then(after(() => {}));
      });
      return true;
    }
    this.flowHome(); // (1.65) back from one of a new player's runs: one more part of town
    return false;
  },

  // ------------------------------------------------------------ the opening story
  // A new game: the opening plays, the egg is picked inside it, and its escape is the first run
  // (which ends at the village gate, where Ollie asks your name).
  async startOpening() {
    const start = FirstStart.pick(this.g.settings); // (1.77) the road or the first fight, by chance
    Analytics.track('opening_start', { start });
    if (!Meta.gender) await this.openCreator(false); // a new game: boy or girl, and your name, first
    this.hideScreens();
    this.screen = 'story';
    await playOpening({ root: this.root, onPick: (id) => this.chooseStarter(id, true) });
    if (Box.isEmpty && !Box.eggs.length) { this.showStarter(); return; } // no egg picked: the old way
    Meta.data.sawOpening = true; Meta.save();
    Box.save();
    this.g.startRun(Meta.hero);
  },
  // Watch it again from the town menu
  async replayOpening() {
    this.closeModal();
    this.g.modal = 'story';
    this.el.hud.classList.add('hidden');
    await playOpening({ root: this.root, replay: true });
    this.g.modal = null;
    this.showTown();
  },

  communityOpened() { Analytics.track('community_open'); },
  // Copies a few lines for a bug report (version, device, how far the save is; no names). Where the
  // page can't write to the clipboard, the text is shown to be copied by hand.
  copyBugInfo() {
    const text = bugInfo(this.g);
    Analytics.track('bug_info');
    const done = () => this.toast('Bug info copied. Paste it into your bug report.');
    const show = () => {
      this.openModal(`<div class="modal-box panel bug-box">${xBtn('data-act="close"')}<h2>Bug info</h2><p class="pg-note">Select these lines and copy them into your bug report:</p>
        <textarea class="bug-info" readonly rows="5">${esc(text)}</textarea><div class="loot-actions"><button class="btn" data-act="close">Close</button></div></div>`);
      this.el.modal.querySelector('.bug-info')?.select();
    };
    try { navigator.clipboard.writeText(text).then(done, show); } catch { show(); }
  },
  // (1.53) the town menu (II / Esc) is gone: ⚙️ Settings (settings_ui.js) took its place
};
