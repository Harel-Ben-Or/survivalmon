// The Card Binder (mixed into UI). Two kinds of cards live in it:
// - Achievement cards (content/cards.js; the code calls them medal cards): a basic mon's 6 medals, won in the game.
// - Collection cards (content/packcards.js, systems/cardpacks.js): from booster packs, no stats, levelled up by
//   copies (Bronze -> Rainbow frame). (1.44) Series of 100: Hearthvale (Series 1), Wild (Series 2) and (1.74) Treasure
//   (Series 3), whose pages are the lands: ten cards each, with a treasure chest for half of them and one for all.
// The binder is a book in sections (Achievement cards, and a tab for each Collection series), each with pages of 5 x 5 pockets,
// two pages side by side when they fit. Every pocket holds the real card, shrunk; tap one and it grows into
// the big card. Pages turn with ‹ › or a swipe. Chips filter it (owned, missing, new, kind, tier, mon) and
// sort it. A card you haven't opened yet has a NEW mark and flips in the first time you open it big.
// Packs are bought at the Merchant into the Bag (1.42) and opened from the Bag here (openFromBag).
import { screenRect } from '../core/bigscreen.js';
import { SPECIES, TYPES, SIZE, fmtH, fmtW, sizeLabel, weightLabel } from '../content/species.js';
import { MEDALS, MEDAL_IDS } from '../systems/achievements.js';
import { CARD_MONS, CARD_LOOK, CARD_STYLE, cardSheet, cardIndex, cardFlavour, hasCards } from '../content/cards.js';
import { NPCS } from '../content/npcs.js';
import { SERIES, ALL_CARDS, shownSeries, hasNewPicture, landPage, landGiftsReady, LAND_PAGES, PAGE_CARDS, TIERS, TIER_IDS, PACKS, LEVEL_NAMES, LEVEL_AT, CARD_BY_ID, copies, cardLevel, levelOf, toNext, isNewCard, markSeen, markAllSeen, packsHeld, openHeld,
  STAMP_COPY, STAMP_TRADE, stamps, stampTotal, nextTier, stampCopiesMax, useStamps, tradeStamps, allLegendRainbow, mythicTradeReady, tradeForMythic, CARD_BONUS, cardBonus, pctText, packPicHTML } from '../systems/cardpacks.js';
import { Box } from '../systems/collection.js';
import { Meta } from '../systems/meta.js';
import { Audio } from '../core/audio.js';
import { Chests } from '../systems/chests.js';
import { LANDS } from '../content/chests.js';
import { chestHTML } from '../gfx/chestart.js';
import { xBtn } from './xbtn.js';
import { dressPrize } from './chest_ui.js';
import { artURL } from '../gfx/art.js';
import { iconURL } from '../gfx/assets.js';


const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const won = (sp, k) => Box.data.dex[sp]?.medals?.[k];
const medalNew = (sp, k) => won(sp, k) && !Box.data.cardsSeen?.[`${sp}_${k}`];
const day = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const SHORT = { giant: 'Giant', mini: 'Mini', heavy: 'Heavy', feather: 'Light', star: 'Star', master: 'Master' };
const MEDAL_TIER = { giant: 'R', mini: 'R', heavy: 'R', feather: 'R', star: 'E', master: 'L' };
const COLS = 5, PER_PAGE = COLS * COLS; // a page is 5 x 5 pockets ((1.74) a land page of the Treasure cards: 5 x 2, bigger)
// the book's measures in px, for fitting the pockets to the screen (keep in step with .bk-book, .bk-page and .bk-grid)
const BK = { pad: 7, padX: 6, padT: 6, padB: 14, gap: 4, spine: 8, land: 34 }; // land: a land page's line on top (.bk-land)
const SECS = { medal: 'Achievement cards', pack: 'Collection cards' };
// (1.44) a Collection series' tab, and the key its page is kept under
const SER_TAB = { 1: 'Hearthvale cards', 2: 'Wild cards', 3: 'Treasure cards' };
const pgKey = (v) => (v.sec === 'pack' ? `pack${v.ser}` : v.sec);
const MEDAL_TIERS = ['R', 'E', 'L'];
// the kinds of Collection cards (the binder's Kind filter), and one of each as the line on top of a card
const CATS = {
  1: { people: 'People', building: 'Buildings', family: 'Families', place: 'Places', gathering: 'Gatherings', monster: 'Monsters', story: 'Story' },
  2: { breed: 'Breed lines', young: 'Level 1 breeds', unleashed: 'Level 2 breeds', supreme: 'Final forms', showdown: 'Showdowns', legend: 'Legends' }, // (1.44)
  3: { ...Object.fromEntries(LAND_PAGES.map((l) => [l, LANDS[l].name])), chests: 'Chests and artifacts' }, // (1.74)
};
// (1.74) the Treasure cards show as land pages, ten cards each, unless they're filtered or sorted
const landView = (v) => v.sec === 'pack' && v.ser === 3 && v.show === 'all' && v.cat === 'all' && v.mon === 'all' && v.tier === 'all' && v.sort === 'num';
const perPage = (v) => (landView(v) ? PAGE_CARDS : PER_PAGE);
const CAT_ONE = { people: 'Hearthvale', building: 'A Hearthvale building', family: 'A type family', place: 'A place', gathering: 'Survivalmons together', monster: 'Out in the wild', story: 'The story' };

export const cardsWon = () => CARD_MONS.reduce((n, sp) => n + MEDAL_IDS.filter((k) => won(sp, k)).length, 0);
export const cardsNew = () => CARD_MONS.reduce((n, sp) => n + MEDAL_IDS.filter((k) => medalNew(sp, k)).length, 0) + ALL_CARDS.filter((c) => isNewCard(c.id)).length + landGiftsReady(); // (1.74: and the land pages' chests to take)

// (1.89) the NEW marks a tap on Mark all as seen takes away: every card of every section (a land's chests stay to be taken)
const marksLeft = () => cardsNew() - landGiftsReady() + ALL_CARDS.filter((c) => hasNewPicture(c.id)).length;
function seeAll() {
  const S = (Box.data.cardsSeen ||= {});
  for (const sp of CARD_MONS) for (const k of MEDAL_IDS) if (won(sp, k)) S[`${sp}_${k}`] = 1;
  markAllSeen();
  Box.save();
}

