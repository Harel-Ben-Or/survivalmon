// (1.75) The town wall, as one real wall: a thick ring worked out pixel by pixel instead of being put together from pieces.
// It is a height map seen from the front and a little above, like everything in the game: each spot of ground in the ring
// has a height, its top is drawn that much higher up, and where the height drops towards you there is a face. So the curve
// is smooth, the stones run along it, and every part hides what is behind it. Five kinds, one per level of the Gatehouse,
// each in its own gate's colors, and each once more under snow. Everything in art px (2 to a world px).
// Plain numbers, no canvas: tools/town_wall.mjs runs it, cuts the picture into rows of ground (so people and trees stand in
// front or behind), and packs them.
const TAU = Math.PI * 2;
const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const smooth = (x, y, n) => { const fx = x / n, fy = y / n, ix = Math.floor(fx), iy = Math.floor(fy), s = (t) => t * t * (3 - 2 * t), u = s(fx - ix), v = s(fy - iy); return (hash(ix, iy) * (1 - u) + hash(ix + 1, iy) * u) * (1 - v) + (hash(ix, iy + 1) * (1 - u) + hash(ix + 1, iy + 1) * u) * v; };

const BASE = [
  [0, 0, 0],                                                                            // 0 nothing
  [23, 16, 15], [70, 54, 48],                                                           // 1 outline, 2 dark line
  [255, 251, 232], [247, 238, 199], [240, 228, 184], [226, 210, 164], [201, 180, 138], [160, 136, 117], // 3..8 stone, light to dark
  [148, 125, 104], [122, 102, 90],                                                      // 9, 10 joints
  [217, 200, 160], [190, 170, 132], [150, 130, 104],                                     // 11..13 the walkway
  [22, 74, 34], [38, 112, 48], [66, 150, 60], [112, 190, 84],                            // 14..17 ivy
  [92, 58, 40], [128, 84, 54], [58, 36, 28],                                             // 18..20 timber
  [214, 110, 58], [190, 86, 44], [156, 64, 38], [236, 146, 88], [112, 42, 30],           // 21..25 roof tiles (24 light, 25 the edge)
  [16, 12, 16],                                                                          // 26 the dark under a roof
  [255, 208, 92], [206, 140, 36],                                                        // 27, 28 gold
  [44, 24, 22], [84, 47, 34], [112, 66, 42], [140, 88, 52], [172, 116, 68],              // 29..33 logs, dark to light
  [30, 104, 58], [20, 74, 44],                                                           // 34, 35 the banners
  [250, 253, 255], [226, 239, 252], [196, 217, 243], [160, 188, 224], [108, 142, 188],   // 36..40 snow, light to its blue edge
  [214, 236, 252],                                                                       // 41 ice
];
const OUT = 1, LINE = 2, HI = 3;
const GREY = { 3: [240, 225, 205], 4: [214, 191, 170], 5: [205, 181, 161], 6: [190, 164, 147], 7: [168, 140, 129], 8: [142, 104, 108], 9: [139, 106, 109], 10: [118, 86, 92], 11: [194, 169, 152], 12: [168, 141, 131], 13: [140, 110, 110] };
const TAN = { 3: [232, 204, 154], 4: [210, 172, 118], 5: [199, 159, 105], 6: [184, 142, 92], 7: [166, 120, 80], 8: [128, 86, 58], 9: [118, 78, 52], 10: [98, 62, 44] };
// one kind of wall per level of the Gatehouse
export const KINDS = {
  1: { kind: 'logs', thick: 7, high: 40, ivy: false },                                                                                // sharpened logs
  2: { kind: 'logs', roof: 1, thick: 24, high: 42, foot: 15, rise: 15, ivy: false, pal: { ...TAN, 21: [134, 80, 46], 22: [112, 62, 38], 23: [78, 40, 26], 24: [166, 108, 64], 25: [58, 30, 22] } }, // logs on a stone foot, a shingle roof
  3: { kind: 'stone', thick: 34, high: 50, ivy: true, pal: GREY },                                                                       // a stone wall with teeth
  4: { kind: 'stone', roof: 1, thick: 36, high: 52, rise: 22, ivy: true, pal: { ...GREY, 21: [186, 78, 56], 22: [160, 60, 46], 23: [122, 42, 36], 24: [214, 112, 82], 25: [86, 28, 28] } },          // a covered walk with dark red tiles
  5: { kind: 'stone', roof: 1, thick: 36, high: 58, rise: 24, ivy: true, gold: 1, flags: 1 },                                              // the great wall: light stone, bright tiles, a golden ridge, banners
};

