// Shop-like screens, mixed into UI: the Workshop (hero gear sets, slot levels and gathering tools), buying eggs and
// gear at the Merchant's Skyfall counter, the "upgrade this building" panel shown in every building (upgrades take time;
// shards finish them at once), and (1.42, MerchantUI at the end) the Merchant's page and the Bag in the new look.
import { iconURL } from '../gfx/assets.js';
import { artURL } from '../gfx/art.js';
import { eggURL } from '../gfx/eggs.js';
import { HEROES } from '../content/heroes.js';
import { SPECIES, BASE_IDS, ATK_TYPES } from '../content/species.js';
import { BUILDINGS, buildingCost, buildMins, fmtMins, MATERIALS } from '../content/buildings.js';
import { SLOTS, SLOT_NAME, SLOT_STAT, MILESTONES, HERO_BOOST, HERO_SETS, GEAR_SETS, SET_PIECES, STARS, pieceName, pieceStat, setTier, gearIcon, TOOLS } from '../content/gear.js';
import { ITEMS, GRADES, SHOP_CAP, STACK_MAX, itemPrice, itemName, itemText, itemKey, EXCHANGE, EGG_OFFERS, eggOfferSpecies, dayKey, BREED_IDS, GEAR_OFFERS, gearOfferSlot } from '../content/shop.js';
import { Meta, MAT_KEYS } from '../systems/meta.js';
import { Box, rollSkills } from '../systems/collection.js';
import { Shrine } from '../systems/shrine.js';
import { PACKS, PACK_KINDS, FREE_KINDS, SERIES, TIERS, TIER_IDS, freePackReady, anyFreePack, packOpen, packOwnedCount, packsHeld, packsHeldTotal, buyPacks, takeFreePack, packPicHTML, wildOpen } from '../systems/cardpacks.js';
import { coinURL } from '../systems/monweapons.js';
import { Audio } from '../core/audio.js';
import { xBtn } from './xbtn.js';
import { qtyBar, plan, affordCost, times } from './bulk.js';
import { gearDiffHTML } from './stats_ui.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (id, s = 2) => iconURL('icon', id, s);
const shardIc = (s = 2) => `<img class="px inline-ic" src="${icon('shard', s)}" alt="Skyfall Shards">`;
// "1:05:12" / "4:30" (the page's ticker keeps counting it down: see UI.tick)
const left = (ms) => { const sec = Math.max(0, ms / 1000), h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = Math.floor(sec % 60); return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
// "120 coins, 4 wood…" as small icon chips; red where you're short
// (1.25) 12,345,678 as 12.3M and 118,267,834,412 as 118B, so a cost chip stays short; smaller numbers in full
export const bigNum = (n) => (n >= 1e12 ? `${+(n / 1e12).toFixed(n >= 1e13 ? 0 : 1)}T` : n >= 1e9 ? `${+(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B` : n >= 1e7 ? `${+(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M` : n.toLocaleString());
export const costChips = (c, num = bigNum) => { // (num: how a number is written; the pack buttons say 20K)
  if (!c) return '';
  const have = { coins: Meta.coins, shards: Meta.shards, ...Meta.data.mats };
  return ['coins', 'shards', ...MAT_KEYS].filter((k) => c[k]).map((k) =>
    `<span class="cost ${have[k] < c[k] ? 'short' : ''}" title="${c[k].toLocaleString()}"><img class="px" src="${icon(k === 'coins' ? 'coin' : k === 'shards' ? 'shard' : MATERIALS[k].icon)}" alt="">${num(c[k])}</span>`).join('');
};
const wallet = () => `<span class="pg-chip"><img class="px inline-ic" src="${icon('coin')}" alt="Coins"> ${Meta.coins.toLocaleString()}</span><span class="pg-chip">${shardIc()} ${Meta.shards}</span>${Object.entries(MATERIALS).map(([k, m]) => `<span class="pg-chip mat-chip"><img class="px inline-ic" src="${icon(m.icon)}" alt="${m.name}"> ${Meta.data.mats[k]}</span>`).join('')}`;
// screen -> the building it belongs to, and how to redraw it
const PAGE_BUILDING = { ranch: 'ranch', hatchery: 'hatchery', clinic: 'clinic', shrine: 'shrine', workshop: 'workshop', merchant: 'merchant', team: 'gate' };
// A piece's stars as a small badge on its picture (nothing at 0 stars)
const starTag = (n) => (n ? `<em class="pstar">${n}★</em>` : '');
const REDRAW = { ranch: 'showRanch', hatchery: 'showHatchery', clinic: 'showClinic', shrine: 'showShrine', survilection: 'showSurvilection', workshop: 'showWorkshop', merchant: 'showMerchant', team: 'renderTeam' };
const tabBtn = (act, cur, t, label) => `<button class="pg-tool ${cur === t ? 'on' : ''}" data-mact="${act}" data-t="${t}">${label}</button>`;
// the Workshop's slots in the doll's order: three on the hero's left, three on the right (a set's pieces go in this order too)
const DOLL_ORDER = ['helmet', 'armor', 'gloves', 'main', 'off', 'boots'];

export const ShopUI = {
  // ------------------------------------------------------------ building levels
  // The building's level and what it does; then the next level (what it adds, its cost and how long it
  // takes to build), or the build going on (time left, and "Finish now" for Skyfall Shards).
  buildingPanel(id) {
    const b = BUILDINGS[id], L = Meta.buildingLevel(id), c = buildingCost(id, L), job = Meta.building(id);
    let next = '<span class="lvl">Max level</span>';
    if (job) {
      const rush = Meta.rushCost(id);
      next = `<div class="bld-next building"><span class="small"><img class="px inline-ic" src="${icon('hammer')}" alt=""> Building Lv ${job.to}: ${esc(b.levelText(job.to))} · <b data-until="${job.done}">${left(job.done - Date.now())}</b> left</span>
        <button class="btn small rush-btn" data-mact="bld-rush" data-b="${id}" ${Meta.shards >= rush ? '' : 'disabled'}>Finish now ${shardIc()}${rush}</button></div>`;
    } else if (c) {
      next = `<div class="bld-next"><span class="small">Lv ${L + 1}: ${esc(b.levelText(L + 1))} · builds in ${fmtMins(buildMins(L))}</span><span class="costs">${costChips(c)}</span>
        <button class="btn small" data-mact="bld-up" data-b="${id}" ${Meta.canAfford(c) ? '' : 'disabled'}>Upgrade</button></div>`;
    }
    return `<div class="panel bld"><div><b>${b.name} · Lv ${L}</b> <span class="small">${esc(b.levelText(L))}</span></div>${next}</div>`;
  },
  pageBuilding(screen) { const id = PAGE_BUILDING[screen]; return id ? this.buildingPanel(id) : ''; },
  rerender() {
    if (this.screen === 'training') { this.renderTraining(); return; }
    const f = REDRAW[this.screen];
    if (f) this[f]();
  },

  // ------------------------------------------------------------ Workshop
  // Gear: your hero with the six slots around them (their look changes with a full set) and, beside
  // them, every set of the hero with its six pieces. Drag a found piece onto the hero to wear it, or
  // wear all the pieces you have of a set at once; tap a piece for its level and stars (a level
  // belongs to the piece itself), or a set's name for its bonuses. Tools: upgrades for gathering in runs.
  showWorkshop(hero = this.wsHero || Meta.hero) {
    this.wsHero = hero;
    const tab = this.wsTab || 'gear';
    const tabs = tabBtn('ws-tab', tab, 'gear', 'Gear') + tabBtn('ws-tab', tab, 'tools', 'Tools') + qtyBar(this.buyN || 1); // (1.28) ×1 ×5 ×10: gear levels and tools
    const body = tab === 'tools' ? this.toolsHTML() : this.gearHTML(hero);
    // the gear panes scroll on their own: keep where each one was when the page is drawn again
    const panes = ['.ws-bon', '.ws-mid', '.ws-inv'], keep = this.screen === 'workshop' ? panes.map((q) => this.el.select.querySelector(q)?.scrollTop || 0) : null;
    // (the gear tab shows the Workshop's own level at the end of the bonuses pane)
    this.page('workshop', body, { title: 'Workshop', tools: tabs, chips: wallet(), noBuilding: tab === 'gear' });
    if (tab === 'gear') {
      if (keep) panes.forEach((q, i) => { const el = this.el.select.querySelector(q); if (el) el.scrollTop = keep[i]; });
      this.bindGearDrag();
    }
  },
  gearHTML(hero) {
    const sets = HERO_SETS[hero], name = esc(Meta.heroName(hero));
    const slot = SLOTS.includes(this.wsSlot) ? this.wsSlot : null; // a slot tapped on the doll: its pieces light up in the sets
    const full = Meta.fullSet(hero), flash = this.wsFlash || new Set();
    this.wsFlash = null;
    const gi = (set, s) => icon(gearIcon(set, s), 3);
    const heroTabs = HEROES.map((h) => `<button class="hero-chip ${h.id === hero ? 'sel' : ''} ${Meta.isHeroUnlocked(h.id) ? '' : 'locked'}" data-mact="ws-hero" data-h="${h.id}">
      <img class="px" src="${artURL('hero', h.id) || iconURL('hero', h.id, 2)}" alt=""><span>${esc(Meta.heroName(h.id))} ${Meta.piecesOwned(h.id)}/${SLOTS.length * HERO_SETS[h.id].length}</span></button>`).join('');
    const slotBtn = (s) => {
      const on = Meta.worn(hero, s);
      return `<button class="dslot ${s === slot ? 'sel' : ''} ${on ? '' : 'empty'} ${flash.has(s) ? 'flash' : ''}" data-mact="ws-slot" data-s="${s}" ${on ? `style="--tc:${setTier(on).color}"` : ''} aria-label="${SLOT_NAME[s]}${on ? `: ${esc(pieceName(hero, on, s))}` : ''}">
        ${on ? `<img class="px" src="${gi(on, s)}" alt="" draggable="false">${starTag(Meta.pieceStars(hero, s, on))}<i>Lv ${Meta.pieceLevel(hero, s, on)}</i>` : `<span>${SLOT_NAME[s]}</span>`}</button>`;
    };
    const doll = `<div class="doll">
      <div class="doll-col">${DOLL_ORDER.slice(0, 3).map(slotBtn).join('')}</div>
      <div class="doll-mid"><img class="px doll-hero" src="${artURL('hero', hero) || iconURL('hero', hero, 4)}" alt="" draggable="false"><b>${name}</b>
        <span class="small" ${full ? `style="color:${setTier(full).color}"` : ''}>${full ? esc(GEAR_SETS[full].name) : `${Meta.gearCount(hero)}/6 equipped`}</span></div>
      <div class="doll-col">${DOLL_ORDER.slice(3).map(slotBtn).join('')}</div></div>`;
    // the sets: each one's six pieces in the doll's order; found ones can be dragged or tapped, the rest are shadows
    const inv = sets.map((id) => {
      const S = GEAR_SETS[id], T = setTier(id), n = Meta.setWorn(hero, id);
      const found = DOLL_ORDER.filter((s) => Meta.ownsPiece(hero, s, id)).length;
      const tiles = DOLL_ORDER.map((s) => (Meta.ownsPiece(hero, s, id)
        ? `<button class="wpiece ${Meta.worn(hero, s) === id ? 'on' : ''} ${s === slot ? 'hl' : ''}" style="--tc:${T.color}" data-mact="ws-piece" data-s="${s}" data-set="${id}" aria-label="${esc(pieceName(hero, id, s))}"><img class="px" src="${gi(id, s)}" alt="" draggable="false">${starTag(Meta.pieceStars(hero, s, id))}<i>Lv ${Meta.pieceLevel(hero, s, id)}</i></button>`
        : `<span class="wpiece none ${s === slot ? 'hl' : ''}" style="--tc:${T.color}" title="${SLOT_NAME[s]}: not found yet"><img class="px" src="${gi(id, s)}" alt="" draggable="false"><i>?</i></span>`)).join('');
      const btn = !found ? '<span class="wi-none">None yet</span>'
        : n === found ? '<span class="wd-on">Equipped</span>'
        : `<button class="btn small wi-wear" data-mact="wear-set" data-set="${id}">Equip set</button>`;
      return `<div class="wi-set ${n ? 'worn' : ''}" style="--tc:${T.color}">
        <button class="wi-name" data-mact="ws-set" data-set="${id}" aria-label="${esc(S.name)}: its bonuses"><b>${esc(S.name.replace(/ set$/i, ''))}</b><span class="wi-sub"><i class="wi-tier">${T.name}</i>${found}/6<span class="wi-i">i</span></span></button>
        <div class="wi-pieces">${tiles}</div>${btn}</div>`;
    }).join('');
    return `<div class="hero-pick ws-tabs">${heroTabs}</div>
      <div class="wsx">
        <aside class="ws-bon">${this.activeHTML(hero)}${this.g.mode === 'town' ? this.buildingPanel('workshop') : ''}</aside>
        <div class="ws-mid">${doll}<p class="wi-hint">Drag a piece from the sets onto ${name} to equip it. Tap a piece to level it up.</p></div>
        <div class="ws-inv">${inv}</div></div>`;
  },
  // A set's bonuses: the ones on now in gold (2, 4 and 6 pieces worn), and the set's look at 6
  setBonusHTML(hero, set) {
    const S = GEAR_SETS[set], n = Meta.setWorn(hero, set), full = Meta.fullSet(hero);
    return `<div class="wd-set"><div class="wsc-head"><b>${esc(S.name)}</b><span class="small">equipped ${n}/6</span></div>
      ${S.bonus.map((x, i) => `<div class="wsc-b ${n >= SET_PIECES[i] ? 'on' : 'off'}">${n >= SET_PIECES[i] ? '★' : '☆'} ${SET_PIECES[i]}: ${esc(x.text)}</div>`).join('')}
      ${set === HERO_SETS[hero][0] ? '' : `<div class="wsc-b ${full === set ? 'on' : 'off'}">${full === set ? '★' : '☆'} 6: ${esc(Meta.heroName(hero))} takes the set's look</div>`}</div>`;
  },
  // A piece's own pop-up: wear it, level it up, its stars and blueprints, and its set's bonuses
  showGearPiece(slot, set) {
    const hero = this.wsHero;
    if (!Meta.ownsPiece(hero, slot, set)) return;
    const T = setTier(set), L = Meta.pieceLevel(hero, slot, set), c = Meta.pieceUpCost(hero, slot, set), worn = Meta.worn(hero, slot);
    const N = this.buyN || 1, p = plan(N, L, (l) => Meta.pieceUpCost(hero, slot, set, l), affordCost), up = Math.max(1, p.k); // (1.28) up to ×N levels
    // its stars: one for every few blueprints (a blueprint is this same piece found again)
    const st = Meta.pieceStars(hero, slot, set), bp = Meta.pieceBlueprints(hero, slot, set), need = STARS.need[st];
    const stars = `<div class="wd-stars"><span class="stars">${'★'.repeat(st)}<s>${'★'.repeat(STARS.max - st)}</s></span>
      ${st < STARS.max ? `<span class="bp"><u style="width:${Math.round((100 * bp) / need)}%"></u><b>Blueprints ${bp}/${need}</b></span>` : '<span class="bp full"><b>All 5 stars</b></span>'}
      <span class="small">${st ? `+${st * Math.round(STARS.stat * 100)}% to this piece` : 'Find this piece again for a blueprint'}</span></div>`;
    this.openModal(`<div class="modal-box panel ws-pop" style="--tc:${T.color}">${xBtn('data-mact="wsp-close"')}
      <div class="wd-head"><img class="px" src="${icon(gearIcon(set, slot), 3)}" alt="">
        <div class="wd-name"><b>${esc(pieceName(hero, set, slot))}</b> <span class="wd-tier">${T.name}</span>
          <div class="small">${SLOT_NAME[slot]} · Lv ${L} · ${esc(pieceStat(set, slot, L, st).text)}</div></div></div>
      <div class="wd-act">${set === worn ? '<span class="wd-on">Equipped</span>' : `<button class="btn small" data-mact="wear" data-s="${slot}" data-set="${set}">Equip</button>${worn ? `<span class="small">instead of ${esc(pieceName(hero, worn, slot))}</span>` : ''}`}</div>
      ${set === worn ? '' : gearDiffHTML(hero, [[slot, set]])}
      <div class="wd-up">${c ? `<span class="next">Lv ${L + up}: ${esc(pieceStat(set, slot, L + up, st).text)}</span>${qtyBar(N)}<span class="costs">${costChips(p.cost)}</span><button class="btn small" data-mact="piece-up" data-s="${slot}" data-set="${set}" ${p.k ? '' : 'disabled'}>${times('Level up', p.k)}</button>`
        : `<span class="next">${Meta.buildingLevel('workshop') >= 5 ? 'Top level' : 'Top level for now: upgrade the Workshop to go higher'}</span>`}</div>
      ${stars}
      ${this.setBonusHTML(hero, set)}</div>`);
    this.modalKind = 'wspop';
    this.wsPop = { slot, set };
  },
  // A set's pop-up (tap its name): its bonuses, and Wear set
  showGearSet(set) {
    const hero = this.wsHero, T = setTier(set), n = Meta.setWorn(hero, set);
    const found = SLOTS.filter((s) => Meta.ownsPiece(hero, s, set)).length;
    this.openModal(`<div class="modal-box panel ws-pop" style="--tc:${T.color}">${xBtn('data-mact="wsp-close"')}
      <div class="wd-head"><div class="wd-name"><b>${esc(GEAR_SETS[set].name)}</b> <span class="wd-tier">${T.name}</span>
        <div class="small">${found}/6 pieces found · ${n}/6 equipped</div></div></div>
      ${found && n < found ? `<div class="wd-act"><button class="btn small" data-mact="wear-set" data-set="${set}">Equip set</button><span class="small">equips all ${found} piece${found === 1 ? '' : 's'} you have</span></div>${gearDiffHTML(hero, SLOTS.filter((s) => Meta.ownsPiece(hero, s, set)).map((s) => [s, set]), 'If you equip the set')}` : ''}
      ${this.setBonusHTML(hero, set)}</div>`);
    this.modalKind = 'wspop';
    this.wsPop = { set };
  },
  // Redraws the Workshop and the pop-up open over it, if one is
  wsRefresh() {
    const p = this.modalKind === 'wspop' && !this.el.modal.classList.contains('hidden') ? this.wsPop : null;
    this.showWorkshop();
    if (p?.slot) this.showGearPiece(p.slot, p.set); else if (p) this.showGearSet(p.set);
  },
  // Puts pieces on: [slot, set] pairs (one piece, or every piece of a set you have)
  wearPieces(list) {
    const hero = this.wsHero, put = list.filter(([s, set]) => Meta.worn(hero, s) !== set && Meta.wear(hero, s, set));
    if (!put.length) return;
    Audio.play('click');
    this.wsFlash = new Set(put.map(([s]) => s));
    this.wsRefresh();
    // a full set changes the hero's look: show it once its picture is in
    this.g.dressHeroes().then(() => { if (this.screen === 'workshop' && (this.wsTab || 'gear') === 'gear' && !this.wsDrag) this.wsRefresh(); });
  },
  // Drag a piece from the sets onto the hero to wear it. On a touch screen a drag starts with a sideways
  // move (up and down scrolls the list); a mouse can go any way. While dragging, its slot glows.
  bindGearDrag() {
    const root = this.el.select.querySelector('.wsx');
    if (!root) return;
    let drag = null;
    const dollAt = (x, y) => document.elementFromPoint(x, y)?.closest('.doll');
    const noScroll = (e) => { if (drag?.ghost && e.cancelable) e.preventDefault(); };
    const stop = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      document.removeEventListener('touchmove', noScroll);
      if (drag?.ghost) { drag.ghost.remove(); this.wsDragAt = performance.now(); }
      drag?.el.classList.remove('dragging');
      root.querySelectorAll('.dslot.want').forEach((el) => el.classList.remove('want'));
      root.querySelector('.doll')?.classList.remove('drop');
      drag = this.wsDrag = null;
    };
    const move = (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (!drag.ghost) {
        if (Math.hypot(dx, dy) < 8) return;
        if (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) { stop(); return; } // the list scrolls instead
        drag.ghost = drag.el.querySelector('img').cloneNode();
        drag.ghost.className = 'px drag-ghost';
        document.body.appendChild(drag.ghost);
        drag.el.classList.add('dragging');
        root.querySelector(`.dslot[data-s="${drag.s}"]`)?.classList.add('want');
      }
      drag.ghost.style.left = `${e.clientX}px`; drag.ghost.style.top = `${e.clientY}px`;
      root.querySelector('.doll')?.classList.toggle('drop', !!dollAt(e.clientX, e.clientY));
    };
    const end = (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const d = drag, onDoll = e.type === 'pointerup' && d.ghost && dollAt(e.clientX, e.clientY);
      stop();
      if (onDoll) this.wearPieces([[d.s, d.set]]);
    };
    root.querySelectorAll('.wi-pieces .wpiece[data-set]').forEach((el) => el.addEventListener('pointerdown', (e) => {
      if (drag || e.button > 0) return;
      drag = this.wsDrag = { pid: e.pointerId, el, s: el.dataset.s, set: el.dataset.set, x0: e.clientX, y0: e.clientY, ghost: null };
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', end);
      document.addEventListener('pointercancel', end);
      document.addEventListener('touchmove', noScroll, { passive: false });
    }));
  },
  // Active bonuses: everything that is on right now, from all six slots together (whatever mix of sets
  // is worn). First the totals: what the worn pieces and the sets' plain stat bonuses add up to for the
  // hero, for the survivalmons (the hero's own boost and the milestones included) and for runs. Then
  // each set with a piece on and its effects that are on, the hero's boost, and the level milestones.
  activeHTML(hero) {
    const name = esc(Meta.heroName(hero)), HB = Meta.heroTeamBonus(hero), pc = (v) => +(v * 100).toFixed(1);
    const mods = { ...Meta.gearMods(hero) };
    for (const [k, v] of Object.entries(HB.hero)) mods[k] = (mods[k] || 0) + v;
    const FMT = { ...Object.fromEntries(Object.values(SLOT_STAT).map((s) => [s.key, s.fmt])), regen: (v) => `+${+v.toFixed(2)} HP a second`, luck: (v) => `+${pc(v)}% luck` };
    FMT.maxHp = (v) => `+${Math.round(v)} Max HP`; FMT.armorPct = (v) => `+${pc(v)}% Armor`; FMT.critMult = (v) => `+${pc(v)}% Crit damage`;
    const mine = ['might', 'crit', 'critMult', 'haste', 'hpPct', 'maxHp', 'armor', 'armorPct', 'speed', 'regen', 'luck'].filter((k) => mods[k] && FMT[k]).map((k) => FMT[k](mods[k]));
    const T = HB.team;
    const team = [T.dmg && `+${pc(T.dmg)}% damage`, T.hp && `+${pc(T.hp)}% HP`, T.haste && `attack ${pc(T.haste)}% faster`, T.def && `take ${pc(T.def)}% less damage`, T.crit && `+${pc(T.crit)}% crit chance`,
      ...Object.entries(HB.types).filter(([, v]) => v).map(([k, v]) => `${ATK_TYPES[k].name} ones +${pc(v)}% damage`)].filter(Boolean);
    const runs = [HB.petXp && `+${pc(HB.petXp)}% survivalmon EXP`, HB.wild && `+${pc(HB.wild)}% wild survivalmons`, HB.coins && `+${pc(HB.coins)}% coins`, HB.mats && `+${pc(HB.mats)}% materials`, HB.shards && `+${pc(HB.shards)}% Skyfall Shards`].filter(Boolean);
    const tot = (label, list) => (list.length ? `<div class="wa-tot"><b>${label}</b>${list.map(esc).join(' · ')}</div>` : '');
    // the sets worn, the one with the most pieces first; a set with a single piece on says what one more would turn on
    const full = Meta.fullSet(hero);
    const sets = HERO_SETS[hero].map((id) => [id, Meta.setWorn(hero, id)]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([id, n]) => {
      const S = GEAR_SETS[id], on = S.bonus.filter((x, i) => n >= SET_PIECES[i]);
      return `<div class="wa-set" style="--tc:${setTier(id).color}"><b>${esc(S.name)}</b> ${n}/6</div>`
        + (on.length ? on.map((x) => `<div class="wsc-b on">★ ${esc(x.text)}</div>`).join('') : `<div class="wsc-b off">☆ 1 more piece turns on: ${esc(S.bonus[0].text)}</div>`)
        + (full === id && id !== HERO_SETS[hero][0] ? `<div class="wsc-b on">★ ${name} takes the set's look</div>` : '');
    }).join('');
    const minL = Meta.gearCount(hero) === SLOTS.length ? Meta.minSlotLevel(hero) : 0, next = MILESTONES.find((m) => minL < m.level);
    const miles = MILESTONES.filter((m) => minL >= m.level).map((m) => `<div class="wsc-b on">★ All 6 equipped pieces at Lv ${m.level}: ${esc(m.text)}</div>`).join('')
      + (next ? `<div class="wsc-b off">☆ All 6 equipped pieces at Lv ${next.level}: ${esc(next.text)}</div>` : '');
    return `<div class="ws-active"><div class="wa-head">Active bonuses${Meta.isHeroUnlocked(hero) ? '' : ' <i>(hero not unlocked yet)</i>'}</div>
      ${tot('Your hero', mine) || '<div class="wa-tot off">No gear equipped yet</div>'}${tot('Survivalmons', team)}${tot('Runs', runs)}
      ${sets}
      <div class="wa-set"><b>${name}</b> hero boost</div><div class="wsc-b on">★ ${esc(HERO_BOOST[hero].text)}</div>
      <div class="wa-set"><b>Gear levels</b></div>${miles}</div>`;
  },
  toolsHTML() {
    const rows = TOOLS.map((t) => {
      const L = Meta.toolLevel(t.id), cap = Meta.toolCap(t), c = Meta.toolUpCost(t.id), p = plan(this.buyN || 1, L, (l) => Meta.toolUpCost(t.id, l), affordCost);
      return `<div class="train-row"><img class="px" src="${icon(t.icon, 3)}" alt="">
        <div class="train-info"><b>${esc(t.name)}</b> <span class="lvl">Lv ${L}/${t.max}</span><div class="now">${esc(t.text(L))}</div>${c ? `<div class="next">Next: ${esc(t.text(L + 1))}</div>` : L < t.max ? `<div class="next">Upgrade the Workshop to go past Lv ${cap}</div>` : ''}</div>
        ${c ? `<div class="slot-buy"><span class="costs">${costChips(p.cost)}</span><button class="btn small" data-mact="tool-up" data-t="${t.id}" ${p.k ? '' : 'disabled'}>${times('Upgrade', p.k)}</button></div>` : `<span class="lvl">${L >= t.max ? 'MAX' : `Lv ${cap} cap`}</span>`}</div>`;
    }).join('');
    return `<p class="pg-note">Better tools bring home more from the gathering spots in your runs (trees, rocks, clay and ore).</p><div class="panel ws-slots tools-list">${rows}</div>`;
  },

  // ------------------------------------------------------------ Merchant
  // (1.42) The Merchant's page and the Bag are MerchantUI, at the end of this file; buying an egg or gear at the Skyfall counter is here.
  boughtToday() {
    const b = Meta.data.bought || (Meta.data.bought = { day: '', n: {} });
    if (b.day !== dayKey()) { b.day = dayKey(); b.n = {}; }
    return b.n;
  },
  // Buys gear at the Skyfall counter for the hero you play: a random piece of the offer's tier, or the
  // day's Legendary piece. It lands like a drop (a new piece, a blueprint of one you have, or materials).
  // Returns the line that says which (or null).
  buyGear(id) {
    const o = GEAR_OFFERS.find((x) => x.id === id), hero = Meta.hero;
    if (!o || Meta.shards < o.shards) return null;
    const set = HERO_SETS[hero].find((s) => GEAR_SETS[s].tier === o.tier), slot = o.pick ? SLOTS[gearOfferSlot()] : undefined;
    if (o.pick && Meta.pieceStars(hero, slot, set) >= STARS.max) return null;
    Meta.spendShards(o.shards);
    const line = o.pick ? Meta.grantGear(hero, o.tier, slot, set) : Meta.grantGear(hero, o.tier);
    this.g.dressHeroes?.();
    return line;
  },
  // Buys a Skyfall egg: (1.31) it hatches at once, no nest needed. Returns the new survivalmon.
  buyEgg(id) {
    const o = EGG_OFFERS.find((x) => x.id === id), bought = this.boughtToday();
    if (!o || (o.daily && (bought[id] || 0) >= o.daily) || Meta.shards < o.shards) return false;
    const any = (list) => list[Math.floor(Math.random() * list.length)], odds = Shrine.odds();
    const sp = eggOfferSpecies()[id] || any(o.breed ? BREED_IDS : BASE_IDS);
    let skills;
    if (o.breed) {
      // a breed hatches with its own skill and one from each of its two parents, like one bred at the
      // Hatchery (the parents here are fresh ones of the two species it comes from)
      const [ia, ib] = SPECIES[sp].pair.map((ps) => ({ ...any(rollSkills(ps, { odds })) }));
      const same = ia.k === ib.k && (ia.k === 'u' ? ia.sp === ib.sp : ia.id === ib.id);
      skills = [{ k: 'u', sp, t: rollSkills(sp, { odds })[0].t }, ...(same ? [{ ...ia, t: Math.min(4, Math.max(ia.t, ib.t) + 1) }] : [ia, ib])];
    } else skills = rollSkills(sp, { odds });
    if (o.minTier) for (const k of skills) k.t = Math.max(k.t, o.minTier);
    if (o.oneTier && !skills.some((k) => k.t >= o.oneTier)) any(skills).t = o.oneTier;
    if (o.star) any(skills).t = 4;
    Meta.spendShards(o.shards);
    const mon = Box.hatchNow({ species: sp, skills });
    bought[id] = (bought[id] || 0) + 1;
    Meta.save();
    return mon;
  },

  shopAct(act, el) {
    switch (act) {
      case 'bld-up': {
        const id = el.dataset.b;
        if (Meta.upgradeBuilding(id)) { Audio.play('levelup'); this.toast(`${BUILDINGS[id].name}: building Lv ${Meta.building(id).to}. Ready in ${fmtMins(buildMins(Meta.buildingLevel(id)))}.`); }
        this.rerender(); return true;
      }
      case 'bld-rush': {
        const id = el.dataset.b;
        if (Meta.rushBuilding(id)) { Audio.play('levelup'); this.toast(`${BUILDINGS[id].name} is now Lv ${Meta.buildingLevel(id)}!`); }
        this.rerender(); return true;
      }
      case 'ws-hero': this.wsSlot = null; this.showWorkshop(el.dataset.h); return true;
      // a slot on the doll: its pieces light up in the sets; a worn one opens too
      case 'ws-slot': {
        const s = el.dataset.s, on = Meta.worn(this.wsHero, s);
        this.wsSlot = this.wsSlot === s && !on ? null : s;
        this.showWorkshop();
        if (on) this.showGearPiece(s, on);
        return true;
      }
      case 'ws-piece': if (performance.now() - (this.wsDragAt || 0) > 350) this.showGearPiece(el.dataset.s, el.dataset.set); return true;
      case 'ws-set': this.showGearSet(el.dataset.set); return true;
      case 'wsp-close': this.wsPop = null; this.closeModal(); return true;
      case 'piece-up': { let n = 0; while (n < (this.buyN || 1) && Meta.pieceUp(this.wsHero, el.dataset.s, el.dataset.set)) n++; if (n) Audio.play('levelup'); this.wsRefresh(); return true; }
      case 'ws-tab': this.wsTab = el.dataset.t; Audio.play('click'); this.showWorkshop(); return true;
      case 'slot-up': if (Meta.slotUp(this.wsHero, el.dataset.s)) Audio.play('levelup'); this.showWorkshop(); return true;
      case 'wear': this.wearPieces([[el.dataset.s, el.dataset.set]]); return true;
      case 'wear-set': { const set = el.dataset.set; this.wearPieces(SLOTS.filter((s) => Meta.ownsPiece(this.wsHero, s, set)).map((s) => [s, set])); return true; }
      case 'tool-up': { let n = 0; while (n < (this.buyN || 1) && Meta.toolUp(el.dataset.t)) n++; if (n) Audio.play('levelup'); this.showWorkshop(); return true; }
      // (1.28) the ×1 ×5 ×10 picker: every buy button on the shop screens then buys that many (ui/bulk.js)
      case 'buy-n': {
        this.buyN = +el.dataset.n || 1; Audio.play('click');
        if (this.modalKind === 'wspop' && !this.el.modal.classList.contains('hidden')) this.wsRefresh();
        else if (this.screen === 'training') this.renderTraining(); else this[REDRAW[this.screen]]?.();
        return true;
      }
      case 'research-rush': {
        const L = Shrine.rush();
        if (L) { Audio.play('levelup'); this.toast(`Research done: tier odds improved (level ${L})!`); }
        this.showShrine(); return true;
      }
    }
    return false;
  },
};

