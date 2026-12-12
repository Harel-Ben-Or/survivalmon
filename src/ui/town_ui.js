// Town screens, mixed into UI: the town HUD, "Choose your team" at Enter the Wild (drag or tap
// survivalmons into the slots), the Training Hall and the town menu.
import { iconURL } from '../gfx/assets.js';
import { artURL, npcFaceURL, setHeroLook, heroLookURL } from '../gfx/art.js';
import { NPCS, npcLines, npcStage } from '../content/npcs.js';
import { playOpening, playEnding } from './story.js';
import { gateArrivalScene, friendTownScene, endingScene } from '../content/story_scenes.js';
import { gateSide } from '../content/gates.js';
import { HEROES } from '../content/heroes.js';
import { SPECIES, DEX_IDS, BASE_IDS } from '../content/species.js';
import { Box, monName, rollSkills } from '../systems/collection.js';
import { Shrine } from '../systems/shrine.js';
import { Goals } from '../systems/goals.js';
import { Daily } from '../systems/daily.js';
import { CHANGELOG, gameVersion, unseenUpdates, giftOpen, giftText } from '../content/changelog.js';
import { COMMUNITY_URL, bugInfo } from '../systems/community.js';
import { MATERIALS } from '../content/buildings.js';
import { ITEMS } from '../content/shop.js';
import { pickTile, skillName, viewMons, listBar, gridTile, listTools, lvDrawer, starBadge, stars, skillChips, statBars } from './mons_ui.js';
import { Ranking, CARD_SCORE_MAX } from '../systems/ranking.js';
import { Cloud } from '../systems/cloud.js';
import { RunSave } from '../systems/runsave.js';
import { TIERS } from '../content/skills.js';
import { HERO_BOOST, HERO_UNLOCK } from '../content/gear.js';

import { Meta, TRAINING } from '../systems/meta.js';
import { GATE_SIDES, gateName, gateColor, tierOf } from '../content/gates.js';
import { Audio } from '../core/audio.js';
import { Input } from '../core/input.js';
import { Update, appVersion } from '../core/update.js';
import { Analytics } from '../systems/analytics.js';
import { xBtn } from './xbtn.js';
import { gateMapSVG, gateInfo } from './gate_map.js';
import { qtyBar, plan, affordCoins, times } from './bulk.js';
import { bigNum } from './shop_ui.js';
import { Infini } from '../systems/infini.js';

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
// A new player's first runs from town: after each of the next three, Moss shows one more thing
// (intro 1: the starter bundle and the Hatchery, 2: the Training Hall, 3: the Ranch; 4: done)
const INTRO_COINS = 500;

