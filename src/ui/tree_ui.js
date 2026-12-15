// (1.34) The 🌳 Skill tree in town, mixed into UI. (1.51, the owner's ask and pick) It lives in the Training Hall now,
// in the new look (page5): the hall's rail holds Upgrades, then one button per hero's tree with the points it has
// left; the tree fills the page's left side and the picked skill sits in the panel on the right. No longer a popup
// from the 📋 Menu. (Dec 12) Every hero has a tree: your Ranger Rank and its EXP, the points (Ranks + bonus points),
// the track with the 25 / 70 / 100 gates, and the tree drawn as a tree: the basics, the three paths, the path's
// second evolves (and their element row) and the ultimate. In each part the rows open at points spent in that part
// (the lock on the left), and a skill joined to one above it by a line needs that one first. Tap a skill to read it
// (the panel), tap it again or + Spend 1 to spend a point, − Take back to take one back (free in town). The points' rules: systems/ranger.js; the trees:
// content/skilltree.js; what they do in a run: systems/treefx.js; the pictures: content/skill_art.js (PixelLab).
import { iconURL } from '../gfx/assets.js';
import { artURL } from '../gfx/art.js';
import { Meta } from '../systems/meta.js';
import { HEROES } from '../content/heroes.js';
import { Ranger, rankNeed, MAX_RANK, BONUS_RULES, need, rival, canAdd, canRemove, addPoint, removePoint, resetTree, takenPath, takenEvo, takenEl, trunkPts, pathPts, evoPts1, settleTree } from '../systems/ranger.js';
import { treeOf, GATE, MAXPTS, ROWS, EL_ROW, nodeText } from '../content/skilltree.js';
import { SKILL_ART, SKILL_COLS } from '../content/skill_art.js';
import { treeCards } from '../systems/treefx.js';
import { Audio } from '../core/audio.js';
import { Spirit, SP_STYLES, SP_TREE, SP_GATES, SP_FEATS, SP_INFO, SP_PER_TIER, SP_ART, SP_COLS, spNodes, spKeys } from '../systems/spirit.js';
import { ATK_TYPES } from '../content/species.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sumMax = (list) => list.reduce((s, n) => s + n.max, 0);
const ROW_H = 54; // px between rows on a board (Dec 12: 74 -> 54, the owner: cleaner and a bit smaller)
const WEAPON_WORD = { bow: 'Bow', boomerang: 'Boomerang', pitchfork: 'Spear', emberwand: 'Wand', sling: 'Sling' };
// a skill's picture: its cell in the skill atlas, else the old icon, else its first letter
export function skillIcon(n, cls = '') {
  const cell = SKILL_ART[n.icon];
  if (cell != null) return `<i class="sk ${cls}" style="--x:${cell % SKILL_COLS};--y:${Math.floor(cell / SKILL_COLS)}" aria-hidden="true"></i>`;
  if (n.i) return `<img class="px ${cls}" src="${iconURL('icon', n.i, 2)}" alt="">`;
  return `<i class="sk sk-txt ${cls}" aria-hidden="true">${esc((n.n || '?')[0])}</i>`;
}
// the heroes with a tree that this save has (You always)
const myHeroes = () => HEROES.filter((h) => Ranger.hasTree(h.id) && (h.id === 'rowan' || Meta.isHeroUnlocked(h.id)));
const heroPic = (id) => artURL('hero', id) || iconURL('hero', id, 2);
const UP = '<svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true"><path d="M8 2 14 9H10v5H6V9H2z"/></svg>';