// ---------------------------------------------------------------- (1.42) The Merchant and the Bag in the new look (the owner's mix, Dec 13), mixed into UI. Both are pages with the top bar,
// a rail of sections at the left, a grid in the middle and a simple panel at the right.
// - The Merchant: Card packs, Skyfall (eggs, gear for your hero, materials for shards) and Goods (for your bag in runs). Tap an
//   offer, choose how many with − and + (hold to count fast), then Buy. Buttons and prices take the colour of what they cost:
//   gold for coins, purple for Skyfall Shards, green when free. Packs are only bought here: they wait in the Bag.
// - The Bag (from the town's 📋 Menu): your wallet (every currency and the 14 mon coins, with where each comes from and what it's
//   for), your card packs (open as many as you like at once) and the goods you take into runs.
const img = (src, cls = '') => `<img class="px ${cls}" src="${src}" alt="" draggable="false">`;
const short = (n) => (n >= 1e9 ? `${+(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B` : n >= 1e6 ? `${+(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : n.toLocaleString('en-US'));
const KEYS = ['coins', 'shards', ...MAT_KEYS];
const have = (k) => (k === 'coins' ? Meta.coins : k === 'shards' ? Meta.shards : Meta.data.mats[k] || 0);
const curIc = (k) => icon(k === 'coins' ? 'coin' : k === 'shards' ? 'shard' : MATERIALS[k].icon);
// a price, n times: a chip for each thing it costs (red where you're short)
const price = (c, n = 1) => KEYS.filter((k) => c[k]).map((k) => `<span class="u5-pc ${have(k) < c[k] * n ? 'short' : ''}" title="${(c[k] * n).toLocaleString('en-US')}">${img(curIc(k))}${short(c[k] * n)}</span>`).join('');
// how many of it you can pay for
const afford = (c) => Math.min(9999, ...KEYS.filter((k) => c[k]).map((k) => Math.floor(have(k) / c[k])));
const tone = (c) => (c.shards ? 'sh' : 'y');
const pill = (c) => `<span class="u5-pl ${c.shards ? 'sh' : ''}">${price(c)}</span>`;
// (1.44) a pack's picture comes from the one sheet of all 8 (packPicHTML); other offers have a picture file
const picOf = (x) => x.ph || img(x.pic);
const SV = {
  clock: 'M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm-.8 3h1.6v3.7l2.6 1.6-.8 1.3-3.4-2.1z',
  chev: 'M5.5 2.5 11 8l-5.5 5.5L4 12l4-4-4-4z',
  up: 'M8 2 14 9H10v5H6V9H2z',
};
const sv = (k) => `<svg viewBox="0 0 16 16" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="${SV[k]}"/></svg>`;
const untilMidnight = () => { const d = new Date(), m = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d; return `${Math.floor(m / 3.6e6)}h ${String(Math.floor((m % 3.6e6) / 6e4)).padStart(2, '0')}m`; };
const odds = (P) => `<div class="u5-od">${TIER_IDS.map((t) => `<span style="--t:${TIERS[t].color}" title="${TIERS[t].name}"><i></i>${P.odds[t]}%</span>`).join('')}</div>`;
// (1.44) how many cards you have of each series
const collection = () => `Hearthvale <b class="u5-cc">${packOwnedCount(1)}</b>/100 · Wild <b class="u5-cc">${packOwnedCount(2)}</b>/100`;
const WILD_LOCK = 'Opens when you win North Gate Lv 1';
const M6_SECS = ['packs', 'gear', 'goods', 'eggs', 'mats'];
const railBtn = (act, k, on, pic, name, dot = '') => `<button class="${k === on ? 'on' : ''}" data-mact="${act}" data-s="${k}" aria-pressed="${k === on}">${pic}<span>${name}</span>${dot}</button>`;

// ---------------------------------------------------------------- the offers: one shape for every section
// key, kind, pic, name, text, cost (for one), limit (most you may buy now, before money), held (and its label), tag, note
function packOffers() {
  // (1.44) four packs a series (Pack, Great, Royal, Premium), a row each; the Wild ones show from the start, locked
  // until North Gate Lv 1 is won; a series' first Pack is free: that tile wears a FREE ribbon until it's taken
  return PACK_KINDS.map((k) => {
    const P = PACKS[k], open = packOpen(k), free = freePackReady(k);
    return { key: `p:${k}`, kind: free ? 'free' : 'pack', id: k, ph: packPicHTML(k), name: P.name, short: P.short, ser: P.series, P, cost: free ? {} : P.cost,
      text: free ? `Your first ${P.name} is free. It goes to your bag.` : P.text, locked: !open, limit: free ? 1 : open ? 999 : 0,
      held: packsHeld(k), heldLabel: 'In your bag', note: open ? 'Goes to your bag: open it there' : WILD_LOCK };
  });
}
function eggOffers(bought) {
  const today = eggOfferSpecies();
  return EGG_OFFERS.map((o) => {
    const sp = today[o.id];
    return { key: `e:${o.id}`, kind: 'egg', id: o.id, pic: sp ? eggURL(sp, 3) : icon(o.icon || 'egg', 3), star: !!o.star,
      name: sp ? (o.name === 'Egg' ? `${SPECIES[sp].name} Egg` : `${o.name}: ${SPECIES[sp].name}`) : o.name, short: sp && o.name === 'Egg' ? SPECIES[sp].name : o.name,
      text: o.text, cost: { shards: o.shards }, limit: o.daily ? Math.max(0, o.daily - (bought[o.id] || 0)) : 99, daily: o.daily, note: 'It hatches at once' };
  });
}
function gearOffers() {
  const hero = Meta.hero;
  return GEAR_OFFERS.map((o) => {
    const set = HERO_SETS[hero].find((id) => GEAR_SETS[id].tier === o.tier), T = setTier(set), slot = o.pick ? SLOTS[gearOfferSlot()] : 'main';
    const has = o.pick && Meta.ownsPiece(hero, slot, set), st = has ? Meta.pieceStars(hero, slot, set) : 0, maxed = st >= STARS.max;
    return { key: `r:${o.id}`, kind: 'gear', id: o.id, pic: icon(gearIcon(set, slot), 3), tc: T.color, mystery: !o.pick, name: o.pick ? pieceName(hero, set, slot) : `${T.name} gear`, short: o.pick ? null : T.name,
      text: !o.pick ? `A random ${T.name} piece for ${Meta.heroName(hero)}. A piece you have comes as a blueprint.` : maxed ? 'You have it with all 5 stars.'
        : has ? `Today's Legendary piece. You have it, so this one is a blueprint (${Meta.pieceBlueprints(hero, slot, set)}/${STARS.need[st]}).` : 'Today\'s Legendary piece. Another one tomorrow.',
      cost: { shards: o.shards }, limit: maxed ? 0 : 99 };
  });
}
const swapOffers = () => EXCHANGE.map((x) => ({ key: `s:${x.mat}`, kind: 'swap', id: x.mat, pic: icon(MATERIALS[x.mat].icon, 3), name: `${x.n} ${MATERIALS[x.mat].name}`,
  text: `${x.n} ${MATERIALS[x.mat].name} for ${x.shards} Skyfall Shards.`, cost: { shards: x.shards }, limit: 999, held: have(x.mat), heldLabel: 'You have' }));
