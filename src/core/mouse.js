// (1.67) The mouse in the world, on a computer: hold the left button and the hero walks toward the cursor for as long as you
// hold it (he never walks on his own), the right button dashes that way, and a click on the door, chest or person the speech
// bubble is about does what E does. Fingers never come here: touch screens have the stick (ui/touch.js).
import { Input } from './input.js';
import { Audio } from './audio.js';

const NEAR = 5, FULL = 20; // world px from the hero: he stands still inside NEAR, and walks at full speed from FULL on

export class Mouse {
  constructor(g) {
    this.g = g; this.held = false; this.over = false; this.x = this.y = -1;
    g.canvas.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { this.x = e.clientX; this.y = e.clientY; if (this.held && !(e.buttons & 1)) this.stop(); } }, { passive: true });
    window.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 0) this.stop(); });
    window.addEventListener('pointercancel', () => this.stop());
    window.addEventListener('blur', () => this.stop());
  }
  // walking around, with nothing open over the world
  free() {
    const g = this.g, u = g.ui;
    return !g.touchMode && ['world', 'house', 'town'].includes(g.mode) && !g.modal && !g.scene && !u.guide && !u.modalKind && u.walking();
  }
  // from the hero's body to the cursor, in world px
  aim() {
    const g = this.g, P = g.player, p = g.worldToScreen(P.x, P.y - 8), s = g.view.scale;
    const dx = (this.x - p.x) / s, dy = (this.y - p.y) / s;
    return { dx, dy, d: Math.hypot(dx, dy) };
  }
  // is the cursor on what the speech bubble is about (the bubble, or the door, chest or person under it)?
  onUse() {
    const g = this.g, u = g.ui, a = u.promptAt;
    if (!a || !u.promptLabel || u.promptLabel === 'Leave') return false;
    const p = g.worldToScreen(a.x, a.y), s = g.view.scale, dx = (this.x - p.x) / s, dy = (this.y - p.y) / s;
    const w = g.mode === 'town' && !g.townRoom && !/^Talk/.test(u.promptLabel) ? 40 : 18; // (a building in town is wide)
    return Math.abs(dx) < w && dy > -26 && dy < 34;
  }
  down(e) {
    if (e.pointerType !== 'mouse') return;
    this.x = e.clientX; this.y = e.clientY;
    if (!this.free()) return;
    Audio.unlock();
    if (e.button === 2) {
      const a = this.aim();
      if (a.d > NEAR) this.g.player.faceAngle = Math.atan2(a.dy, a.dx);
      Input.press('Space');
    } else if (e.button === 0) {
      if (this.onUse()) { Input.press('KeyE'); return; }
      this.held = true;
    }
  }
  stop() { if (!this.held) return; this.held = false; Input.setStick(0, 0); }
  tick() {
    if (this.x < 0) return; // no mouse yet
    const free = this.free(), over = free && !this.held && this.onUse();
    if (over !== this.over) { this.over = over; this.g.canvas.style.cursor = over ? 'pointer' : ''; }
    if (!this.held) return;
    if (!free) { this.stop(); return; } // a card, a talk or a menu opened: the hero stops
    const { dx, dy, d } = this.aim(), m = Math.min(1, Math.max(0, (d - NEAR) / (FULL - NEAR)));
    if (m <= 0) Input.setStick(0, 0); else Input.setStick(dx / d * m, dy / d * m);
  }
}