export const TreeUI = {
  // (1.51) opens the Training Hall on a hero's Skill tree
  openTree(heroId) { this.showTraining('tree', heroId); },
  // a tree's first look: whose (the hero asked for, else the one you play, else one with points to spend), nothing picked
  treeStart(heroId) {
    const mine = myHeroes().map((h) => h.id), waits = myHeroes().find((h) => Ranger.left(h.id) > 0)?.id;
    this.trHero = mine.includes(heroId) ? heroId : mine.includes(Meta.hero) && (Ranger.left(Meta.hero) > 0 || !waits) ? Meta.hero : waits || 'rowan';
    this.trSel = null; this.trMsg = '';
    this.trPick();
  },
  treeShown() { if (myHeroes().length > 1) this.tip('treetabs'); else this.tip('treerows'); }, // (Dec 12) once each
  trBox() { return this.el.select.querySelector('.pg-training .tr-box'); },
  trScroller() { return this.el.select.querySelector('.pg-training .u5-g'); },
  // (1.51) the Training Hall's rail: Upgrades, then each hero's tree with the points it has left (a dot on its corner)
  trainRail() {
    const up = this.trainTab !== 'tree';
    const b = (on, data, pic, name, dot = '') => `<button class="${on ? 'on' : ''}" data-mact="train-tab" ${data} aria-pressed="${on}">${pic}<span>${esc(name)}</span>${dot}</button>`;
    return `<nav class="u5-rail th5-rail" aria-label="Training Hall">${b(up, 'data-t="up"', `<img class="px" src="${iconURL('icon', 'up_damage', 3)}" alt="">`, 'Upgrades')}${myHeroes().map((h) => {
      const l = Math.max(0, Ranger.left(h.id));
      return b(!up && h.id === this.trHero, `data-t="tree" data-h="${h.id}"`, `<img class="px hp" src="${heroPic(h.id)}" alt="">`, h.name, l ? `<i class="u5-dot">${l}</i>` : '');
    }).join('')}</nav>`;
  },
  // (1.51) a hero's tree as the hall's page: the tree on the left, the picked skill (or the weapon in a run) on the right
  treePage() {
    Meta.data.treePtsSeen = this.treePtsAll(); Meta.save(); // the town arrow has done its job
    const id = this.trHero, T = treeOf(id), h = HEROES.find((x) => x.id === id), weapon = WEAPON_WORD[T.weapon] || T.W.name;
    const y = this.screen === 'training' ? this.trScroller()?.scrollTop || 0 : 0; // page5 can't keep it: the tree is drawn after
    this.page5('training', {
      title: id === 'rowan' ? 'Your tree' : `${esc(h?.name || 'Hero')}'s tree`,
      mid: `<span class="u5-mu">${esc(weapon)} · Ranger Rank ${Ranger.rank(id)}</span>`,
      rail: this.trainRail(),
      grid: '<div class="u5-g th5-tree"><div class="tr-box tr-pg"><div class="tr-in"></div></div></div>',
      panel: this.treePanel(),
    });
    this.el.select.querySelector('.pg-training .u5-pn')?.classList.add('u5-mp', 'th5-pn');
    this.renderTree();
    const g = this.trScroller(); if (g && y) g.scrollTop = y;
  },
  // the panel: whose tree (Rank, EXP, points left), then the picked skill with − Take back and + Spend 1
  treePanel() {
    const id = this.trHero, T = treeOf(id), B = Ranger.tree(id), rank = Ranger.rank(id), xp = Ranger.xp(id), nd = rankNeed(rank), left = Math.max(0, Ranger.left(id));
    const h = HEROES.find((x) => x.id === id), weapon = WEAPON_WORD[T.weapon] || T.W.name, top = rank >= MAX_RANK;
    const who = `<div class="th5-who"><img class="px th5-hp" src="${heroPic(id)}" alt=""><div><b>${esc(h?.name || 'You')} · ${esc(weapon)}</b><span>Rank ${rank} / ${MAX_RANK}<em class="th5-ex">${top ? ' · the top Rank' : ` · ${xp} / ${nd} EXP`}</em></span><i class="th5-xp"><i style="width:${top ? 100 : Math.min(100, (xp / nd) * 100)}%"></i></i></div>
      <div class="th5-pts"><small>Points left</small><b class="${left ? 'go' : ''}">${left}</b></div></div><div class="th5-line"></div>`;
    const msg = this.trMsg ? `<p class="th5-msg">${esc(this.trMsg)}</p>` : '';
    const sid = this.trSel, n = sid && T.NODES[sid];
    if (!n) return `${who}${msg}<p class="u5-mt">Tap a skill to read it here. Tap it again to spend a point.</p><div class="th5-st">Your ${esc(weapon.toLowerCase())} in a run</div><ul class="th5-ul">${this.treeSummary(T, B, weapon)}</ul>`;
    const f = T.INFO[sid], k = B[sid] || 0, q = need(B, sid, T), isKey = ['path', 'evo'].includes(f.kind);
    const where = f.kind === 'trunk' ? T.trunk.name : f.kind === 'elem' ? `${f.e.n}'s element` : f.e ? f.e.n : f.p.n;
    const kv = (l, v, c = '') => `<div class="u5-kv"><span>${l}</span><b class="${c}">${esc(v)}</b></div>`;
    const body = n.k == null ? `<p class="u5-mt">${esc(n.d)}</p>` : `${k ? kv('Now', nodeText(n, k)) : ''}${k < n.max ? kv('Next', nodeText(n, k + 1), 'th5-up') : ''}`;
    const lock = q && !k ? `<p class="th5-req">🔒 ${q[1] > 1 ? `Needs ${q[1]} ${esc(q[2])} (you have ${q[0]})` : esc(q[2])}</p>` : '';
    return `${who}<div class="u5-mh"><span class="u5-big" style="--c:${f.c}">${skillIcon(n, 'th5-sk')}</span><div><div class="u5-mn">${esc(n.n)}</div><span class="u5-mu">${esc(where)} · ${k} of ${n.max}</span></div></div>
      ${body}${lock}${msg}<span class="u5-sp"></span>
      <div class="th5-pm"><button class="u5-b gh" data-act="tr-minus" ${k && (isKey || canRemove(id, sid)) ? '' : 'disabled'}>− Take back</button><button class="u5-b y" data-act="tr-plus" ${canAdd(id, sid) ? '' : 'disabled'}>${!k && isKey && rival(B, sid, T) ? 'Swap to this' : '+ Spend 1'}</button></div>`;
  },
  // a hero's tab: settle its points to the tree's rules and look at its taken path and evolve
  trPick() {
    const id = this.trHero, T = treeOf(id), B = Ranger.tree(id);
    const back = settleTree(id);
    if (back) this.trMsg = `The tree changed: ${back} point${back === 1 ? '' : 's'} came back to spend again.`;
    const p = takenPath(B, T);
    this.trView = (p || T.paths[0]).id; this.trView2 = null;
    Meta.data.treeSeen = Ranger.spent(id) + ':' + Ranger.points(id); Meta.save();
  },
  // how many points wait to be spent, every hero together (the Skill tree tab's number, and the town arrow)
  treeLeft() { return myHeroes().reduce((s, h) => s + Math.max(0, Ranger.left(h.id)), 0); },
  // every point earned so far, every hero together: (1.51) the town arrow points to the Training Hall when this
  // grew since you last opened it (Meta.data.treePtsSeen) and some wait to be spent
  treePtsAll() { return myHeroes().reduce((s, h) => s + Ranger.points(h.id), 0); },
  treeArrow() { return this.treeLeft() > 0 && this.treePtsAll() > (Meta.data.treePtsSeen ?? -1); },
  renderTree() {
    const box = this.trBox()?.querySelector('.tr-in');
    if (!box) return;
    const id = this.trHero, T = treeOf(id), B = Ranger.tree(id), P = Ranger.points(id), t = Ranger.spent(id);
    const hero = HEROES.find((h) => h.id === id), weapon = WEAPON_WORD[T.weapon] || T.W.name;
    const r = (x) => B[x] || 0;
    const tp = takenPath(B, T), vp = T.paths.find((p) => p.id === this.trView) || T.paths[0];
    const te = takenEvo(B, vp), ve = vp.evo.find((e) => e.id === this.trView2) || te || vp.evo[0];
    const state = (n) => { const k = r(n.id); return need(B, n.id, T) ? 'lock' : k >= n.max ? 'full' : k ? 'some' : 'open'; };
    const sel = (n) => (this.trSel === n.id ? ' sel' : '');

    // one part of the tree as a board: rows of skills, lines from each skill to the ones it needs, the row locks
    // on the left (points in this part). root: the path / evolve / ultimate this part hangs from (drawn on top).
    const board = (c, nodes, rows, gates, have, root) => {
      const top = rows[0], last = rows[rows.length - 1], off = root ? 1 : 0;
      const nr = last - top + 1 + off, H = nr * ROW_H;
      const y = (row) => (row - top + off) * ROW_H + ROW_H / 2, x = (col) => (col + 0.5) * 100;
      const pos = new Map(nodes.map((n) => [n.id, n]));
      if (root) pos.set(root.id, { r: top - 1, c: 2 });
      let lines = '';
      for (const n of nodes) {
        const ps = n.req?.length ? n.req.filter((q) => pos.has(q)) : root && n.r === top ? [root.id] : [];
        for (const q of ps) {
          const a = pos.get(q), on = r(q) && r(n.id), open = r(q) && !need(B, n.id, T);
          lines += `<line x1="${x(a.c)}" y1="${y(a.r)}" x2="${x(n.c)}" y2="${y(n.r)}" class="${on ? 'on' : open ? 'open' : ''}"/>`;
        }
      }
      const tile = (n, isRoot) => {
        const st = isRoot ? (r(n.id) ? 'full' : need(B, n.id, T) ? 'lock' : 'open') : state(n);
        const cls = `tr-node ${st}${n.big ? ' big' : ''}${isRoot ? ' root' : ''}${n.color ? ' el' : ''}${sel(n)}`;
        const col = isRoot ? 2 : n.c, row = isRoot ? top - 1 : n.r;
        const style = `left:${((col + 0.5) / 5) * 100}%;top:${y(row)}px${n.color ? `;--e:${n.color}` : ''}`;
        const rk = isRoot || n.max === 1 ? '' : `<span class="r">${r(n.id)}/${n.max}</span>`;
        return `<button class="${cls}" style="${style}" data-act="tr-node" data-id="${n.id}" aria-label="${esc(n.n)}, ${r(n.id)} of ${n.max}">${skillIcon(n)}${rk}</button>`;
      };
      const locks = rows.map((row, i) => {
        const g = gates[i] || 0;
        if (!g) return '';
        return `<span class="tr-gate${have >= g ? ' ok' : ''}" style="top:${y(row)}px" title="${g} points in this part">${have >= g ? '✓' : '🔒'}<b>${g}</b></span>`;
      }).join('');
      return `<div class="tr-board" style="--c:${c};height:${H}px"><div class="tr-rail">${locks}</div><div class="tr-field">
        <svg class="tr-lines" viewBox="0 0 500 ${H}" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>
        ${root ? tile(root, true) : ''}${nodes.map((n) => tile(n)).join('')}</div></div>`;
    };
    const keyCard = (k, c, viewing) => {
      const q = need(B, k.id, T), taken = r(k.id);
      const st = taken ? 'Taken' : q ? (q[1] > 1 ? `Needs ${q[1]} ${q[2]} (${q[0]})` : q[2]) : rival(B, k.id, T) ? 'Swap for this one' : 'Take for 1 point';
      return `<button class="tr-key${taken ? ' taken' : ''}${viewing ? ' view' : ''}${q && !taken ? ' lock' : ''}${sel(k)}" style="--c:${c}" data-act="tr-node" data-id="${k.id}">${skillIcon(k)}<b>${esc(k.n)}</b><small>${esc(st)}</small></button>`;
    };
    // the trunk between two parts: a line with the points it needs
    const link = (ok, words) => `<div class="tr-link${ok ? ' ok' : ''}"><span>${ok ? '✓' : '🔒'} ${words}</span></div>`;
    const pc = (v) => (v / MAXPTS) * 100 + '%';
    const mk = (v, l, end) => `<div class="tr-mk${t >= v ? ' ok' : ''}${end ? ' end' : ''}" style="left:${pc(v)}"><span>${l}</span></div>`;
    const track = `<div class="tr-track" aria-label="${t} of ${MAXPTS} points spent"><div class="tr-cap" style="width:${pc(MAXPTS - P)}"></div><div class="tr-fill" style="width:${pc(Math.min(t, MAXPTS))}"></div>${mk(GATE.path, '25 path')}${mk(GATE.evo, '70 evolve')}${mk(GATE.ult, '100 ultimate')}${mk(MAXPTS, '125', true)}</div>`;
    const sec = (c, title, note, inner) => `<section class="tr-sec" style="--c:${c}"><div class="tr-sh"><b>${title}</b><span class="small">${note}</span></div>${inner}</section>`;
    const tPts = trunkPts(B, T), pPts = pathPts(B, vp), ePts = evoPts1(B, ve);
    const who = hero?.id === 'rowan' ? 'you' : hero?.name || 'this hero';
    box.innerHTML = `${track}
      <details class="tr-help"><summary>How it works</summary><p>Each Ranger Rank gives 1 point; bonus points come from feats (${Ranger.bonus()} of 25 so far). Every hero level ${esc(who)} reach${who === 'you' ? '' : 'es'} in a run is 1 Ranger EXP. A row opens with the points spent in its part (🔒 on the left), and a skill joined by a line needs the one above it. Taking points back is free here in town.</p></details>
      ${sec(T.trunk.c, `1 · ${esc(T.trunk.name)}`, `Open from the start. <b>${tPts}</b> of ${sumMax(T.trunk.nodes)} here.`, board(T.trunk.c, T.trunk.nodes, [0, 1, 2, 3], ROWS.trunk, tPts))}
      ${link(tPts >= GATE.path, `${GATE.path} points in ${esc(T.trunk.name)} open the paths`)}
      ${sec(vp.c, '2 · Path', `Pick one: it becomes your ${esc(weapon.toLowerCase())} in every run.`, `<div class="tr-keys">${T.paths.map((p) => keyCard(p, p.c, p === vp)).join('')}</div>
        <p class="small tr-sub">${esc(vp.n)}: <b>${pPts}</b> of ${sumMax(vp.nodes) + 1} here${tp && tp !== vp ? ` · you're on ${esc(tp.n)}: this is a look ahead` : ''}</p>
        ${board(vp.c, vp.nodes, [1, 2, 3, 4], ROWS.path.slice(1), pPts, vp)}`)}
      ${link(tPts + pPts >= GATE.evo, `${GATE.evo} points in ${esc(T.trunk.name)} and ${esc(vp.n)} open the second evolves`)}
      ${sec(vp.c, '3 · Second evolve', `Pick one of three for ${esc(vp.n)}. ${ROWS.evo[EL_ROW]} points in it open its element.`, `<div class="tr-keys">${vp.evo.map((e) => keyCard(e, vp.c, e === ve)).join('')}</div>
        <p class="small tr-sub">${esc(ve.n)}: <b>${ePts}</b> here${takenEl(B, ve) ? ` · element: <b>${esc(takenEl(B, ve).n)}</b>` : ''}</p>
        ${board(vp.c, [...ve.nodes, ...ve.els], [1, 2, 3, EL_ROW], ROWS.evo.slice(1), ePts, ve)}`)}
      ${link(t >= GATE.ult, `${GATE.ult} points in the tree open the ultimate`)}
      ${sec(vp.c, '4 · Ultimate', 'A big move you set off with ★ when its meter is full.', board(vp.c, vp.ult.nodes, [1], [0], 0, vp.ult))}
      <div class="tr-cols">
        <div class="tr-card"><b>Your ${esc(weapon.toLowerCase())} in a run</b><ul>${this.treeSummary(T, B, weapon)}</ul></div>
        <div class="tr-card"><b>Bonus points</b><ul>${BONUS_RULES.map((b) => `<li>${esc(b.name)}: <b>${Math.min(b.max, b.have())}</b> / ${b.max}</li>`).join('')}</ul></div>
      </div>
      <div class="tr-foot"><button class="btn small secondary" data-act="tr-reset" ${t ? '' : 'disabled'}>Take all points back</button></div>`;
  },
  treeSummary(T, B, weapon) {
    const p = takenPath(B, T), e = takenEvo(B, p), el = takenEl(B, e), out = [];
    const w = weapon.toLowerCase();
    if (!p) out.push(`Your ${esc(w)} starts plain. Take a path at 25 points.`);
    else {
      out.push(`<b>${esc(p.n)}:</b> ${esc(p.d)}`);
      if (e) out.push(`<b>${esc(e.n)}:</b> ${esc(e.d)}`);
      if (el) out.push(`<b>${esc(el.n)}:</b> ${esc(el.d)}`);
      if (B[p.ult.id]) out.push(`<b>Ultimate, ${esc(p.ult.n)}:</b> ${esc(String(p.ult.d).replace('Ultimate. ', ''))}`);
    }
    const B2 = { ...B };
    Object.defineProperty(B2, 'hero', { value: T.hero, enumerable: false });
    const cards = treeCards(B2).map((c) => c.name);
    if (cards.length) out.push(`Run cards it adds: ${cards.map(esc).join(', ')}.`);
    out.push('No weapon cards in a run: your level-ups are hero, chest and team cards.');
    return out.map((s) => `<li>${s}</li>`).join('');
  },
  treeAct(act, el) {
    const id = this.trHero, T = treeOf(id);
    switch (act) {
      case 'tr-hero': {
        if (el.dataset.id === id) return true;
        this.trHero = el.dataset.id; this.trSel = null; this.trMsg = '';
        this.trPick(); Audio.play('click');
        this.treePage();
        const box = this.trScroller(); if (box) box.scrollTop = 0;
        this.refreshTownBadges?.();
        return true;
      }
      case 'tr-node': {
        const nid = el.dataset.id, f = T.INFO[nid];
        if (!f) return true;
        if (this.trSel === nid) { this.trMsg = addPoint(id, nid); Audio.play(this.trMsg && !/Switched/.test(this.trMsg) ? 'click' : 'buy'); }
        else { this.trSel = nid; this.trMsg = ''; Audio.play('click'); }
        if (f.kind === 'path') { this.trView = f.p.id; this.trView2 = null; }
        if (f.kind === 'evo') this.trView2 = f.e.id;
        break;
      }
      case 'tr-plus': this.trMsg = addPoint(id, this.trSel); Audio.play('buy'); break;
      case 'tr-minus': this.trMsg = removePoint(id, this.trSel); Audio.play('click'); break;
      case 'tr-reset': {
        if (!this.trResetAsk) { this.trResetAsk = true; el.textContent = 'Tap again: every point comes back'; return true; }
        this.trResetAsk = false; const n = resetTree(id); this.trSel = null; this.trMsg = ''; this.toast?.(`${n} points came back.`); Audio.play('click');
        break;
      }
      default: return false;
    }
    if (act !== 'tr-reset') this.trResetAsk = false;
    this.treePage(); // the page again: the panel, the rail's points and the top bar's Power (page5 keeps the tree's scroll)
    this.refreshTownBadges?.();
    return true;
  },
};