export const TownUI = {
  // ------------------------------------------------------------ town HUD
  showTown() {
    this.hideScreens();
    this.screen = 'town';
    this.g.modal = null;
    this.g.syncTownPets?.();
    document.body.classList.add('in-town');
    const team = Box.team().map((m) => `<span class="t-mon ${m.hp <= 0 ? 'fainted' : ''}" title="${esc(monName(m))}"><img class="px" src="${artURL('creature', m.species) || icon('egg', 2)}" alt=""><b>${m.level}</b></span>`).join('');
    this.el.hud.innerHTML = `
      <div class="town-hud">
        <div class="town-chip panel"><img class="px" src="${icon('coin', 2)}" alt=""><b class="t-coins">${Meta.coins}</b><img class="px" src="${icon('spirit', 2)}" alt="Spirit"><b class="t-spirit">${Meta.spirit}</b><img class="px" src="${icon('shard', 2)}" alt="Skyfall Shards"><b class="t-shards">${Meta.shards}</b></div>
        <div class="town-chip panel t-team">${team || '<em>No team yet</em>'}</div>
      </div>
      <div class="t-chips">
        <div class="t-dd">
          <button class="town-chip panel t-menu" data-act="tdrop" aria-expanded="false" aria-haspopup="true">📋 Menu <b class="t-menu-n"></b><i class="t-caret">▾</i></button>
          <div class="t-list panel" hidden>
            <button class="t-item t-rw" data-act="rewards"><span>🎁</span>Rewards<b></b></button>
            <button class="t-item t-goals" data-act="goals"><span>📜</span>Goals<b></b></button>
            <button class="t-item t-tree" data-act="tree"><span>🏹</span>Skill tree<b></b></button>
            <button class="t-item t-stx" data-act="mystats"><span>📊</span>Stats<b></b></button>
            <button class="t-item t-guide" data-act="help"><span>📖</span>Guide<b></b></button>
            <button class="t-item t-news" data-act="news"><span>✨</span>What's new<b></b></button>
            <button class="t-item t-cloud" data-act="cloud" hidden><span>☁️</span>Cloud save<b></b></button>
          </div>
        </div>
        <button class="town-chip panel t-runwait" data-act="run-wait" hidden>▶ Continue run</button>
      </div>`;
    this.tDropOpen = false;
    this.el.hud.classList.remove('hidden');
    this.th = { coins: this.el.hud.querySelector('.t-coins'), spirit: this.el.hud.querySelector('.t-spirit'), shards: this.el.hud.querySelector('.t-shards'), goals: this.el.hud.querySelector('.t-goals'), rw: this.el.hud.querySelector('.t-rw'), tree: this.el.hud.querySelector('.t-tree'), news: this.el.hud.querySelector('.t-news'), menu: this.el.hud.querySelector('.t-menu') };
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
    const g = this.g, id = Meta.nextPlace();
    const hide = () => { if (this.placeArrow) this.placeArrow.hidden = true; };
    // (1.25) on the road to Hearthvale (the first run) it points to the town's gate the whole way
    if (g.storyRun && g.mode === 'world') {
      if (!g.world?.story || g.road?.done.has('arrive') || g.modal || this.guide || this.modalKind) return hide();
      const { cx, gateY } = g.roadSpots();
      return this.showPlaceArrow('road', [cx, gateY + 16], 'Hearthvale', `${g.roadLeft()} m, follow the arrow`);
    }
    if (!id || g.mode !== 'town' || this.screen !== 'town' || g.townRoom || g.scene || g.modal || this.guide || this.modalKind) return hide();
    let at = null, name = '', why = '';
    if (id === 'gate') {
      const n = g.town.npcs.find((x) => x.id === 'ollie');
      if (n) { at = [n.x, n.y - 30]; name = 'Ollie, North Gate'; why = 'Head out on a run'; }
    } else {
      const d = g.town.doors.find((x) => x.id === id);
      if (d) { at = [d.x, d.py - 4]; name = d.name; why = placeWhy(id) || 'Just opened!'; }
    }
    if (!at) { Meta.visitPlace(id); return hide(); } // nowhere to point (no such door): skip it
    this.showPlaceArrow(id, at, name, why);
  },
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
    const p = g.worldToScreen(at[0], at[1]), W = this.root.clientWidth, H = this.root.clientHeight;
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
  claimNewsGift(v) {
    const got = Meta.claimGift(v);
    if (!got) return;
    Analytics.track('gift_claim', { v });
    Audio.play('chest');
    this.openNews();
  },
  openNews() {
    const unseen = new Set(unseenUpdates(Meta.data.seenVersion).map((e) => e.v));
    Analytics.track('news_open', { unseen: unseen.size });
    Meta.data.seenVersion = gameVersion(); Meta.save();
    if (this.last) this.last.tnews = null;
    document.querySelectorAll('.news-pill').forEach((b) => b.classList.remove('glow'));
    if (this.g.mode === 'town') this.g.modal = 'news';
    this.prompt?.(null);
    const art = (n) => (n.img ? `<img class="news-img" src="${n.img}" alt="" loading="lazy" onerror="this.remove()">` : '')
      + (n.icons ? `<div class="news-icons">${n.icons.map((id) => `<img class="px" src="${iconURL('icon', id, 3)}" alt="">`).join('')}</div>` : '');
    const big = (n) => (typeof n === 'string' ? '' : `<div class="news-big"><h3>${esc(n.h)}</h3>${art(n)}<p>${esc(n.t)}</p></div>`);
    const small = (e) => e.notes.filter((n) => typeof n === 'string');
    // a gift that came with the update: a Claim button until this save has it (or its last day has passed)
    const gift = (e) => {
      const got = Meta.data.gifts?.[e.v];
      if (got) return `<div class="news-gift got"><b>🎁 Gift claimed</b><span>${esc(got.join(' · '))}</span></div>`;
      if (!giftOpen(e)) return '';
      return `<div class="news-gift"><b>🎁 A gift with this update</b><span>${esc(giftText(e.gift))}</span><button class="btn small" data-act="gift" data-v="${esc(e.v)}">Claim</button></div>`;
    };
    const entry = (e) => `<section class="news-v ${unseen.has(e.v) ? 'new' : ''}">
        <div class="news-head"><b>Version ${esc(e.v)}</b><span>${esc(e.date)}</span>${unseen.has(e.v) ? '<i class="news-new">NEW</i>' : ''}</div>
        ${gift(e)}
        ${e.notes.map(big).join('')}
        ${small(e).length ? `<ul class="news-small">${small(e).map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      </section>`;
    this.openModal(`
      <div class="modal-box panel news-box">
        <div class="ms-bar"><h2>What's new</h2><button class="btn small secondary ms-x" data-act="close" aria-label="Close">✕</button></div>
        ${CHANGELOG.filter((e, i) => unseen.has(e.v) || i < 8).map(entry).join('') || `<p class="news-empty">This is Survivalmon ${esc(gameVersion())}. Every update from here on will show up on this page.</p>`}
      </div>`);
    this.modalKind = 'news';
  },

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
  openGoals() {
    this.g.modal = 'goals';
    this.prompt(null);
    const act = Goals.active();
    const rew = (r) => {
      const chip = (ic, text) => `<span class="g-rew">${ic ? `<img class="px" src="${icon(ic, 2)}" alt="">` : ''}${esc(text)}</span>`;
      const out = [];
      if (r.coins) out.push(chip('coin', r.coins.toLocaleString()));
      if (r.spirit) out.push(chip('spirit', String(r.spirit)));
      for (const [k, n] of Object.entries(r.mats || {})) out.push(chip(MATERIALS[k]?.icon, `${n} ${MATERIALS[k]?.name || k}`));
      if (r.item) { const it = ITEMS.find((x) => x.id === r.item[0]); if (it) out.push(chip(it.icon, it.name)); }
      if (r.evo) out.push(chip('stone_fairy', r.evo > 1 ? `${r.evo} evolution stones` : 'Evolution stone'));
      if (r.egg) out.push(chip('egg', r.egg > 1 ? `${r.egg} eggs` : 'An egg'));
      return out.join('');
    };
    // one line per goal: number, what to do over its bar, rewards, then Claim (or how far along) in a column of its own
    const card = (g) => {
      const done = Goals.done(g), pct = Math.min(100, Math.round((Goals.have(g) / g.need) * 100));
      return `<div class="goal ${done ? 'done' : ''}">
        <span class="goal-n">${Goals.number(g)}</span>
        <div class="goal-mid"><b>${esc(g.text)}</b><div class="goal-bar"><i style="width:${pct}%"></i></div></div>
        <span class="goal-rews">${rew(g.rew)}</span>
        <span class="goal-end">${done ? `<button class="btn small" data-act="goal-claim" data-id="${g.id}">Claim</button>` : `<span class="goal-p">${Goals.progressText(g)}</span>`}</span>
      </div>`;
    };
    this.openModal(`
      <div class="modal-box panel goals-box">
        <div class="ms-bar"><h2>Goals <small class="goals-of">${act.length ? Goals.number(act[0]) : Goals.total} of ${Goals.total}</small></h2><button class="btn small secondary ms-x" data-act="close" aria-label="Close">✕</button></div>
        ${act.length ? `<div class="goals-list">${act.map(card).join('')}</div>` : '<p>Every goal is done. You are a true ranger!</p>'}
        <p class="small goals-note">Claim a goal to get the next one. Achievements in the Survilection pay Skyfall Shards.</p>
      </div>`);
    this.modalKind = 'goals';
  },
  claimGoal(id) {
    const got = Goals.claim(id);
    if (!got) return;
    Audio.play('coin'); Audio.play('levelup');
    this.toast(`Goal claimed! ${got.join(', ')}`);
    this.last.tgoals = null;
    this.updateTownHUD?.();
    this.openGoals();
  },
  // ------------------------------------------------------------ Hall of Fame (systems/ranking.js)
  // Every player's best results, one board per tab, the top 3 on a podium with their hero and team.
  // Your own row is marked, and shown again under the list when you're further down. In Strongest mon,
  // tapping a player opens that survivalmon's card. A copy that can't reach the board shows a preview
  // with made-up players around you.
  openRanking(force = false) {
    if (this.g.mode === 'town') this.g.modal = 'ranking';
    this.prompt?.(null);
    if (!RANK_TABS.some((t) => t.id === this.rankTab)) this.rankTab = 'player';
    this.rankMon = null; this.rankRows = null; this.rankState = 'loading'; this.rankSample = false;
    this.openModal(`
      <div class="modal-box panel rank-box">
        <div class="ms-bar"><h2>🏆 Hall of Fame</h2><button class="btn small secondary ms-x" data-act="close" aria-label="Close">✕</button></div>
        <div class="rank-tabs">${RANK_TABS.map((t) => `<button class="btn small" data-act="rank-tab" data-t="${t.id}">${t.name}</button>`).join('')}</div>
        <div class="rank-body"></div>
        <div class="rank-foot small"></div>
      </div>`);
    this.modalKind = 'ranking';
    if (this.g.mode === 'town') this.tip('b_hall');
    if (!Ranking.ready) {
      this.rankRows = Ranking.sample(this.g.best); this.rankSample = true; this.rankState = 'ok';
      this.el.modal.querySelector('.rank-box h2').insertAdjacentHTML('beforeend', ' <small class="hf-preview">preview</small>');
      this.renderRanking(); return;
    }
    this.renderRanking();
    const ask = this.rankAsk = (this.rankAsk || 0) + 1;
    const still = () => ask === this.rankAsk && this.modalKind === 'ranking';
    (async () => {
      await Ranking.submit(this.g.best); // your newest results first, so you see them in the list
      try { const rows = await Ranking.list(force); if (still()) { this.rankRows = rows; this.rankState = 'ok'; this.renderRanking(); } }
      catch { if (still()) { this.rankState = 'error'; this.renderRanking(); } }
    })();
  },
  renderRanking() {
    const box = this.el.modal.querySelector('.rank-box');
    if (!box) return;
    const tab = RANK_TABS.find((t) => t.id === this.rankTab) || RANK_TABS[0];
    box.querySelectorAll('[data-act="rank-tab"]').forEach((b) => b.classList.toggle('secondary', b.dataset.t !== tab.id));
    const body = box.querySelector('.rank-body'), sample = this.rankSample;
    const me = sample ? this.rankRows.at(-1).id : Ranking.myId;
    const on = Ranking.on, foot = box.querySelector('.rank-foot');
    foot.innerHTML = sample ? '<span>A preview with made-up players. The real Hall of Fame is in the online game, at harel-ben-or.github.io/survivalmon.</span>'
      : `<span>${on ? 'Everyone sees your game name and best results.' : "You're hidden: the others don't see you."}</span>
      <button class="btn small secondary" data-act="rank-toggle">${on ? 'Hide me' : 'Show me'}</button>`;
    if (this.rankState === 'loading') { body.innerHTML = '<p class="rank-msg">Loading the Hall of Fame…</p>'; return; }
    if (this.rankState === 'error') { body.innerHTML = '<p class="rank-msg">Couldn\'t reach the Hall of Fame. Check your connection, then <button class="btn small" data-act="rank-retry">Try again</button></p>'; return; }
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
    const rows = this.rankRows.filter(tab.has || (() => true));
    rows.sort((a, b) => { const x = tab.by(a), y = tab.by(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return a.name.localeCompare(b.name); });
    // equal results share a place: 1, 1, 3
    let pos = 0;
    rows.forEach((r, i) => { if (!i || String(tab.by(r)) !== String(tab.by(rows[i - 1]))) pos = i + 1; r.pos = pos; });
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
      (g.settings.rank ? Ranking.submit(g.best) : Ranking.leave()).finally(() => { if (this.modalKind === 'ranking') this.openRanking(true); });
    }
  },

  updateTownHUD() {
    this.set('tcoins', this.th.coins, 'text', String(Meta.coins));
    if (this.th.spirit) this.set('tspirit', this.th.spirit, 'text', String(Meta.spirit));
    if (this.th.shards) this.set('tshards', this.th.shards, 'text', String(Meta.shards));
    // the Goals button lights up with how many are ready to claim
    const ready = Goals.ready();
    // the What's new button shows while there are updates the player hasn't read, or a gift to claim
    const news = unseenUpdates(Meta.data.seenVersion).length > 0 || Meta.giftWaiting();
    if (this.th.news && this.last.tnews !== news) { this.last.tnews = news; this.th.news.classList.toggle('ready', news); this.th.news.querySelector('b').textContent = news ? 'NEW' : ''; }
    // (1.34) never during a story scene: the box covered Granny Wren's welcome on a new player's first visit
    const free = this.screen === 'town' && !this.g.modal && !this.g.scene;
    // (1.34) a run home after walking in: the road to Hearthvale (and a road closed half way) doesn't count
    const realRun = (Meta.data.runs || 0) > (Meta.data.arriveRuns || 0);
    // (each check skips a tip already seen, so a prize or news still waiting doesn't hold up the tips after it)
    if (news && free && !Meta.tipSeen('news')) this.tip('news');
    else if (Meta.data.evoNudge && free && !this.guide) { Meta.data.evoNudge = false; Meta.save(); this.tip('evonudge'); } // (1.25) 3 gate losses, nobody evolved (Game.endRun)
    else if (this.rwReady > 0 && !Meta.tipSeen('rewards') && realRun && free && !this.guide) this.tip('rewards'); // (1.30) after the first run, once (1.34: the first real one, not the road)
    else if (Meta.data.runs >= 3 && free && !this.guide && !Meta.tipSeen('handbook')) this.tip('handbook');
    else if (this.treeLeft?.() > 0 && !Meta.tipSeen('tree') && realRun && free && !this.guide) this.tip('tree'); // (1.34) points to spend in the Skill tree
    else if (Cloud.visible && !Cloud.on && Meta.data.runs >= 6 && free && !this.guide && !Meta.tipSeen('cloud')) this.tip('cloud'); // (1.37) keep the game safe online
    else if (Meta.data.runs >= 4 && free && !this.guide) this.tip('mystats'); // (1.30) once the Guide tip has been shown // the Guide, once a player knows the basics
    // (1.30) the Rewards button: how many prizes wait (the login prize, missions, big gifts)
    const now = performance.now();
    if (this.last.trw == null || now - (this.rwAt || 0) > 1000) { this.rwAt = now; this.rwReady = Daily.ready(); } // (counted once a second)
    const rw = this.rwReady;
    if (this.th.rw && this.last.trw !== rw) { this.last.trw = rw; this.th.rw.classList.toggle('ready', rw > 0); this.th.rw.querySelector('b').textContent = rw ? String(rw) : ''; }
    if (this.th.goals && this.last.tgoals !== ready) { this.last.tgoals = ready; this.th.goals.classList.toggle('ready', ready > 0); this.th.goals.querySelector('b').textContent = ready ? String(ready) : ''; }
    // (1.34) the Skill tree: points waiting to be spent
    const tl = this.treeLeft?.() || 0;
    if (this.th.tree && this.last.ttree !== tl) { this.last.ttree = tl; this.th.tree.classList.toggle('ready', tl > 0); this.th.tree.querySelector('b').textContent = tl ? String(tl) : ''; }
    // (1.30) the Menu button at the top: everything inside it that waits for you, added up (the tree counts as one)
    const waiting = (ready || 0) + (rw || 0) + (tl > 0 ? 1 : 0), menuKey = `${waiting}|${news}`;
    if (this.th.menu && this.last.tmenu !== menuKey) { this.last.tmenu = menuKey; this.th.menu.classList.toggle('ready', waiting > 0 || news); this.th.menu.querySelector('b').textContent = waiting ? String(waiting) : news ? 'NEW' : ''; }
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
  // Left: the hero (tap to change), the gate, and the team's slots as rows. Right: every survivalmon as
  // a tile (tap one to put it in the first empty slot or take it out; drag onto a slot to place it).
  // The run button sits at the bottom-right, clear of both lists.
  renderTeam() {
    const team = Box.team(), hero = Meta.hero, size = Box.teamSize();
    const row = (i) => {
      const m = team[i];
      if (!m) return `<div class="team-slot t2-slot empty" data-slot="${i}"><span>+ empty slot</span></div>`;
      return `<div class="team-slot t2-slot filled ${m.hp <= 0 ? 'fainted' : ''}" data-slot="${i}">
        <img class="px" src="${artURL('creature', m.species)}" alt="">
        <div class="t2-main"><b>${esc(monName(m))}</b><span class="small">${m.hp <= 0 ? 'Fainted' : `Lv ${m.level}`} ${starBadge(m)}</span>
          <span class="g-grades">${m.skills.map((k) => `<b class="tier t${k.t} ${k.k === 'u' ? 'u' : ''}" title="${esc(skillName(k))}">${TIERS[k.t]}</b>`).join('')}</span>
          <div class="hp-bar ${m.hp <= 0 ? 'out' : m.hp < 0.3 ? 'low' : ''}"><div style="width:${Math.round(m.hp * 100)}%"></div></div></div>
        <button class="pt-info" data-mact="mon-open" data-id="${m.id}" aria-label="Stats and skills">i</button><i class="t2-x" aria-hidden="true">✕</i></div>`;
    };
    const pool = viewMons('team', Box.mons);
    this.sheetList = pool.map((m) => m.id);
    const heroes = this.heroOpen ? `<div class="hero-pick t2-heroes">${HEROES.map((h) => `<button class="hero-chip ${h.id === hero ? 'sel' : ''} ${Meta.isHeroUnlocked(h.id) ? '' : 'locked'}" data-pickhero="${h.id}">
        <img class="px" src="${artURL('hero', h.id) || iconURL('hero', h.id, 2)}" alt=""><span>${Meta.isHeroUnlocked(h.id) ? esc(Meta.heroName(h.id)) : '🔒'}</span></button>`).join('')}</div>` : '';
    const gate = Meta.gates ? this.gateChooser() : '';
    const col = `<aside class="t2-col">
        <button class="t2-hero" data-mact="hero-toggle"><img class="px" src="${artURL('hero', hero) || iconURL('hero', hero, 2)}" alt=""><span><b>${esc(Meta.heroName(hero))} ›</b><span class="small">${esc(HERO_BOOST[hero].text)}</span></span></button>
        ${heroes}${gate}
        ${Meta.bagSize() ? `<div class="small buffs"><img class="px inline-ic" src="${icon('bag', 2)}" alt=""> ${Meta.bagSize()} item${Meta.bagSize() === 1 ? '' : 's'} in your bag (B in a run)</div>` : ''}
        <div class="t2-slots">${Array.from({ length: size }, (_, i) => row(i)).join('')}</div>
        ${this.buildingPanel('gate')}
      </aside>`;
    const tiles = pool.map((m) => gridTile(m, { act: 'team-tap', cls: `team-pick ${Box.inTeam(m.id) ? 'picked' : ''}`, attrs: `data-mon="${m.id}"` })).join('');
    const right = `<section class="t2-pool">${Box.mons.length ? `${tiles ? `<div class="g-grid team-pool">${tiles}</div>` : '<p class="sub-note">None match these filters.</p>'}`
      : `<p class="sub-note">${Box.eggs.length ? 'Your first egg is still warming in the Hatchery. Run alone for now!' : 'No survivalmons yet'}</p>`}</section>`;
    const tier = Meta.pickedTier(), inf = Infini.on, depth = inf ? Infini.start(hero) : 0;
    this.page('team', `<div class="team-screen team2">${col}${right}</div>`, {
      title: `Team ${team.length}/${size}`, noBuilding: true,
      tools: Box.mons.length ? listTools('team') : '',
      chips: inf ? `<span class="pg-chip" style="color:#ff4f6d">Infiniwild · Depth ${depth}</span>` : Meta.gates && tier ? `<span class="pg-chip" style="color:${gateColor(tier)}">${esc(gateName(tier))}</span>` : '',
      foot: inf ? `<button class="btn go-btn" data-act="go">Into Infiniwild: Depth ${depth}!</button>`
        : `<button class="btn go-btn" data-act="go">${Meta.gates ? `Through the ${esc(gateName(tier))}!` : "Let's run!"}</button>`,
      drawer: lvDrawer('team', this.lvOpen === 'team'),
    });
    this.bindTeamDrag();
  },
  // A short drag lifts a survivalmon onto the slot under your finger; a tap adds or removes it.
  bindTeamDrag() {
    const root = this.el.select.querySelector('.team-screen');
    let drag = null;
    const slotAt = (x, y) => document.elementFromPoint(x, y)?.closest('.team-slot');
    const mark = (s) => root.querySelectorAll('.team-slot').forEach((el) => el.classList.toggle('over', el === s));
    const move = (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
        drag.ghost = drag.el.querySelector('img').cloneNode();
        drag.ghost.className = 'px drag-ghost';
        document.body.appendChild(drag.ghost);
        drag.el.classList.add('dragging');
      }
      drag.ghost.style.left = `${e.clientX}px`; drag.ghost.style.top = `${e.clientY}px`;
      mark(slotAt(e.clientX, e.clientY));
    };
    const end = (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const d = drag;
      drag = null;
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      d.ghost?.remove();
      d.el.classList.remove('dragging');
      mark(null);
      if (e.type === 'pointercancel') return; // the list scrolled instead
      if (d.ghost) {
        const s = slotAt(e.clientX, e.clientY);
        if (!s) return;
        Box.setTeamSlot(+s.dataset.slot, d.id);
      } else if (!Box.toggleTeam(d.id)) { this.toast(`Your team is full (${Box.teamSize()}). Tap a slot to make room.`); return; }
      Audio.play('click');
      this.renderTeam();
    };
    root.querySelectorAll('.team-pick').forEach((el) => el.addEventListener('pointerdown', (e) => {
      if (drag || e.target.closest('.pt-info')) return; // the i button opens the sheet instead
      if (e.button === 2) return;
      drag = { pid: e.pointerId, id: +el.dataset.mon, el, x0: e.clientX, y0: e.clientY, ghost: null };
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', end);
      document.addEventListener('pointercancel', end);
    }));
    root.querySelectorAll('.team-slot.filled').forEach((el) => el.addEventListener('click', (e) => {
      if (e.target.closest('.pt-info')) return;
      e.stopPropagation();
      const m = Box.team()[+el.dataset.slot];
      if (!m) return;
      Box.toggleTeam(m.id);
      Audio.play('click');
      this.renderTeam();
    }));
  },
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
  showGateMap() {
    const t = Meta.pickedTier(), info = gateInfo(t);
    this.openModal(`<div class="modal-box panel gm-pop">${xBtn('data-mact="gm-close"')}
      <div class="gm-body"><div class="gm-map">${gateMapSVG({ picked: t })}</div>
      <div class="gm-col">
        <h2>Gates</h2>
        <p class="small">They open in a circle round Hearthvale: North, East, South, West, then North again a level up. Tap a gate you've opened to pick it.</p>
        <div class="gm-info" style="--gc:${gateColor(t)}"><b>${esc(gateName(t))}</b><span>${esc(info.status)}</span><span>${esc(info.tough)}</span></div>
        <div class="gm-legend small"><span class="won">Won</span><span class="next">Next</span><span class="locked">Locked</span></div>
        <button class="btn small" data-mact="gm-close">Done</button>
      </div></div></div>`);
    this.modalKind = 'gatemap';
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
    return `Beat the Night Lord at 8:00 to win · Record: ${Infini.best ? `Depth ${Infini.best}` : 'none yet'}${old ? ` (old Depth ${old})` : ''}`;
  },
  heroToggle() { this.heroOpen = !this.heroOpen; Audio.play('click'); this.renderTeam(); },
  pickHero(id) {
    if (!Meta.isHeroUnlocked(id)) { this.toast(`${HERO_UNLOCK[id].text}.`); return; }
    Meta.setHero(id);
    Audio.play('click');
    this.heroOpen = false;
    this.renderTeam();
  },

  // ------------------------------------------------------------ Training Hall
  showTraining() {
    this.prompt(null);
    this.renderTraining();
  },
  renderTraining() {
    const sel = TRAINING.find((u) => u.id === this.trainSel) || TRAINING.find((u) => Meta.cost(u.id) !== null) || TRAINING[0];
    this.trainSel = sel.id;
    // (1.28) each buy button buys up to this.buyN levels (the ×1 ×5 ×10 picker): as many as you can pay for
    const N = this.buyN || 1, buyPlan = (u) => plan(N, Meta.level(u.id), (L) => Meta.cost(u.id, L), affordCoins);
    const rows = TRAINING.map((u) => {
      const L = Meta.level(u.id), maxed = Meta.cost(u.id) === null, p = buyPlan(u), cost = p.cost;
      const now = L ? u.desc(L) : 'Not trained yet', top = Meta.maxLevel(u);
      return `<div class="u-row ${maxed ? 'maxed' : ''} ${u.id === sel.id ? 'on' : ''}" data-mact="train-sel" data-u="${u.id}">
        <img class="px" src="${icon(u.icon, 3)}" alt="">
        <div class="u-info"><b>${u.name}</b> <span class="lvl">${maxed ? 'MAX' : top === Infinity ? `Lv ${L}` : `${L}/${top}`}</span>
          <div class="small u-next">${esc(now)}${maxed ? '' : ` → ${esc(u.desc(L + 1))}`}</div></div>
        <span class="u-cost ${!maxed && !p.k ? 'short' : ''}" title="${maxed ? '' : cost.toLocaleString()}">${maxed ? 'MAX' : bigNum(cost)}</span>
        ${maxed ? '' : `<button class="btn small buy-btn u-buy" data-buy="${u.id}" ${p.k ? '' : 'disabled'}>${times('Buy', p.k)} · ${bigNum(cost)}</button>`}
      </div>`;
    }).join('');
    const L = Meta.level(sel.id), maxed = Meta.cost(sel.id) === null, sp = buyPlan(sel), cost = sp.cost;
    const detail = `<div class="u-detail panel"><div class="u-dh"><img class="px" src="${icon(sel.icon, 4)}" alt=""><div><b>${sel.name}</b><div class="small">${Meta.maxLevel(sel) === Infinity ? `Level ${L}, no top level` : `Level ${L} of ${Meta.maxLevel(sel)}`}</div></div></div>
      <div class="u-now">Now: <b>${esc(L ? sel.desc(L) : 'Not trained yet')}</b></div>
      ${maxed ? '<div class="u-now">This is as far as it goes here.</div>' : `<div class="u-now">${sp.k > 1 ? `After ${sp.k} levels` : 'Next'}: <b class="u-up">${esc(sel.desc(L + Math.max(1, sp.k)))}</b></div>
      <button class="btn go-btn u-go" data-buy="${sel.id}" ${sp.k ? '' : 'disabled'} title="${cost.toLocaleString()} coins">${times('Upgrade', sp.k)} · ${bigNum(cost)}</button>`}</div>`;
    this.page('training', `<div class="u-split"><div class="u-list">${rows}${this.buildingPanel('training')}</div>${detail}</div>`, {
      title: 'Training Hall', noBuilding: true, tools: qtyBar(N),
      chips: `<span class="pg-chip"><img class="px inline-ic" src="${icon('coin', 2)}" alt="Coins"> ${Meta.coins.toLocaleString()}</span>`,
    });
  },
  buyTraining(id) {
    let n = 0;
    while (n < (this.buyN || 1) && Meta.buy(id)) n++; // up to ×N levels, while you can pay
    Audio.play(n ? 'levelup' : 'click');
    this.trainSel = id;
    this.renderTraining();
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
  withName(t) { return t.replace(/\{name\}/g, Meta.heroName(Meta.hero)); },
  renderTalk() {
    const { n, text } = this.talk, def = NPCS[n.id];
    this.openModal(`
      <div class="talk-box panel">${xBtn('data-talk="bye"', { label: 'Bye' })}
        <img class="px talk-face" src="${npcFaceURL(n.id)}" alt="">
        <div class="talk-main">
          <div class="talk-name"><b>${esc(def.name)}</b><span>${esc(def.role)}</span></div>
          <p class="talk-text">${esc(text)}</p>
          <div class="talk-actions">
            ${def.act && !this.gateBlocked(n.id) ? `<button class="btn small" data-talk="act">${esc(def.act[0])} <span class="key">E</span></button>` : ''}
            <button class="btn small secondary" data-talk="chat">Chat${def.act && !this.gateBlocked(n.id) ? '' : ' <span class="key">E</span>'}</button>
            <button class="btn small secondary" data-talk="bye">Bye <span class="key">Esc</span></button>
          </div>
        </div>
      </div>`);
    this.modalKind = 'talk';
    this.el.modal.classList.add('talk-modal');
  },
  talkAct(what) {
    if (what.startsWith('name-')) { this.nameAct(what); return; }
    if (what.startsWith('look-') || what.startsWith('creator-')) { this.creatorAct(what); return; }
    if (what === 'seq-next') { this.seqNext?.(); return; }
    if (!this.talk) return;
    const { n } = this.talk, def = NPCS[n.id];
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
  creatorAct(what) {
    if (what === 'look-boy' || what === 'look-girl') { this.creatorLook = what.slice(5); this.renderCreator(); return; }
    if (what === 'creator-ok') {
      const v = this.el.modal.querySelector('.name-input')?.value;
      Meta.setGender(this.creatorLook);
      Meta.setName(v || Meta.data.name || 'Ranger');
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
      Meta.data.tour = ['hatchery', 'gate']; // the arrow: find Granny Wren, then out through the North Gate
      Meta.data.intro = 1; Meta.data.introAt = Meta.data.runs || 0; // the rest of the town comes over the next runs
      Meta.data.arriveRuns = Meta.data.runs || 0; // (1.34) the runs counted on walking in (the road, or a road closed half way): later tips wait for one more
      this.g.playScene(gateArrivalScene(this.g)).then(after(() => { if (!this.storyBeats(found)) this.tip('town'); }));
      return true;
    }
    // back from one of a new player's first runs: one more part of town (see INTRO_COINS)
    if (this.introStep()) return false;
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
    return false;
  },

  // A new player's next step, once per run home (Meta.data.intro): Moss's starter bundle after the first
  // run out of town, then the Training Hall, then the Ranch. The arrow points the way each time.
  introStep() {
    const d = Meta.data, step = d.intro || 0;
    if (step < 1 || step > 3 || (d.runs || 0) <= (d.introAt || 0)) return false;
    d.introAt = d.runs; d.intro = step + 1;
    if (step === 1) {
      d.coins += INTRO_COINS;
      const species = BASE_IDS[(Math.random() * BASE_IDS.length) | 0];
      // (1.31) the egg hatches right away: Moss hands it over, then it hatches in front of you
      const mon = Box.hatchNow({ species, skills: rollSkills(species, { odds: Shrine.odds() }) });
      d.tour = ['gate'];
      Analytics.track('starter_bundle', { egg: true });
      Audio.play('chest');
      const hatch = () => this.showHatched([mon], () => { this.g.syncTownPets?.(); this.g.fillTownRanch?.(); });
      if (!this.tip('bundle', hatch)) { this.toast(`Moss gave you a starter bundle: ${INTRO_COINS} coins and an egg.`); }
    } else {
      d.tour = [step === 2 ? 'training' : 'ranch', 'gate'];
      this.tip(step === 2 ? 'intro_training' : 'intro_ranch');
    }
    Meta.save(); // (the coins up top and the arrow update by themselves)
    return true;
  },

  // ------------------------------------------------------------ the opening story
  // A new game: the opening plays, the egg is picked inside it, and its escape is the first run
  // (which ends at the village gate, where Ollie asks your name).
  async startOpening() {
    Analytics.track('opening_start');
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
  // ------------------------------------------------------------ town menu (pause button / Esc)
  openTownMenu() {
    this.g.modal = 'townmenu';
    this.prompt(null);
    this.openModal(`
      <div class="modal-box panel town-menu">${xBtn('data-act="leave"', { label: 'Back to town' })}
        <h2>Survivalmon</h2>
        <div class="loot-actions tm-set">
          <button class="btn small secondary" data-act="controls">📱 ${this.controlsLabel()}</button>
          ${document.fullscreenEnabled ? '<button class="btn small secondary" data-act="fullscreen">⛶ Fullscreen</button>' : ''}
          ${this.iosCanAdd() ? '<button class="btn small secondary" data-act="iosfs">📲 Full screen</button>' : ''}
          <button class="btn small secondary" data-act="music">${this.musicLabel()}</button>
          <button class="btn small secondary" data-act="guide">${this.guideLabel()}</button>
          <button class="btn small secondary" data-act="stats" title="Anonymous stats (no names) help make the game better">${this.statsLabel()}</button>
        </div>
        <div class="tm-main">
          <button class="btn" data-act="leave">Back to town <span class="key">Esc</span></button>
          <button class="btn secondary" data-act="help">📖 Guide</button>
          <button class="btn secondary" data-act="tree">🌳 Skill tree</button>
          <button class="btn secondary" data-act="mystats">📊 Stats</button>
          <button class="btn secondary" data-act="opening">▶ Watch the opening</button>
          <button class="btn secondary" data-act="news">✨ What's new</button>
          <button class="btn secondary" data-act="rename-player">✎ Your character: ${esc(Meta.playerName)}</button>
          <button class="btn secondary" data-act="profiles">👤 Players</button>
          ${Cloud.visible ? `<button class="btn secondary" data-act="cloud">${this.cloudLabel()}</button>` : ''}
        </div>
        <div class="menu-foot">
          <button class="btn small secondary" data-act="title">Title screen</button>
          <a class="btn small secondary" href="${COMMUNITY_URL}" target="_blank" rel="noopener" data-act="community">💬 Community</a>
          <button class="btn small secondary" data-act="buginfo">🐞 Copy bug info</button>
          ${appVersion() ? `<span class="app-version">Version ${esc(appVersion())}</span>` : ''}
        </div>
      </div>`);
    this.modalKind = 'townmenu';
  },
};