function goodsOffers() {
  const g = Meta.buildingLevel('merchant'), tier = Meta.topTier();
  const inBag = (id) => Meta.bagList().filter((x) => x.id === id).reduce((s, x) => s + x.n, 0);
  return ITEMS.slice(0, Meta.buildingBonus('merchant', 'stock')).map((it) => ({ key: `g:${it.id}`, kind: 'goods', id: it.id, pic: icon(it.icon, 3), name: it.name, grade: GRADES[g - 1],
    text: itemText(it.id, g), cost: itemPrice(it.id, g, tier), limit: Math.max(0, STACK_MAX - Meta.itemCount(itemKey(it.id, g))), held: inBag(it.id), heldLabel: 'In your bag', tag: inBag(it.id) || '' }));
}

export const MerchantUI = {
  // ------------------------------------------------------------ the Merchant
  showMerchant() {
    const st = (this.m6 ||= { sec: 'packs', pick: {}, n: 1 });
    if (!M6_SECS.includes(st.sec)) st.sec = 'packs';
    const lists = { packs: packOffers(), gear: gearOffers(), goods: goodsOffers(), eggs: eggOffers(this.boughtToday()), mats: swapOffers() };
    const list = lists[st.sec], o = list.find((x) => x.key === st.pick[st.sec]) || list.find((x) => x.kind === 'free') || list[0];
    st.pick[st.sec] = o?.key;
    this.m6list = list;
    const lv = Meta.buildingLevel('merchant'), knew = Meta.tipSeen('b_merchant'); // (before this visit's first tip)
    // (1.42, the owner: no Skyfall section) each section sells one kind of thing; what costs shards is purple there
    const rail = `<nav class="u5-rail" aria-label="Merchant sections">${railBtn('m6-sec', 'packs', st.sec, packPicHTML('basic', 'pk'), 'Packs', anyFreePack() ? `<i class="u5-dot">${FREE_KINDS.filter((k) => freePackReady(k)).length}</i>` : '')}
      ${railBtn('m6-sec', 'gear', st.sec, img(icon('gear_helmet')), 'Gear')}${railBtn('m6-sec', 'goods', st.sec, img(icon('it_power')), 'Goods')}
      ${railBtn('m6-sec', 'eggs', st.sec, img(icon('egg_mystery')), 'Eggs')}${railBtn('m6-sec', 'mats', st.sec, img(icon('mat_iron')), 'Materials')}</nav>`;
    const tools = `<button class="u5-b gh sm u5-stall" data-mact="bld5" data-b="merchant" aria-label="The Merchant's stall: level ${lv}, upgrade">${sv('up')}Stall Lv ${lv}</button>`;
    const clock = `<span class="u5-mu u5-clk">${sv('clock')} new in ${untilMidnight()}</span>`;
    const tile = (x) => `<button class="u5-of ${x.key === o?.key ? 'on' : ''} ${x.mystery ? 'mys' : ''} ${x.limit < 1 ? 'off' : ''}" data-mact="m6-pick" data-k="${x.key}" ${x.tc ? `style="--tc:${x.tc}"` : ''} aria-label="${esc(x.name)}">
      <span class="tp">${picOf(x)}${x.star ? img(icon('egg_star'), 'st') : ''}${x.mystery ? '<i class="q">?</i>' : ''}${x.tag ? `<i class="tg">${x.tag}</i>` : ''}</span><b>${esc(x.short || x.name)}</b>${pill(x.cost)}</button>`;
    let title, mid, grid;
    if (st.sec === 'packs') {
      title = 'Card packs'; mid = `<span class="u5-mu">${collection()}</span>`;
      const ptile = (x) => `<button class="u5-of pk ${x.key === o?.key ? 'on' : ''} ${x.locked ? 'off' : ''}" data-mact="m6-pick" data-k="${x.key}" aria-label="${esc(x.name)}">
        <span class="tp">${x.ph}${x.kind === 'free' ? '<i class="fr">FREE</i>' : x.locked ? '<i class="tg lk" aria-hidden="true">🔒</i>' : `<i class="tg">${x.held}</i>`}</span><b>${esc(x.short)}</b>${x.kind === 'free' ? '<span class="u5-pl gift">Free</span>' : pill(x.cost)}</button>`;
      // (1.44) a row for each series
      const row = (ser) => `<div class="u5-sh">${SERIES[ser].name} cards${ser === 2 && !wildOpen() ? ` <span class="u5-mu">🔒 ${WILD_LOCK}</span>` : ''}</div>${list.filter((x) => x.ser === ser).map(ptile).join('')}`;
      grid = `<div class="u5-g u5-og pk">${row(1)}${row(2)}</div>`;
    } else {
      title = { gear: 'Gear', goods: 'Goods', eggs: 'Eggs', mats: 'Materials' }[st.sec];
      mid = { gear: `<span class="u5-mu">for ${esc(Meta.heroName(Meta.hero))}</span>${clock}`, goods: `<span class="u5-mu">Grade ${GRADES[lv - 1]} · for your bag, up to ${SHOP_CAP} of each a run</span>`,
        eggs: `<span class="u5-mu">they hatch at once</span>${clock}`, mats: '<span class="u5-mu">for Skyfall Shards</span>' }[st.sec];
      grid = `<div class="u5-g u5-og">${list.map(tile).join('')}</div>`;
    }
    this.page5('merchant', { title, mid, tools, grid, panel: o ? this.m6Panel(o) : '', rail });
    this.el.select.querySelector('.u5-pn')?.classList.add('u5-mp');
    this.bindHold6();
    if (this.bld5) this.showBld5(this.bld5); // the stall's upgrade panel stays open while it builds
    if (st.sec === 'packs') { const old = Meta.tipSeen('cardpacks'); this.tip('cardpacks'); if (old) this.tip('packtiers'); else Meta.markTip('packtiers'); if (packOpen('wild')) this.tip('wildpacks'); } // (1.44)
    if (knew) this.tip('shop142'); else Meta.markTip('shop142'); // the new look's tip only for those who knew the old one
  },
  // how many of an offer you can buy now (what's left to buy, and what you can pay for)
  m6Max(o) { return o.kind === 'free' ? (freePackReady(o.id) ? 1 : 0) : Math.min(o.limit, afford(o.cost)); },
  m6Panel(o) {
    const st = this.m6, max = this.m6Max(o), n = Math.max(1, Math.min(st.n, max || 1));
    st.n = n;
    const pic = o.kind === 'pack' || o.kind === 'free' ? `<span class="u5-mpk">${picOf(o)}</span>` : `<span class="u5-big" ${o.tc ? `style="--tc:${o.tc}"` : ''}>${picOf(o)}</span>`;
    const head = `<div class="u5-mh">${pic}<div><div class="u5-mn">${esc(o.name)}</div>${o.grade ? `<span class="u5-gr">Grade ${o.grade}</span>` : ''}</div></div>`;
    if (o.kind === 'free') return `${head}<p class="u5-mt">${esc(o.text)}</p><span class="u5-sp"></span><button class="u5-b gift u5-go" data-mact="m6-buy">Take it</button>`;
    const gain = st.gain && st.gain.key === o.key && performance.now() - st.gain.at < 1600 ? `<em class="u5-gain" style="animation-delay:-${Math.round(performance.now() - st.gain.at)}ms">+${st.gain.n}</em>` : '';
    const held = o.heldLabel ? `<div class="u5-kv"><span>${o.heldLabel}</span><b>${gain}${short(o.held)}</b></div>` : '';
    const daily = o.daily ? `<div class="u5-kv"><span>Today</span><b>${o.limit ? `${o.limit} left` : 'sold out'} · ${o.daily} a day</b></div>` : '';
    const cant = o.limit < 1 ? (o.locked ? 'Win North Gate Lv 1 first' : o.kind === 'goods' ? 'Your bag is full of these' : o.daily ? 'Sold out today' : 'You have it with all 5 stars') : '';
    return `${head}<p class="u5-mt">${esc(o.text)}</p>${o.P ? odds(o.P) : ''}${held}${daily}<span class="u5-sp"></span>
      <div class="u5-step"><button data-mact="m6-n" data-d="-1" ${n <= 1 ? 'disabled' : ''} aria-label="One less">−</button><b>${n}</b><button data-mact="m6-n" data-d="1" ${n >= max ? 'disabled' : ''} aria-label="One more">+</button></div>
      <button class="u5-b ${tone(o.cost)} u5-go" data-mact="m6-buy" ${max >= 1 ? '' : 'disabled'}>${cant || `Buy ${n} ${price(o.cost, n)}`}</button>${o.note ? `<span class="u5-mu u5-note">${o.note}</span>` : ''}`;
  },
  // − and + (and holding them): only the panel is drawn again
  step6(d, k = 1) {
    const bag = this.screen === 'bag', st = bag ? this.b6 : this.m6, list = bag ? this.b6list : this.m6list;
    const o = list?.find((x) => x.key === st.pick[st.sec]);
    if (!o) return false;
    const max = bag ? o.max : this.m6Max(o), n = Math.max(1, Math.min(max || 1, st.n + d * k));
    if (n === st.n) return false;
    st.n = n;
    const pn = this.el.select.querySelector('.u5-pn');
    if (pn) pn.innerHTML = bag ? this.b6Panel(o) : this.m6Panel(o);
    return true;
  },
  // holding − or + counts on, faster and faster (then 10 at a time); the tap that ends a hold doesn't count again
  bindHold6() {
    if (this.hold6) return;
    this.hold6 = true;
    let t = null, held = false;
    const stop = () => { clearTimeout(t); t = null; };
    this.el.select.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-mact="m6-n"]');
      stop(); held = false;
      if (!b || b.disabled) return;
      const d = +b.dataset.d;
      let wait = 380, reps = 0;
      const go = () => { held = true; reps++; if (!this.step6(d, reps > 25 ? 10 : 1)) { stop(); return; } Audio.play('click'); wait = Math.max(45, wait * 0.82); t = setTimeout(go, wait); };
      t = setTimeout(go, wait);
    });
    for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, stop, true);
    this.el.select.addEventListener('click', (e) => { if (held && e.target.closest('.u5-step')) { e.stopPropagation(); e.preventDefault(); } held = false; }, true);
  },
  // buys n of the offer in the panel: what was bought, or 0
  buy6(o, n) {
    switch (o.kind) {
      case 'free': return takeFreePack(o.id) ? 1 : 0;
      case 'pack': return buyPacks(o.id, n) ? n : 0;
      case 'goods': {
        const g = Meta.buildingLevel('merchant');
        let k = 0;
        while (k < n && Meta.itemCount(itemKey(o.id, g)) < STACK_MAX && Meta.pay(itemPrice(o.id, g, Meta.topTier()))) { Meta.addItem(o.id, g); k++; }
        return k;
      }
      case 'egg': {
        const mons = [];
        while (mons.length < n) { const m = this.buyEgg(o.id); if (!m) break; mons.push(m); }
        this.m6hatch = mons;
        return mons.length;
      }
      case 'gear': {
        const lines = [];
        while (lines.length < n) { const l = this.buyGear(o.id); if (!l) break; lines.push(l); }
        if (lines.length) this.toast(`${Meta.heroName(Meta.hero)}: ${lines.slice(0, 3).join(' · ')}${lines.length > 3 ? ` · and ${lines.length - 3} more` : ''}`);
        return lines.length;
      }
      case 'swap': {
        const x = EXCHANGE.find((e) => e.mat === o.id);
        let k = 0;
        while (k < n && Meta.spendShards(x.shards)) { Meta.bankMats({ [x.mat]: x.n }); k++; }
        return k * x.n;
      }
    }
    return 0;
  },

  // ------------------------------------------------------------ the Bag
  showBag() {
    const st = (this.b6 ||= { sec: 'wallet', pick: {}, n: 1 });
    if (!['wallet', 'packs', 'goods'].includes(st.sec)) st.sec = 'wallet';
    const money = [
      { id: 'coins', ic: 'coin', name: 'Coins', n: Meta.coins, from: 'Monsters, chests, coin piles, freeing, goals, Tower Defense', for: 'Buildings, training, gear, goods, Hearthvale Packs' },
      { id: 'shards', ic: 'shard', name: 'Skyfall Shards', short: 'Shards', n: Meta.shards, from: 'Achievements, bosses at gates Lv 2 and up, gifts', for: 'Gear, eggs, materials, Premium Packs, finishing builds at once' },
      { id: 'spirit', ic: 'spirit', name: 'Spirit Drops', n: Meta.spirit, from: 'Monsters your survivalmons defeat, hatching, freeing, evolving, cards, goals', for: 'The Spirit Shrine: upgrades and research' },
      { id: 'starseeds', ic: 'starseed', name: 'Starseeds', n: Meta.starseeds, from: 'Bosses in Infiniwild', for: 'Survivalmon levels 71 to 100' },
      ...MAT_KEYS.map((k) => ({ id: k, ic: MATERIALS[k].icon, name: MATERIALS[k].name, n: Meta.data.mats[k] || 0, from: 'Gathering in runs, bosses, chests, the Merchant', for: 'Buildings, tools, gear levels, some goods' })),
    ];
    const lists = {
      wallet: [...money.map((m) => ({ key: `w:${m.id}`, kind: 'money', pic: icon(m.ic, 3), name: m.name, short: m.short, n: m.n, from: m.from, for: m.for, shop: { coins: 'goods', shards: 'eggs' }[m.id] || (MAT_KEYS.includes(m.id) ? 'mats' : null) })),
        ...BASE_IDS.map((l) => ({ key: `c:${l}`, kind: 'mcoin', mon: true, pic: coinURL(l), name: `${SPECIES[l].name} coins`, short: SPECIES[l].name, n: Box.speciesCoins(l),
          from: `Freeing ${SPECIES[l].name}s and their breeds`, for: `${SPECIES[l].name} upgrades and stars at the Ranch` }))],
      packs: PACK_KINDS.filter((k) => packOpen(k) || packsHeld(k)).map((k) => ({ key: `p:${k}`, kind: 'pack', id: k, ph: packPicHTML(k), name: PACKS[k].name, short: PACKS[k].short, ser: PACKS[k].series, text: PACKS[k].text, P: PACKS[k], n: packsHeld(k), max: Math.min(100, packsHeld(k)) })),
      goods: Meta.bagList().map((x) => ({ key: `g:${x.id}:${x.g}`, kind: 'goods', pic: icon(x.item.icon, 3), name: x.item.name, short: itemName(x.id, x.g), grade: GRADES[x.g - 1], text: itemText(x.id, x.g), n: x.n })),
    };
    const list = lists[st.sec], o = list.find((x) => x.key === st.pick[st.sec]) || list.find((x) => x.n > 0) || list[0];
    st.pick[st.sec] = o?.key;
    this.b6list = list;
    const goodsN = Meta.bagList().reduce((s, x) => s + x.n, 0), packN = packsHeldTotal();
    const rail = `<nav class="u5-rail" aria-label="Bag sections">${railBtn('m6-bsec', 'wallet', st.sec, img(icon('coin')), 'Wallet')}
      ${railBtn('m6-bsec', 'packs', st.sec, packPicHTML('basic', 'pk'), 'Packs', packN ? `<i class="u5-dot">${short(packN)}</i>` : '')}${railBtn('m6-bsec', 'goods', st.sec, img(icon('it_power')), 'Goods', goodsN ? `<i class="u5-dot n">${short(goodsN)}</i>` : '')}</nav>`;
    const tile = (x) => `<button class="u5-of bg ${x.key === o?.key ? 'on' : ''} ${x.n ? '' : 'none'}" data-mact="m6-bpick" data-k="${x.key}" aria-label="${esc(x.name)}: ${x.n}"><span class="tp">${picOf(x)}</span><b>${esc(x.short || x.name)}</b><span class="cnt">${short(x.n)}</span></button>`;
    let mid, grid;
    if (st.sec === 'wallet') {
      mid = '<span class="u5-mu">coins, shards, Spirit Drops, materials and mon coins</span>';
      grid = `<div class="u5-g u5-og">${list.filter((x) => !x.mon).map(tile).join('')}<div class="u5-sh">Mon coins <span class="u5-mu">from freeing survivalmons</span></div>${list.filter((x) => x.mon).map(tile).join('')}</div>`;
    } else if (st.sec === 'packs') {
      mid = `<span class="u5-mu">${collection()}</span>`;
      const btile = (x) => `<button class="u5-of pk ${x.key === o?.key ? 'on' : ''} ${x.n ? '' : 'none'}" data-mact="m6-bpick" data-k="${x.key}" aria-label="${esc(x.name)}: ${x.n}"><span class="tp">${picOf(x)}</span><b>${esc(x.short)}</b><span class="cnt">×${x.n}</span></button>`;
      // (1.44) a row for each series, as at the Merchant
      const row = (ser) => { const r = list.filter((x) => x.ser === ser); return r.length ? `<div class="u5-sh">${SERIES[ser].name} cards</div>${r.map(btile).join('')}` : ''; };
      grid = `<div class="u5-g u5-og pk">${row(1)}${row(2)}</div>`;
    } else {
      mid = `<span class="u5-mu">goods for runs · up to ${SHOP_CAP} of each a run</span>`;
      grid = list.length ? `<div class="u5-g u5-og">${list.map(tile).join('')}</div>` : '<p class="u5-none">No goods yet. The Merchant sells them.</p>';
    }
    this.page5('bag', { title: 'Bag', mid, grid, panel: o ? this.b6Panel(o) : '<p class="u5-none">Nothing here yet.</p>', rail });
    this.el.select.querySelector('.u5-pn')?.classList.add('u5-mp');
    this.bindHold6();
  },
  b6Panel(o) {
    const st = this.b6, shop = Meta.isUnlocked('merchant');
    const pic = o.kind === 'pack' ? `<span class="u5-mpk">${picOf(o)}</span>` : `<span class="u5-big">${picOf(o)}</span>`;
    if (o.kind === 'money' || o.kind === 'mcoin') {
      return `<div class="u5-mh">${pic}<div><div class="u5-mn">${esc(o.name)}</div><b class="u5-full">${o.n.toLocaleString('en-US')}</b></div></div>
        <div class="u5-ff"><span>From</span>${esc(o.from)}</div><div class="u5-ff"><span>For</span>${esc(o.for)}</div><span class="u5-sp"></span>
        ${o.shop && shop ? `<button class="u5-b gh u5-go sm" data-mact="m6-shop" data-s="${o.shop}">${o.shop === 'mats' ? 'Swap shards for it' : 'Spend at the Merchant'} ${sv('chev')}</button>` : ''}`;
    }
    if (o.kind === 'pack') {
      const n = (st.n = Math.max(1, Math.min(st.n, o.max || 1)));
      return `<div class="u5-mh">${pic}<div><div class="u5-mn">${esc(o.name)}</div></div></div><p class="u5-mt">${esc(o.text)}</p>${odds(o.P)}
        <div class="u5-kv"><span>You have</span><b>${o.n}</b></div><span class="u5-sp"></span>
        ${o.n ? `<div class="u5-step"><button data-mact="m6-n" data-d="-1" ${n <= 1 ? 'disabled' : ''} aria-label="One less">−</button><b>${n}</b><button data-mact="m6-n" data-d="1" ${n >= o.max ? 'disabled' : ''} aria-label="One more">+</button></div>
          <button class="u5-b open u5-go" data-mact="m6-open" data-p="${o.id}">Open ${n}</button>` : `<span class="u5-mu u5-note">None yet${shop ? ': the Merchant sells them' : ''}</span>`}
        ${shop ? `<button class="u5-b gh u5-go sm" data-mact="m6-shop" data-s="packs">${o.n ? 'Buy more' : 'Buy packs'} at the Merchant ${sv('chev')}</button>` : ''}`;
    }
    return `<div class="u5-mh">${pic}<div><div class="u5-mn">${esc(o.name)}</div><span class="u5-gr">Grade ${o.grade}</span></div></div><p class="u5-mt">${esc(o.text)}</p>
      <div class="u5-kv"><span>You have</span><b>${o.n}</b></div><div class="u5-kv"><span>Use in one run</span><b>up to ${SHOP_CAP}</b></div><span class="u5-sp"></span>
      <span class="u5-mu u5-note">Use it in a run: open the bag with B or the bag button under the map</span>
      ${shop ? `<button class="u5-b gh u5-go sm" data-mact="m6-shop" data-s="goods">Buy more at the Merchant ${sv('chev')}</button>` : ''}`;
  },

  merchAct(act, el) {
    switch (act) {
      case 'm6-sec': this.m6.sec = el.dataset.s; this.m6.n = 1; Audio.play('click'); this.showMerchant(); return true;
      case 'm6-pick': if (this.m6.pick[this.m6.sec] !== el.dataset.k) { this.m6.pick[this.m6.sec] = el.dataset.k; this.m6.n = 1; } this.showMerchant(); return true;
      case 'm6-n': this.step6(+el.dataset.d); return true;
      case 'm6-buy': {
        const st = this.m6, o = this.m6list?.find((x) => x.key === st.pick[st.sec]);
        if (!o) return true;
        const got = this.buy6(o, Math.min(st.n, this.m6Max(o)));
        if (!got) { this.toast('Not enough to pay for that.'); return true; }
        Audio.play(o.kind === 'egg' || o.kind === 'gear' || o.kind === 'free' ? 'chest' : 'coin');
        st.gain = { key: o.kind === 'free' ? `p:${o.id}` : o.key, n: got, at: performance.now() };
        if (o.kind === 'free') st.pick.packs = `p:${o.id}`;
        this.showMerchant();
        const mons = this.m6hatch;
        this.m6hatch = null;
        if (mons?.length) this.showHatched(mons, () => this.showMerchant());
        return true;
      }
      case 'm6-bsec': this.b6.sec = el.dataset.s; this.b6.n = 1; Audio.play('click'); this.showBag(); return true;
      case 'm6-bpick': if (this.b6.pick[this.b6.sec] !== el.dataset.k) { this.b6.pick[this.b6.sec] = el.dataset.k; this.b6.n = 1; } this.showBag(); return true;
      case 'm6-open': this.openFromBag(el.dataset.p, this.b6.n); return true;
      case 'm6-shop': this.m6 = { ...(this.m6 || { pick: {}, n: 1 }), sec: el.dataset.s, n: 1 }; this.showMerchant(); return true;
    }
    return false;
  },
};