// ---------------------------------------------------------------- (1.56) the Spirit tree
// The Spirit Shrine's tab (ui/mons_ui.js showShrine draws it with spiritPage). The owner's pick B with the owner's style
// feats and a pool per style (Dec 15). The left side: the five styles as tabs (each with its points left), the style's
// board in the hero tree's look (rows open with points in the rows above: the lock on the left), then its keystone
// (pick 1 of 2). The panel: that style's feat (its tier and how far to the next) and the picked upgrade with − Take
// back and + Spend 1 (taking back is free in town). Tap an upgrade to read it, tap it again to spend a point. The tree,
// its rules and what it does in a run: systems/spirit.js.
const an = (w) => (/^[aeiou]/i.test(w) ? 'an' : 'a');
const big = (n) => (n >= 1e9 ? `${+(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}K` : Math.round(n).toLocaleString('en-US'));
// an upgrade's, keystone's or feat's picture (assets/sprites/skills/spirit.png)
export function spIcon(id, cls = '') {
  const c = SP_ART[id];
  return c == null ? '' : `<i class="sk spk ${cls}" style="--x:${c % SP_COLS};--y:${Math.floor(c / SP_COLS)}" aria-hidden="true"></i>`;
}
const NM = (t) => ATK_TYPES[t].name;

