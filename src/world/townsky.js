// (1.75) The sky over Hearthvale, drawn: day and night with lanterns and lit windows, sunrise and sunset, rain with puddles,
// storms, snow that settles on the ground and the roofs, fog, cloud shadows and fireflies. What the sky is right now comes
// from systems/sky.js. All of it is drawn here in code (no pictures); soft shapes are drawn once and reused, so it stays
// light for slow phones. Mixed into Game; town.js calls it: updateTownSky, then while drawing townSkyGround (over the
// ground), townSnow (over each thing) and townSkyOver (over everything).
import { Sky } from '../systems/sky.js';
import { TOWN_LIGHTS } from '../content/town_lights.js';
import { SPECIES } from '../content/species.js';
import { SPR } from '../gfx/assets.js';
import { WS, snap } from '../gfx/art.js';
import { T, TILE } from './world.js';
import { TileGround } from './tileground.js';
import { TAU } from '../core/util.js';

const COL = { warm: '255,226,168', fire: '255,186,112', blue: '168,222,255', purple: '226,164,255', moon: '214,226,255' };
const HALO = { warm: '255,190,92', fire: '255,140,60', blue: '96,190,255', purple: '196,96,255', moon: '190,210,255' };
const near = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// a fixed "random" number for a place
const spot = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const soft = (x, y, n) => { // smooth noise, about n px per bump
  const fx = x / n, fy = y / n, ix = Math.floor(fx), iy = Math.floor(fy), s = (t) => t * t * (3 - 2 * t), u = s(fx - ix), w = s(fy - iy);
  return (spot(ix, iy) * (1 - u) + spot(ix + 1, iy) * u) * (1 - w) + (spot(ix, iy + 1) * (1 - u) + spot(ix + 1, iy + 1) * u) * w;
};
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// a round soft light, drawn once per color
const glows = new Map();
function glow(rgb, mid = 0.55) {
  const key = rgb + mid;
  if (!glows.has(key)) {
    const c = canvas(96, 96), g = c.getContext('2d'), r = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    r.addColorStop(0, `rgba(${rgb},1)`); r.addColorStop(0.35, `rgba(${rgb},${mid})`); r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r; g.fillRect(0, 0, 96, 96);
    glows.set(key, c);
  }
  return glows.get(key);
}

// The colored lights of one Christmas picture as they shine in the dark: drawn once, laid over it (SHINE px wider on every side)
const SHINE = 7, BULB = ['255,60,52', '70,230,90', '74,150,255', '255,206,92'];
function bulbShine(w) {
  const c = canvas(w.img.width + SHINE * 2, w.img.height + SHINE * 2), g = c.getContext('2d');
  g.globalCompositeOperation = 'lighter';
  for (const [x, y, k] of w.bulbs) {
    g.globalAlpha = 0.5; g.drawImage(glow(BULB[k], 0.4), x, y, SHINE * 2, SHINE * 2);
    g.globalAlpha = 0.75; g.fillStyle = `rgb(${BULB[k]})`; g.fillRect(x + SHINE - 1, y + SHINE - 1, 3, 3);
  }
  return c;
}

