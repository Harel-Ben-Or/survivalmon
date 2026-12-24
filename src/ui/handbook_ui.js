// The Guide (mixed into UI): every rule of the game in one book, for a player who skipped Moss's tips or
// forgot one. Chapters down the left, the open chapter on the right, and a search over all of it.
// The words are in content/handbook.js. Opened from the title screen, the town menu and the pause
// screen (where it keeps the run paused); closing it goes back to where it was opened.
import { T } from '../core/lang.js';
import { chapters } from '../content/handbook.js';
import { iconURL } from '../gfx/assets.js';
import { artURL } from '../gfx/art.js';
import { Audio } from '../core/audio.js';
import { xBtn } from './xbtn.js';
import { place } from './upright.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ICON = (id) => { try { return iconURL('icon', id, 2); } catch { return ''; } };
const MON = (id) => { try { return artURL('creature', id); } catch { return ''; } };

// A line of guide text: **bold**, {i:coin} a game icon, {m:emberpup} a survivalmon, [[gates|Gates]] a
// link to another chapter (or [[gates]] with the chapter's own name)
function fmt(s) {
  return esc(place(s)) // (1.83) in the player's language, (1.85) and where things are on a phone held upright
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\{i:([\w-]+)\}/g, (m, id) => { const u = ICON(id); return u ? `<img class="px hb-ic" src="${u}" alt="">` : ''; })
    .replace(/\{m:([\w-]+)\}/g, (m, id) => { const u = MON(id); return u ? `<img class="px hb-mon" src="${u}" alt="">` : ''; })
    .replace(/\[\[([\w-]+)(?:\|([^\]]+))?\]\]/g, (m, id, txt) => `<button class="hb-link" data-hb-go="${id}">${txt || chapters().find((c) => c.id === id)?.name || id}</button>`);
}
// the same line as plain words, for search
const plain = (s) => String(T(s)).replace(/\*\*/g, '').replace(/\{[im]:[\w-]+\}/g, '').replace(/\[\[([\w-]+)(?:\|([^\]]+))?\]\]/g, (m, id, txt) => txt || chapters().find((c) => c.id === id)?.name || id);
const blockText = (b) => (typeof b === 'function' ? blockText(b()) : typeof b === 'string' ? plain(b) : b.ul ? b.ul.map(plain).join(' ') : b.tbl ? b.tbl.map((r) => r.map(plain).join(', ')).join('. ') : b.note ? plain(b.note) : '');