export const SpiritUI = {
  // the style a page opens on: the one you were on, else one with points to spend, else Projectile
  spFirst() { return SP_STYLES.find((t) => Spirit.left(t) > 0) || 'shot'; },
  spiritPage(rail) {
    const back = Spirit.settle();
    if (back) this.spMsg = `The tree changed: ${back} point${back === 1 ? '' : 's'} came back to spend again.`;
    if (!SP_STYLES.includes(this.spStyle)) this.spStyle = this.spFirst();
    const t = this.spStyle, c = ATK_TYPES[t].color, name = NM(t), earned = Spirit.earned(t), spent = Spirit.spent(t);
    const nodes = spNodes(t), H = 3 * ROW_H, y = (r) => r * ROW_H + ROW_H / 2;
    const sel = (id) => (this.spSel === id ? ' sel' : '');
    // the board: rows of upgrades, a line from each to the nearest one above, the row locks on the left
    let lines = '';
    for (const n of nodes.filter((x) => x.r > 0)) {
      const up = nodes.filter((x) => x.r === n.r - 1).sort((a, b) => Math.abs(a.c - n.c) - Math.abs(b.c - n.c))[0];
      const on = Spirit.level(up.id) && Spirit.level(n.id), open = !Spirit.need(n.id);
      lines += `<line x1="${(up.c + 0.5) * 100}" y1="${y(up.r)}" x2="${(n.c + 0.5) * 100}" y2="${y(n.r)}" class="${on ? 'on' : open ? 'open' : ''}"/>`;
    }
    const tile = (n) => {
      const k = Spirit.level(n.id), st = Spirit.need(n.id) ? 'lock' : k >= n.max ? 'full' : k ? 'some' : 'open';
      return `<button class="tr-node ${st}${n.max === 1 ? ' big' : ''}${sel(n.id)}" style="left:${((n.c + 0.5) / 5) * 100}%;top:${y(n.r)}px" data-mact="sp-node" data-id="${n.id}" aria-label="${esc(n.name)}, ${k} of ${n.max}">${spIcon(n.id)}${n.max > 1 ? `<span class="r">${k}/${n.max}</span>` : ''}</button>`;
    };
    const locks = [1, 2].map((r) => { const ok = Spirit.above(t, r) >= SP_GATES[r]; return `<span class="tr-gate${ok ? ' ok' : ''}" style="top:${y(r)}px" title="${SP_GATES[r]} points in the rows above">${ok ? '✓' : '🔒'}<b>${SP_GATES[r]}</b></span>`; }).join('');
    const board = `<div class="tr-board" style="--c:${c};height:${H}px"><div class="tr-rail">${locks}</div><div class="tr-field"><svg class="tr-lines" viewBox="0 0 500 ${H}" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${nodes.map(tile).join('')}</div></div>`;
    const keyOpen = !Spirit.need(spKeys(t)[0].id), taken = Spirit.key(t);
    const keys = `<div class="tr-keys">${spKeys(t).map((k) => {
      const mine = taken === k.id, q = Spirit.need(k.id);
      const st = mine ? 'Taken' : q ? `Needs ${q[1]} points above (${q[0]})` : taken ? 'Swap to this one' : 'Take for 1 point';
      return `<button class="tr-key${mine ? ' taken' : ''}${q && !mine ? ' lock' : ''}${sel(k.id)}" style="--c:${c}" data-mact="sp-node" data-id="${k.id}">${spIcon(k.id)}<b>${esc(k.name)}</b><small>${esc(st)}</small></button>`;
    }).join('')}</div>`;
    const tabs = `<div class="sp-tabs" role="tablist" aria-label="Attack styles">${SP_STYLES.map((s) => {
      const l = Math.max(0, Spirit.left(s));
      return `<button class="${s === t ? 'on' : ''}" style="--c:${ATK_TYPES[s].color}" data-mact="sp-style" data-t="${s}" role="tab" aria-selected="${s === t}"><img class="px" src="${iconURL('icon', ATK_TYPES[s].icon, 2)}" alt=""><span>${esc(NM(s))}</span><b>${Spirit.spent(s)}</b>${l ? `<i class="u5-dot">${l}</i>` : ''}</button>`;
    }).join('')}</div>`;
    const sec = (title, note, inner) => `<section class="tr-sec" style="--c:${c}"><div class="tr-sh"><b>${title}</b><span class="small">${note}</span></div>${inner}</section>`;
    const tree = `${tabs}
      ${sec(`${esc(name)} attacks`, `<b>${spent}</b> of ${earned} points<span class="sp-wide"> · every survivalmon with ${an(name)} ${esc(name.toLowerCase())} attack</span>`, board)}
      <div class="tr-link${keyOpen ? ' ok' : ''}"><span>${keyOpen ? '✓' : '🔒'} ${SP_GATES[3]} points in the rows above open the keystone</span></div>
      ${sec('Keystone', 'Pick one: it changes how the style plays. Swap any time in town.', keys)}
      <div class="tr-foot"><button class="u5-b gh sm" data-mact="sp-reset" ${spent ? '' : 'disabled'}>Take back all ${esc(name)} points</button></div>`;
    this.page5('shrine', {
      title: 'Spirit tree', mid: '<span class="u5-mu">one tree for your whole team · each style earns its own points</span>', rail,
      grid: `<div class="u5-g th5-tree"><div class="tr-box tr-pg"><div class="tr-in">${tree}</div></div></div>`, panel: this.spPanel(),
    });
    this.el.select.querySelector('.pg-shrine .u5-pn')?.classList.add('u5-mp', 'th5-pn');
  },
  // a feat's line: its medal, tier and how far to the next one (all: the short form for the five-feat list)
  spFeat(t, all, cls = '') {
    const F = SP_FEATS[t], have = Spirit.feat(t), k = Spirit.tier(t), nx = F.tiers[k], prev = k ? F.tiers[k - 1] : 0;
    const w = nx ? Math.max(0, Math.min(100, ((have - prev) / (nx - prev)) * 100)) : 100;
    const tag = all ? `<button class="sp-ft${t === this.spStyle ? ' on' : ''}" style="--c:${ATK_TYPES[t].color}" data-mact="sp-style" data-t="${t}">` : `<div class="sp-ft ${cls}" style="--c:${ATK_TYPES[t].color}">`;
    return `${tag}${spIcon(`ft_${t}`)}<div><b>${esc(NM(t))}${all ? '' : ' feat'}</b><span>${k}/10 · ${k * SP_PER_TIER} pts</span></div><small>${nx ? `${big(have)} / ${big(nx)} ${esc(F.what)}` : `${big(have)} ${esc(F.what)} · every tier done`}</small><i class="sp-fb"><i style="width:${w.toFixed(1)}%"></i></i>${all ? '</button>' : '</div>'}`;
  },
  spPanel() {
    const t = this.spStyle, name = NM(t), left = Math.max(0, Spirit.left(t)), c = ATK_TYPES[t].color;
    const who = `<div class="th5-who sp-who">${spIcon('sp_tree', 'th5-hp')}<div><b>${esc(name)} page</b><span>${Spirit.spent(t)} of ${Spirit.earned(t)} points spent</span></div>
      <div class="th5-pts"><small>Points left</small><b class="${left ? 'go' : ''}">${left}</b></div></div><div class="th5-line"></div>`;
    const msg = this.spMsg ? `<p class="th5-msg">${esc(this.spMsg)}</p>` : '';
    const n = this.spSel && SP_INFO[this.spSel], picked = n && n.t === t;
    const feat = this.spFeat(t, false, picked ? 'sp-ftsel' : ''); // (a short screen hides it while an upgrade is picked)
    if (!picked) {
      return `${who}${feat}${msg}<p class="u5-mt">Tap an upgrade to read it here. Tap it again to spend a point.</p>
        <p class="u5-mt sp-how">Each style's points come from its feat, 2 a tier: only that style's survivalmons count, in every run. They only go into that style's page.</p>
        <div class="th5-st">All five feats</div><div class="sp-fts">${SP_STYLES.map((s) => this.spFeat(s, true)).join('')}</div>`;
    }
    const k = Spirit.level(n.id), q = Spirit.need(n.id);
    const kv = (l, v, cl = '') => `<div class="u5-kv"><span>${l}</span><b class="${cl}">${esc(v)}</b></div>`;
    const sub = n.key ? 'Keystone · pick 1 of 2' : `row ${n.r + 1} · ${k} of ${n.max}`;
    const cap = (s) => s[0].toUpperCase() + s.slice(1);
    const body = n.key ? `<p class="sp-big">${esc(n.text)}</p>` : n.max === 1 ? `<p class="sp-big">${esc(cap(n.each))}.</p>` : `${kv('Each point', n.each)}${kv(`At ${n.max}`, n.top, 'th5-up')}`;
    const lock = q && !k ? `<p class="th5-req">🔒 Needs ${q[1]} points in the rows above (you have ${q[0]})</p>` : '';
    const plus = n.key ? (k ? 'Taken' : Spirit.key(t) ? 'Swap to this' : '+ Take it') : '+ Spend 1';
    return `${who}${feat}<div class="u5-mh"><span class="u5-big" style="--c:${c}">${spIcon(n.id, 'th5-sk')}</span><div><div class="u5-mn">${esc(n.name)}</div><span class="u5-mu">${esc(name)} · ${sub}</span></div></div>
      ${body}${lock}${msg}<span class="u5-sp"></span>
      <div class="th5-pm"><button class="u5-b gh" data-mact="sp-minus" ${Spirit.canRemove(n.id) ? '' : 'disabled'}>− Take back</button><button class="u5-b y" data-mact="sp-plus" ${Spirit.canAdd(n.id) ? '' : 'disabled'}>${plus}</button></div>`;
  },
  spAct(act, el) {
    switch (act) {
      case 'sp-style': {
        if (el.dataset.t === this.spStyle) return true;
        this.spStyle = el.dataset.t; this.spSel = null; this.spMsg = ''; Audio.play('click');
        this.showShrine('tree');
        const g = this.el.select.querySelector('.pg-shrine .u5-g'); if (g) g.scrollTop = 0;
        return true;
      }
      case 'sp-node': {
        const id = el.dataset.id;
        if (!SP_INFO[id]) return true;
        if (this.spSel === id) { this.spMsg = Spirit.add(id); Audio.play(this.spMsg && !/Switched/.test(this.spMsg) ? 'click' : 'buy'); }
        else { this.spSel = id; this.spMsg = ''; Audio.play('click'); }
        break;
      }
      case 'sp-plus': this.spMsg = Spirit.add(this.spSel); Audio.play(this.spMsg && !/Switched/.test(this.spMsg) ? 'click' : 'buy'); break;
      case 'sp-minus': this.spMsg = Spirit.remove(this.spSel); Audio.play('click'); break;
      case 'sp-reset': {
        if (!this.spResetAsk) { this.spResetAsk = true; el.textContent = 'Tap again: every point comes back'; return true; }
        const n = Spirit.resetStyle(this.spStyle); this.spSel = null; this.spMsg = ''; this.toast?.(`${n} point${n === 1 ? '' : 's'} came back.`); Audio.play('click');
        break;
      }
      default: return false;
    }
    this.spResetAsk = false;
    this.showShrine('tree');
    return true;
  },
  // the Shrine's rail and the town: points waiting in any style
  spLeft() { return Spirit.leftAll(); },
};
