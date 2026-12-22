// Draws the five town walls, each in summer and under snow (tools/town_wall_draw.mjs), and packs them: node tools/town_wall.mjs
// writes assets/sprites/town/wall_<level>.png and wall_<level>w.png and src/content/town_wall_sheet.js; then
// python tools/town_wall_webp.py turns the pictures into webp.
import fs from 'node:fs'; import zlib from 'node:zlib';
import { renderWall, wallPiece, KINDS } from './town_wall_draw.mjs';
import { TOWN_W, TOWN_H, WALL, GATE_HALF, wallLine } from '../src/content/town_plan.js';
const U = 32, ROW = 16, W = 1024, out = new URL('../assets/sprites/town/', import.meta.url);
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }), crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const n = Buffer.alloc(4), e = Buffer.alloc(4), q = Buffer.concat([Buffer.from(t), d]); n.writeUInt32BE(d.length); e.writeUInt32BE(crc(q)); return Buffer.concat([n, q, e]); };
const sheets = {}, tall = {}, thick = {}, line = wallLine(1440).map(([x, y]) => [x * U, y * U]);
const pick = process.argv[2] ? process.argv[2].split(',').map(Number) : [1, 2, 3, 4, 5]; // (some levels only: to try things out)
for (const level of pick) {
  const K = KINDS[level], over = K.high + (K.roof ? 3 + K.rise : K.kind === 'logs' ? 14 : 17);
  tall[level] = over / 2; thick[level] = K.thick / 2;
  // no wall in the north and the south gate (the wooden ones of Lv 1 and 2 are narrower: the wall comes right up to their posts)
  const half = (level < 3 ? 1.62 : GATE_HALF) * U, open = (x) => Math.abs(x - WALL.x * U) < half;
  const both = {};
  for (const snow of [false, true]) {
    const R = renderWall({ W: TOWN_W * U, H: TOWN_H * U, line, level, snow, open });
    // rows of 8 world px. In the north everything in town stands in front of the wall, in the south behind it: a row counts
    // as standing at its own far edge (north) or near edge (south)
    for (let y = 0; y < R.H; y += ROW) for (const [k, a, b] of [[0, 0, WALL.x * U], [1, WALL.x * U, R.W]]) { const p = wallPiece(R, y, y + ROW, a, b); if (p) ((both[y * 2 + k] ||= { foot: (y < WALL.y * U ? y : y + ROW) / 2 })[snow ? 'w' : 's'] = p); }
  }
  const list = Object.values(both);
  for (const w of ['s', 'w']) {
    let x = 0, y = 0, high = 0; const have = list.filter((p) => p[w]).map((p) => p[w]);
    for (const p of [...have].sort((a, b) => b.h - a.h)) { if (x + p.w > W) { x = 0; y += high + 1; high = 0; } p.sx = x; p.sy = y; x += p.w + 1; high = Math.max(high, p.h); }
    const H = y + high + 1, buf = Buffer.alloc(W * H * 4);
    for (const p of have) for (let j = 0; j < p.h; j++) Buffer.from(p.data.buffer, j * p.w * 4, p.w * 4).copy(buf, ((p.sy + j) * W + p.sx) * 4);
    const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 6; const raw = Buffer.alloc((W * 4 + 1) * H); for (let j = 0; j < H; j++) buf.copy(raw, j * (W * 4 + 1) + 1, j * W * 4, (j + 1) * W * 4);
    fs.writeFileSync(new URL(`wall_${level}${w === 'w' ? 'w' : ''}.png`, out), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
  }
  const box = (p) => (p ? [p.sx, p.sy, p.w, p.h, p.x, p.y] : 0);
  sheets[level] = list.map((p) => [p.foot, box(p.s), box(p.w)]);
  console.log('wall', level, list.length, 'pieces');
}
fs.writeFileSync(new URL('../src/content/town_wall_sheet.js', import.meta.url), `// (1.75) The town wall's pieces, made by tools/town_wall.mjs, one kind of wall per level of the Gatehouse: [the row of ground\n// it stands on (world px), its picture in assets/sprites/town/wall_<level>.webp, the same under snow in wall_<level>w.webp];\n// a picture is [x, y, w, h in the sheet, where it goes in town (art px, 2 to a world px)] or 0.\nexport const WALLS = {\n${Object.entries(sheets).map(([l, L]) => `  ${l}: ${JSON.stringify(L)},`).join('\n')}\n};\n// how tall the wall is and how thick (world px), by level\nexport const WALL_TALL = ${JSON.stringify(tall)};\nexport const WALL_THICK = ${JSON.stringify(thick)};\n`);
