// On-screen controls for phones and tablets: floating joystick + action buttons.
import { Input } from '../core/input.js';
import { Audio } from '../core/audio.js';
import { fireUlt } from '../systems/treefx.js';

const RADIUS = 46;     // joystick travel in CSS px
const DEADZONE = 0.14;

export class TouchControls {
  constructor(g, root) {
    this.g = g;
    this.el = document.createElement('div');
    this.el.id = 'touch';
    this.el.className = 'hidden';
    this.el.innerHTML = `
      <div class="stick-zone"></div>
      <div class="stick idle"><div class="knob"></div></div>
      <button class="tbtn pause-btn" aria-label="Pause">II</button>
      <button class="tbtn dash-btn" aria-label="Dash"><div class="cd"></div><span>DASH</span></button>
      <button class="tbtn act-btn" aria-label="Action"><b>!</b><span class="lbl"></span></button>`;
    root.insertBefore(this.el, root.querySelector('#prompt'));
    this.zone = this.el.querySelector('.stick-zone');
    this.stick = this.el.querySelector('.stick');
    this.knob = this.el.querySelector('.knob');
    this.act = this.el.querySelector('.act-btn');
    this.actLbl = this.el.querySelector('.act-btn .lbl');
    this.dashCd = this.el.querySelector('.dash-btn .cd');
    this.pid = null;
    this.bindStick();
    this.tap(this.act, () => Input.press('KeyE'));
    this.tap(this.el.querySelector('.dash-btn'), () => Input.press('Space'));
    this.tap(this.el.querySelector('.pause-btn'), () => {
      if (this.g.mode === 'town') { if (!this.g.modal) this.g.ui.showSettings(); return; } // (1.53; hidden in town: ⚙️ is next to the 📋 Menu)
      if (this.g.modal === 'pause') this.g.ui.closePause();
      else if (!this.g.modal) this.g.ui.openPause();
    });
    // (1.34) the ultimate's ★ button (the skill tree): its meter fills with hits; shown on any screen, touch or not
    this.ult = document.createElement('button');
    this.ult.className = 'tbtn ult-btn hidden';
    this.ult.setAttribute('aria-label', 'Ultimate');
    this.ult.innerHTML = '<div class="fill"></div><b>★</b><span class="k">Q</span>';
    root.insertBefore(this.ult, root.querySelector('#prompt'));
    this.ultFill = this.ult.querySelector('.fill');
    this.tap(this.ult, () => { if (!this.g.modal) fireUlt(this.g); });
    this.restStick();
    window.addEventListener('resize', () => { if (this.pid === null) this.restStick(); });
  }

