// (1.83) The game in other languages. The game's own code stays in English: every text it puts on the screen is looked
// up here on its way out and swapped for the player's language.
//   src/lang/<id>.json   { x: { English: translation }, p: [[English with {0} holes, translation with the same holes]] }
//   T(text)              one text (the canvas's words, and texts that are cut up before they reach the page)
//   Lang.watch(root)     the page: every piece of text that appears is translated before it's drawn
// A sentence with inline tags in it is one text: "Take <1>{0}</1> points" (the tags numbered in order; tools/lang.mjs cuts
// the source the same way). A hole's own words are looked up too, so "Needs {0} points in {1}" works for any path's name.
// What isn't found stays in English, so a new text never breaks anything. Survivalmon names are the same everywhere.
// Which language: the player's pick (Settings, or 🌐 on the title), else the device's when the game has it. A change
// loads the page again (a run that's going on waits, as when the game is closed).
export const LANGS = [
  { id: 'en', name: 'English', short: 'EN' },
  { id: 'th', name: 'ไทย', short: 'ไทย', own: /[\u0E00-\u0E7F]/, fonts: 'family=Mitr:wght@500;600&family=Noto+Sans+Thai:wght@600;700;800' },
  { id: 'vi', name: 'Tiếng Việt', short: 'VI', own: /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i, fonts: 'family=Mitr:wght@500;600' },
];
const KEY = 'survivalmon.lang', HOLE = /\{(\w+)\}/g, LETTERS = /[A-Za-z]{2}/;
const INLINE = new Set(['B', 'STRONG', 'I', 'EM', 'SMALL', 'SPAN', 'A', 'IMG', 'BR', 'U', 'S', 'SUB', 'SUP', 'CODE', 'KBD', 'svg']);
const SKIP = new Set(['SCRIPT', 'STYLE', 'CANVAS', 'TEXTAREA', 'NOSCRIPT', 'svg']);
const ATTRS = ['aria-label', 'title', 'placeholder'];
let X = null, P = null, OWN = null; // exact texts; patterns by their longest word; the language's own letters (a text that has them is done)
const seen = new Map(); // every text asked for: its translation, or null
const missing = new Map(); // (tests) texts with no translation
const done = globalThis.__langLog ? new WeakSet() : null; // (tests) what was translated on the page
const mark = (n) => { if (!done) return; if (n.nodeType === 3) done.add(n); else for (const c of n.childNodes) mark(c); };
const rxEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const Lang = {
  id: 'en', missing, done,
  get on() { return !!X; },
  // the language to start in: ?lang=th (tests), the pick, the device's
  want() {
    const has = (x) => LANGS.some((l) => l.id === x);
    const q = /[?&]lang=(\w+)/.exec(location.search)?.[1];
    if (has(q)) return q;
    let pick = null; try { pick = localStorage.getItem(KEY); } catch { /* no storage */ }
    if (has(pick)) return pick;
    for (const l of navigator.languages || [navigator.language || '']) { const id = String(l).slice(0, 2).toLowerCase(); if (has(id)) return id; }
    return 'en';
  },
  // before anything is drawn: the texts of the language (English needs none)
  async load() {
    const id = this.want();
    if (id === 'en') return;
    try {
      const v = globalThis.SURVIVALMON_VERSION || '';
      const r = await fetch(`src/lang/${id}.json?v=${v}`);
      if (!r.ok) return;
      this.use(id, await r.json());
    } catch { /* no connection: English */ }
  },
  use(id, d) {
    this.id = id; X = new Map(Object.entries(d.x)); P = new Map(); seen.clear();
    for (const [k, t] of d.p) this.pattern(k, t);
    for (const l of P.values()) l.sort((a, b) => b.w - a.w);
    const L = LANGS.find((l) => l.id === id); OWN = L?.own || d.own || null;
    document.documentElement.lang = id;
    if (L?.fonts) { const f = document.createElement('link'); f.rel = 'stylesheet'; f.href = `https://fonts.googleapis.com/css2?${L.fonts}&display=swap`; document.head.append(f); }
    this.watch(document.body);
  },
  pattern(k, t) {
    const names = [], parts = k.split(HOLE); let rx = '^';
    parts.forEach((s, i) => { if (i % 2) { names.push(s); rx += /^n\d/.test(s) ? '([\\d.,×]+)' : '([\\s\\S]*?)'; } else rx += rxEsc(s); }); // ({n0}: only a number)
    const words = parts.filter((_, i) => !(i % 2)).join(' ').match(/[A-Za-z][A-Za-z'’]*/g) || [];
    const anchor = words.sort((a, b) => b.length - a.length)[0]; if (!anchor) return;
    const p = { rx: new RegExp(rx + '$'), names, t, w: words.join('').length };
    if (!P.has(anchor)) P.set(anchor, []); P.get(anchor).push(p);
  },
  set(id) { try { localStorage.setItem(KEY, id); } catch { /* no storage */ } },
  // one text; null when it isn't known
  find(s, depth = 0) {
    if (!X || !s || !LETTERS.test(s) || OWN?.test(s)) return null;
    const hit = seen.get(s); if (hit !== undefined) return hit;
    let out = this.look(s, depth);
    if (out && !depth && /^[a-zà-ỹđ]/.test(out) && /^[A-Z]/.test(s)) out = out[0].toUpperCase() + out.slice(1); // a hole's word came first: "Your bow"
    if (seen.size > 6000) seen.clear();
    if (out != null || !depth) seen.set(s, out);
    return out;
  },
  look(s, depth) {
    const x = X.get(s); if (x !== undefined) return x;
    const R = /^(.+) (I{1,3}|IV|VI{0,2})$/.exec(s); if (R) { const t = this.find(R[1], depth + 1); if (t != null) return `${t} ${R[2]}`; } // "Wild catcher IV"
    if (depth < 4) {
      // every pattern that shares its longest word with the text, the ones with the most words of their own first
      const c = [], words = new Set(s.match(/[A-Za-z][A-Za-z'’]*/g));
      for (const w of words) for (const p of P.get(w) || []) if (p.w <= s.length) c.push(p);
      c.sort((a, b) => b.w - a.w);
      for (const p of c) {
        const m = p.rx.exec(s); if (!m) continue;
        const v = {}; let ok = true;
        for (let i = 0; i < p.names.length; i++) {
          const y = m[i + 1];
          // "Open {0}" may hold a name or a known text, never half a sentence
          const t = p.w < 14 && y.split(' ').length > 4 && X.get(y.trim()) === undefined ? null : this.piece(y, depth + 1);
          if (t == null || (v[p.names[i]] !== undefined && v[p.names[i]].c !== y)) { ok = false; break; }
          v[p.names[i]] = { c: y, t };
        }
        if (ok) return p.t.replace(HOLE, (h, n) => (v[n] ? v[n].t : h)).replace(/ {2,}/g, ' ');
      }
      const M = /^([^\w\s<{+"'([]+ )(.+)$/.exec(s); if (M) { const t = this.find(M[2], depth + 1); return t == null ? null : M[1] + t; } // a picture first: "📱 Controls: Auto"
      const C = /^([A-Z][^:.]{1,29}): (.+)$/.exec(s); // "Ice: Hail falls instead, ..."
      if (C) { const a = this.find(C[1], depth + 1), b = a != null && this.find(C[2], depth + 1); if (b) return `${a}: ${b}`; }
      // sentences put together: the longest known pieces one after the other
      const S = s.split(/(?<=[.!?]) (?=[A-Z0-9+"])/), n = S.length;
      if (n > 1 && n < 9) {
        const l = [];
        for (let i = 0, j; i < n; i = j) {
          let t = null;
          for (j = n; j > i; j--) { if (j - i === n) continue; const y = S.slice(i, j).join(' '); t = j - i > 1 ? X.get(y) ?? null : LETTERS.test(y) ? this.find(y, depth + 1) : y; if (t != null) break; }
          if (t == null) { l.length = 0; break; }
          l.push(t);
        }
        if (l.length) return l.join(' ');
      }
      if (n === 1 && /[^.]\.$/.test(s)) { const t = this.find(s.slice(0, -1), depth + 1); if (t != null) return t + (this.id === 'th' ? '' : '.'); }
      return this.list(s, depth);
    }
    return null;
  },
  // several things in a row: "Attack, Max HP and Armor", "12 survivalmons · best run 3:04"
  list(s, depth) {
    const cut = s.split(/( · |, |: | and )/); if (cut.length < 3) return null;
    let some = false;
    const dots = cut.every((y, i) => !(i % 2) || y === ' · '); // (in a sentence every part has to be known; between dots a name may stand)
    const l = cut.map((y, i) => { if (y === ' and ') some = true; if (i % 2) return y === ' and ' ? ` ${X.get('and') || 'and'} ` : y; const t = this.piece(y, depth + 1, !dots); if (t != null && t !== y) some = true; return t; });
    return some && l.every((y) => y != null) ? l.join('') : null;
  },
  // what a hole holds: a number or a name as it is, else its own translation; null when it's a sentence nobody knows
  piece(c, depth, strict = false) {
    const s = c.trim(); if (/^\d[\d.]* s$/.test(s) && X.get('~s')) return c.replace(/ s$/, ` ${X.get('~s')}`); // "for 3 s"
    if (!s || !LETTERS.test(s) || OWN?.test(s)) return s === 'a' ? '' : c;
    if (s === 'an') return '';
    if (s.includes('<')) { // a tag inside: all of it or nothing
      const m = /^(<(\d+)>)([^<]*)(<\/\2>)$/.exec(s), t = m ? this.piece(m[3], depth, strict) : this.find(s, depth);
      return t == null ? null : c.replace(s, () => (m ? m[1] + t + m[4] : t));
    }
    const t = this.find(s, depth) ?? this.loose(s, depth); if (t != null) return c.replace(s, () => t);
    if (strict && !/^[^a-z]*$/.test(s)) { const low = X.get(s[0].toUpperCase() + s.slice(1)); this.note(s); return low === undefined ? null : c.replace(s, () => low); }
    if (/^[^a-z]*$/.test(s) || (s.split(' ').length <= 3 && /^[A-Z<]/.test(s))) { this.note(s); return c; }
    const low = X.get(s[0].toUpperCase() + s.slice(1)); if (low !== undefined) return c.replace(s, () => low);
    if (s.split(' ').length <= 2) { this.note(s); return c; }
    return null;
  },
  note(s) { if (globalThis.__langLog && !missing.has(s)) missing.set(s, 1); },
  // the page: what's there now, and everything that comes
  watch(root) {
    if (!root || this.obs) return;
    this.dom(root);
    this.obs = new MutationObserver((list) => {
      const els = new Set();
      for (const m of list) {
        if (m.type === 'attributes') { this.attrs(m.target); continue; }
        if (m.type === 'characterData') { if (m.target.parentNode && LETTERS.test(m.target.data)) els.add(m.target.parentNode); continue; }
        for (const n of m.addedNodes) { if (n.nodeType === 1) els.add(n); else if (n.nodeType === 3 && LETTERS.test(n.data)) els.add(m.target); }
      }
      for (const e of els) if (e.isConnected) this.dom(e);
      this.obs.takeRecords(); // (what this changed itself)
    });
    this.obs.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  },
  dom(el) {
    if (el.nodeType === 1) for (const t of el.querySelectorAll('svg text')) if (t.firstChild?.nodeType === 3 && t.childNodes.length === 1) this.text(t.firstChild); // (words inside a drawing: the gates' map)
    if (SKIP.has(el.nodeName) || el.closest?.('[data-raw]')) return;
    // a new inline piece of a sentence: the sentence it's in
    while (INLINE.has(el.nodeName) && el.parentNode && [...el.parentNode.childNodes].some((n) => n.nodeType === 3 && LETTERS.test(n.data))) el = el.parentNode;
    this.box(el);
    for (const a of el.querySelectorAll('[aria-label],[title],[placeholder]')) this.attrs(a);
    this.attrs(el);
  },
  attrs(el) { for (const a of ATTRS) { const v = el.getAttribute?.(a); if (v && LETTERS.test(v)) { const t = this.find(v.replace(/\s+/g, ' ').trim()); if (t != null && t !== v) el.setAttribute(a, t); else if (t == null) this.note(v); } } },
  // an element's runs of text and inline tags
  box(el) {
    if (SKIP.has(el.nodeName) || el.dataset?.raw != null || el.classList?.contains('key')) return; // (a key's name on the keyboard stays)
    let run = [];
    const flush = () => { if (run.length) this.run(run); run = []; };
    for (const n of [...el.childNodes]) {
      if (n.nodeType === 3) { run.push(n); continue; }
      if (n.nodeType !== 1) continue;
      if (n.nodeName === 'BR') { flush(); continue; } // (each line is its own text)
      if (INLINE.has(n.nodeName) && inlineAll(n)) run.push(n); else { flush(); this.box(n); }
    }
    flush();
  },
  run(list) {
    const own = list.some((n) => n.nodeType === 3 && LETTERS.test(n.data));
    if (!own) { for (const n of list) if (n.nodeType === 1 && n.nodeName !== 'svg' && n.firstChild) this.box(n); return; }
    const tags = []; const ser = (n) => {
      if (n.nodeType === 3) return n.data; if (n.nodeType !== 1) return '';
      const i = tags.push(n); if (n.nodeName === 'svg' || !n.firstChild) return `<${i}/>`;
      const s = [...n.childNodes].map(ser).join(''); return s ? `<${i}>${s}</${i}>` : `<${i}/>`;
    };
    const raw = list.map(ser).join(''), key = raw.replace(/\u00AD/g, '').replace(/\s+/g, ' ').trim(), t = this.find(key);
    if (t == null) { // not as a whole: each piece on its own
      if (tags.length || list.length > 1) { for (const n of list) { if (n.nodeType === 3) this.text(n); else if (n.nodeName !== 'svg' && n.firstChild) this.box(n); } } else this.text(list[0]);
      return;
    }
    if (t === key) { for (const n of list) mark(n); return; }
    const at = list[0].parentNode, end = list[list.length - 1].nextSibling;
    if (!tags.length && list.length === 1) { list[0].data = lead(raw) + t + tail(raw); mark(list[0]); return; }
    // built again with the same elements (their taps and styles stay)
    const frag = document.createDocumentFragment(), st = [frag];
    for (const n of list) n.remove();
    if (lead(raw)) frag.append(lead(raw));
    for (const p of t.split(/(<\/?\d+\/?>)/)) {
      if (!p) continue;
      const m = /^<(\/?)(\d+)(\/?)>$/.exec(p);
      if (!m) { st[st.length - 1].append(p); continue; }
      if (m[1]) { if (st.length > 1) st.pop(); continue; }
      const e = tags[m[2] - 1]; if (!e) continue;
      if (!m[3]) { while (e.firstChild) e.firstChild.remove(); st[st.length - 1].append(e); st.push(e); } else st[st.length - 1].append(e);
    }
    if (tail(raw)) frag.append(tail(raw));
    mark(frag); at.insertBefore(frag, end);
  },
  text(n) { const raw = n.data, s = raw.replace(/\u00AD/g, '').replace(/\s+/g, ' ').trim(); if (!LETTERS.test(s)) return; if (OWN?.test(s)) return; const t = this.find(s) ?? this.loose(s); if (t == null) { this.note(s); return; } if (t !== s) n.data = lead(raw) + t + tail(raw); mark(n); },
  // a piece with a mark or a number at its ends: "· Level 3", "Ready!"
  loose(s, depth = 0) { if (OWN?.test(s)) return null; const m = /^([^A-Za-z{<]*)([\s\S]*?)([^A-Za-z}>.!?%)]*)$/.exec(s); if (!m || (!m[1] && !m[3])) return null; const t = this.find(m[2], depth); return t == null ? null : m[1] + t + m[3]; },
};
const lead = (s) => (/^\s/.test(s) ? ' ' : ''), tail = (s) => (/\s$/.test(s) ? ' ' : '');
const inlineAll = (n) => n.nodeName === 'svg' || [...n.children].every((c) => INLINE.has(c.nodeName) && c.nodeName !== 'BR' && inlineAll(c));
// one text in the player's language (as it is when there's none)
export const T = (s) => (X && typeof s === 'string' ? Lang.find(s.replace(/\s+/g, ' ').trim()) ?? Lang.loose(s) ?? s : s);
