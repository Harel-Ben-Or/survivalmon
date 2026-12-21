// (1.67) A game controller, on a computer. Walking: the left stick or the D-pad moves, A enters, searches and talks, B dashes,
// Y is the ultimate, X the bag, Start the pause (⚙️ Settings in town). In menus: the D-pad jumps from button to button, the left
// stick moves a pointer, A presses, B goes back, the right stick scrolls. Select shows the pointer while walking, to reach the
// buttons at the top. Any key, mouse move or touch puts it all away until the controller is used again.
import { Input } from './input.js';
import { Audio } from './audio.js';
import { isComputer } from './bigscreen.js';

const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, SELECT = 8, START = 9, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;
const DEAD = 0.22, KEYS = { E: 'A', Enter: 'A', Esc: 'B', Q: 'Y', SPACE: 'B', Space: 'B' };
const CAN = 'button, a[href], input, select, textarea, label, [role="button"], [role="tab"], [data-mact], [data-act], [data-talk], [data-guide], [data-use], .card, .clickable';
const LAYERS = ['.scene-layer', '.story', '#guide', '.op', '.ch-room', '#modal:not(.hidden)', '#title:not(.hidden)', '#select:not(.hidden)', '#hud:not(.hidden)'];
const tap = (code) => { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code, key: code.replace('Key', ''), bubbles: true, cancelable: true })); };