// one block of a section: a paragraph, a list, a table (first row is the header) or a note
function block(b) {
  if (typeof b === 'function') return block(b()); // (1.72) one that depends on the save
  if (typeof b === 'string') return `<p>${fmt(b)}</p>`;
  if (b.ul) return `<ul>${b.ul.map((x) => `<li>${fmt(x)}</li>`).join('')}</ul>`;
  if (b.tbl) {
    const [head, ...rows] = b.tbl;
    return `<div class="hb-tbl-wrap"><table class="hb-tbl"><thead><tr>${head.map((x) => `<th>${fmt(x)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${fmt(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  if (b.note) return `<p class="hb-note">${fmt(b.note)}</p>`;
  return '';
}

// every section once, as plain words, for search
let INDEX = null, N = 0; // (1.65: again when a chapter joins the book)
const index = () => { const n = chapters().length; if (n !== N) { N = n; INDEX = null; } return INDEX ||= chapters().flatMap((c) => c.sections.map((s, i) => {
  const raw = s.body.map(blockText).join(' ').replace(/\s+/g, ' ');
  return { c, i, h: s.h, raw, text: raw.toLowerCase(), head: `${c.name} ${s.h}`.toLowerCase() };
})); };
const reEsc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// how well a section fits the words: in the chapter's or section's name counts most, then how often
const score = (x, words) => words.reduce((n, w) => n + (x.head.includes(w) ? 8 : 0) + Math.min(5, x.text.split(w).length - 1), 0);
// a bit of the section around the first word, cut at spaces, with the words in bold
function snippet(x, words) {
  const at = Math.max(0, x.text.indexOf(words[0]));
  let from = Math.max(0, at - 50), to = Math.min(x.raw.length, from + 150);
  if (from > 0) from = x.raw.indexOf(' ', from) + 1 || from;
  if (to < x.raw.length) to = x.raw.lastIndexOf(' ', to) > from ? x.raw.lastIndexOf(' ', to) : to;
  const re = new RegExp(`(${words.map((w) => reEsc(esc(w))).join('|')})`, 'gi');
  return `${from ? '…' : ''}${esc(x.raw.slice(from, to)).replace(re, '<b>$1</b>')}${to < x.raw.length ? '…' : ''}`;
}

export const HandbookUI = {
  // from: 'pause' | 'townmenu' | null (where closing it goes back to)
  openHandbook(chapter, from = null) {
    const g = this.g;
    this.hbFrom = from;
    this.hbChapter = (chapter && chapters().some((c) => c.id === chapter)) ? chapter : (this.hbChapter || chapters()[0].id);
    this.hbQuery = '';
    if (g.mode !== 'title') g.modal = 'handbook'; // a run stays paused, and the hero stays put in town
    this.prompt?.(null);
    this.openModal(`
      <div class="modal-box panel hb-box">${xBtn('data-act="hb-close"', { label: 'Close the Guide' })}
        <div class="hb-head"><h2>📖 Guide</h2><input class="hb-search" type="search" placeholder="Search the Guide" aria-label="Search the Guide" autocomplete="off" spellcheck="false"></div>
        <div class="hb-main">
          <nav class="hb-nav">${chapters().map((c) => `<button class="hb-ch" data-hb-go="${c.id}">${c.icon ? `<img class="px" src="${ICON(c.icon)}" alt="">` : ''}<span>${esc(c.name)}</span></button>`).join('')}</nav>
          <div class="hb-page"></div>
        </div>
      </div>`);
    this.modalKind = 'handbook';
    const input = this.el.modal.querySelector('.hb-search');
    input.addEventListener('input', () => { this.hbQuery = input.value.trim().toLowerCase(); this.renderHandbook(); });
    this.renderHandbook();
  },
  renderHandbook(scrollTo = -1) {
    const box = this.el.modal.querySelector('.hb-box');
    if (!box) return;
    const page = box.querySelector('.hb-page'), q = this.hbQuery;
    box.querySelectorAll('.hb-ch').forEach((b) => b.classList.toggle('on', !q && b.dataset.hbGo === this.hbChapter));
    if (q) {
      // search: every section that has all the words, as a link to its place
      const words = q.split(/\s+/).filter(Boolean);
      const hits = index().filter((x) => words.every((w) => x.text.includes(w) || x.head.includes(w)))
        .map((x) => ({ x, n: score(x, words) })).sort((a, b) => b.n - a.n).slice(0, 40).map((o) => o.x);
      page.innerHTML = `<h3 class="hb-title">Search</h3>${hits.length ? `<div class="hb-hits">${hits.map((x) => {
        return `<button class="hb-hit" data-hb-go="${x.c.id}" data-hb-sec="${x.i}"><b>${esc(x.c.name)} › ${esc(x.h)}</b><span>${snippet(x, words)}</span></button>`;
      }).join('')}</div>` : '<p class="hb-note">Nothing found. Try another word, like eggs, gates or coins.</p>'}`;
      page.scrollTop = 0;
      return;
    }
    const c = chapters().find((x) => x.id === this.hbChapter) || chapters()[0];
    page.innerHTML = `<h3 class="hb-title">${c.icon ? `<img class="px" src="${ICON(c.icon)}" alt="">` : ''}${esc(c.name)}</h3>
      ${c.where ? `<p class="hb-where">${fmt(c.where)}</p>` : ''}
      ${c.sections.length > 2 ? `<div class="hb-toc">${c.sections.map((s, i) => `<button class="hb-link" data-hb-sec="${i}">${esc(s.h)}</button>`).join('')}</div>` : ''}
      ${c.sections.map((s, i) => `<section class="hb-sec" data-sec="${i}"><h4>${esc(s.h)}</h4>${s.body.map(block).join('')}</section>`).join('')}`;
    const sec = scrollTo >= 0 ? page.querySelector(`.hb-sec[data-sec="${scrollTo}"]`) : null;
    page.scrollTop = sec ? sec.offsetTop - page.offsetTop - 4 : 0;
    box.querySelector('.hb-ch.on')?.scrollIntoView({ block: 'nearest' });
  },
  // a tap inside the Guide: a chapter, a link, a search hit or a section in the chapter's list
  handbookTap(t) {
    const go = t.dataset.hbGo, sec = t.dataset.hbSec;
    Audio.play('click');
    if (go) {
      this.hbChapter = go;
      if (this.hbQuery) { this.hbQuery = ''; const inp = this.el.modal.querySelector('.hb-search'); if (inp) inp.value = ''; }
      this.renderHandbook(sec != null ? +sec : -1);
    } else if (sec != null) this.renderHandbook(+sec);
  },
  handbookStep(d) {
    const i = chapters().findIndex((c) => c.id === this.hbChapter);
    this.hbChapter = chapters()[(i + d + chapters().length) % chapters().length].id;
    this.hbQuery = '';
    const inp = this.el.modal.querySelector('.hb-search'); if (inp) inp.value = '';
    this.renderHandbook();
  },
  closeHandbook() {
    const from = this.hbFrom;
    this.hbFrom = null;
    this.closeModal();
    if (from === 'pause') this.openPause();
    else if (from === 'settings') this.showSettings();
    else if (this.g.mode !== 'title') this.g.modal = null;
  },
  // keys while the Guide is open: Esc closes it (or clears the search first), up/down change chapter
  handbookKey(e) {
    const k = e.code, inInput = e.target?.classList?.contains('hb-search');
    if (k === 'Escape') {
      if (inInput && this.hbQuery) { e.target.value = ''; this.hbQuery = ''; this.renderHandbook(); } else this.closeHandbook();
      return;
    }
    if (inInput) return;
    if (k === 'ArrowDown' || k === 'ArrowRight' || k === 'KeyS') this.handbookStep(1);
    else if (k === 'ArrowUp' || k === 'ArrowLeft' || k === 'KeyW') this.handbookStep(-1);
  },
};
