// (1.72) A treasure chest being opened: the show the owner picked on Dec 21, two of them, 50-50 for every chest.
//   'storm': the loot whirls around the chest, prizes break out of it, and the ring stops on the best one.
//   'works': every prize goes up as a firework in its tier's colour, the best one last, in the dark.
// First made and tuned on the review page (mockups/chests/opener.js). Drawn on its own canvas over the whole screen.
//   OPENER.play({ host, tier, land, title, prizes, decoys, style, buttons, art }) -> the number of the button tapped at the end
//   a prize: { im: a square canvas or picture, c: colour, n: name, s: small line, g: its tier (r e l m) or null, coins, html, note, fx }
//   art: for a chest whose last prize is an artifact, { buttons: ['Equip', 'Keep'], pick(i) }. What's inside is already
//   in the save by now (systems/chests.js), so leaving in the middle loses nothing.
import { Audio } from '../core/audio.js';
import { CHEST_BOX, chestCell } from '../content/chests.js';
import { chestCanvas, loadRoom } from '../gfx/chestart.js';

export const OPENER = (() => {
  let calm = false; const R = Math.random, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, u) => a + (b - a) * u, any = (a) => a[Math.floor(R() * a.length)];
  const E = { lin: (u) => u, in: (u) => u * u * u, out: (u) => 1 - (1 - u) ** 3, io: (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2), back: (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2, wob: (u) => 1 - Math.cos(u * 14) * (1 - u) ** 2 };
  const COL = { n: '#dff3ff', r: '#8fd0ff', e: '#b46cff', l: '#ffc83c', m: '#ff4f6d' }, RANK = 'nrelm';
  // what flies around in each land: colors, gravity, sideways drift, does it glow
  const LAND = { none: [['#fff3c4', '#e8c070', '#ffffff'], 260, 0, 0], grass: [['#7cc84a', '#b6e86a', '#ffffff', '#f7d94a'], 120, 50, 0], water: [['#7fd8ff', '#3fa8e0', '#ffffff', '#ff9ec4'], 420, 0, 0], rock: [['#b9b3a6', '#7f8794', '#8fe6ff'], 560, 0, 0], fire: [['#ff7a2a', '#ffc83c', '#ff4020'], -120, 14, 1], storm: [['#ffffff', '#cfefff', '#9fdcff'], 60, 70, 0], fairy: [['#ffb3d4', '#ff7fb0', '#ffffff'], 70, 46, 0], hollow: [['#5fe0ff', '#8a7bff', '#c9f7ff'], -60, 26, 1], shore: [['#ffe2a8', '#ff8f7a', '#9fe8ff', '#ffffff'], 160, 16, 0] };
  const box = (op) => { const [i, j] = chestCell(o.tier, o.land, op); return CHEST_BOX[j][i]; }, chest = (op) => chestCanvas({ t: o.tier, land: o.land }, op);
  const snd = (n, v = 0.5, rate = 1) => { if (!fast) Audio.fx(n, v, rate); };
  // ------------------------------------------------ the clock: everything waits on it, so Skip can jump to the end
  let el, cv, g, W, H, D, Z = 1, S, cx, by, on = false, fast = false, t = 0, last = 0, slow = 1, Q = [], TW = [], raf = 0, tapped = null, picked = null, lag = 0, artDone = false;
  const wait = (s) => (fast ? Promise.resolve() : new Promise((r) => Q.push([t + s, r])));
  const tw = (o, k, to, s, e = E.out) => { TW = TW.filter((a) => a.o !== o || a.k !== k); if (fast) { o[k] = to; return Promise.resolve(); } TW.push({ o, k, a: o[k], b: to, t0: t, s, e }); return wait(s); };
  const tap = (s) => (fast ? Promise.resolve() : new Promise((r) => { const done = () => { tapped = null; r(); }; tapped = done; Q.push([t + s, () => { if (tapped === done) done(); }]); }));
  const btns = (L) => { $('.op-e').innerHTML = L.map((b, i) => `<button class="btn ${i ? 'secondary' : ''}" data-i="${i}">${b}</button>`).join(''); };
  const choose = (L) => (fast ? Promise.resolve(-1) : new Promise((r) => { btns(L); const done = (i) => { picked = null; $('.op-e').innerHTML = ''; r(i); }; picked = done; $('.op-e').onclick = (e) => { const b = e.target.closest('button'); if (b) { Audio.play('click'); done(+b.dataset.i); } }; }));
  let P, RG, IT, BO, V, C, o; // particles, rings, items, bolts, view, chest, what to open
  const px = (n) => Math.max(1, Math.round(n * D));
  function reset() { P = []; RG = []; IT = []; BO = []; V = { shake: 0, zoom: 1, dark: 0.12, flash: 0, fc: '#fff', aura: 0, ac: COL.n, seam: 0, rays: 0, rc: COL.n, ry: 0, pillar: 0, stars: 0, base: 0, mix: 0, spin: 0, red: 0 }; C = { y: -1, sx: 1, sy: 1, x: 0, rot: 0, open: false, up: 0, a: 1 }; }
  function size() {
    W = el.clientWidth; H = el.clientHeight; Z = el.getBoundingClientRect().width / W || 1; D = lag < 0 ? 1 : Math.min(2, (devicePixelRatio || 1) * Z); cv.width = W * D; cv.height = H * D;
    S = Math.max(1, Math.round(Math.min(W / 150, H / 152) * D)) / D; cx = W / 2; by = W > H ? H * 0.735 : H * 0.6; const n = o.prizes.length - (o.art ? 1 : 0), k = W > H || n < 6 ? n : Math.ceil(n / 2); el.style.setProperty('--sw', Math.floor(Math.min(H < 480 ? 44 : 56, (W - 26) / (k + 2) - 6)) + 'px'); $('.op-l').style.maxWidth = `calc((var(--sw) + 6px) * ${k})`;
  }
  // ------------------------------------------------ pictures
  const GL = {}, glow = (c) => { if (GL[c]) return GL[c]; const k = document.createElement('canvas'); k.width = k.height = 128; const x = k.getContext('2d'), q = x.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, c); q.addColorStop(0.35, c + '88'); q.addColorStop(1, c + '00'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); return (GL[c] = k); };
  const SI = new Map(), sil = (im, c) => { let m = SI.get(im); if (!m) SI.set(im, (m = {})); if (m[c]) return m[c]; const n = im.width || 64, k = document.createElement('canvas'); k.width = k.height = n; const x = k.getContext('2d'); x.drawImage(im, 0, 0, n, n); x.globalCompositeOperation = 'source-in'; x.fillStyle = c; x.fillRect(0, 0, n, n); return (m[c] = k); };
  const lit = (c, x, y, r, a) => { if (a <= 0) return; g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, a); g.drawImage(glow(c), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
  function pic(im, x, y, z, { a = 1, dim = 0, white = 0, rot = 0 } = {}) { g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.globalAlpha = a; g.drawImage(im, -z / 2, -z / 2, z, z); if (dim) { g.globalAlpha = a * dim; g.drawImage(sil(im, '#0a1020'), -z / 2, -z / 2, z, z); } if (white) { g.globalAlpha = a * white; g.drawImage(sil(im, '#ffffff'), -z / 2, -z / 2, z, z); } g.restore(); }
  const cut = (op) => box(op);
  const mouth = () => by - C.up - (cut(true)[1] - cut(true)[0]) * S * 0.58;
  // ------------------------------------------------ bits that fly
  const bit = (x, y, vx, vy, c, { g: gr = 260, l = 0.9, s = 2.4, add = 0, d = 0, coin = 0, drift = 0 } = {}) => { if (!fast && P.length < 900) P.push({ x, y, vx, vy, c, g: gr, l, m: l, s, add, d, coin, drift, p: R() * TAU }); };
  function land(n, x, y, pw = 1) { const [c, gr, dr, ad] = LAND[o.land || 'none']; for (let i = 0; i < n; i++) { const a = -Math.PI * R(), v = (90 + R() * 230) * pw; bit(x + (R() - 0.5) * 60, y, Math.cos(a) * v, Math.sin(a) * v, any(c), { g: gr, drift: dr, add: ad, l: 0.8 + R() * 1.1, s: 2 + R() * 2.4, d: 1.2 }); } }
  function burst(x, y, c, n, v = 240, { s = 2.6, l = 0.9, gr = 170, star = 0 } = {}) { for (let i = 0; i < n; i++) { let a = R() * TAU, k = 0.25 + 0.75 * Math.sqrt(R()); if (star) { const e = (i / n) * 10, j = Math.floor(e), u = e - j, q = (m) => { const r = m % 2 ? 0.4 : 1, b = (m * TAU) / 10 - Math.PI / 2; return [Math.cos(b) * r, Math.sin(b) * r]; }, A = q(j), B = q(j + 1), X = lerp(A[0], B[0], u), Y = lerp(A[1], B[1], u); a = Math.atan2(Y, X); k = Math.hypot(X, Y); } bit(x, y, Math.cos(a) * v * k, Math.sin(a) * v * k, i % 4 ? c : '#ffffff', { g: gr, l: l * (0.6 + R() * 0.6), s, add: 1, d: 2.2 }); } }
  const ring = (x, y, c, r, s = 0.5, f = 1) => { if (!fast) RG.push({ x, y, c, r, s, t0: t, f }); };
  const shake = (n) => { if (!calm) V.shake = Math.max(V.shake, n); }, flash = (a, c = '#ffffff') => { if (!calm && !fast) { V.flash = a; V.fc = c; tw(V, 'flash', 0, 0.3); } };
  function bolt() { if (fast) return; const x = cx + (R() - 0.5) * W * 0.6, p = [[x, -10]]; let y = 0, q = x; const ty = by - 30 * S; while (y < ty) { y += 18 + R() * 26; q = lerp(q, cx, 0.22) + (R() - 0.5) * 40; p.push([q, Math.min(y, ty)]); } BO.push({ p, t0: t }); snd('zap', 0.35, 0.7 + R() * 0.3); shake(5); burst(q, ty, COL.m, 12, 150); }
  // ------------------------------------------------ one frame
  function step(now) {
    if (!on) return; const real = Math.min(0.05, (now - last) / 1000 || 0); last = now; if (real > 0.03 && D > 1 && ++lag > 24) { lag = -1e9; D = 1; cv.width = W; cv.height = H; } const dt = real * slow; t += dt;
    for (const a of TW) { const u = clamp((t - a.t0) / a.s, 0, 1); a.o[a.k] = lerp(a.a, a.b, a.e(u)); a.done = u >= 1; } TW = TW.filter((a) => !a.done);
    const due = Q.filter((q) => q[0] <= t); Q = Q.filter((q) => q[0] > t); for (const q of due) q[1]();
    V.shake *= Math.exp(-7 * real); V.base += V.spin * dt;
    for (const p of P) { p.l -= dt; p.vy += p.g * dt; if (p.d) { const k = Math.exp(-p.d * dt); p.vx *= k; p.vy *= k; } p.x += (p.vx + Math.sin(t * 3 + p.p) * p.drift) * dt; p.y += p.vy * dt; if (p.coin && p.y > by + 4 && p.vy > 0) { p.vy *= -0.45; p.vx *= 0.7; p.y = by + 4; } } P = P.filter((p) => p.l > 0);
    if (!fast) { const [c, gr, dr, ad] = LAND[o.land || 'none']; if (R() < dt * 9) bit(cx + (R() - 0.5) * W * 0.8, gr < 0 ? by + 10 : -6, 0, gr < 0 ? -14 : 24, any(c), { g: gr < 0 ? -8 : 8, drift: dr + 12, add: ad, l: 3.4, s: 2 }); if (o.tier === 4 && R() < dt * 26) bit(cx + (R() - 0.5) * 130, by, (R() - 0.5) * 30, -40, any(['#ff4f6d', '#ff9a4a']), { g: -90, add: 1, l: 1.3, s: 2.2 }); if (o.tier === 3 && R() < dt * 14) bit(cx + (R() - 0.5) * 170, by - R() * 130, 0, -12, any(['#ffe27a', '#bfe0ff']), { g: 0, add: 1, l: 0.7, s: 2 }); }
    for (const f of o.tick) f(dt); draw(); raf = requestAnimationFrame(step);
  }
  function draw() {
    g.setTransform(D, 0, 0, D, 0, 0); g.imageSmoothingEnabled = false; g.globalAlpha = 1; g.fillStyle = '#0a0f1c'; g.fillRect(0, 0, W, H);
    g.save(); const sh = V.shake; g.translate(cx + (R() - 0.5) * sh * 2, by * 0.72 + (R() - 0.5) * sh * 2); g.scale(V.zoom, V.zoom); g.translate(-cx, -by * 0.72);
    // the room, with its round stone under the chest
    const rs = Math.max(W / 404, H / 250, 1.6) * 1.04, rx = cx - 0.545 * 448 * rs, ry = by + 3 - 0.835 * 208 * rs; const room = loadRoom(); if (room.naturalWidth) g.drawImage(room, rx, ry, 448 * rs, 208 * rs);
    let q = g.createLinearGradient(0, by + 10, 0, by + 90); q.addColorStop(0, 'rgba(10,15,28,0)'); q.addColorStop(1, 'rgba(10,15,28,1)'); g.fillStyle = q; g.fillRect(-50, by + 10, W + 100, H);
    if (V.stars > 0) { g.globalAlpha = V.stars; q = g.createLinearGradient(0, 0, 0, by - 4); q.addColorStop(0, '#0b1448'); q.addColorStop(0.72, '#1b1450'); q.addColorStop(1, '#1b145000'); g.fillStyle = q; g.fillRect(-50, -50, W + 100, by + 46); g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { const a = 0.35 + 0.65 * Math.abs(Math.sin(t * (1 + (i % 5) * 0.4) + i)); g.globalAlpha = V.stars * a; const z = i % 9 ? 2 : 3; g.fillRect(((i * 137.5) % 997) / 997 * W, ((i * 71.3) % 613) / 613 * by * 0.96, z, z); } for (let i = 0; i < 3; i++) { const u = ((t * 0.55 + i * 0.37) % 1.4), x = W * (0.1 + i * 0.36) + u * 170, y = u * 120; if (u < 1) for (let k = 0; k < 7; k++) { g.globalAlpha = V.stars * (1 - u) * (1 - k / 7); g.fillRect(x - k * 7, y - k * 5, 3, 3); } } g.globalAlpha = 1; }
    if (V.dark > 0) { g.fillStyle = `rgba(6,9,20,${V.dark})`; g.fillRect(-60, -60, W + 120, H + 120); }
    if (V.red > 0) { g.fillStyle = `rgba(150,10,40,${V.red * (0.2 + 0.08 * Math.sin(t * 9))})`; g.fillRect(-60, -60, W + 120, H + 120); }
    const my = mouth(), cyy = by - C.up - 30 * S;
    // beams behind everything
    if (V.rays > 0.01) { const y = V.ry || cyy, L = Math.hypot(W, H); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + t * (i % 2 ? 0.35 : 0.22), w = 0.09 + 0.05 * Math.sin(t * 2 + i * 2); q = g.createRadialGradient(cx, y, 0, cx, y, L * 0.62); q.addColorStop(0, V.rc); q.addColorStop(1, V.rc + '00'); g.fillStyle = q; g.globalAlpha = V.rays * (i % 2 ? 0.3 : 0.2); g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + Math.cos(a - w) * L, y + Math.sin(a - w) * L); g.lineTo(cx + Math.cos(a + w) * L, y + Math.sin(a + w) * L); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    lit(V.ac, cx, cyy, 95 * S * (0.75 + 0.06 * Math.sin(t * 6)), V.aura * 0.8);
    if (V.mix > 0.05) { lit('#fff2b8', cx, by - 20 * S + Math.min(W * 0.4, 128 * S) * tilt(), unit() * 1.7, V.mix * 0.9); }
    const near = (i) => (i.z ?? 1) >= 0.5; items(IT.filter((i) => !near(i)));
    // the chest
    if (C.y > -1) { const op = C.open, [top, bot] = cut(op), z = 64 * S, y = by - C.up + C.y * by * 1.25; g.globalAlpha = 0.45; g.fillStyle = '#05070e'; g.beginPath(); g.ellipse(cx, by + 3, (24 + 8 * (1 + C.y)) * S * 0.95, 4.5 * S, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
      g.save(); g.translate(cx + C.x, y); g.rotate(C.rot); g.scale(C.sx, C.sy); g.globalAlpha = C.a; const ci = chest(op); if (ci) g.drawImage(ci, -z / 2, -bot * S, z, z); g.restore();
      if (!op && V.seam > 0) { const sy = y - (bot - top) * S * 0.56; g.globalCompositeOperation = 'lighter'; for (let i = 0; i < Math.round(V.seam * 11); i++) { const a = -Math.PI * (0.06 + 0.88 * ((i * 0.618) % 1)) + Math.sin(t * 3 + i) * 0.06, L = (34 + ((i * 37) % 40)) * S * V.seam, w = 0.05; q = g.createRadialGradient(cx, sy, 4, cx, sy, L); q.addColorStop(0, V.ac); q.addColorStop(1, V.ac + '00'); g.fillStyle = q; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(cx + Math.cos(a) * 9 * S, sy); g.lineTo(cx + Math.cos(a - w) * L, sy + Math.sin(a - w) * L); g.lineTo(cx + Math.cos(a + w) * L, sy + Math.sin(a + w) * L); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; lit(V.ac, cx, sy, 30 * S * V.seam, 0.9 * V.seam); lit('#ffffff', cx, sy, 12 * S * V.seam, 0.8 * V.seam); } }
    if (V.pillar > 0.01) { const w = 15 * S * V.pillar; q = g.createLinearGradient(0, my, 0, -10); q.addColorStop(0, V.ac); q.addColorStop(1, V.ac + '00'); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.globalAlpha = 0.55 * V.pillar; g.beginPath(); g.moveTo(cx - w, my); g.lineTo(cx - w * 2.6, -10); g.lineTo(cx + w * 2.6, -10); g.lineTo(cx + w, my); g.fill(); g.globalAlpha = 0.6 * V.pillar; g.beginPath(); g.moveTo(cx - w * 0.45, my); g.lineTo(cx - w * 1.1, -10); g.lineTo(cx + w * 1.1, -10); g.lineTo(cx + w * 0.45, my); g.fill(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; lit(V.ac, cx, my, 34 * S * V.pillar, 0.9 * V.pillar); }
    items(IT.filter(near));
    for (const b of BO) { const u = (t - b.t0) / 0.28; if (u > 1) continue; for (const [c, w] of [['#ff4f6d', 7], ['#ffe0e6', 2.5]]) { g.strokeStyle = c; g.globalAlpha = 1 - u; g.lineWidth = w; g.beginPath(); b.p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); } g.globalAlpha = 1; } BO = BO.filter((b) => t - b.t0 < 0.3);
    for (const r of RG) { const u = (t - r.t0) / r.s; if (u > 1) continue; g.strokeStyle = r.c; g.globalAlpha = (1 - u) * 0.9; g.lineWidth = 2 + 9 * (1 - u); g.beginPath(); g.ellipse(r.x, r.y, r.r * E.out(u), r.r * E.out(u) * r.f, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; } RG = RG.filter((r) => t - r.t0 < r.s);
    for (const p of P) { const a = Math.min(1, (p.l / p.m) * 1.6), s = p.s; g.globalAlpha = a; if (p.coin) { const w = Math.abs(Math.cos(t * 9 + p.p)) * 7 + 1.5; g.fillStyle = '#a86a10'; g.fillRect(p.x - w / 2 - 1, p.y - 5, w + 2, 10); g.fillStyle = '#ffd84a'; g.fillRect(p.x - w / 2, p.y - 4, w, 8); } else { if (p.add) { g.globalCompositeOperation = 'lighter'; g.fillStyle = p.c; g.globalAlpha = a * 0.3; g.fillRect(p.x - s * 1.3, p.y - s * 1.3, s * 2.6, s * 2.6); g.globalAlpha = a; } g.fillStyle = p.c; g.fillRect(p.x - s / 2, p.y - s / 2, s, s); g.globalCompositeOperation = 'source-over'; } } g.globalAlpha = 1;
    for (const i of IT) if (i.hero) { lit(i.c, i.x, i.y, i.z2 * 1.5, i.gl ?? 0.8); pic(i.im, i.x, i.y, i.z2, i); }
    g.restore();
    if (V.flash > 0.01) { g.globalAlpha = Math.min(0.9, V.flash); g.fillStyle = V.fc; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  }
  const tilt = () => (W > H ? 0.19 : 0.27);
  const items = (L) => { for (const i of [...L].sort((a, b) => (a.z ?? 1) - (b.z ?? 1))) { if (i.hero || i.hide) continue; const z = i.z ?? 1; if (i.c && i.c !== '#8fa0b8') lit(i.c, i.x, i.y, i.z2 * 0.95, 0.35 + 0.4 * z); pic(i.im, i.x, i.y, i.z2, { a: i.a ?? 1, dim: i.dim ?? 0, white: i.white ?? 0, rot: i.rot ?? 0 }); } };
  // ------------------------------------------------ the show
  const $ = (q) => el.querySelector(q), unit = () => clamp(Math.min(W, H * 1.5) / 11, 34, 58);
  const slot = (i) => { const r = el.querySelectorAll('.op-s')[i].getBoundingClientRect(), b = el.getBoundingClientRect(); return [(r.left - b.left + r.width / 2) / Z, (r.top - b.top + r.height / 2) / Z, r.width / Z]; };
  function fill(i) { const p = o.prizes[i], s = el.querySelectorAll('.op-s')[i]; if (s.dataset.f) return; s.dataset.f = 1; s.style.setProperty('--c', p.c); s.classList.add('on'); s.innerHTML = p.html; }
  // a prize flies into its place in the row below
  async function send(it, i, s = 0.36) { const [tx, ty, w] = slot(i), x0 = it.x, y0 = it.y, z0 = it.z2, m = { u: 0 }; it.free = true; it.z = 1; it.dim = 0; const f = () => { const u = m.u; it.x = lerp(x0, tx, u); it.y = lerp(y0, ty, u) - Math.sin(u * Math.PI) * 46; it.z2 = lerp(z0, w * 0.72, u); bit(it.x, it.y, (R() - 0.5) * 40, (R() - 0.5) * 40, it.c, { g: 0, l: 0.4, add: 1, s: 3 }); }; o.tick.push(f); await tw(m, 'u', 1, s, E.io); o.tick = o.tick.filter((q) => q !== f); IT = IT.filter((q) => q !== it); fill(i); burst(tx, ty, it.c, 12, 130, { l: 0.5 }); snd(o.prizes[i].coins ? 'coin' : 'gem', 0.4, 0.9 + i * 0.06); }
  const banner = (p, sub = '') => { const b = $('.op-n'); b.style.setProperty('--c', p.c); b.innerHTML = p ? `<small>${p.s || ''}</small><b>${p.n}</b>${sub ? `<p>${sub}</p>` : ''}` : ''; b.classList.toggle('on', !!p); }, hideBanner = () => $('.op-n').classList.remove('on'), say = (s) => { const b = $('.op-t'); b.textContent = s; b.classList.toggle('on', !!s); };
  // the best prize: a white shape, a heartbeat, then the light
  const stageY = () => H * (W > H ? 0.3 : 0.34);
  async function hero(it, p, i, { y = stageY(), art = false } = {}) {
    const k = 'rlm'.includes(p.g) ? p.g : p.g || 'n', big = p.g === 'l' || p.g === 'm' || art, Z = unit() * (W > H ? (big ? 2.5 : 2.1) : big ? 3.4 : 2.6); it.hero = true; it.gl = 0.5; it.white = 1;
    tw(V, 'dark', 0.8, 0.4); tw(V, 'pillar', 0, 0.4); tw(V, 'aura', 0.12, 0.4); tw(C, 'a', 0.13, 0.4); $('.op-n').style.top = y + Z * 0.56 + (W > H ? 2 : 14) + 'px'; V.rc = p.c; V.ry = y; tw(V, 'rays', 0.45, 0.5); tw(V, 'zoom', big ? 1.1 : 1.04, 0.6); tw(it, 'x', cx, 0.5); tw(it, 'z2', Z * 0.72, 0.5); await tw(it, 'y', y, 0.5);
    for (let n = 0; n < (big ? 3 : 1); n++) { snd('hit', 0.35, 0.5); shake(3 + n * 2); ring(cx, y, p.c, 70 + n * 45, 0.4); it.z2 = Z * (0.84 + n * 0.05); tw(it, 'z2', Z * 0.74, 0.26); await wait(big ? 0.3 : 0.2); }
    tw(it, 'z2', Z * 0.4, 0.13, E.in); await wait(0.13); it.white = 0; it.z2 = Z * 1.35; tw(it, 'z2', Z, 0.35, E.back); flash(big ? 0.8 : 0.5, big ? '#fff6d8' : '#ffffff'); shake(big ? 20 : 9); ring(cx, y, p.c, 260, 0.6); ring(cx, y, '#ffffff', 170, 0.45); burst(cx, y, p.c, big ? 120 : 46, big ? 460 : 280, { l: 1.2, s: 3.2 }); tw(V, 'rays', big ? 1 : 0.65, 0.2); it.gl = 1;
    snd(big ? 'victory' : p.g === 'e' ? 'levelup' : 'gem', 0.6); if (big) { snd('explode', 0.45, 0.8); for (let n = 0; n < 46; n++) bit(cx + (R() - 0.5) * W, -10 - R() * 160, 0, 60 + R() * 80, '#ffd84a', { coin: 1, g: 420, l: 2.2 }); }
    banner(p, art ? p.fx : ''); if (art) { await wait(0.8); const n = await choose(o.art.buttons); if (n >= 0) { artDone = true; o.art.pick?.(n); } } else await tap(big ? 1.9 : p.g === 'e' ? 1.1 : 0.8);
    hideBanner(); it.hero = false; tw(V, 'rays', 0, 0.35); tw(V, 'zoom', 1, 0.4); tw(V, 'dark', 0.45, 0.4); tw(C, 'a', 1, 0.4); await send(it, i, 0.42);
  }
  // A: the loot whirls up around the chest, prizes break out of it, and the last one is where the ring stops
  async function storm() {
    const N = [8, 10, 12, 13, 14][o.tier], end = o.prizes.length - 1 - (o.art ? 1 : 0), U = unit(), RX = Math.min(W * 0.4, 128 * S), RY = RX * tilt(), my = mouth(), TH = Math.min(my - 34, 62 * S), rk = Math.floor(N / 2), T = [1.3, 1.8, 2.1, 2.3, 2.6][o.tier];
    const deck = Array.from({ length: N }, (_, i) => { const p = i === rk ? o.prizes[end] : o.decoys[i % o.decoys.length]; return { im: p.im, c: p.c, i, h: 0.12 + 0.88 * ((i * 0.618) % 1), up: 0, x: cx, y: my, z: 1, z2: 0 }; }); IT.push(...deck);
    const place = () => { for (const d of deck) { if (d.free) continue; const a = V.base + (d.i * TAU) / N, h = d.h * d.up, w = 0.26 + 0.74 * h, z = (Math.sin(a) + 1) / 2, x1 = cx + Math.cos(a) * RX * w * d.up, y1 = my - h * TH + Math.sin(a) * RY * w, x2 = cx + Math.cos(a) * RX, y2 = by - C.up - 20 * S + Math.sin(a) * RY; d.x = lerp(x1, x2, V.mix); d.y = lerp(y1, y2, V.mix); d.z = z; d.z2 = U * (0.5 + 0.6 * z + V.mix * 0.55 * z) * Math.min(1, d.up * 1.6); d.dim = (1 - z) * 0.55; d.pulse && (d.z2 *= 1 + d.pulse, d.pulse *= 0.86); } }; o.tick.push(place);
    V.base = R() * TAU; V.spin = 9.5; snd('starfall', 0.45, 1.2); deck.forEach((d, i) => { d.up = 0.01; setTimeout(() => tw(d, 'up', 1, 0.7), i * 34); }); await wait(0.75);
    const gap = end > 5 ? 0.16 : end > 2 ? 0.24 : 0.34; for (let i = 0; i < end; i++) { const p = o.prizes[i], a = V.base + R(), it = { im: p.im, c: p.c, x: cx + Math.cos(a) * RX * 0.8, y: my - TH * (0.35 + R() * 0.5), z: 1, z2: U * 0.4, white: 1 }; IT.push(it); tw(it, 'white', 0, 0.22); snd('swing', 0.25, 1.1 + i * 0.05); ring(it.x, it.y, p.c, 46, 0.3); await tw(it, 'z2', U * 1.35, 0.17, E.back); send(it, i); await wait(gap); } if (end) await wait(0.25);
    // the ring: one lap after another, slower and slower
    tw(V, 'dark', 0.62, 0.5); tw(V, 'pillar', 0.35, 0.5); tw(V, 'mix', 1, 0.55, E.io); await wait(0.3); const w0 = V.spin; V.spin = 0; const b0 = V.base, want = Math.PI / 2 - (rk * TAU) / N; let b1 = want; while (b1 < b0 + (w0 * T) / 3 - Math.PI) b1 += TAU; const m = { u: 0 }; let tick = null;
    const roll = () => { V.base = b1 - (b1 - b0) * (1 - m.u) ** 3; const k = Math.floor((V.base - Math.PI / 2) / (TAU / N) + 0.5); if (k !== tick) { tick = k; const f = deck[((-k % N) + N) % N]; f.pulse = 0.28; snd('click', 0.5, 0.8 + m.u * 0.7); } }; o.tick.push(roll); await tw(m, 'u', 1, T, E.lin); o.tick = o.tick.filter((f) => f !== roll); V.base = b1; await wait(0.16);
    const it = deck[rk]; it.free = true; place(); o.tick = o.tick.filter((f) => f !== place); for (const d of deck) if (d !== it) burst(d.x, d.y, d.c, 7, 170, { l: 0.5 }); IT = IT.filter((d) => !deck.includes(d) || d === it); snd('explode', 0.35, 1.5); ring(cx, by - C.up - 20 * S, '#ffffff', RX * 1.2, 0.4, 0.3); V.mix = 0;
    await hero(it, o.prizes[end], end);
  }
  // B: every prize goes up as a firework and bursts in the color of its tier. The best one goes last, in the dark
  async function works() {
    const end = o.prizes.length - 1 - (o.art ? 1 : 0), U = unit(), my = mouth(), top = W > H ? 0.24 : 0.2;
    const up = async (p, x, y, s, wob = 0) => { const c = { x: cx, y: my }, f = () => { for (let k = 0; k < 2; k++) bit(c.x + Math.sin(t * 18) * wob, c.y, (R() - 0.5) * 50, 60 + R() * 60, k ? p.c : '#fff6d8', { g: 60, l: 0.5, add: 1, s: 3.2 }); }; o.tick.push(f); tw(c, 'x', x, s); await tw(c, 'y', y, s); o.tick = o.tick.filter((q) => q !== f); };
    const one = async (i) => { const p = o.prizes[i], x = cx + (((i * 0.618 + 0.2) % 1) - 0.5) * W * 0.66, y = H * (top + 0.16 * ((i * 0.37) % 1)); snd('dash', 0.3, 1 + i * 0.04); await up(p, x, y, 0.42); burst(x, y, p.c, 84, 380, { l: 1.1, s: 3 }); burst(x, y, p.c, 24, 160, { l: 0.7 }); burst(x, y, '#ffffff', 16, 130, { l: 0.5 }); ring(x, y, p.c, 120, 0.5); shake(5); snd('explode', 0.32, 1.1 + R() * 0.3); lit(p.c, x, y, 120, 1); const it = { im: p.im, c: p.c, x, y, z: 1, z2: 0, white: 1 }; IT.push(it); tw(it, 'white', 0, 0.3); tw(it, 'z2', U * 1.5, 0.28, E.back); await wait(0.34); tw(it, 'y', y + 12, 0.2, E.lin); await wait(0.14); await send(it, i, 0.38); };
    await wait(0.15); const L = []; for (let i = 0; i < end; i++) { L.push(one(i)); await wait(end > 5 ? 0.3 : 0.44); } await Promise.all(L);
    tw(V, 'dark', 0.86, 0.5); tw(V, 'pillar', 0, 0.4); tw(V, 'aura', 0.1, 0.4); await wait(0.45); const p = o.prizes[end], y = stageY(); C.sx = 1.15; C.sy = 0.85; tw(C, 'sx', 1, 0.5, E.wob); tw(C, 'sy', 1, 0.5, E.wob); snd('dash', 0.4, 0.6); await up({ c: '#fff6d8' }, cx, y, 1.05, 5); await wait(0.42);
    burst(cx, y, p.c, 130, 520, { star: 1, l: 1.3, s: 3.6, gr: 60 }); burst(cx, y, p.c, 60, 300, { l: 1.1 }); ring(cx, y, p.c, 300, 0.7); snd('explode', 0.6, 0.75); shake(14); const it = { im: p.im, c: p.c, x: cx, y, z: 1, z2: 4 }; IT.push(it); await hero(it, p, end, { y });
  }
  async function artifact() {
    const i = o.prizes.length - 1, p = o.prizes[i]; tw(V, 'aura', 0, 0.3); tw(V, 'pillar', 0, 0.3); tw(V, 'dark', 0.85, 0.5); await wait(0.6); say('Something else is in there…');
    for (let n = 0; n < 3; n++) { C.rot = (n % 2 ? -1 : 1) * 0.07; tw(C, 'rot', 0, 0.3, E.wob); snd('hit', 0.4, 0.6 + n * 0.15); shake(5 + n * 3); V.ac = p.c; tw(V, 'aura', 0.35 + n * 0.3, 0.2); land(10, cx, mouth(), 0.8); await wait(0.42); } say(''); snd('starfall', 0.6); tw(V, 'pillar', 1, 0.3); flash(0.5, p.c);
    const it = { im: p.im, c: p.c, x: cx, y: mouth(), z: 1, z2: 10, hero: true, white: 1, gl: 0.6 }; IT.push(it); tw(it, 'z2', unit() * 1.4, 1); await tw(it, 'y', stageY() + 30, 1, E.io); await hero(it, p, i, { art: true });
  }
  async function show() {
    const T = o.tier, best = o.prizes.reduce((a, p) => Math.max(a, RANK.indexOf(p.g || 'n')), 0), need = [1, 2, 3, 3, 4][T];
    snd('dash', 0.4, 0.7); C.y = -0.99; await tw(C, 'y', 0, 0.36, E.in); snd('impact', 0.55); shake([7, 9, 13, 11, 20][T]); C.sx = 1.28; C.sy = 0.7; tw(C, 'sx', 1, 0.6, E.wob); tw(C, 'sy', 1, 0.6, E.wob); ring(cx, by, '#ffffff', 95 * S * 0.8, 0.45, 0.22); for (let i = 0; i < 26; i++) bit(cx + (R() - 0.5) * 90, by, (R() < 0.5 ? -1 : 1) * (60 + R() * 190), -R() * 70, any(['#8b93a8', '#c9cedb', '#5b6275']), { g: 90, l: 0.7, d: 2.4, s: 3.4 }); land(16 + T * 6, cx, by - 20 * S);
    if (T === 3) { tw(V, 'stars', 1, 0.9); tw(C, 'up', 7 * S, 1, E.io); const fl = () => { C.x = 0; C.up = 7 * S + Math.sin(t * 2.4) * 4; }; wait(1.05).then(() => { if (!fast) o.tick.push(fl); }); } if (T === 4) { tw(V, 'red', 1, 0.6); bolt(); wait(0.5).then(bolt); } await wait(0.42); tw(V, 'aura', 0.3, 0.3);
    for (let i = 0; i < need; i++) { if (!i) say(need > 1 ? 'Tap to break the lock' : 'Tap to open'); await tap(i ? 1 : 2.4); if (i === need - 1) say(''); const k = RANK[Math.round(((i + 1) / need) * best)], c = COL[k], up = c !== V.ac; V.ac = c; tw(V, 'seam', (i + 1) / need, 0.16); tw(V, 'aura', 0.4 + (0.6 * (i + 1)) / need, 0.2); C.rot = (i % 2 ? -1 : 1) * 0.1; tw(C, 'rot', 0, 0.45, E.wob); C.sx = 0.86; C.sy = 1.18; tw(C, 'sx', 1, 0.45, E.wob); tw(C, 'sy', 1, 0.45, E.wob); snd('hit', 0.6, 0.75 + i * 0.16); shake(6 + i * 3); land(12, cx, by - 34 * S); burst(cx, by - C.up - 24 * S, c, 16 + i * 8, 220); if (up && best > 0) { ring(cx, by - C.up - 26 * S, c, 85 * S, 0.5); snd('gem', 0.5, 0.9 + i * 0.25); } if (T === 4) bolt(); await wait(0.3); }
    // it holds its breath, then the lid flies open
    tw(V, 'dark', 0.6, 0.3); tw(V, 'zoom', 1.09, 0.34, E.io); C.sx = 1; tw(C, 'sx', 1.14, 0.34, E.io); tw(C, 'sy', 0.82, 0.34, E.io); const jit = () => { C.x = (R() - 0.5) * 5; }; if (!calm) o.tick.push(jit); await wait(0.42); o.tick = o.tick.filter((f) => f !== jit); C.x = 0;
    C.open = true; V.seam = 0; C.sx = 0.8; C.sy = 1.3; tw(C, 'sx', 1, 0.6, E.wob); tw(C, 'sy', 1, 0.6, E.wob); flash(0.9); shake(18 + T * 3); snd('explode', 0.55); snd('open', 0.6); const my = mouth(); ring(cx, my, V.ac, 170 * S * 0.7, 0.6); ring(cx, by, '#ffffff', 130 * S * 0.8, 0.5, 0.25); land(40 + T * 14, cx, my, 1.5); burst(cx, my, V.ac, 50 + T * 18, 380, { l: 1.1 }); tw(V, 'pillar', 1, 0.16, E.out); tw(V, 'zoom', 1, 0.5); tw(V, 'aura', 0.7, 0.4); tw(V, 'dark', 0.45, 0.6); if (T === 4) for (let i = 0; i < 3; i++) wait(0.15 * i).then(bolt);
    if (!fast) { slow = 0.12; setTimeout(() => { slow = 1; }, 130); } if (T === 2 || T === 4) { let k = 0; const f = (dt) => { if ((k += dt) < 1.6 && R() < dt * 46) bit(cx + (R() - 0.5) * 34, my, (R() - 0.5) * 300, -260 - R() * 220, '#ffd84a', { coin: 1, g: 620, l: 2.2 }); }; o.tick.push(f); }
    await wait(0.3); await (o.style === 'works' ? works() : storm()); if (o.art) await artifact();
    tw(V, 'dark', 0.5, 0.4); tw(V, 'pillar', 0.15, 0.4); tw(V, 'rays', 0, 0.3);
  }
  // the end: everything that was inside, with its name, over the open chest
  async function listAll() {
    const G = document.createElement('div'); G.className = `op-g${o.prizes.length > 7 ? ' many' : ''}`;
    G.innerHTML = o.prizes.map((p, i) => `<div style="--c:${p.c};animation-delay:${(i * 0.04).toFixed(2)}s"><span class="op-c">${p.isNew ? '<em>New</em>' : ''}${p.html}</span><b>${p.n}</b><small>${p.note || p.s || ''}</small></div>`).join('');
    el.append(G); $('.op-l').style.display = 'none';
  }
  let stop = null; // closes the one that's open (Escape, or the app going back to the title)
  async function play(opt) {
    o = { style: Math.random() < 0.5 ? 'storm' : 'works', decoys: opt.prizes, ...opt, tick: [] }; const n = o.prizes.length;
    calm = matchMedia('(prefers-reduced-motion: reduce)').matches; artDone = false;
    el = document.createElement('div'); el.className = 'op'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', o.title);
    el.innerHTML = `<canvas></canvas><div class="op-h">${o.title}</div><div class="op-r"><button class="btn small secondary op-k">Skip</button></div><div class="op-n" aria-live="polite"></div><div class="op-t"></div><div class="op-b"><div class="op-l">${Array.from({ length: n }, (_, i) => `<div class="op-s ${o.art && i === n - 1 ? 'x' : ''}"></div>`).join('')}</div><div class="op-e"></div></div>`;
    (o.host || document.body).append(el); cv = $('canvas'); g = cv.getContext('2d'); reset(); size(); fast = false; slow = 1; t = 0; Q = []; TW = []; on = true; const rs = () => size(); addEventListener('resize', rs);
    await loadRoom().decode().catch(() => {}); last = performance.now(); raf = requestAnimationFrame(step);
    el.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) tapped?.(); });
    const skip = () => { if (fast) return; fast = true; const q = Q; Q = []; for (const a of TW) a.o[a.k] = a.b; TW = []; tapped?.(); picked?.(-1); for (const x of q) x[1](); };
    $('.op-k').onclick = () => { Audio.play('click'); skip(); };
    stop = (k) => { if (k === 'tap') { if (tapped) tapped(); else el.querySelector('.op-e .btn')?.click(); } else if ($('.op-k')?.style.visibility !== 'hidden') skip(); };
    await show(); for (let i = 0; i < n; i++) fill(i); hideBanner(); say(''); C.open = true; C.y = 0; C.a = 1; IT = []; $('.op-k').style.visibility = 'hidden'; fast = false;
    // skipped before the artifact's turn: it's still shown, and equipping it is still asked
    if (o.art && !artDone) { const p = o.prizes[n - 1], y = stageY(), z = unit() * (W > H ? 2.5 : 3.4); IT.push({ im: p.im, c: p.c, x: cx, y, z: 1, z2: z, hero: true, gl: 1 }); V.dark = 0.8; V.rays = 0.8; V.rc = p.c; V.ry = y; C.a = 0.13; $('.op-n').style.top = y + z * 0.56 + (W > H ? 2 : 14) + 'px'; banner(p, p.fx); snd('victory', 0.6); artDone = true; o.art.pick?.(await choose(o.art.buttons)); hideBanner(); IT = []; V.rays = 0; C.a = 1; }
    tw(V, 'dark', 0.62, 0.3); V.pillar = 0.1; await listAll(); el.classList.add('end'); btns(o.buttons || ['Close']); const B = $('.op-e');
    const pick = await new Promise((r) => { B.onclick = (e) => { const b = e.target.closest('button'); if (b) { Audio.play('click'); r(+b.dataset.i); } }; }); on = false; stop = null; cancelAnimationFrame(raf); removeEventListener('resize', rs); el.remove(); SI.clear(); return pick;
  }
  return { play, key: (k) => stop?.(k), get open() { return on; } };
})();