export class Pad {
  constructor(g) {
    this.g = g; this.was = []; this.active = false; this.point = false; this.x = innerWidth / 2; this.y = innerHeight / 2; this.layer = null; this.held = null; this.rep = 0; this.labT = 0;
    const away = (e) => { if (this.active && e.isTrusted) this.sleep(); };
    for (const t of ['keydown', 'pointerdown', 'wheel', 'touchstart']) window.addEventListener(t, away, { capture: true, passive: true });
    window.addEventListener('pointermove', (e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 3) away(e); }, { passive: true });
  }
  get() {
    if (this.no) return null;
    try { for (const p of navigator.getGamepads?.() || []) if (p?.connected && p.buttons.length >= 10) return p; } catch { this.no = true; } // (a page inside another page may not be allowed to ask)
    return null;
  }
  sleep() {
    this.active = this.point = false; this.layer = null; this.drop(); this.was = [];
    Input.setStick(0, 0); this.el?.remove(); this.el = null;
    document.body.classList.remove('pad');
    for (const k of document.querySelectorAll('[data-was]')) { k.textContent = k.dataset.was; delete k.dataset.was; }
  }
  tick(dt) {
    const p = this.get();
    if (!p) { if (this.active) this.sleep(); return; }
    const on = p.buttons.map((b) => b.pressed || b.value > 0.5), ax = p.axes.map((v) => (Math.abs(v) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD)));
    const hit = (i) => on[i] && !this.was[i], up = (i) => !on[i] && this.was[i];
    if (!this.active) {
      if (!on.some(Boolean) && !ax.some(Boolean)) { this.was = on; return; }
      if (!isComputer() || document.hidden) { this.was = on; return; }
      this.active = true; document.body.classList.add('pad'); Audio.unlock();
    }
    if ((this.labT -= dt) <= 0) { this.labT = 0.2; this.labels(); }
    const g = this.g, u = g.ui, dx = (on[RIGHT] ? 1 : 0) - (on[LEFT] ? 1 : 0), dy = (on[DOWN] ? 1 : 0) - (on[UP] ? 1 : 0);
    const walk = ['world', 'house', 'town'].includes(g.mode) && !g.modal && !g.scene && !u.guide && !u.modalKind && u.walking() && !u.tDropOpen;
    if (hit(SELECT) && walk) { this.point = !this.point; if (this.point) this.layer = null; }
    if (walk && !this.point) {
      this.hide(); this.layer = null;
      const k = dx && dy ? Math.SQRT1_2 : 1; let x = dx * k, y = dy * k;
      if (ax[0] || ax[1]) { const m = Math.hypot(ax[0], ax[1]), s = Math.min(1, m) / m; x = ax[0] * s; y = ax[1] * s; }
      if (x || y || this.moved) Input.setStick(x, y);
      this.moved = !!(x || y);
      if (hit(A)) Input.press('KeyE');
      if (hit(B) || hit(7)) Input.press('Space');
      if (hit(Y)) Input.press('KeyQ');
      if (hit(X)) { if (g.mode === 'town') { if (!g.townRoom) u.toggleTDrop(true); } else Input.press('KeyB'); }
      if (hit(START)) tap('Escape');
    } else {
      if (this.moved) { this.moved = false; Input.setStick(0, 0); }
      this.menu(dt, on, ax, hit, up, dx, dy, walk);
    }
    this.was = on;
  }

  // ------------------------------------------------------------ menus: a pointer
  menu(dt, on, ax, hit, up, dx, dy, walk) {
    const top = LAYERS.map((s) => document.querySelector(`#ui ${s}`)).find((e) => e && e.getClientRects().length) || document.getElementById('ui');
    const key = `${top.id || top.className}|${this.g.ui.screen}|${this.g.ui.modalKind}`;
    if (key !== this.layer) { this.layer = key; this.drop(); this.first(top); }
    this.show();
    if (ax[0] || ax[1]) { const v = innerHeight * 1.1 * dt; this.move(this.x + ax[0] * Math.abs(ax[0]) * v, this.y + ax[1] * Math.abs(ax[1]) * v); }
    if (dx || dy) { if (this.rep <= 0) { this.step(top, dx, dx ? 0 : dy); this.rep = this.repN ? 0.11 : 0.34; this.repN = true; } else this.rep -= dt; } else { this.rep = 0; this.repN = false; }
    if (ax[3] || ax[2]) { const s = this.scroller(document.elementFromPoint(this.x, this.y), !!ax[3]); if (s) s.scrollBy(ax[2] * 900 * dt, ax[3] * 900 * dt); }
    if (hit(A)) this.press();
    if (up(A)) this.lift();
    if (hit(B)) { this.drop(); if (this.g.ui.tDropOpen) this.g.ui.toggleTDrop(false); else if (walk) this.point = false; else tap('Escape'); }
    if (hit(START) && !walk) tap('Escape');
    if (hit(LB)) tap('ArrowLeft');
    if (hit(RB)) tap('ArrowRight');
  }
  list(top) {
    const out = [];
    for (const e of top.querySelectorAll(CAN)) {
      if (e.disabled || e.closest('[hidden]')) continue;
      const r = e.getBoundingClientRect(); if (r.width < 6 || r.height < 6) continue;
      const c = getComputedStyle(e); if (c.visibility === 'hidden' || c.pointerEvents === 'none') continue;
      out.push({ e, r, x: r.left + r.width / 2, y: r.top + r.height / 2 });
    }
    return out;
  }
  first(top) {
    const L = this.list(top), want = ['[data-guide="next"]', '.card', '.title-play', '.btn:not(.secondary):not(.small)', '.btn:not(.secondary)', '.u5-b:not(.gh)', '.u5-x', 'button'];
    for (const w of want) { const o = L.find((o) => o.e.matches(w) && this.seen1(o)); if (o) { this.move(o.x, o.y); return; } }
    this.move(innerWidth / 2, innerHeight / 2);
  }
  seen1(o) { const t = document.elementFromPoint(o.x, o.y); return !!t && (o.e.contains(t) || t.contains(o.e)); }
  // the D-pad: the nearest thing to press that way (a list scrolls along)
  step(top, dx, dy) {
    let best = null, bs = Infinity;
    const at = document.elementFromPoint(this.x, this.y)?.closest(CAN);
    for (const o of this.list(top)) {
      if (o.e === at || (at && (o.e.contains(at) || at.contains(o.e)))) continue;
      const a = dx ? (o.x - this.x) * dx : (o.y - this.y) * dy, b = dx ? Math.abs(o.y - this.y) : Math.abs(o.x - this.x);
      if (a < 4) continue;
      const s = a + b * 2.4; if (s >= bs) continue;
      const inside = o.x >= 0 && o.y >= 0 && o.x < innerWidth && o.y < innerHeight;
      if (inside && !this.seen1(o)) { const sc = this.scroller(o.e.parentElement, !dx); if (!sc) continue; const q = sc.getBoundingClientRect(); if (o.x > q.left && o.x < q.right && o.y > q.top && o.y < q.bottom) continue; } // (covered by something; scrolled out of its list is fine)
      best = o; bs = s;
    }
    if (!best) return;
    best.e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = best.e.getBoundingClientRect(); this.move(r.left + r.width / 2, r.top + r.height / 2); Audio.play('click');
  }
  scroller(e, vert = true) {
    for (; e && e !== document.body; e = e.parentElement) { const c = getComputedStyle(e); if (vert ? e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(c.overflowY) : e.scrollWidth > e.clientWidth + 2 && /auto|scroll/.test(c.overflowX)) return e; }
    return null;
  }
  move(x, y) {
    this.x = Math.max(2, Math.min(innerWidth - 2, x)); this.y = Math.max(2, Math.min(innerHeight - 2, y));
    if (this.el) this.el.style.transform = `translate(${Math.round(this.x)}px, ${Math.round(this.y)}px)`;
    if (this.held) this.fire('pointermove', this.held);
  }
  show() { if (this.el) return; this.el = document.createElement('div'); this.el.className = 'pad-dot'; document.body.appendChild(this.el); this.move(this.x, this.y); }
  hide() { if (this.el) { this.drop(); this.el.remove(); this.el = null; } }
  fire(type, el) {
    const o = { bubbles: true, cancelable: true, composed: true, view: window, clientX: this.x, clientY: this.y, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1 };
    el.dispatchEvent(new PointerEvent(type, { ...o, pointerId: 991, pointerType: 'mouse', isPrimary: true }));
  }
  press() {
    const el = document.elementFromPoint(this.x, this.y); if (!el) return;
    this.held = el; this.from = [this.x, this.y]; this.el?.classList.add('down');
    this.fire('pointerdown', el);
  }
  lift() {
    const el = this.held; if (!el) return;
    this.held = null; this.el?.classList.remove('down'); this.fire('pointerup', el);
    if (!el.isConnected || Math.hypot(this.x - this.from[0], this.y - this.from[1]) > 10) return;
    const s = el.closest('select, input, textarea');
    if (s?.tagName === 'SELECT') { s.selectedIndex = (s.selectedIndex + 1) % s.options.length; s.dispatchEvent(new Event('change', { bubbles: true })); return; }
    if (s && !/^(checkbox|radio|button|submit)$/.test(s.type)) { s.focus(); return; }
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: this.x, clientY: this.y }));
  }
  drop() { if (!this.held) return; const el = this.held; this.held = null; this.el?.classList.remove('down'); if (el.isConnected) this.fire('pointercancel', el); }
  // the keys written on buttons turn into the controller's
  labels() {
    for (const k of document.querySelectorAll('#ui .key, #ui .ult-btn .k, #ui .dash span')) { const t = k.textContent.trim(); if (k.dataset.was === undefined && KEYS[t]) { k.dataset.was = t; k.textContent = KEYS[t]; } }
  }
}