// Snow lying on a small thing that has no winter picture of its own (a statue, a fence, a barrel): a soft white heap on every
// ledge, thinner towards its ends, and no green at its foot. Made once per picture; PILE px higher than it.
const caps = new Map(), PILE = 6;
function snowCap(img) {
  if (caps.has(img)) return caps.get(img);
  const w = img.width, h = img.height, c = canvas(w, h + PILE), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, PILE);
  const H = h + PILE, d = g.getImageData(0, 0, w, H), p = d.data, out = g.createImageData(w, H), q = out.data;
  const solid = (x, y) => x >= 0 && x < w && y >= 0 && y < H && p[(y * w + x) * 4 + 3] > 127;
  const put = (x, y, r, gr, b) => { if (x < 0 || x >= w || y < 0 || y >= H) return; const i = (y * w + x) * 4; q[i] = r; q[i + 1] = gr; q[i + 2] = b; q[i + 3] = 255; };
  for (let y = Math.floor(H * 0.62); y < H; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = p[i], gr = p[i + 1], b = p[i + 2];
    if (p[i + 3] > 127 && gr > r * 0.92 && gr > b * 1.35) { const k = Math.min(1, gr / 150); put(x, y, 150 + 92 * k, 184 + 64 * k, 222 + 33 * k); }
  }
  // the ledges: where something begins under open air; how far each spot is from its ledge's two ends
  const tops = Array.from({ length: w }, (_, x) => { const L = []; for (let y = 1; y < H; y++) if (solid(x, y) && !solid(x, y - 1) && !solid(x, y - 3) && !solid(x, y - 5)) L.push({ y, l: 1, r: 1 }); return L; });
  const next = (x, y) => tops[x]?.find((e) => Math.abs(e.y - y) <= 1);
  for (let x = 1; x < w; x++) for (const e of tops[x]) { const n = next(x - 1, e.y); if (n) e.l = n.l + 1; }
  for (let x = w - 2; x >= 0; x--) for (const e of tops[x]) { const n = next(x + 1, e.y); if (n) e.r = n.r + 1; }
  tops.forEach((L, x) => {
    for (const e of L) {
      if (e.l + e.r < 6) continue; // too narrow to hold any
      const end = Math.min(e.l, e.r), up = Math.min(end, Math.min(4, 1 + (e.l + e.r) / 6) + (soft(x, e.y, 6) - 0.5) * 2), top = Math.round(e.y - up), low = e.y + Math.min(2, end - 1);
      for (let y = top; y <= low; y++) y === top ? put(x, y, 158, 190, 228) : y === low ? put(x, y, 190, 214, 240) : put(x, y, 247, 251, 255);
    }
  });
  g.putImageData(out, 0, 0);
  caps.set(img, c);
  return c;
}

// The ground under snow: the storm land's own snow, frozen water and snowy woods, laid out as the town is. The roads are swept,
// with snow blown over them here and there.
class SnowGround extends TileGround {
  static of(ground, town) {
    const w = new SnowGround(ground.cfg, ground.sheets, ground.grass);
    w.shade = '52,84,140';
    const swept = (t) => (t === T.STONE || t === T.WATER || t === T.DARK ? t : T.FROST);
    w.attach({ w: town.w, h: town.h, tileAt: (x, y) => swept(town.tileAt(x, y)), skinAt: () => 2, baked: [], bakedTall: [], shadows: town.shadows });
    return w;
  }
  render(cx, cy) {
    const cv = super.render(cx, cy), g = cv.getContext('2d'), W = cv.width, d = g.getImageData(0, 0, W, W), p = d.data, N = drifts(W), n0 = W / 32; // (32 art px to a tile)
    // which tiles here and just around are not road
    const w = n0 + 4, off = new Uint8Array(w * w);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) off[y * w + x] = +(this.world.tileAt(cx * n0 + x - 2, cy * n0 + y - 2) !== T.STONE);
    const at = (x, y) => off[((y + 64) >> 5) * w + ((x + 64) >> 5)];
    for (let y = 0, i = 0, q = 0; y < W; y++) for (let x = 0; x < W; x++, i += 4, q++) {
      const r = p[i], gr = p[i + 1], b = p[i + 2], hi = Math.max(r, gr, b), lo = Math.min(r, gr, b);
      if (gr > r + 14 && gr > b + 14) { const k = Math.min(1, gr / 200); p[i] = 176 + 40 * k; p[i + 1] = 200 + 34 * k; p[i + 2] = 230 + 20 * k; continue; } // the road's grassy edge
      if (hi - lo > 24 || hi < 84 || hi > 196) continue; // the road's stones: snow lies between them, and over them along the edges
      const X = x + N.x[q], Y = y + N.y[q];
      let n = N.n[q];
      if (at(X - 20, Y) + at(X + 20, Y) + at(X, Y - 20) + at(X, Y + 20)) n += at(X - 9, Y) + at(X + 9, Y) + at(X, Y - 9) + at(X, Y + 9) ? 0.25 : 0.08;
      const a = n > 0.76 ? 0.95 : n > 0.7 ? 0.62 : hi < 126 ? 0.46 : 0.1;
      p[i] += (238 - r) * a; p[i + 1] += (246 - gr) * a; p[i + 2] += (254 - b) * a;
    }
    g.putImageData(d, 0, 0);
    return cv;
  }
}
// How the wind lays the snow on the roads: a size x size pattern that repeats without a seam, made once. n is how much lies
// there; x and y bend the edges a little.
let driftMap = null;
function drifts(size) {
  if (driftMap?.size === size) return driftMap;
  const smooth = (cells, seed, put) => { // smooth noise with so many bumps from side to side
    const v = new Float32Array(cells * cells).map((_, i) => spot((i % cells) + seed, Math.floor(i / cells))), k = cells / size, s = (t) => t * t * (3 - 2 * t);
    for (let y = 0, q = 0; y < size; y++) {
      const iy = Math.floor(y * k), fy = s(y * k - iy), a = iy * cells, b = ((iy + 1) % cells) * cells;
      for (let x = 0; x < size; x++, q++) { const ix = Math.floor(x * k), fx = s(x * k - ix), jx = (ix + 1) % cells; put(q, (v[a + ix] * (1 - fx) + v[a + jx] * fx) * (1 - fy) + (v[b + ix] * (1 - fx) + v[b + jx] * fx) * fy); }
    }
  };
  const D = { size, n: new Float32Array(size * size), x: new Int8Array(size * size), y: new Int8Array(size * size) };
  smooth(23, 0, (q, v) => { D.n[q] = v * 0.55; }); smooth(85, 300, (q, v) => { D.n[q] += v * 0.45; });
  smooth(46, 70, (q, v) => { D.x[q] = (v - 0.5) * 30; }); smooth(46, 90, (q, v) => { D.y[q] = (v - 0.5) * 30; });
  return (driftMap = D);
}

