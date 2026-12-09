// (1.26) The gate map: all 16 gate levels on one road that spirals out from Hearthvale, in the order they
// open (North, East, South, West, then North a level up, out to West Lv 4). The owner's sketch, Dec 9:
// boxes round the town with arrows going round and outwards. The team screen shows a small copy (tap it),
// and the big one is a pop-up where you tap a gate to pick it (town_ui: gateChooser, showGateMap).
import { Meta } from '../systems/meta.js';
import { GATE_SIDES, GATE_COLOR, GATE_MAX, gateSide, gateLevel, gateName, tierMult } from '../content/gates.js';

const C = 180;    // the middle of the 360 x 360 picture
const R0 = 34;    // how far out North Lv 1 is
const DR = 7.5;   // how much further out each next gate is (a lap, 30)
const BOX = 24;   // a gate's box
const f = (n) => +n.toFixed(1);
// a point on the road: u runs 0 (North Lv 1) to 15 (West Lv 4), a quarter turn clockwise for each gate
const pt = (u) => { const a = ((90 * u - 90) * Math.PI) / 180, r = R0 + DR * u; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
function road(u0, u1) {
  const n = Math.max(2, Math.ceil((u1 - u0) / 0.04));
  let d = '';
  for (let i = 0; i <= n; i++) { const [x, y] = pt(u0 + ((u1 - u0) * i) / n); d += `${i ? 'L' : 'M'}${f(x)} ${f(y)}`; }
  return d;
}
// a small arrowhead on the road at u, pointing the way the gates open
function arrow(u, cls) {
  const [x, y] = pt(u), [x2, y2] = pt(u + 0.02), a = Math.atan2(y2 - y, x2 - x), s = 4.5;
  const p = (dx, dy) => `${f(x + dx * Math.cos(a) - dy * Math.sin(a))},${f(y + dx * Math.sin(a) + dy * Math.cos(a))}`;
  return `<polygon class="${cls}" points="${p(s, 0)} ${p(-s, -s * 0.85)} ${p(-s, s * 0.85)}"/>`;
}

// won, next (open and not won yet: the newest in the circle) or locked
export const gateState = (t) => (Meta.tierWon(t) ? 'won' : Meta.tierOpen(t) ? 'next' : 'locked');

// What a gate level is, in words: where it stands and how tough it is
export function gateInfo(t) {
  const st = gateState(t), m = tierMult(t), x = (v) => `×${v >= 10 ? Math.round(v).toLocaleString() : +v.toFixed(1)}`;
  const status = st === 'won' ? 'Won ✓ · Play it again any time'
    : st === 'next' ? (t < GATE_MAX ? `Win it to open the ${gateName(t + 1)}` : 'The last gate: win it to conquer them all')
    : `Opens after the ${gateName(t - 1)}`;
  return { st, status, tough: t ? `Monsters ${x(m.hp)} health, ${x(m.dmg)} damage · ${x(m.coins)} coins` : 'The first gate: monsters as they come' };
}

export function gateMapSVG({ mini = false, picked = Meta.pickedTier() } = {}) {
  const next = Meta.nextTier(), reach = Math.min(next, GATE_MAX); // the road is walked up to the newest gate
  let s = `<svg class="gm-svg${mini ? ' mini' : ''}" viewBox="0 0 ${2 * C} ${2 * C}" aria-hidden="${mini}">`;
  s += `<path class="gm-road done" d="${road(-0.5, reach)}"/>`;
  if (reach < GATE_MAX) s += `<path class="gm-road todo" d="${road(reach, GATE_MAX)}"/>`;
  if (!mini) for (let t = 0; t < GATE_MAX; t++) s += arrow(t + 0.5, t < next ? 'gm-arw done' : 'gm-arw');
  // Hearthvale in the middle, and the four gates' names round the outside
  s += `<circle class="gm-town" cx="${C}" cy="${C}" r="17"/>`;
  if (!mini) {
    s += `<text class="gm-town-t" x="${C}" y="${C + 5}">🏠</text>`;
    const at = { north: [C, 13], east: [2 * C - 2, C - 18], south: [C, 2 * C - 4], west: [2, C - 18] }, anchor = { north: 'middle', east: 'end', south: 'middle', west: 'start' }; // East and West sit above their row of gates
    for (const side of GATE_SIDES) s += `<text class="gm-side" x="${at[side][0]}" y="${at[side][1]}" text-anchor="${anchor[side]}" fill="${GATE_COLOR[side]}">${side[0].toUpperCase() + side.slice(1)}</text>`;
  }
  for (let t = 0; t <= GATE_MAX; t++) {
    const [x, y] = pt(t), st = gateState(t), h = BOX / 2;
    const tap = mini ? '' : ` data-mact="gm-pick" data-t="${t}" role="button" aria-label="${gateName(t)}${st === 'won' ? ', won' : st === 'next' ? ', next' : ', locked'}"`;
    s += `<g class="gm-node ${st}${t === picked ? ' sel' : ''}" style="--gc:${GATE_COLOR[gateSide(t)]}"${tap}>`
      + (mini ? '' : `<circle class="gm-hit" cx="${f(x)}" cy="${f(y)}" r="16"/>`)
      + `<rect x="${f(x - h)}" y="${f(y - h)}" width="${BOX}" height="${BOX}" rx="5"/>`
      + (mini ? '' : `<text x="${f(x)}" y="${f(y + 4.5)}">${st === 'locked' ? '🔒' : gateLevel(t)}</text>`)
      + '</g>';
  }
  return `${s}</svg>`;
}