  tap(el, fn) {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); Audio.unlock(); fn(); });
  }

  // (1.24) Some phones lose the stick's finger: its lift never reaches the stick, which then kept walking
  // the hero one way and ignored every new touch, for the rest of the run (Ofek's bug, after lots of
  // dashes). So: a new finger on the stick side always takes the stick over, the lift is heard anywhere
  // on the page, no finger left on the screen always lets go, and so does the app going to the background.
  bindStick() {
    const z = this.zone;
    z.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      Audio.unlock();
      // (1.85) one-handed play: a quick double tap on the walking side dashes, so the thumb never has to look for the button
      const now = performance.now(), t = this.tapped;
      if (t && now - t.at < 280 && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 60) { this.tapped = null; Input.press('Space'); }
      this.down = { at: now, x: e.clientX, y: e.clientY, id: e.pointerId };
      this.pid = e.pointerId;
      try { z.setPointerCapture(e.pointerId); } catch { /* not supported */ }
      this.ox = e.clientX; this.oy = e.clientY;
      this.stick.classList.remove('idle');
      this.placeStick(this.ox, this.oy);
      this.moveKnob(e.clientX, e.clientY);
    });
    z.addEventListener('pointermove', (e) => { if (e.pointerId === this.pid) this.moveKnob(e.clientX, e.clientY); });
    const end = (e) => {
      const d = this.down;
      if (d && d.id === e.pointerId) { const now = performance.now(); this.tapped = now - d.at < 200 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 14 ? { at: now, x: d.x, y: d.y } : null; this.down = null; }
      if (e.pointerId === this.pid) this.release();
    };
    z.addEventListener('pointerup', end);
    z.addEventListener('pointercancel', end);
    z.addEventListener('lostpointercapture', end);
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
    const none = (e) => { if (this.pid !== null && !e.touches.length) this.release(); };
    window.addEventListener('touchend', none, { capture: true, passive: true });
    window.addEventListener('touchcancel', none, { capture: true, passive: true });
    window.addEventListener('blur', () => this.release());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
  }
  // nobody holds the stick: the hero stops, the stick goes back to its corner
  release() {
    this.pid = null;
    Input.setStick(0, 0);
    this.restStick();
  }

  placeStick(x, y) { this.stick.style.left = `${x}px`; this.stick.style.top = `${y}px`; }
  restStick() {
    this.stick.classList.add('idle');
    this.placeStick(Math.max(90, window.innerWidth * 0.14), window.innerHeight - 110);
    this.knob.style.transform = 'translate(0px, 0px)';
  }
  moveKnob(x, y) {
    let dx = x - this.ox, dy = y - this.oy;
    const d = Math.hypot(dx, dy);
    // let the base trail the finger so you never run out of stick
    if (d > RADIUS * 1.35) {
      const k = (d - RADIUS * 1.35) / d;
      this.ox += dx * k; this.oy += dy * k;
      this.placeStick(this.ox, this.oy);
      dx = x - this.ox; dy = y - this.oy;
    }
    const len = Math.min(1, Math.hypot(dx, dy) / RADIUS);
    const a = Math.atan2(dy, dx);
    this.knob.style.transform = `translate(${Math.cos(a) * len * RADIUS}px, ${Math.sin(a) * len * RADIUS}px)`;
    if (len < DEADZONE) Input.setStick(0, 0);
    else {
      const m = Math.min(1, (len - DEADZONE) / (1 - DEADZONE) * 1.15);
      Input.setStick(Math.cos(a) * m, Math.sin(a) * m);
    }
  }

  setVisible(on) {
    this.el.classList.toggle('hidden', !on);
    this.release();
  }
  setAction(label) {
    this.act.classList.toggle('ready', !!label);
    this.actLbl.textContent = label ? label.replace(/^Enter the Wild$/, 'Go!').replace(/^Enter /, '').replace(/ \(searched\)| · opens later$/, '') : '';
  }
  // (1.34) the ★ button: hidden without an ultimate; the meter fills it, gold and pulsing when full, its time running out while on
  updateUlt() {
    const g = this.g, U = g.ult, show = !!U && (g.mode === 'world') && !g.scene;
    if (this.ultShown !== show) { this.ultShown = show; this.ult.classList.toggle('hidden', !show); }
    if (!show) return;
    const f = U.on ? U.t / U.dur : U.m / U.need, key = `${U.on}|${Math.round(f * 50)}|${U.m >= U.need}|${U.auto}`;
    if (this.ultKey === key) return;
    this.ultKey = key;
    this.ultFill.style.height = `${Math.round(f * 100)}%`;
    this.ult.classList.toggle('ready', !U.on && U.m >= U.need);
    this.ult.classList.toggle('on', U.on);
    this.ult.style.setProperty('--uc', U.color);
    this.ult.querySelector('.k').textContent = U.auto ? 'AUTO' : this.g.touchMode ? '' : 'Q';
  }
  update() {
    const P = this.g.player;
    if (!P) return;
    const frac = P.dashCd > 0 ? P.dashCd / (2 * P.stats.cooldown) : 0;
    this.dashCd.style.height = `${Math.round(frac * 100)}%`;
  }
}