// Where puddles lie after rain: on open road and stone, apart from each other
function puddles(town) {
  const out = [];
  for (let k = 0; k < 900 && out.length < 34; k++) {
    const x = 40 + spot(k, 3) * (town.pw - 80), y = 60 + spot(k, 7) * (town.ph - 110), t = town.tileAt(Math.floor(x / TILE), Math.floor(y / TILE));
    if (![T.DIRT, T.STONE, T.GRAVEL].includes(t) || !town.clearAt(x, y, 9) || out.some((p) => Math.hypot(p.x - x, (p.y - y) * 1.6) < 40)) continue;
    out.push({ x: Math.round(x), y: Math.round(y), rx: 6 + spot(k, 11) * 7, seed: spot(k, 13) * 9 });
  }
  for (const p of out) { p.ry = p.rx * 0.42; p.lamp = town.lights().find((l) => Math.hypot(l.x - p.x, (l.y - p.y) * 0.7) < l.r * 0.8); }
  return out;
}

// what a survivalmon gives off in the dark
const GLOW_TYPE = { fire: 'fire', storm: 'blue', cosmic: 'purple', light: 'warm' };
export const monGlow = (id) => { for (const t of SPECIES[id]?.types || []) if (GLOW_TYPE[t]) return GLOW_TYPE[t]; return null; };