// W, H: the picture; line: the wall's middle line, once around (points, clockwise on the screen, any closed shape);
// open(x, y): no wall there (the gates); snow: how it looks in winter
export function renderWall({ W, H, line, level = 5, open = () => false, snow = false }) {
  const K = KINDS[level], { kind, thick, high, rise = 24, foot = 0 } = K, roof = !!K.roof, logs = kind === 'logs', PAL = BASE.map((c, i) => K.pal?.[i] || c);
  const half = thick / 2, eave = (roof ? 5 : 0) + (snow && roof ? 1 : 0), reach = half + eave;
  // for every spot near the line: how far across the wall it is (less than 0: inside), how far along, and which way out is there
  const across = new Float32Array(W * H).fill(1e9), alongs = new Float32Array(W * H), out = new Float32Array(W * H), R = Math.ceil(reach) + 4;
  let round = 0;
  for (let i = 0; i < line.length; i++) {
    const [ax, ay] = line[i], [bx, by] = line[(i + 1) % line.length], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / 0.3)), nx = (by - ay) / L, ny = -(bx - ax) / L;
    for (let k = 0; k < n; k++) {
      const px = ax + ((bx - ax) * k) / n, py = ay + ((by - ay) * k) / n, s = round + (L * k) / n;
      for (let y = Math.max(0, Math.floor(py - R)); y <= Math.min(H - 1, py + R); y++) for (let x = Math.max(0, Math.floor(px - R)); x <= Math.min(W - 1, px + R); x++) {
        const dx = x - px, dy = y - py, d = Math.hypot(dx, dy), j = y * W + x;
        if (d < Math.abs(across[j])) { across[j] = dx * nx + dy * ny < 0 ? -d : d; alongs[j] = s; out[j] = nx; }
      }
    }
    round += L;
  }
  const fit = (n) => round / Math.round(round / n), tooth = fit(17), brick = fit(23), post = fit(30), log = fit(roof ? 9 : 12);
  const pic = new Uint8Array(W * H), deep = new Int16Array(W * H), what = new Uint8Array(W * H), len = new Uint16Array(W * H); // color, the ground row it stands on, 1 top 2 face 3 roof 4 snow, along
  const PAR = 7, TOOTH = 10; // the parapet's height over the walkway, and a tooth's over that
  const pile = (s, d) => Math.round(3 + smooth(s, d + 40, 13) * 4); // how thick the snow lies
  const cap = (s, d) => (roof ? pile(s, d) : logs ? 4 : Math.round(3 + smooth(s, 5, 9) * 1.4));
  const row = (y, R) => { // height, distance across (-half inside .. half outside) and along, for a row
    R.h.fill(0);
    for (let x = 0; x < W; x++) {
      const d = across[y * W + x];
      if (Math.abs(d) > reach || open(x, y)) continue;
      const s = alongs[y * W + x]; let h;
      if (roof) h = high + 3 + (1 - Math.abs(d) / reach) * rise;
      else if (logs) { const l = s / log, f = Math.abs((l % 1) * 2 - 1); h = high + Math.floor(hash(Math.floor(l), 7) * 5) + (1 - f) * 11; } // each log ends in a point
      else { const e = half - Math.abs(d); h = e < 7 ? high + PAR + ((s / tooth) % 1 < 0.6 ? TOOTH : 0) : high; }
      if (snow) h += cap(s, d);
      R.d[x] = d; R.s[x] = s; R.h[x] = Math.round(h);
    }
    return R;
  };
  const newRow = () => ({ h: new Uint8Array(W), d: new Float32Array(W), s: new Float32Array(W) });
  const put = (x, y, c, dy, k, s) => { if (y < 0 || y >= H) return; const i = y * W + x; pic[i] = c; deep[i] = dy; what[i] = k; len[i] = s; };
  const courses = (z, s, ds, nx, tall, hgt) => { // rows of stones; 0: nothing special here
    const line = Math.abs(ds) <= 2.2, course = Math.floor(z / tall), zi = z - course * tall; // where the wall runs almost straight at you, its rows are only shades
    const off = (course & 1) * brick * 0.5 + (hash(course, 5) - 0.5) * 7, b = Math.floor((s + off) / brick), b0 = Math.floor((s - ds + off) / brick);
    if (zi === 0 && line) return nx > 0.45 ? 10 : 9;
    if (!line) return Math.min(7, 4 + (course & 1) + (nx > 0.55 ? 2 : nx > 0.2 ? 1 : 0));
    if (b !== b0) return nx > 0.45 ? 10 : 9;
    const r = hash(b, course), low = (1 - z / hgt) * 0.35;
    let t = Math.min(7, Math.round(4 + (r < 0.34 ? 1 : 0) + (r > 0.94 ? 1 : 0) + (r * 0.7 + low > 0.74 ? 1 : 0) + (nx > 0.55 ? 1.6 : nx > 0.2 ? 1 : 0)));
    if (zi === tall - 1 && t < 7) t -= 1; // the light on each stone's upper edge
    if (zi === 1 && t < 7) t += 1;
    return Math.max(HI, Math.min(8, t));
  };
  const timber = (z, s, ds, nx) => { // logs side by side, with two beams across them
    const l = s / log, f = l % 1, steep = Math.abs(ds) > 3, beam = (z - foot) % 24;
    if (z - foot > 6 && beam >= 10 && beam < 15) return beam === 10 ? 29 : beam === 14 ? 33 : hash(Math.floor(s / 46), 3) > 0.5 ? 32 : 31;
    if (steep) return 30 + (Math.floor(l) & 1) + (nx > 0.4 ? 0 : 1);
    const t = f < 0.13 ? 29 : f < 0.3 ? 31 : f < 0.6 ? 33 : f < 0.84 ? 32 : 30;
    return Math.max(29, t - (nx > 0.45 && t > 30 ? 1 : 0) - (hash(Math.floor(l), Math.floor(z / 5)) > 0.9 ? 1 : 0));
  };
  // ------------------------------------------------------------ the face at height z
  const face = (x, y, z, s, d, ds) => {
    const nx = out[y * W + x] * (d < 0 ? -1 : 1); // which way it faces, left or right
    if (snow) {
      const drift = 2 + smooth(s, 9, 26) * 8 + smooth(s, 2, 7) * 3; // snow blown against the foot
      if (z < drift) return z > drift - 1.6 ? 36 : z < 2 ? 38 : 37;
      const top = roof ? high + 2 : logs ? high - 4 : high + PAR, ice = hash(Math.floor(s / 2.4), 77), long = roof && ice > 0.6 ? (ice - 0.6) * 24 : 0; // icicles hang from a roof
      if (z < top && top - z <= long) return top - z > long - 2 ? 38 : 41;
    }
    if (z === 0) return OUT;
    if (z <= 2) return logs && !foot ? 29 : 8;
    if (logs) return z < foot ? courses(z, s, ds, nx, 7, foot + 6) : z === foot && foot ? 29 : timber(z, s, ds, nx);
    if (roof && z > high - 18) { // the open timber walk under the roof
      const p = (s / post) % 1, pw = 4 / post;
      if (z > high - 1) return 20;
      if (p < pw) return p < pw * 0.4 ? 19 : 18;
      if (z > high - 4) return 18;
      if (z < high - 14) return z === high - 15 ? 19 : 18;
      return z < high - 11 ? 20 : 26;
    }
    if (K.flags) { // banners under the walk, one every few posts
      const c = (s / (post * 5)) % 1, off = (c - 0.5) * post * 5, w = 5.5, zt = high - 19, zb = zt - 19 + Math.abs(off) * 0.9;
      if (Math.abs(off) < w && z <= zt && z > zb && Math.abs(ds) < 2.5) return Math.abs(off) > w - 1.2 || z > zt - 1 || z < zb + 1.6 ? 27 : Math.abs(off) < 2 && z < zt - 5 && z > zt - 10 ? 27 : off > 1.5 ? 35 : 34;
    }
    if (!roof && z >= high) { // the teeth and their parapet: big plain stones
      if (z === high) return 9;
      return nx > 0.45 ? 6 : nx > 0.1 ? 5 : 4;
    }
    if (!roof && z >= high - 6) return z === high - 1 ? HI : z === high - 6 ? 10 : nx > 0.45 ? 6 : 5; // the ledge under the parapet
    if (!roof && z === high - 7) return 8; // its shadow
    return courses(z, s, ds, nx, 9, high);
  };
  const top = (x, y, h, s, d, ds) => {
    if (snow) { // soft white, a little blue where it rounds off
      const e = reach - Math.abs(d), n = smooth(s, d * 2 + 90, 8), away = out[y * W + x] * (d < 0 ? -1 : 1) > 0.45;
      if (!roof && !logs) return h > high + 6 ? (e < 1.2 ? 38 : 36) : n > 0.7 ? 38 : 37;
      if (roof) return e < 1.4 ? 39 : e < 3.4 ? 38 : n > 0.8 && e < 12 ? 38 : n > 0.62 || away ? 37 : 36;
      return e < 1.5 ? 38 : 36;
    }
    if (roof) {
      const k = (reach - Math.abs(d)) / 4.6, r = Math.floor(k), f = k - r, sc = logs ? 7 : 8, sh = (r & 1) * sc * 0.5, col = Math.floor((s + sh) / sc), c0 = Math.floor((s - ds + sh) / sc), dim = out[y * W + x] * (d < 0 ? -1 : 1) > 0.45 ? 1 : 0;
      if (Math.abs(d) < 1.3) return K.gold ? (Math.floor(s / 6) & 1 ? 27 : 28) : 24;
      if (f < 0.24) return 23; // each row's lower edge
      if (col !== c0 && Math.abs(ds) < 4 && f < 0.75) return 23;
      const h1 = hash(col, r + (d < 0 ? 50 : 0));
      return f > 0.78 && !dim ? 24 : h1 > 0.72 ? 22 + dim : 21 + dim;
    }
    if (logs) return (s / log) % 1 < 0.5 ? 33 : 32;
    if (h > high) return h > high + PAR ? HI : 5; // a tooth's top, the parapet between
    const flag = Math.floor(s / 14), f0 = Math.floor((s - ds) / 14), lane = d > 0 ? 1 : 0;
    if ((flag !== f0 && Math.abs(ds) < 5) || Math.abs(d) < 0.6) return 12;
    return hash(flag, lane) > 0.75 ? 12 : 11;
  };
  // ------------------------------------------------------------ back to front, row by row
  let A = row(0, newRow()), B = newRow();
  for (let y = 0; y < H - 1; y++) {
    row(y + 1, B);
    for (let x = 0; x < W; x++) {
      const h = A.h[x];
      if (!h) continue;
      const s = A.s[x], d = A.d[x], n = B.h[x], ds = x && A.h[x - 1] ? s - A.s[x - 1] : 0, white = snow ? h - cap(s, d) : 999; // over this height it is snow
      put(x, y - h, top(x, y, h, s, d, ds), y, snow ? 4 : roof ? 3 : 1, s);
      if (h > n) for (let z = h - 1; z >= n; z--) {
        const slope = d + (Math.abs(B.d[x]) > Math.abs(d) ? 1 : -1) * ((h - z) / (h - n)) * (d < 0 ? -1 : 1);
        if (z >= white) put(x, y - z, roof && n > 0 ? top(x, y, h, s, slope, ds) : z > white + 1 ? 38 : 39, y, 4, s); // the edge of the snow
        else if (roof && n > 0) put(x, y - z, top(x, y, h, s, slope, ds), y, snow ? 4 : 3, s); // the roof's slope towards you
        else if (roof && z > high + 1) put(x, y - z, z > high + 2 ? 25 : 20, y, 3, s); // its edge
        else put(x, y - z, face(x, y, z, s, d, ds), y, 2, s);
      }
    }
    [A, B] = [B, A];
  }
  // ------------------------------------------------------------ the outlines: round the wall, and where one part stands before another
  const src = pic.slice(), EDGE = (i) => (what[i] === 4 || pic[i] >= 36 ? 40 : OUT); // (snow has a soft blue edge)
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (!src[i]) continue;
    if (snow && what[i] === 2 && deep[i] - y < 3) continue; // (snow at the foot runs out into the snow on the ground)
    if (!src[i - 1] || !src[i + 1] || !src[i - W] || !src[i + W]) { pic[i] = EDGE(i); continue; }
    const D = deep[i], up = D - deep[i - W], round_ = (what[i] === 3 || what[i] === 4) && (what[i - W] === 3 || what[i - W] === 4) && roof;
    if (up > 4 && what[i] !== 2 && !round_) { pic[i] = what[i] === 4 ? 39 : OUT; continue; }
    if (what[i] === 1 && ((D - deep[i - 1] > 7 && what[i - 1]) || (D - deep[i + 1] > 7 && what[i + 1]))) pic[i] = LINE;
    if (what[i] === 2 && ((D - deep[i - 1] > 9 && what[i - 1] !== 2) || (D - deep[i + 1] > 9 && what[i + 1] !== 2))) pic[i] = EDGE(i); // a tooth's side
  }
  // ------------------------------------------------------------ ivy: single plants that hang from the ledge in strands of leaves; tufts at the foot
  const LEAF = [[15, 16, 17, 16, 15], [14, 16, 16, 15, 14], [14, 15, 15, 14, 14], [15, 14, 14, 15, 16]];
  if (K.ivy && !snow) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (what[i] !== 2 || pic[i] === OUT) continue;
    const z = deep[i] - y, cell = Math.floor(len[i] / 74), a = hash(cell, 71);
    if (a > 0.3 || z > high - (roof ? 17 : 1) || pic[i] === 27 || pic[i] >= 34) continue; // one stretch in three has a plant
    const mid = (cell + 0.3 + hash(cell, 72) * 0.4) * 74, wide = 9 + hash(cell, 73) * 13, off = len[i] - mid, strand = Math.floor((off + 60) / 4);
    if (Math.abs(off) > wide) continue;
    const drop = high - z, hang = (0.35 + hash(cell, 74) * 0.55) * high * (1 - (Math.abs(off) / wide) ** 2 * 0.75) * (0.55 + hash(strand, cell) * 0.6);
    if (drop > hang) continue;
    const row4 = Math.floor(drop / 4), lx = ((Math.floor(off) + (row4 & 1) * 3) % 5 + 5) % 5;
    pic[i] = hang - drop < 1.6 || Math.abs(off) > wide - 1.4 ? 14 : LEAF[Math.floor(drop) % 4][lx];
  }
  if (!snow) for (let x = 2; x < W - 2; x++) for (let y = 1; y < H - 1; y++) {
    const i = y * W + x;
    if (what[i] !== 2 || deep[i] !== y || !src[i] || src[i + W]) continue;
    const t = smooth(x, y, 7), n = t > 0.56 ? Math.round((t - 0.5) * 22 * (0.6 + hash(x, 9) * 0.8)) : 0;
    for (let k = 0; k < n; k++) if (pic[i - k * W]) pic[i - k * W] = k === n - 1 ? 16 : hash(x, k) > 0.55 ? 15 : 14;
  }
  return { W, H, pic, deep, PAL, high: high + rise + 24 };
}

// The picture's colors as RGBA, for the rows y0..y1 of ground between x0 and x1: { x, y, w, h, data } or null
export function wallPiece(R, y0, y1, x0, x1) {
  let a = 1e9, b = -1, c = 1e9, e = -1;
  const { W, pic, deep, PAL } = R;
  for (let y = Math.max(0, y0 - R.high); y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * W + x; if (pic[i] && deep[i] >= y0 && deep[i] < y1) { if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > e) e = y; } }
  if (b < 0) return null;
  const w = b - a + 1, h = e - c + 1, data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y + c) * W + x + a, o = (y * w + x) * 4;
    if (!pic[i] || deep[i] < y0 || deep[i] >= y1) continue;
    const p = PAL[pic[i]];
    data[o] = p[0]; data[o + 1] = p[1]; data[o + 2] = p[2]; data[o + 3] = 255;
  }
  return { x: a, y: c, w, h, data };
}
