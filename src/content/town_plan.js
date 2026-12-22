// (1.75) Hearthvale's ground plan, shared by the town (world/town.js) and the tool that draws its wall (tools/town_wall.mjs).
// In tiles (16 px), from the town's top left.
export const TOWN_W = 58, TOWN_H = 49;
// The wall's middle line: a circle (wide as the picture is wide), open only at the north and the south gate. At the west and the
// east gate it goes on over the road, between two of its towers (sideGate in world/town.js): everything is drawn from the front,
// so a gate in a wall that runs up and down can only be seen from the side.
export const WALL = { x: 29, y: 25.5, rx: 26, ry: 19.9 };
export const GATE_HALF = 2.2; // half the opening at a gate
// where the four gates stand: the foot of the north and the south one, the middle of the road at the west and the east one
export const GATES_AT = { north: [29, 6.9], south: [29, 46.4], west: [3.1, 23.7], east: [54.9, 23.7] };

// How far a place is outside the wall's middle line, in tiles (less than 0: inside)
export function outside(x, y) {
  const u = (x - WALL.x) / WALL.rx, v = (y - WALL.y) / WALL.ry, g = Math.hypot(u / WALL.rx, v / WALL.ry);
  return g < 1e-6 ? -WALL.ry : (u * u + v * v - 1) / (2 * g);
}
// from a place inside, how far it is to the wall's middle line in a direction
function reach(x, y, dx, dy) { let a = 0, b = 60; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (outside(x + dx * m, y + dy * m) < 0) a = m; else b = m; } return a; }
export const wallTop = (x) => (outside(x, WALL.y) >= 0 ? WALL.y : WALL.y - reach(x, WALL.y, 0, -1));
export const wallBottom = (x) => (outside(x, WALL.y) >= 0 ? WALL.y : WALL.y + reach(x, WALL.y, 0, 1));
// half the town's width at a height (0: above or below the town)
export const wallHalf = (y) => { let a = 0; for (let x = 0; x <= WALL.rx + 1; x += 0.125) if (outside(WALL.x + x, y) < 0) a = x; return a && a + reach(WALL.x + a, y, 1, 0); };
// the middle line itself, once around: n points
export const wallLine = (n) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2, dx = Math.cos(t), dy = Math.sin(t), r = reach(WALL.x, WALL.y, dx, dy); return [WALL.x + dx * r, WALL.y + dy * r]; });