export const TownSky = {
  // Follow the sky: everything fades over a few seconds, except on walking into town, when it's simply there
  updateTownSky(dt) {
    const L = Sky.light(), kind = Sky.weather(), white = Sky.white();
    if (white && !this.skyWhite) this.townArt(); // the winter pictures
    this.skyWhite = white;
    const few = white && kind !== 'snow' && kind !== 'fog' && (this.settings.skyWeather || 'real') !== 'off'; // at Christmas a few flakes always fall
    const want = {
      night: L.night, dawn: L.dawn, dusk: L.dusk, rain: kind === 'rain' ? 0.65 : kind === 'storm' ? 1 : 0, storm: +(kind === 'storm'), snow: kind === 'snow' ? 1 : few ? 0.3 : 0, cover: +(white && !!this.winterArt), // (snow lies as soon as its pictures are there)
      fog: +(kind === 'fog'), cloud: kind === 'clouds' ? 1 : kind === 'clear' ? 0.35 : 0, dull: { clouds: 0.3, rain: 0.7, storm: 1, fog: 0.5, snow: 0.25 }[kind] || 0, wet: kind === 'rain' || kind === 'storm' ? 1 : 0,
    };
    let F = this.skyF;
    if (!F) F = this.skyF = { ...want, flash: 0, bolt: 4, came: white && !want.cover };
    else for (const k in want) F[k] = near(F[k], want[k], dt / ({ cover: 7, wet: 5, night: 3 }[k] || 2.5));
    // far lightning: one soft flash now and then, never a flicker
    if (F.storm > 0.6) { F.bolt -= dt; if (F.bolt <= 0) { F.bolt = 7 + Math.random() * 9; F.flash = 1; } }
    F.flash = Math.max(0, F.flash - dt * 1.6);
    // how much the lanterns are needed
    F.dark = Math.max(F.night, (F.dusk + F.dawn) * 0.45, F.storm * 0.55, F.rain * 0.4, F.fog * 0.4, F.snow * 0.2);
    // footprints in the snow
    const P = this.player;
    if (F.cover > 0.5) {
      const S = (this.prints ||= []);
      const far = S.last ? Math.hypot(P.x - S.last[0], P.y - S.last[1]) : 9;
      if (far > 7) { // a step: left, right, beside the way walked; none on the swept roads
        const k = (S.foot = -(S.foot || 1)) * 2.4 / far, dx = S.last ? P.x - S.last[0] : 0, dy = S.last ? P.y - S.last[1] : 0, x = P.x - dy * k, y = P.y + dx * k * 0.6;
        S.last = [P.x, P.y];
        if (![T.STONE, T.WATER].includes(this.town.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)))) S.push({ x, y, t: 0, up: Math.abs(dy) > Math.abs(dx) });
        if (S.length > 90) S.shift();
      }
      for (const s of S) s.t += dt;
    } else if (this.prints) this.prints = null;
    this.town.weather = { wet: F.wet > 0.5, night: F.night > 0.7, snow: F.cover > 0.5 };
  },

  // ------------------------------------------------------------ on the ground, under everything
  townSkyGround(ctx, cam) {
    const F = this.skyF, V = this.view, town = this.town, now = this.realTime;
    if (!F) return;
    if (F.wet > 0.02) {
      ctx.fillStyle = `rgba(24,40,66,${0.17 * F.wet})`; ctx.fillRect(0, 0, V.w, V.h);
      for (const p of (town.puddleAt ||= puddles(town))) {
        const x = Math.round(p.x - cam.x), y = Math.round(p.y - cam.y);
        if (x < -20 || y < -12 || x > V.w + 20 || y > V.h + 12) continue;
        const el = (rx, ry, dy = 0) => { ctx.beginPath(); ctx.ellipse(x, y + dy, rx, ry, 0, 0, TAU); };
        ctx.globalAlpha = F.wet;
        ctx.fillStyle = 'rgba(40,52,78,.28)'; el(p.rx + 1.5, p.ry + 1); ctx.fill();
        ctx.fillStyle = F.night > 0.5 ? '#3d5580' : '#8fb4d8'; el(p.rx, p.ry); ctx.fill();
        ctx.fillStyle = 'rgba(230,244,255,.5)'; ctx.fillRect(x - Math.round(p.rx * 0.5), y - Math.round(p.ry * 0.5), Math.round(p.rx * 0.6), 1);
        if (p.lamp && F.dark > 0.2) { ctx.globalAlpha = F.wet * Math.min(1, F.dark) * 0.85; ctx.fillStyle = '#ffd889'; for (let j = 0; j < 4; j++) { const w = [3, 5, 4, 2][j], sway = Math.round(Math.sin(now * 2.4 + j * 1.3 + p.seed)); ctx.fillRect(x - (w >> 1) + sway, y - Math.round(p.ry * 0.6) + j * 1.5, w, 0.75); } }
        if (F.rain > 0.1) for (let i = 0; i < 2; i++) {
          const q = (now * 0.9 + p.seed + i * 0.5) % 1, dx = (spot(Math.floor(now * 0.9 + p.seed + i * 0.5), i) - 0.5) * p.rx;
          ctx.globalAlpha = (1 - q) * 0.7 * F.wet; ctx.strokeStyle = '#eaf5ff'; ctx.lineWidth = 0.5;
          ctx.beginPath(); ctx.ellipse(x + dx, y, 1 + q * 5, 0.5 + q * 2, 0, 0, TAU); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    if (F.cover > 0.02 && this.townGround) {
      const G = (town.snowGround ||= SnowGround.of(this.townGround, town));
      if (F.cover < 0.995) { // coming or going: drawn once and laid over the grass as one
        const c = (this.snowCv ||= canvas(2, 2)), w = Math.ceil(V.w * WS), h = Math.ceil(V.h * WS);
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        const g = c.getContext('2d'); g.setTransform(WS, 0, 0, WS, 0, 0); g.clearRect(0, 0, V.w, V.h); G.draw(g, cam, V);
        ctx.globalAlpha = F.cover; ctx.drawImage(c, 0, 0, w / WS, h / WS);
      } else G.draw(ctx, cam, V);
      ctx.globalAlpha = 1;
      for (const p of this.prints || []) {
        const a = Math.min(1, (24 - p.t) / 8) * F.cover;
        if (a <= 0) continue;
        const w = p.up ? 2 : 3, h = p.up ? 3 : 2, x = snap(p.x - cam.x) - w / 2, y = snap(p.y - cam.y) - h / 2;
        ctx.globalAlpha = a; ctx.fillStyle = '#f7fbff'; ctx.fillRect(x, y + 0.5, w, h); // the pressed-up rim
        ctx.fillStyle = '#86a6d2'; ctx.fillRect(x, y, w, h - 0.5); ctx.fillStyle = '#6f90c2'; ctx.fillRect(x, y, w, 0.5);
      }
      ctx.globalAlpha = 1;
    }
  },
  // the snow on one thing's picture, right after it's drawn (same place and size)
  townSnow(ctx, img, x, y, w, h) {
    const F = this.skyF;
    if (!F || F.cover < 0.02) return;
    const a = ctx.globalAlpha;
    ctx.globalAlpha = a * F.cover;
    const up = (PILE * w) / img.width;
    ctx.drawImage(snowCap(img), x, y - up, w, h + up);
    ctx.globalAlpha = a;
  },

  // ------------------------------------------------------------ over everything
  townSkyOver(ctx, cam) {
    const F = this.skyF, V = this.view, town = this.town, P = this.player, now = this.realTime;
    if (!F) return;
    const on = (x, y, r) => x > -r && y > -r && x < V.w + r && y < V.h + r;
    // cloud shadows sliding over the town by day
    const sun = F.cloud * (1 - F.night);
    if (sun > 0.05) {
      const g = glow('24,34,66', 0.8), W = town.pw + 500;
      for (let i = 0; i < 4; i++) {
        const x = ((now * (7 + i * 1.5) + i * 331) % W) - 250 - cam.x, y = 80 + i * (town.ph / 4.2) + Math.sin(i * 2.1) * 40 - cam.y, rx = 130 + i * 18, ry = 62 + i * 9;
        if (!on(x, y, rx)) continue;
        ctx.globalAlpha = 0.17 * sun; ctx.drawImage(g, x - rx, y - ry, rx * 2, ry * 2);
      }
      ctx.globalAlpha = 1;
    }
    // the light: the time's color over the whole picture, with every lantern cutting its own warm hole in it
    let c = [255, 255, 255];
    c = mix(c, mix([176, 188, 212], [128, 140, 176], F.storm), F.dull * 0.85);
    c = mix(c, [255, 212, 190], F.dawn * 0.75 * (1 - F.dull * 0.5));
    c = mix(c, [255, 178, 128], F.dusk * 0.75 * (1 - F.dull * 0.5));
    c = mix(c, F.cover > 0.5 ? [112, 126, 188] : [92, 102, 170], F.night);
    const lit = town.lights(), k = Math.min(1, F.dark);
    if (c[0] < 254 || c[1] < 254 || c[2] < 254) {
      // (drawn small and stretched: soft light looks the same, for a quarter of the work)
      const Z = 0.75, cv = (this.skyCv ||= canvas(2, 2)), w = Math.ceil(V.w * Z) + 1, h = Math.ceil(V.h * Z) + 1;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const L = cv.getContext('2d');
      L.setTransform(Z, 0, 0, Z, 0, 0);
      L.globalCompositeOperation = 'source-over'; L.globalAlpha = 1;
      L.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; L.fillRect(0, 0, V.w + 2, V.h + 2);
      const light = (x, y, r, a, col = 'warm') => { const sx = x - cam.x, sy = y - cam.y; if (a <= 0.01 || !on(sx, sy, r)) return; L.globalAlpha = Math.min(1, a); L.drawImage(glow(COL[col]), sx - r, sy - r, r * 2, r * 2); };
      light(P.x, P.y - 8, 62, 0.72 * k, 'moon'); // you can always see where you are
      if (k > 0.03) {
        for (const l of lit) light(l.x, l.y + l.r * 0.12, l.r, this.lampOn(l, k) * (1 + 0.04 * Math.sin(now * 7 + l.seed * 9)), l.col);
        if (town.giftOn) light(town.present.x, town.present.y - 9, 46, 0.95 * k); // (1.76) the day's present
        for (const p of P.pets) { const g = monGlow(p.mon?.species); if (g) light(p.x, p.y - 8, 34, 0.7 * k, g); }
        for (const m of town.ranch) { const g = monGlow(m.species); if (g) light(m.x, m.y - 8, 26, 0.6 * k, g); }
        for (const n of town.npcs || []) if (!n.hidden) light(n.x, n.y - 8, 22, 0.4 * k, 'moon');
      }
      L.globalAlpha = 1;
      ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.imageSmoothingEnabled = true; ctx.drawImage(cv, 0, 0, w / Z, h / Z); ctx.restore();
    }
    // the lamps themselves glow
    if (k > 0.03) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const l of lit) {
        const x = l.x - cam.x, y = l.y - cam.y, a = this.lampOn(l, k), r = l.halo;
        if (a < 0.02 || !on(x, y, r)) continue;
        ctx.globalAlpha = a * (0.5 + 0.05 * Math.sin(now * 6 + l.seed * 7)); ctx.drawImage(glow(HALO[l.col], 0.3), x - r, y - r, r * 2, r * 2);
      }
      if (F.cover > 0.5) for (const o of town.objects) { // the little colored lights of Christmas
        const w = SPR[o.spr]?.winter;
        if (!w?.bulbs) continue;
        const x = snap(o.x - w.ax - cam.x), y = snap(o.y - w.ay - cam.y);
        if (x > V.w + 8 || y > V.h + 8 || x + w.w < -8 || y + w.h < -8) continue;
        const c = (w.shine ||= bulbShine(w)), pad = SHINE / WS;
        const high = o.dark ? Math.round(Math.min(c.height, (w.ay - o.dark + pad) * WS)) : c.height; // (a tower's lower garlands are behind the wall)
        ctx.globalAlpha = Math.min(1, k * 1.3) * F.cover; if (high > 0) ctx.drawImage(c, 0, 0, c.width, high, x - pad, y - pad, c.width / WS, high / WS);
      }
      ctx.restore();
    }
    const calm = F.night * (1 - F.rain) * (1 - F.fog) * (1 - F.cover);
    // the moon in the water, and fireflies on a clear warm night
    if (calm > 0.3) {
      ctx.globalAlpha = calm;
      if (town.pond) { const x = Math.round(town.pond.x - cam.x), y = Math.round(town.pond.y - cam.y); ctx.fillStyle = '#f4f1d8'; ctx.fillRect(x - 3, y - 1, 6, 2); ctx.fillRect(x - 2, y - 2, 4, 4); ctx.globalAlpha = calm * 0.5; ctx.fillRect(x - 3 + Math.round(Math.sin(now * 1.4)), y + 3, 6, 1); ctx.fillRect(x - 1 + Math.round(Math.sin(now * 1.4 + 1)), y + 5, 3, 1); }
      for (let i = 0; i < 30; i++) {
        const x = 60 + spot(i, 21) * (town.pw - 120) + Math.sin(now * 0.4 + i * 2) * 14 - cam.x, y = 80 + spot(i, 22) * (town.ph - 140) + Math.cos(now * 0.33 + i * 3) * 9 - cam.y, b = 0.5 + 0.5 * Math.sin(now * 2.2 + i * 1.7);
        if (b < 0.15 || !on(x, y, 4)) continue;
        ctx.globalAlpha = calm * b * 0.35; ctx.fillStyle = '#c8ff7a'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
        ctx.globalAlpha = calm * b; ctx.fillStyle = '#f4ffc0'; ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
      ctx.globalAlpha = 1;
    }
    if (F.rain > 0.02) {
      const n = Math.round(F.rain * Math.min(120, (V.w * V.h) / 760)), H = V.h + 30, W = V.w + 40;
      ctx.strokeStyle = F.night > 0.5 ? 'rgba(168,196,240,.42)' : 'rgba(214,232,255,.55)'; ctx.lineWidth = 0.6; ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const v = 230 + spot(i, 5) * 90, y = (spot(i, 1) * H + now * v - cam.y) % H, x = (spot(i, 2) * W - now * v * 0.16 - cam.x) % W, yy = (y + H) % H - 15, xx = (x + W) % W - 20;
        ctx.moveTo(xx, yy); ctx.lineTo(xx - 1.6, yy + 9);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(224,240,255,.6)'; // drops landing
      for (let i = 0; i < n / 3; i++) { const q = now * 3 + spot(i, 8), j = Math.floor(q), a = q - j, x = Math.round(spot(i, j) * V.w), y = Math.round(spot(j, i) * V.h); if (a < 0.5) { ctx.fillRect(x - 1 - a * 3, y - a * 2, 1, 1); ctx.fillRect(x + 1 + a * 3, y - a * 2, 1, 1); } }
    }
    if (F.snow > 0.02) {
      const n = Math.round(F.snow * Math.min(130, (V.w * V.h) / 700)), H = V.h + 10, W = V.w + 10;
      for (let i = 0; i < n; i++) {
        const s = spot(i, 6), v = 16 + s * 22, y = ((spot(i, 1) * H + now * v - cam.y) % H + H) % H - 5, x = ((spot(i, 2) * W + Math.sin(now * 0.8 + i) * 8 - now * 5 - cam.x) % W + W) % W - 5;
        ctx.globalAlpha = 0.6 + s * 0.4; ctx.fillStyle = '#ffffff'; const z = s > 0.7 ? 1.5 : 1; ctx.fillRect(Math.round(x * 2) / 2, Math.round(y * 2) / 2, z, z);
      }
      ctx.globalAlpha = 1;
    }
    if (F.fog > 0.02) {
      const rgb = mix([226, 232, 238], [96, 108, 150], F.night).map((v) => v | 0).join(), g = glow(rgb, 0.6), W = V.w + 520;
      ctx.globalAlpha = 0.2 * F.fog; ctx.fillStyle = `rgb(${rgb})`; ctx.fillRect(0, 0, V.w, V.h);
      for (let i = 0; i < 5; i++) {
        const x = (((i * 213 + now * (5 + (i % 3) * 3) - cam.x) % W) + W) % W - 260, y = (((i * 61 - cam.y) % (V.h + 160)) + V.h + 160) % (V.h + 160) - 80, rx = 150 + (i % 3) * 40, ry = 44 + (i % 2) * 16;
        ctx.globalAlpha = 0.4 * F.fog; ctx.drawImage(g, x - rx, y - ry, rx * 2, ry * 2);
      }
      ctx.globalAlpha = 1;
    }
    if (F.flash > 0.01) { ctx.fillStyle = `rgba(222,232,255,${0.26 * Math.sin(Math.min(1, F.flash) * Math.PI)})`; ctx.fillRect(0, 0, V.w, V.h); }
  },
  // The lanterns come on one by one as it gets dark, each at its own moment
  lampOn(l, k) { return Math.max(0, Math.min(1, (k - 0.08 - l.seed * 0.3) * 5)) * (0.55 + 0.45 * k); },
};

// Every light in town, from the things that carry one (content/town_lights.js: art px from the picture's top left)
export function lightsOf(objects) {
  const out = [];
  for (const o of objects) {
    const s = SPR[o.spr], list = TOWN_LIGHTS[o.spr];
    if (!s || !list) continue;
    list.forEach(([px, py, r, col = 'warm', halo], i) => (!o.dark || s.h - py / WS > o.dark) && out.push({ x: snap(o.x - s.ax) + px / WS, y: snap(o.y - s.ay) + py / WS, r, col, halo: halo || Math.max(7, r * 0.28), seed: spot(o.x + i * 7, o.y) }));
  }
  return out;
}
