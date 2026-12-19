// (1.67) The game on a computer: the menus, the run's numbers and the tips were made for a phone held in the hand, so on a
// big screen they came out tiny. Here they grow with the window (--big, styles.css: html.big). The world is not touched:
// Game.resize already fits it to the screen.
// A phone or a tablet never gets this: its main pointer is a finger, and a phone is never 1000 wide and 560 high at once.
const ROOM_W = 1000, ROOM_H = 560; // the least room (in the menus' own pixels) a page is left with
export const isComputer = () => !window.matchMedia('(pointer: coarse)').matches;
const canZoom = () => !!window.CSS?.supports?.('zoom', '1.5');

// how many times bigger everything in #ui is drawn: 1 on every phone and tablet, 1.9 on a 1920x1080 screen
export function bigScale(W = window.innerWidth, H = window.innerHeight) {
  if (!isComputer() || !canZoom()) return 1;
  return Math.max(1, Math.floor(Math.min(W / ROOM_W, H / ROOM_H) * 20) / 20);
}
export function applyBig() {
  const k = bigScale(), el = document.documentElement;
  el.classList.toggle('big', k > 1);
  if (k > 1) el.style.setProperty('--big', String(k)); else el.style.removeProperty('--big');
  return k;
}

// Older browsers (and Safari) measure a zoomed element in its own pixels instead of the screen's: put both into screen pixels
let own = null;
export function screenRect(el, k) {
  const r = el.getBoundingClientRect();
  if (k <= 1) return r;
  if (own === null || own.k !== k) own = { k, v: document.getElementById('ui').getBoundingClientRect().width < window.innerWidth / k + 2 };
  if (!own.v) return r;
  const z = k * (el.closest('#select, #modal, #guide') ? +getComputedStyle(document.documentElement).getPropertyValue('--uizoom') || 1 : 1);
  return { left: r.left * z, top: r.top * z, right: r.right * z, bottom: r.bottom * z, width: r.width * z, height: r.height * z, x: r.left * z, y: r.top * z };
}