// (Dec 12) the cards' bonus for the section shown: what each gives and what yours give now (systems/cardpacks.js)
function bonusLine(pack) {
  const B = cardBonus(), each = pack ? CARD_BONUS.frame : CARD_BONUS.medal, now = pack ? B.frame : B.medal;
  return `<div class="bk-bonus small"><b>${pctText(each)}</b> Attack and Max HP for your hero and team per ${pack ? 'frame (Bronze 1, Rainbow 5)' : 'card'} · yours: <b>${pctText(now)}</b></div>`;
}
// every card in the binder as one entry
function entries() {
  const out = [];
  CARD_MONS.forEach((sp, i) => MEDAL_IDS.forEach((k, j) => {
    const t = won(sp, k);
    out.push({ key: `m:${sp}:${k}`, set: 'medal', sec: 'medal', num: i * 6 + j + 1, sp, k, cat: 'medal', mons: [sp], tier: MEDAL_TIER[k], owned: !!t, isNew: !!medalNew(sp, k), at: t || 0, level: t ? 1 : 0 });
  }));
  for (const c of ALL_CARDS) {
    const n = copies(c.id), C = CARD_BY_ID[c.id];
    out.push({ key: `p:${c.id}`, set: `s${C.ser}`, sec: 'pack', ser: C.ser, num: C.num, id: c.id, cat: c.cat, mons: basicMons(c), tier: c.tier, owned: n > 0, isNew: isNewCard(c.id), np: hasNewPicture(c.id), at: Box.data.packCards?.[c.id]?.at || 0, level: cardLevel(c.id) });
  }
  return out;
}
// (1.44) the basic mons a card's mons come from (the binder's Basic mon filter): a breed counts for both its lines
const LINES = {};
const basicMons = (c) => (LINES[c.id] ||= [...new Set((c.mons || []).flatMap((m) => SPECIES[m]?.lines || [m]))]);
const entryName = (e) => (e.set === 'medal' ? `${MEDALS[e.k].name} ${SPECIES[e.sp].name}` : CARD_BY_ID[e.id].name);
const numTag = (e) => (e.set === 'medal' ? `M${String(e.num).padStart(2, '0')}` : `#${String(e.num).padStart(3, '0')}`);

// a card's picture (an <i class="mc-pic">, or a stand-in)
function medalArt(sp, k) { return `<i class="mc-pic" style="background-image:url(${cardSheet(sp)});background-position:${cardIndex(k) * 20}% 0"></i>`; }
// (1.44) 25 pictures a sheet, 5 x 5 (assets/cards/packs/c<series>_<n>.jpg, mockups/cards/series2/sheets.py)
function packArt(id) {
  const c = CARD_BY_ID[id], i = c.k % 25;
  return `<i class="mc-pic" style="background-image:url(assets/cards/packs/c${c.ser}_${Math.floor(c.k / 25)}.jpg);background-size:500% 500%;background-position:${(i % 5) * 25}% ${Math.floor(i / 5) * 25}%"></i>`;
}
const art = (e) => (e.set === 'medal' ? medalArt(e.sp, e.k) : packArt(e.id));
// a booster pack (pixel art made with PixelLab; 1.44: all on one sheet, assets/cards/packs.png, mockups/cards/tiers_art)
const PACK_TITLE = { basic: 'Hearthvale', great: 'Great', royal: 'Royal', premium: 'Premium', wild: 'Wild', wildg: 'Great Wild', wildr: 'Royal Wild', wildp: 'Premium Wild',
  treas: 'Treasure', treasg: 'Great Treasure', treasr: 'Royal Treasure', treasp: 'Premium Treasure' };
const packPic = (kind) => `${packPicHTML(kind)}<b class="pk-title">${PACK_TITLE[kind]}</b>`;

// (1.28) Many packs at once: each card once, with how many copies came, new if the first was new, its frame from
// before the first copy to after the last, and the stamps its copies past Rainbow made
function packMerge(all) {
  const by = new Map();
  for (const g of all) {
    const m = by.get(g.id);
    if (!m) by.set(g.id, { ...g, n: 1, stamps: g.stamp ? 1 : 0 });
    else { m.n++; m.lvAfter = g.lvAfter; if (g.stamp) { m.stamps++; m.stamp = g.stamp; } }
  }
  return [...by.values()];
}
// (1.28) the most packs opened at once (1.42: from the Bag)
const PACK_MAX = 100;
// what a card (or a card's copies, with n) did: NEW!, a frame up, stamps or more copies
function packNote(g) {
  const n = g.n || 1;
  if (g.isNew) return `<b class="pk-new">NEW!</b>${n > 1 ? ` <span>+${n - 1} more</span>` : ''}`;
  if (g.lvAfter > g.lvBefore) return `<b class="pk-up">${LEVEL_NAMES[g.lvAfter - 1]} frame!</b>`;
  const st = g.stamps ?? (g.stamp ? 1 : 0);
  if (st) return `<b class="pk-up"><i class="stp" style="--t1:${TIERS[g.stamp].color}"></i>+${st} ${TIERS[g.stamp].name} stamp${st > 1 ? 's' : ''}</b>`;
  return `<span>+${n} cop${n > 1 ? 'ies' : 'y'}</span>`;
}

