// (1.34) The 🌳 Skill tree page in town, mixed into UI. (Dec 12) Every hero has a tree: a tab for each hero you have,
// your Ranger Rank and its EXP, the points (Ranks + bonus points), the track with the 25 / 70 / 100 gates, and the
// tree drawn as a tree: the basics, the three paths, the path's second evolves (and their element row) and the
// ultimate. In each part the rows open at points spent in that part (the lock on the left), and a skill joined to
// one above it by a line needs that one first. Tap a skill to read it (the bar at the bottom), tap it again or + to
// spend a point, − to take one back (free in town). The points' rules: systems/ranger.js; the trees:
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

export const TreeUI = {
  openTree(heroId) {
    this.g.modal = 'tree';
    this.prompt?.(null);
    const mine = myHeroes().map((h) => h.id);
    this.trHero = mine.includes(heroId) ? heroId : mine.includes(Meta.hero) ? Meta.hero : 'rowan';
    this.trSel = null; this.trMsg = '';
    this.trPick();
    this.openModal(`<div class="modal-box panel tr-box">
        <div class="ms-bar"><h2>🌳 Skill tree</h2><button class="btn small secondary ms-x" data-act="close" aria-label="Close">✕</button></div>
        <div class="tr-in"></div><div class="tr-sheet" hidden></div></div>`);
    this.modalKind = 'tree';
    this.renderTree();
    if (myHeroes().length > 1) this.tip('treetabs'); else this.tip('treerows'); // (Dec 12) once each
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
  // how many points wait to be spent, every hero together (the Menu's badge)
  treeLeft() { return myHeroes().reduce((s, h) => s + Math.max(0, Ranger.left(h.id)), 0); },
  renderTree() {
    const box = this.el.modal.querySelector('.tr-box .tr-in');
    if (!box) return;
    const id = this.trHero, T = treeOf(id), B = Ranger.tree(id), rank = Ranger.rank(id), P = Ranger.points(id), t = Ranger.spent(id), left = P - t;
    const hero = HEROES.find((h) => h.id === id), weapon = WEAPON_WORD[T.weapon] || T.W.name;
    const xp = Ranger.xp(id), nd = rankNeed(rank), xpPct = rank >= MAX_RANK ? 100 : Math.min(100, (xp / nd) * 100);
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
    const img = artURL('hero', id) || iconURL('hero', id, 3);
    const tabs = myHeroes();
    const tabBar = tabs.length > 1 ? `<div class="tr-tabs" role="tablist">${tabs.map((h) => {
      const l = Math.max(0, Ranger.left(h.id));
      return `<button class="tr-tab${h.id === id ? ' on' : ''}" role="tab" aria-selected="${h.id === id}" style="--c:${h.color}" data-act="tr-hero" data-id="${h.id}"><img class="px" src="${artURL('hero', h.id) || iconURL('hero', h.id, 2)}" alt=""><span>${esc(h.name)}</span>${l ? `<i>${l}</i>` : ''}</button>`;
    }).join('')}</div>` : '';
    const tPts = trunkPts(B, T), pPts = pathPts(B, vp), ePts = evoPts1(B, ve);
    const who = hero?.id === 'rowan' ? 'you' : hero?.name || 'this hero';
    box.innerHTML = `${tabBar}
      <div class="tr-top"><img class="px tr-hero" src="${img}" alt=""><div class="tr-who"><b>${esc(hero?.name || 'You')} · ${esc(weapon)}</b>
        <span class="small">Ranger Rank <b class="tr-rank">${rank}</b> / ${MAX_RANK}${rank < MAX_RANK ? ` · ${xp} / ${nd} EXP to Rank ${rank + 1}` : ' · the top Rank'}</span>
        <div class="tr-xp"><i style="width:${xpPct}%"></i></div></div>
        <div class="tr-pts"><small>Points left</small><b class="${left > 0 ? 'go' : ''}">${left}</b></div></div>
      ${track}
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
    this.treeSheet();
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
  // the bar at the bottom: the picked skill, what it does now and next, and − / +
  treeSheet() {
    const el = this.el.modal.querySelector('.tr-box .tr-sheet');
    if (!el) return;
    const T = treeOf(this.trHero), id = this.trSel;
    if (!id || !T.NODES[id]) {
      if (this.trMsg) { el.style.setProperty('--c', 'var(--gold)'); el.innerHTML = `<div class="tr-t tr-only"><div class="tr-msg">${esc(this.trMsg)}</div></div>`; el.hidden = false; }
      else el.hidden = true;
      return;
    }
    const B = Ranger.tree(this.trHero), n = T.NODES[id], f = T.INFO[id], k = B[id] || 0, q = need(B, id, T);
    const isKey = ['path', 'evo'].includes(f.kind);
    const body = n.k == null ? esc(n.d) : (k ? 'Now: ' + esc(nodeText(n, k)) + ' ' : '') + (k < n.max ? '<span>Next:</span> ' + esc(nodeText(n, k + 1)) : '');
    const lock = q && !k ? `<div class="tr-req">${q[1] > 1 ? `Needs ${q[1]} ${esc(q[2])} (you have ${q[0]}).` : esc(q[2]) + '.'}</div>` : '';
    const where = f.kind === 'trunk' ? T.trunk.name : f.kind === 'elem' ? `${f.e.n}'s element` : f.e ? f.e.n : f.p.n;
    el.style.setProperty('--c', f.c);
    el.innerHTML = `<div class="tr-ic">${skillIcon(n)}</div><div class="tr-t"><b>${esc(n.n)}</b> <span>· ${esc(where)} · ${k}/${n.max}</span><br>${body}${lock}${this.trMsg ? `<div class="tr-msg">${esc(this.trMsg)}</div>` : ''}</div>
      <div class="tr-acts"><button class="btn small secondary" data-act="tr-minus" aria-label="Take a point back" ${k && (isKey || canRemove(this.trHero, id)) ? '' : 'disabled'}>−</button><button class="btn small" data-act="tr-plus" aria-label="Spend a point" ${canAdd(this.trHero, id) ? '' : 'disabled'}>+</button></div>`;
    el.hidden = false;
  },
  treeAct(act, el) {
    const id = this.trHero, T = treeOf(id);
    switch (act) {
      case 'tr-hero': {
        if (el.dataset.id === id) return true;
        this.trHero = el.dataset.id; this.trSel = null; this.trMsg = '';
        this.trPick(); Audio.play('click');
        this.renderTree();
        const box = this.el.modal.querySelector('.tr-box'); if (box) box.scrollTop = 0;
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
    const box = this.el.modal.querySelector('.tr-box'), y = box?.scrollTop;
    this.renderTree();
    if (box) box.scrollTop = y;
    this.refreshTownBadges?.();
    return true;
  },
};