export const CardsUI = {
  // ------------------------------------------------------------ small cards
  // a pocket in the binder (or the strip on a dex page): the real card shrunk if it's yours, an empty sleeve if not.
  // The card is drawn at its full size (315 x 440) and scaled by --k, which bndFit / fitStrip set.
  slotCard(e) {
    const T = TIERS[e.tier];
    if (!e.owned) {
      const hint = e.set === 'medal' ? SHORT[e.k] : T.name;
      return `<span class="bk-slot empty" style="--t1:${T.color}" data-mact="bnd-card" data-key="${e.key}" role="button" aria-label="${esc(`${numTag(e)}, not yours yet`)}" title="${esc(e.set === 'medal' ? `To win: ${MEDALS[e.k].desc}` : `${T.name} card from packs`)}"><small>${numTag(e)}</small><b>${e.set === 'medal' ? CARD_LOOK[e.k].badge : '?'}</b><small class="bk-hint">${esc(hint)}</small></span>`;
    }
    const card = e.set === 'medal' ? this.medalCardHTML(e.sp, e.k) : this.packCardHTML(e.id);
    return `<span class="bk-slot on ${e.isNew ? 'new' : e.np ? 'np' : ''}" style="--t1:${T.color}" data-mact="bnd-card" data-key="${e.key}" role="button" aria-label="${esc(`${entryName(e)}${e.isNew ? ', new' : e.np ? ', new picture' : ''}`)}" title="${esc(entryName(e))}"><span class="bk-mini" aria-hidden="true">${card}</span></span>`;
  },
  // a basic mon's 6 medal cards (its Survilection page)
  cardStrip(sp) {
    const list = entries().filter((e) => e.set === 'medal' && e.sp === sp);
    return `<div class="mc-strip">${list.map((e) => this.slotCard(e)).join('')}</div>`;
  },
  // the strip's pockets share the width, so its cards are scaled to fit once it's on screen
  fitStrip() {
    for (const st of this.el.modal.querySelectorAll('.mc-strip')) {
      const w = st.querySelector('.bk-slot')?.clientWidth;
      if (w) st.style.setProperty('--k', (w / 315).toFixed(4));
    }
  },

  // ------------------------------------------------------------ the binder
  bndView() { return (this.bnd ||= { sec: 'medal', ser: 1, show: 'all', cat: 'all', mon: 'all', tier: 'all', sort: 'num', pg: { medal: 0, pack1: 0, pack2: 0, pack3: 0 }, open: false }); },
  bndList() {
    const v = this.bndView(), tierRank = (t) => TIER_IDS.indexOf(t);
    const list = entries().filter((e) => e.sec === v.sec && (v.sec !== 'pack' || e.ser === v.ser) && (v.show === 'all' || (v.show === 'owned' && e.owned) || (v.show === 'missing' && !e.owned) || (v.show === 'new' && (e.isNew || e.np)))
      && (v.sec !== 'pack' || v.cat === 'all' || e.cat === v.cat) && (v.mon === 'all' || e.mons.includes(v.mon)) && (v.tier === 'all' || e.tier === v.tier));
    const by = { num: (a, b) => a.num - b.num,
      tier: (a, b) => tierRank(b.tier) - tierRank(a.tier) || by.num(a, b),
      newest: (a, b) => b.at - a.at || by.num(a, b),
      level: (a, b) => b.level - a.level || by.num(a, b) };
    return list.sort(by[v.sort] || by.num);
  },
  // two pages side by side when they fit about as big as one would (bndFit decides; until then, on a wide screen)
  // ((1.74) land pages are fitted on their own: their cards are bigger, so one page often fills the screen)
  bndTwoPages() { const land = landView(this.bndView()); return (this.bndTwo ||= {})[land ? 'land' : 'five'] ?? (!land && innerWidth > innerHeight); },
  cardsTab() {
    const v = this.bndView(), list = this.bndList(), two = this.bndTwoPages(), one = perPage(v), per = two ? one * 2 : one;
    const spreads = Math.max(1, Math.ceil(list.length / per)), pages = Math.max(1, Math.ceil(list.length / one));
    const page = (v.pg[pgKey(v)] = Math.min(v.pg[pgKey(v)] || 0, spreads - 1));
    const chip = (f, val, label, c = '') => `<button class="lv-chip ${v[f] === val ? 'on' : ''}" data-mact="bnd-set" data-f="${f}" data-v="${val}" ${c ? `style="--c:${c}"` : ''}>${esc(label)}</button>`;
    const all = entries(), mine = all.filter((e) => e.sec === v.sec && (v.sec !== 'pack' || e.ser === v.ser)), fresh = mine.filter((e) => e.isNew || e.np).length;
    // the sections, as tabs: Achievement cards and (1.44) one per Collection series, how many you have of each, a red dot for new ones
    const tab = (s, ser) => {
      const of = all.filter((e) => e.sec === s && (!ser || e.ser === ser)), nw = of.filter((e) => e.isNew).length + (ser === 3 ? landGiftsReady() : 0), on = v.sec === s && (!ser || v.ser === ser);
      return `<button class="bk-tab ${on ? 'on' : ''}" data-mact="bnd-sec" data-s="${s}" ${ser ? `data-ser="${ser}"` : ''} aria-pressed="${on}"><b>${ser ? SER_TAB[ser] : SECS[s]}${nw ? ` <i class="mc-dot">${nw}</i>` : ''}</b><small>${ser ? `Series ${ser} · ` : ''}${of.filter((e) => e.owned).length} / ${of.length}</small></button>`;
    };
    const pack = v.sec === 'pack', tiers = pack ? TIER_IDS : MEDAL_TIERS;
    const nFilters = (pack && v.cat !== 'all') + (v.mon !== 'all') + (v.tier !== 'all') + (v.sort !== 'num');
    const more = v.open ? `<div class="bk-more panel">${xBtn('data-mact="bnd-more"')}
        <div class="lv-grp"><div class="lv-h">Sort</div><div class="lv-chips">${chip('sort', 'num', 'Number')}${chip('sort', 'tier', 'Rarest first')}${chip('sort', 'newest', 'Newest')}${pack ? chip('sort', 'level', 'Highest level') : ''}</div></div>
        <div class="lv-grp"><div class="lv-h">Tier</div><div class="lv-chips">${chip('tier', 'all', 'Every tier')}${tiers.map((t) => chip('tier', t, TIERS[t].name)).join('')}</div></div>
        ${pack ? `<div class="lv-grp"><div class="lv-h">Kind</div><div class="lv-chips">${chip('cat', 'all', 'Every kind')}${Object.entries(CATS[v.ser]).map(([k, n]) => chip('cat', k, n)).join('')}</div></div>` : ''}
        <div class="lv-grp"><div class="lv-h">Basic mon or its breeds</div><div class="lv-chips">${chip('mon', 'all', 'Any')}${CARD_MONS.map((sp) => (Box.known(sp) ? chip('mon', sp, SPECIES[sp].name, TYPES[SPECIES[sp].types[0]].color) : chip('mon', sp, '???'))).join('')}</div></div>
        <div class="bk-more-foot"><button class="btn small secondary" data-mact="bnd-reset">Reset</button><button class="btn small" data-mact="bnd-more">Done</button></div></div>` : '';
    const empty = !list.length ? `<div class="bk-none small">No ${(pack ? SER_TAB[v.ser] : SECS[v.sec]).toLowerCase()} match.${nFilters || v.show !== 'all' ? ' Try fewer filters.' : ''}</div>` : '';
    return `<div class="bk-wrap">
      <div class="bk-side">
        <div class="bk-tabs">${tab('medal')}${shownSeries().map((n) => tab('pack', n)).join('')}</div>
        <div class="bk-tools"><div class="bk-show">${chip('show', 'all', 'All')}${chip('show', 'owned', 'Owned')}${chip('show', 'missing', 'Missing')}${chip('show', 'new', `New${fresh ? ` ${fresh}` : ''}`)}</div>
          ${v.show === 'new' && marksLeft() ? '<button class="pg-tool bk-seen" data-mact="bnd-seen">✓ Mark all as seen</button>' : ''}
          <button class="pg-tool ${nFilters ? 'on' : ''}" data-mact="bnd-more">⇅ Sort &amp; filter${nFilters ? ` <b>${nFilters}</b>` : ''}</button>
          <button class="btn small bk-shop" data-mact="bnd-shop">Card packs</button>
          ${pack && stampTotal() ? `<button class="pg-tool bk-stamps" data-mact="stamps-open"><i class="stp"></i>Stamps <b>${stampTotal()}</b></button>` : ''}</div>
        ${v.show === 'new' && marksLeft() ? '' : bonusLine(pack)}</div>
      ${more}
      <div class="bk-nav"><button class="btn small secondary" data-mact="bnd-page" data-d="-1" ${page > 0 ? '' : 'disabled'} aria-label="Previous page">‹</button>
        <div class="bk-book ${two ? 'two' : 'one'} ${landView(v) ? 'land' : ''}" data-bk data-pages="${pages}">${this.bndPagesHTML(list, page)}${empty}</div>
        <button class="btn small secondary" data-mact="bnd-page" data-d="1" ${page < spreads - 1 ? '' : 'disabled'} aria-label="Next page">›</button></div></div>`;
  },
  bndPageHTML(list, p) {
    const v = this.bndView(), n = perPage(v), cards = list.slice(p * n, (p + 1) * n), pages = Math.max(1, Math.ceil(list.length / n));
    const pockets = [...cards.map((e) => this.slotCard(e)), ...Array.from({ length: n - cards.length }, () => '<span class="bk-slot blank"></span>')];
    return `${landView(v) && cards.length ? this.landHead(cards[0].cat, cards) : ''}<div class="bk-grid">${pockets.join('')}</div><div class="bk-pn">${p < pages ? `${p + 1} / ${pages}` : ''}</div>`;
  },
  // (1.74) the line on top of a land's page: its name, how many of its ten cards you have, and its two chests: at 5 cards a
  // Silver one, at all 10 a Gold one (a button once it can be taken). The chest and artifact cards have two pages without.
  landHead(land, cards) {
    if (!LAND_PAGES.includes(land)) return `<div class="bk-land"><b>${CATS[3][land]}</b><span>${cards.filter((e) => e.owned).length} / ${cards.length}</span></div>`;
    const P = landPage(land), nm = ['Silver', 'Gold'];
    const gift = (g, i) => {
      const pic = chestHTML({ t: g.t, land }, 26, { open: g.state === 'got' }), label = `${nm[i]} chest for ${g.need} cards`;
      return g.state === 'ready' ? `<button class="bk-gift ready" data-mact="land-gift" data-land="${land}" aria-label="Take the ${label}">${pic}<b>Take</b></button>`
        : `<span class="bk-gift ${g.state || ''}" title="${label}">${pic}<b>${g.state === 'got' ? '✓' : g.need}</b></span>`;
    };
    return `<div class="bk-land"><b>${LANDS[land].name}</b><span>${P.have} / ${PAGE_CARDS}</span><span class="bk-gifts">${P.gifts.map(gift).join('')}</span></div>`;
  },
  bndPagesHTML(list, spread) {
    if (!this.bndTwoPages()) return `<div class="bk-page r">${this.bndPageHTML(list, spread)}</div>`;
    return `<div class="bk-page l">${this.bndPageHTML(list, spread * 2)}</div><div class="bk-spine"></div><div class="bk-page r">${this.bndPageHTML(list, spread * 2 + 1)}</div>`;
  },
  // Sizes the pockets so a page of 5 x 5 fills the room left under the tabs, and picks one page or two:
  // two side by side when their cards come out at least 80% as big as one page's would.
  // Sets --sw (a pocket's width) and --k (the full-size card shrunk to it) on the book.
  bndFit() {
    const book = this.el.select.querySelector('[data-bk]'), body = book?.closest('.pg-body') || book?.closest('.u5-g'), nav = book?.parentElement; // (1.54: or the new-look page's grid)
    if (!book || !body) return;
    const land = landView(this.bndView()), rows = land ? PAGE_CARDS / COLS : COLS, cap = land ? 150 : 110; // (1.74)
    const uk = this.g.uiK, top = (screenRect(book, uk).top - screenRect(body, uk).top) / (uk > 1 ? uk * (this.g.textK || 1) : 1) + body.scrollTop;
    const roomH = body.clientHeight - parseFloat(getComputedStyle(body).paddingBottom) - top - 2 * BK.pad - BK.padT - BK.padB - (rows - 1) * BK.gap - (land ? BK.land : 0);
    const arrows = [...nav.children].filter((c) => c !== book).reduce((w, c) => w + c.offsetWidth, 0) + 2 * (parseFloat(getComputedStyle(nav).columnGap) || 0);
    const roomW = nav.clientWidth - arrows - 2 * BK.pad;
    const byH = Math.min(land ? cap : Infinity, (roomH / rows) * (63 / 88));
    const one = Math.min(byH, (roomW - 2 * BK.padX - (COLS - 1) * BK.gap) / COLS);
    const twoW = Math.min(byH, (roomW - BK.spine - 4 * BK.padX - 2 * (COLS - 1) * BK.gap) / (2 * COLS));
    const two = twoW >= one * 0.8;
    if (two !== this.bndTwoPages() && !this.bndRefit) {
      const v = this.bndView();
      const pk = pgKey(v);
      v.pg[pk] = two ? Math.floor((v.pg[pk] || 0) / 2) : (v.pg[pk] || 0) * 2; // keep the same cards in view
      this.bndTwo[land ? 'land' : 'five'] = two;
      this.bndRefit = true;
      try { this.showSurvilection(); } finally { this.bndRefit = false; }
      return;
    }
    (this.bndTwo ||= {})[land ? 'land' : 'five'] = two;
    const sw = Math.max(24, Math.min(cap, Math.floor(two ? twoW : one)));
    book.style.setProperty('--sw', `${sw}px`);
    book.style.setProperty('--k', (sw / 315).toFixed(4));
    book.classList.toggle('small', sw < 56);
  },
  // turns a page: a leaf swings over the spine, its front the old page and its back the new one
  bndTurn(d) {
    const v = this.bndView(), list = this.bndList(), two = this.bndTwoPages(), per = perPage(v) * (two ? 2 : 1);
    const next = (v.pg[pgKey(v)] || 0) + d;
    if (next < 0 || next >= Math.ceil(list.length / per)) return;
    const book = this.el.select.querySelector('[data-bk]');
    const oldL = book?.querySelector('.bk-page.l')?.innerHTML, oldR = book?.querySelector('.bk-page.r')?.innerHTML;
    v.pg[pgKey(v)] = next;
    Audio.play('click');
    this.showSurvilection();
    const nb = this.el.select.querySelector('[data-bk]');
    if (!nb || oldR == null || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const L = nb.querySelector('.bk-page.l'), R = nb.querySelector('.bk-page.r');
    const leaf = document.createElement('div');
    leaf.className = `bk-leaf ${d > 0 ? 'fwd' : 'back'} ${two ? 'two' : 'one'}`;
    if (two) {
      // forward: the old right page turns over to the left, the new left page on its back
      const newL = L.innerHTML, newR = R.innerHTML;
      if (d > 0) { leaf.innerHTML = `<div class="bk-face front">${oldR}</div><div class="bk-face backf">${newL}</div>`; L.innerHTML = oldL; }
      else { leaf.innerHTML = `<div class="bk-face front">${newR}</div><div class="bk-face backf">${oldL}</div>`; R.innerHTML = oldR; }
      leaf.addEventListener('animationend', () => { L.innerHTML = newL; R.innerHTML = newR; leaf.remove(); }, { once: true });
    } else {
      const newR = R.innerHTML;
      leaf.innerHTML = `<div class="bk-face front">${d > 0 ? oldR : newR}</div><div class="bk-face backf"></div>`;
      if (d < 0) R.innerHTML = oldR;
      leaf.addEventListener('animationend', () => { R.innerHTML = newR; leaf.remove(); }, { once: true });
    }
    nb.appendChild(leaf);
  },
  // after each Survilection render: size the pockets, and let swipes on the book turn its pages
  bndHook() {
    this.bndFit();
    if (!this.bndResizeHooked) {
      this.bndResizeHooked = true;
      addEventListener('resize', () => {
        if (this.screen === 'survilection' && this.dexTab === 'cards') this.bndFit();
        if (this.modalKind === 'dexsheet') this.fitStrip();
      });
    }
    const book = this.el.select.querySelector('[data-bk]');
    if (!book || book.dataset.hooked) return;
    book.dataset.hooked = 1;
    let x0 = null, y0 = 0;
    book.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; });
    book.addEventListener('pointerup', (e) => {
      if (x0 == null) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) { this.bndSwiped = Date.now(); this.bndTurn(dx < 0 ? 1 : -1); }
    });
    const knew = Meta.tipSeen('binder'); // (before this visit's first tip)
    this.tip('binder');
    this.tip('cardbonus'); // (Dec 12)
    for (const t of ['wildbinder', 'newpics']) if (knew) { if (t !== 'newpics' || ALL_CARDS.some((c) => hasNewPicture(c.id))) this.tip(t); } else Meta.markTip(t); // (1.44, 1.74) only for those who knew the binder before
    if (landView(this.bndView())) this.tip('landpages'); // (1.74)
    if (this.bndView().sec === 'pack' && stampTotal()) this.tip('stamps');
  },

  // ------------------------------------------------------------ stamps (systems/cardpacks.js)
  // your stamps by rarity, each with its trade up to the next rarity
  // (1.89) holding a trade button trades on and on, faster and faster, until the stamps run out
  stampRows() {
    const row = (t) => {
      const T = TIERS[t], n = stamps(t), up = nextTier(t), cp = Math.floor(n / STAMP_COPY);
      return `<div class="stp-row"><i class="stp big" style="--t1:${T.color}"></i>
        <span class="stp-nm"><b>${n} ${T.name}</b><small>${cp ? `${cp} ${cp === 1 ? 'copy' : 'copies'} for your ${T.name} cards` : `${STAMP_COPY} make a copy`}</small></span>
        ${up ? `<button class="btn small secondary" data-mact="stamp-trade" data-t="${t}" ${n >= STAMP_TRADE ? '' : 'disabled'}>Trade ${STAMP_TRADE} for 1 ${TIERS[up].name}</button>`
    // (1.23) Legendary stamps: a Mythic gear piece, once every Legendary card is Rainbow
    : `<button class="btn small secondary stp-myth" data-mact="stamp-mythic" ${mythicTradeReady() ? '' : 'disabled'} title="${allLegendRainbow() ? '' : 'Every Legendary card of a series must be Rainbow first'}">Trade ${STAMP_TRADE} for Mythic gear${allLegendRainbow() ? '<small>a random piece, for any of your heroes</small>' : '<small>when every Legendary card of a series is Rainbow</small>'}</button>`}</div>`;
    };
    return TIER_IDS.map(row).join('');
  },
  openStamps() {
    this.openModal(`<div class="modal-box panel stp-box">
      <div class="ms-bar"><h2>Stamps</h2><button class="btn small secondary ms-x" data-mact="stamps-close" aria-label="Close">✕</button></div>
      <p class="small stp-how">A copy of a card that is already Rainbow becomes a stamp of its rarity. ${STAMP_COPY} stamps make a copy of any card of that rarity you have: tap the card, then Use stamps.</p>
      <p class="small stp-how">Hold a Trade button to trade many.</p>
      <div class="stp-list">${this.stampRows()}</div></div>`);
    this.modalKind = 'stamps';
    this.bindStampHold();
  },
  // (1.89) the Mythic piece 10 Legendary stamps bought: what it is and who it's for (a message would be hidden behind the window)
  showStampPrize(p) {
    const d = dressPrize(p), who = Meta.heroName(p.hero);
    this.openModal(`<div class="modal-box panel stp-box stp-got" style="--c:${d.c}">
      <span class="op-c">${d.isNew ? '<em>New</em>' : ''}${d.html}</span>
      <small class="stp-tier">Mythic</small><h2>${esc(d.n)}</h2>
      <p class="stp-who"><img class="px" src="${artURL('hero', p.hero) || iconURL('hero', p.hero, 2)}" alt=""><span>for ${esc(who)}</span></p>
      <p class="small stp-note">${d.note || 'Equip it at the Workshop.'}</p>
      <button class="btn" data-mact="stamps-open">Great!</button></div>`);
    this.modalKind = 'stamps';
  },
  bindStampHold() {
    if (this.stpHold) return;
    this.stpHold = true;
    let t = null, held = false;
    const stop = () => { clearTimeout(t); t = null; };
    this.el.modal.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-mact="stamp-trade"]');
      stop(); held = false;
      if (!b || b.disabled) return;
      const tier = b.dataset.t;
      let wait = 420;
      const go = () => {
        held = true;
        if (this.modalKind !== 'stamps' || !this.stampTrade(tier)) { stop(); return; }
        wait = Math.max(70, wait * 0.85); t = setTimeout(go, wait);
      };
      t = setTimeout(go, wait);
    });
    for (const ev of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(ev, stop, true);
    this.el.modal.addEventListener('contextmenu', (e) => { if (e.target.closest('.stp-list')) e.preventDefault(); });
    // (the tap that ends a hold doesn't trade once more)
    this.el.modal.addEventListener('click', (e) => { if (held && e.target.closest('.stp-list')) { e.stopPropagation(); e.preventDefault(); } held = false; }, true);
  },
  // one trade; only the rows are drawn again, so nothing moves under the finger
  stampTrade(t) {
    if (!tradeStamps(t)) return false;
    Audio.play('coin');
    const list = this.el.modal.querySelector('.stp-list');
    if (list) list.innerHTML = this.stampRows();
    return true;
  },
  // the big card's buttons; with stamps of its rarity, Use stamps opens a picker: how many copies, what they cost, the frame they reach
  cardActsHTML(e) {
    const many = this.cardPool.length > 1, i = this.cardPool.indexOf(e.key), from = this.cardFrom;
    const count = `<span class="small">${many ? `${i + 1} / ${this.cardPool.length}` : ''}</span>`;
    const close = `<button class="btn small secondary" data-mact="card-close">${from ? 'Back' : 'Close'} <span class="key">Esc</span></button>`;
    const max = e.sec === 'pack' ? stampCopiesMax(e.id) : 0;
    if (!max) return `${count}${close}`;
    const c = CARD_BY_ID[e.id], T = TIERS[c.tier], have = stamps(c.tier), pick = this.stampPick?.id === e.id ? this.stampPick : null;
    const glyph = `<i class="stp" style="--t1:${T.color}"></i>`;
    if (!pick) return `${count}<button class="btn small" data-mact="stamp-pick">${glyph}Use stamps <small>${have}</small></button>${close}`;
    const n = Math.min(pick.n, max), L = cardLevel(e.id), to = levelOf(copies(e.id) + n);
    return `<div class="stp-use">
      <span class="stp-line">${glyph}<button class="btn small secondary" data-mact="stamp-n" data-d="-1" ${n > 1 ? '' : 'disabled'} aria-label="One copy fewer">−</button>
        <b class="stp-n">${n} ${n === 1 ? 'copy' : 'copies'}</b>
        <button class="btn small secondary" data-mact="stamp-n" data-d="1" ${n < max ? '' : 'disabled'} aria-label="One copy more">+</button>
        <button class="btn small secondary" data-mact="stamp-n" data-d="max" ${n < max ? '' : 'disabled'}>Max</button></span>
      <span class="small stp-cost">${n * STAMP_COPY} of ${have} ${T.name} stamps${to > L ? ` · <b>${LEVEL_NAMES[to - 1]} frame</b>` : ''}</span>
      <span class="stp-line"><button class="btn small" data-mact="stamp-go">Use</button><button class="btn small secondary" data-mact="stamp-pick">Cancel</button></span></div>`;
  },
  renderCardActs() {
    const e = entries().find((x) => x.key === this.cardKey), box = this.el.modal.querySelector('.mc-view > .loot-actions');
    if (e && box) box.innerHTML = this.cardActsHTML(e);
  },
  stampAct(act, el) {
    const e = entries().find((x) => x.key === this.cardKey);
    if (act === 'stamp-pick') {
      if (this.stampPick || !e) this.stampPick = null;
      else { const max = stampCopiesMax(e.id); this.stampPick = { id: e.id, n: Math.max(1, Math.min(max, toNext(e.id) || 1)) }; }
      Audio.play('click');
      this.renderCardActs();
    } else if (act === 'stamp-n' && this.stampPick && e) {
      const max = stampCopiesMax(e.id), d = el.dataset.d;
      this.stampPick.n = d === 'max' ? max : Math.max(1, Math.min(max, this.stampPick.n + +d));
      this.renderCardActs();
    } else if (act === 'stamp-go' && this.stampPick && e) {
      const got = useStamps(e.id, this.stampPick.n);
      this.stampPick = null;
      if (!got) { this.renderCardActs(); return; }
      Audio.play(got.after > got.before ? 'levelup' : 'coin');
      const big = this.el.modal.querySelector('.mc-big');
      if (big) { big.innerHTML = this.packCardHTML(e.id); big.classList.remove('stp-glow'); void big.offsetWidth; big.classList.add('stp-glow'); }
      this.renderCardActs();
    } else if (act === 'stamp-mythic') {
      const got = tradeForMythic((p) => Chests.give(p, {}));
      if (got) { Audio.play('victory'); this.g.dressHeroes?.(); this.showStampPrize(got); }
    } else if (act === 'stamp-trade') {
      this.stampTrade(el.dataset.t);
    } else if (act === 'stamps-open') { Audio.play('click'); this.openStamps(); }
    else if (act === 'stamps-close') { this.closeModal(); if (this.screen === 'survilection') this.showSurvilection(); }
  },

  // ------------------------------------------------------------ one card, big
  // `src`: the pocket that was tapped; the big card grows out of it
  showCardKey(key, from, src) {
    if (this.bndSwiped && Date.now() - this.bndSwiped < 300) return; // the end of a swipe, not a tap
    const e = entries().find((x) => x.key === key);
    if (!e) return;
    if (!e.owned) {
      if (e.set === 'medal') this.toast(`${MEDALS[e.k].name} card: you get it when you ${MEDALS[e.k].desc.replace(/^had/, 'have')}.`);
      else { const S = SERIES[e.ser]; this.toast(`${numTag(e)}: a ${TIERS[e.tier].name} ${e.ser > 1 ? `${S.name} ` : ''}card. Find it in ${S.name} Packs at the Merchant${S.open() ? '' : `, once you win ${S.lock}`}.`); }
      return;
    }
    this.cardFrom = from || null;
    // ‹ › step through the cards you own in the binder's current order (from a dex page: that mon's)
    const pool = from ? entries().filter((x) => x.set === 'medal' && x.sp === from && x.owned) : this.bndList().filter((x) => x.owned);
    this.cardPool = pool.map((x) => x.key);
    this.cardKey = key;
    this.stampPick = null;
    const flip = e.isNew || e.np; // (1.74: a card with a new picture turns over too)
    if (e.set === 'medal') { (Box.data.cardsSeen ||= {})[`${e.sp}_${e.k}`] = 1; Box.save(); } else markSeen(e.id);
    const body = e.set === 'medal' ? this.medalCardHTML(e.sp, e.k) : this.packCardHTML(e.id);
    const many = this.cardPool.length > 1;
    const a = src?.isConnected ? screenRect(src, this.g.uiK) : null; // before the modal replaces a dex page's strip
    this.openModal(`${xBtn('data-mact="card-close"', { label: from ? 'Back' : 'Close', screen: true })}<div class="mc-view"><div class="mc-row-big">
      ${many ? '<button class="btn small secondary mc-step" data-mact="card-step" data-d="-1" aria-label="Previous card">‹</button>' : ''}
      <div class="mc-big ${flip ? 'mc-flipin' : ''}">${body}</div>
      ${many ? '<button class="btn small secondary mc-step" data-mact="card-step" data-d="1" aria-label="Next card">›</button>' : ''}</div>
      <div class="loot-actions">${this.cardActsHTML(e)}</div></div>`);
    this.modalKind = 'card';
    this.el.modal.classList.add('card-modal');
    if (flip) Audio.play('chest');
    this.cardZoom(a, flip);
  },
  // the big card grows from the pocket's spot to the middle of the screen (a new one turns over as it comes)
  cardZoom(a, flip) {
    const big = this.el.modal.querySelector('.mc-big');
    if (!a?.width || !big || !big.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const uk = this.g.uiK, b = screenRect(big, uk), z = uk > 1 ? uk * (this.g.textK || 1) : 1;
    if (!b.width) return;
    const from = `translate(${(a.left + a.width / 2 - (b.left + b.width / 2)) / z}px, ${(a.top + a.height / 2 - (b.top + b.height / 2)) / z}px) scale(${a.width / b.width})`;
    big.classList.remove('mc-flipin');
    big.animate(flip
      ? [{ transform: `${from} perspective(800px) rotateY(180deg)`, filter: 'brightness(2.2)' }, { filter: 'brightness(1.4)', offset: 0.6 }, { transform: 'none', filter: 'none' }]
      : [{ transform: from }, { transform: 'none' }], { duration: flip ? 650 : 300, easing: 'cubic-bezier(.2,.8,.3,1)' });
  },
  cardStep(d) {
    const pool = this.cardPool || [], i = pool.indexOf(this.cardKey);
    if (pool.length < 2) return;
    this.showCardKey(pool[(i + d + pool.length) % pool.length], this.cardFrom);
  },
  medalCardHTML(sp, k) {
    const M = MEDALS[k], L = CARD_LOOK[k], r = Box.data.dex[sp], S = SIZE[sp], name = SPECIES[sp].name, atk = SPECIES[sp].unique.name, i = cardIndex(k);
    const rows = {
      giant: [["Tallest you've had", fmtH(S.h * r.max), 1], ['Size', sizeLabel(r.max)], ['Among the', '5% tallest']],
      mini: [["Shortest you've had", fmtH(S.h * r.min), 1], ['Size', sizeLabel(r.min)], ['Among the', '5% shortest']],
      heavy: [["Heaviest you've had", fmtW(S.w * r.maxW), 1], ['Build', weightLabel(r.maxW)], ['Among the', '5% heaviest']],
      feather: [["Lightest you've had", fmtW(S.w * r.minW), 1], ['Build', weightLabel(r.minW)], ['Among the', '5% lightest']],
      star: [[`${atk} grade`, 'S', 1], ['S is', 'the top grade']],
      master: [['Highest level', `Lv ${r.maxLv}`, 1], ['Raised to', r.gold ? 'Lv 100: limit broken' : 'Lv 70', r.gold ? 1 : 0]],
    }[k];
    // (1.23) a survivalmon of its kind raised to Lv 100 turns its Master card gold
    const gold = k === 'master' && r.gold;
    return `<article class="mc-card mc-${k}${gold ? ' mc-gold' : ''}" style="--c1:${gold ? '#ffd84a' : L.c1};--c2:${gold ? '#7a5200' : L.c2}">
      <div class="mc-top"><div class="mc-nm"><small>${gold ? 'Achievement card · Lv 100' : 'Achievement card'}</small>${esc(M.name)} ${esc(name)}</div><div class="mc-badge">${L.badge}</div></div>
      <div class="mc-art">${medalArt(sp, k)}<span class="mc-tag">${esc(CARD_STYLE[sp][i])}</span></div>
      <div class="mc-stats">${rows.map(([a, b, rec]) => `<div class="mc-r ${rec ? '' : 'mc-x'}"><span>${esc(a)}</span><b class="${rec ? 'rec' : ''}">${esc(b)}</b></div>`).join('')}
        <div class="mc-r"><span>Won</span><b>${day(won(sp, k))}</b></div>
        <div class="mc-flav">${esc(gold ? `Raised past the limit to Lv 100. Nothing out there scares it now.` : cardFlavour(k, name, atk))}</div></div>
      <div class="mc-foot"><span>M${String(CARD_MONS.indexOf(sp) * 6 + i + 1).padStart(2, '0')} · ${esc(name)}</span><span>${L.rar}</span></div></article>`;
  },
  packCardHTML(id) {
    const c = CARD_BY_ID[id], T = TIERS[c.tier], n = copies(id), L = cardLevel(id), need = toNext(id);
    const who = c.sub || (c.face?.startsWith('npc:') && c.cat === 'people' ? NPCS[c.face.slice(4)]?.role || 'Hearthvale' : c.face?.startsWith('hero:') && c.cat === 'people' ? 'Ranger trainee' : CAT_ONE[c.cat]);
    const pips = LEVEL_NAMES.map((nm, i) => `<i class="${i < L ? 'on' : ''}" title="${nm}"></i>`).join('');
    return `<article class="mc-card pk-card lv${L} ${c.tier === 'L' ? 'mc-star' : ''}" style="--c1:${T.color};--c2:${T.dark}">
      <div class="mc-top"><div class="mc-nm"><small>${esc(who)}</small>${esc(c.name)}</div><div class="mc-badge pk-gem" style="--t1:${T.color}">${c.tier}</div></div>
      <div class="mc-art">${packArt(id)}<span class="mc-tag">${esc(c.style)}</span></div>
      <div class="mc-stats"><div class="mc-r"><span>${LEVEL_NAMES[L - 1]} frame</span><b class="pk-pips">${pips}</b></div>
        <div class="mc-r"><span>Copies</span><b>${n}${need != null ? ` · ${need} more for ${LEVEL_NAMES[L]}` : ' · top level'}</b></div>
        <div class="mc-flav">${esc(c.flav)}</div></div>
      <div class="mc-foot"><span>#${String(c.num).padStart(3, '0')}/${SERIES[c.ser].first + 99} · ${SERIES[c.ser].name}</span><span>${T.name}</span></div></article>`;
  },
  closeCard() {
    this.el.modal.classList.remove('card-modal');
    this.closeModal();
    const from = this.cardFrom;
    this.cardFrom = null;
    if (from) this.showDexSheet(from);
    else if (this.screen === 'survilection') this.showSurvilection(); // the NEW tags go
  },

  // ------------------------------------------------------------ packs
  // (1.42) opens packs from the Bag (bought at the Merchant): a stack of up to PACK_MAX, torn open together like before
  openFromBag(kind, n = 1) {
    n = Math.max(1, Math.min(PACK_MAX, packsHeld(kind), n | 0));
    const packs = [];
    for (let i = 0; i < n; i++) { const got = openHeld(kind); if (!got) break; packs.push(got); }
    if (!packs.length) { this.toast('No packs of that kind left.'); return; }
    this.packGift = false;
    this.packN = packs.length;
    this.showPacks(kind, packs);
  },
  // the pack(s) on the table, waiting for a tap: packs = the cards of each pack, already opened (from the Bag, or
  // a prize from the Rewards window, rewards_ui.js, which sets packGift: no buttons to open more, and Done goes back)
  showPacks(kind, packs) {
    Audio.play('chest');
    this.packKind = kind;
    this.packMulti = packs.length > 1 ? packs : null;
    this.packGot = this.packMulti ? [] : packs[0];
    const P = PACKS[kind], many = packs.length;
    const pic = many > 1 ? `<i class="pk-ghost">${packPic(kind)}</i><i class="pk-ghost g2">${packPic(kind)}</i>${packPic(kind)}<b class="pk-count">×${many}</b>` : packPic(kind);
    this.openModal(`${xBtn('data-mact="pack-done"', { screen: true })}<div class="pk-open"><div class="pk-pack big ${kind}${many > 1 ? ' stack' : ''}" data-mact="pack-tear" role="button" aria-label="Open the ${many > 1 ? `${many} packs` : esc(P.name)}">${pic}</div>
      <div class="small pk-hint">${many > 1 ? `${many} ${esc(P.name)}s · tap to open them all` : `${esc(P.name)} · tap it to open`}</div></div>`);
    this.modalKind = 'pack';
    this.el.modal.classList.add('card-modal');
    if (!this.packFitHooked) { this.packFitHooked = true; addEventListener('resize', () => this.packFit()); }
  },
  // the pack bursts, then its 5 cards are dealt face down; each one turns into the real card
  // (the same card as in the binder, shrunk to fit) with a glow in its tier's colour
  packTear() {
    const box = this.el.modal.querySelector('.pk-open');
    if (!box || !this.packGot || box.querySelector('.pk-row, .pkm-grid') || box.classList.contains('tearing')) return;
    Audio.play('levelup');
    box.classList.add('tearing');
    setTimeout(() => this.packDeal(box), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 380);
  },
  packDeal(box) {
    if (!this.packGot || !box.isConnected) return;
    box.classList.remove('tearing');
    if (this.packMulti) { this.packDealMulti(box); return; }
    box.innerHTML = `<div class="pk-row">${this.packGot.map((g, i) => this.packSlotHTML(g, i)).join('')}</div>
      <div class="loot-actions"><button class="btn small secondary" data-mact="pack-all">Turn all</button>
        ${this.packGift || !packsHeld(this.packKind) ? '' : '<button class="btn small secondary" data-mact="pack-again" data-n="1">Open another</button>'}<button class="btn small" data-mact="pack-done">Done</button></div>`;
    this.packFit();
  },
  // (1.28) Many packs at once (the owner's sketch, Dec 9): every card you got as one small square, each card once
  // with ×N for its copies, rarest first, glowing in its tier's colour; NEW and frame-up marks on them; tap one to
  // read it. Under the grid what the packs did all together and the stamps they made, and buttons to open more.
  packDealMulti(box) {
    const packs = this.packMulti, all = packs.flat(), merged = packMerge(all), P = PACKS[this.packKind];
    const tier = (m) => TIER_IDS.indexOf(CARD_BY_ID[m.id].tier);
    const order = [...merged].sort((a, b) => tier(b) - tier(a) || (b.isNew - a.isNew) || (b.lvAfter - b.lvBefore) - (a.lvAfter - a.lvBefore) || b.n - a.n || CARD_BY_ID[a.id].num - CARD_BY_ID[b.id].num);
    this.packTiles = order;
    const tiles = order.map((m, i) => {
      const c = CARD_BY_ID[m.id], up = !m.isNew && m.lvAfter > m.lvBefore;
      return `<button class="pkm-tile t${c.tier}" style="--t1:${TIERS[c.tier].color};--i:${Math.min(i, 60)}" data-mact="pack-tile" data-i="${i}" aria-label="${esc(`${c.name}, ${TIERS[c.tier].name}${m.n > 1 ? `, ${m.n} copies` : ''}${m.isNew ? ', new' : ''}`)}">${packArt(m.id)}${m.isNew ? '<i class="pkm-new">NEW</i>' : up ? `<i class="pkm-up" title="${LEVEL_NAMES[m.lvAfter - 1]} frame">▲</i>` : ''}${m.n > 1 ? `<b class="pkm-n">×${m.n}</b>` : ''}</button>`;
    }).join('');
    const count = (f) => merged.filter(f).length;
    const fresh = count((m) => m.isNew), ups = count((m) => !m.isNew && m.lvAfter > m.lvBefore);
    const stampsBy = TIER_IDS.map((t) => [t, all.filter((g) => g.stamp === t).length]).filter(([, n]) => n);
    const stampLine = stampsBy.length ? `<span class="pkm-stamps">Stamps: ${stampsBy.map(([t, n]) => `<span><i class="stp" style="--t1:${TIERS[t].color}"></i><b>+${n}</b> ${TIERS[t].name}</span>`).join('')}</span>` : '';
    const more = Math.min(this.packN || packs.length, packsHeld(this.packKind), PACK_MAX); // (1.42) open that many again from the bag
    box.innerHTML = `<div class="pkm-head"><b>${packs.length} ${esc(P.name)}s · ${all.length} cards</b>${fresh ? ` · <b class="pk-new">${fresh} new</b>` : ''}${ups ? ` · <b class="pk-up">${ups} frame${ups > 1 ? 's' : ''} up</b>` : ''}</div>
      <div class="pkm-grid">${tiles}</div>
      <div class="pkm-info small" hidden></div>${stampLine ? `<div class="pkm-st small">${stampLine}</div>` : ''}
      <div class="pkm-foot">${this.packGift || !more ? '' : `<button class="btn small secondary" data-mact="pack-again" data-n="${more}">Open ${more} more</button>`}<button class="btn small" data-mact="pack-done">Done</button></div>`;
    box.classList.add('multi');
  },
  // tap a square: its name, rarity and what the packs did to it, in the line under the grid
  packTileInfo(i) {
    const m = this.packTiles?.[i], line = this.el.modal.querySelector('.pkm-info');
    if (!m || !line) return;
    const c = CARD_BY_ID[m.id], T = TIERS[c.tier];
    this.el.modal.querySelectorAll('.pkm-tile.sel').forEach((t) => t.classList.remove('sel'));
    this.el.modal.querySelector(`.pkm-tile[data-i="${i}"]`)?.classList.add('sel');
    line.hidden = false;
    line.innerHTML = `<b style="color:${T.color}">${esc(c.name)}</b> · ${T.name} · ${m.n > 1 ? `${m.n} copies · ` : ''}${packNote(m)} · now ${LEVEL_NAMES[m.lvAfter - 1] || 'Bronze'} frame`;
    Audio.play('click');
  },
  // one card's pocket in the reveal: face down, turns to the real card with a note under it
  packSlotHTML(g, i) {
    const c = CARD_BY_ID[g.id], T = TIERS[c.tier];
    return `<div class="pk-slot t${c.tier}" style="--t1:${T.color};--i:${i}" data-mact="pack-flip" data-i="${i}" aria-label="${esc(`${T.name} card`)}">
        <i class="pk-rays"></i><div class="pk-in"><div class="pk-back"><i></i></div><div class="pk-front"><div class="pk-scale">${this.packCardHTML(g.id)}</div></div></div>
        <div class="pk-note small">${packNote(g)}</div></div>`;
  },
  // the real card is drawn at its full size (315 x 440) and scaled down to the pocket
  packFit() {
    const row = this.el.modal.querySelector('.pk-row'), pocket = row?.querySelector('.pk-in');
    if (pocket?.clientWidth) row.style.setProperty('--k', (pocket.clientWidth / 315).toFixed(4)); // (not while hidden behind the many-packs list)
  },
  packFlip(i) {
    const s = this.el.modal.querySelector(`.pk-slot[data-i="${i}"]`);
    if (!s) return;
    if (s.classList.contains('up')) return;
    s.classList.add('up');
    const t = CARD_BY_ID[this.packGot[i].id].tier;
    Audio.play(t === 'L' || t === 'E' ? 'levelup' : 'click');
  },
  packAct(act, el) {
    switch (act) {
      case 'pack-tile': this.packTileInfo(+el.dataset.i); return true;
      case 'pack-tear': this.packTear(); return true;
      case 'pack-flip': this.packFlip(+el.dataset.i); return true;
      case 'pack-all': this.packGot?.forEach((_, i) => setTimeout(() => { const s = this.el.modal.querySelector(`.pk-slot[data-i="${i}"]`); if (s && !s.classList.contains('up')) this.packFlip(i); }, i * 180)); return true;
      case 'pack-again': { // (1.42) more from the bag
        const kind = this.packKind, n = +el.dataset.n || 1;
        this.el.modal.classList.remove('card-modal'); this.closeModal(); this.openFromBag(kind, n); return true;
      }
      case 'pack-done': {
        this.el.modal.classList.remove('card-modal'); this.closeModal(); this.packGot = null; this.packMulti = null;
        if (this.packGift) { this.packGift = false; this.openRewards(); return true; } // (1.30) prize packs: back to the Rewards window
        if (this.screen === 'bag') this.showBag(); else if (this.screen === 'merchant') this.showMerchant();
        return true;
      }
      case 'bnd-card': this.showCardKey(el.dataset.key, this.modalKind === 'dexsheet' ? this.dexSel : null, el); return true;
      case 'card-step': this.cardStep(+el.dataset.d); return true;
      case 'card-close': this.closeCard(); return true;
      case 'bnd-set': { const v = this.bndView(); v[el.dataset.f] = el.dataset.v; v.pg[pgKey(v)] = 0; this.showSurvilection(); return true; }
      case 'bnd-sec': { // a section of the binder: its own page stays where you left it; filters it can't use go
        const v = this.bndView(), s = el.dataset.s, ser = +el.dataset.ser || v.ser;
        if ((v.sec === s && v.ser === ser) || !SECS[s]) return true;
        if (s === 'pack' && ser !== v.ser) v.cat = 'all'; // (1.44) each series has its own kinds
        v.sec = s; v.ser = ser;
        if (s === 'medal' && !MEDAL_TIERS.includes(v.tier)) v.tier = 'all';
        if (s === 'medal' && v.sort === 'level') v.sort = 'num';
        Audio.play('click');
        this.showSurvilection(); return true;
      }
      case 'bnd-seen': { // (1.89) every NEW mark at once; there is nothing new left to show, so the binder shows all cards again
        const v = this.bndView();
        seeAll(); v.show = 'all'; v.pg[pgKey(v)] = 0; Audio.play('click'); this.showSurvilection();
        return true;
      }
      case 'bnd-more': { const v = this.bndView(); v.open = !v.open; this.showSurvilection(); return true; }
      case 'bnd-reset': { const v = this.bndView(); Object.assign(v, { show: 'all', cat: 'all', mon: 'all', tier: 'all', sort: 'num' }); v.pg[pgKey(v)] = 0; this.showSurvilection(); return true; }
      case 'bnd-page': this.bndTurn(+el.dataset.d); return true;
      case 'bnd-shop': { // the pack of the series that's open (1.44)
        const m = (this.m6 = { pick: {}, n: 1, ...(this.m6 || {}), sec: 'packs' }), v = this.bndView();
        if (v.sec === 'pack') m.pick = { ...m.pick, packs: `p:${SERIES[v.ser].pack}` };
        this.showMerchant(); return true;
      }
      case 'land-gift': { // (1.74) a land page's chests that are ready, together: opened now, or left for the Treasure Vault
        let n = 0;
        while (Chests.cardGift(el.dataset.land)) n++;
        if (!n) return true;
        Audio.play('coin');
        this.chestRoom({ from: 'cards', done: () => this.showSurvilection() });
        return true;
      }
      case 'bnd-open': this.dexTab = 'cards'; this.bndView().sec = 'pack'; this.showSurvilection(); return true;
      case 'stamps-open': case 'stamps-close': case 'stamp-trade': case 'stamp-mythic': case 'stamp-pick': case 'stamp-n': case 'stamp-go': this.stampAct(act, el); return true;
    }
    return false;
  },
  hasCards,
};
