// (1.77, the owner's ask) The first survivalmon you ever free gets a moment of its own: the run stands still, the view closes in
// on it, the dark shell the star put on it cracks with light, flakes off, and bursts; the bit of star in it flees into the sky,
// and there it is in its own colours, hopping for joy. Later ones are freed as before (systems/combat.js catchWild).
// Mixed into Game. While it plays, game.modal is 'freeing', so nothing else moves.
import { drawCreature, dir8, WS } from '../gfx/art.js';
import { TYPES, SPECIES } from '../content/species.js';
import { rand, TAU, dist2 } from '../core/util.js';
import { Audio } from '../core/audio.js';

const IN = 0.4, CRACK = [0.45, 1.55], BURST = 1.75, LAND = 2.55, OUT = 3.6, END = 4.05; // seconds
const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
const ease = (v) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); }, clamp = (v) => Math.max(0, Math.min(1, v));
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export const Freeing = {
  // e: the wild one that was just beaten; o: { joined, done }
  startFreeing(e, { joined = true, done = null } = {}) {
    const a = e.art, left = e.face < 0, src = left ? a.L : a.R, W = src.width, H = src.height, type = TYPES[SPECIES[e.wild].type];
    const CELL = W > 80 ? 4 : 3; // the shell's chips, in the picture's own px
    // the shell: the picture gone dark, a violet rim round it
    const dark = canvas(W, H), g = dark.getContext('2d');
    g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(22, 5, 34, 0.84)'; g.fillRect(0, 0, W, H);
    const rim = canvas(W, H), q = rim.getContext('2d'); q.drawImage(src, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#9a48e0'; q.fillRect(0, 0, W, H);
    // its chips: every bit of the picture that has something in it. A third of them come off along the way, the rest in the burst
    const px = src.getContext('2d').getImageData(0, 0, W, H).data, chips = [], ax = left ? W - a.ax : a.ax, mx = ax, my = a.ay - (a.ch * WS) / 2;
    for (let y = 0; y < H; y += CELL) for (let x = 0; x < W; x += CELL) {
      const i = (Math.min(H - 1, y + 2) * W + Math.min(W - 1, x + 2)) * 4;
      if (px[i + 3] < 60) continue;
      const far = Math.hypot(x - mx, y - my) / 40;
      chips.push({ x, y, at: Math.random() < 0.36 ? rand(0.95, BURST - 0.05) : BURST, an: Math.atan2(y - my, x - mx) + rand(-0.4, 0.4), v: rand(38, 120) * (0.6 + far), up: rand(18, 62), life: rand(0.45, 0.95), c: ['#1c0828', '#2c1040', '#481a68', '#7a34b0'][(Math.random() * 4) | 0] });
    }
    // the cracks: from its middle outwards, each a crooked line, longer and longer
    const cracks = [];
    for (let k = 0; k < 8; k++) {
      let x = mx + rand(-3, 3), y = my + rand(-3, 3), an = (k / 8) * TAU + rand(-0.3, 0.3); const n = 9, pts = [[x, y]];
      for (let i = 0; i < n; i++) { an += rand(-0.6, 0.6); x += Math.cos(an) * W * 0.065; y += Math.sin(an) * H * 0.065; pts.push([x, y]); }
      cracks.push({ pts, at: CRACK[0] + k * 0.09, for: CRACK[1] - CRACK[0] - k * 0.07 });
    }
    // in the thick of a fight it can stand right on top of you: then it breaks free beside you, where there is room
    const P = this.player; let X = e.x, Y = e.y;
    if (Math.abs(X - P.x) < 34 && Math.abs(Y - P.y) < 30) {
      const side = X < P.x ? -1 : 1, spots = [[side * 40, 6], [-side * 40, 6], [side * 40, -14], [-side * 40, -14], [side * 40, 26], [-side * 40, 26]].map(([dx, dy]) => [P.x + dx, P.y + dy]);
      [X, Y] = spots.find(([x, y]) => this.world.walkable?.(x, y)) || spots[0];
    }
    this.freeing = { t: 0, x: X, y: Y, art: a, left, joined, done, dark, rim, cell: CELL, shell: canvas(W, H), chips, cracks, ax, col: type?.color || '#ffe07a', snap: null, played: new Set(),
      name: SPECIES[e.wild].name, motes: Array.from({ length: 26 }, () => ({ an: rand(0, TAU), r: rand(6, 34), at: rand(BURST, LAND + 0.5), v: rand(14, 34), s: Math.random() < 0.3 ? 2 : 1 })),
      smoke: Array.from({ length: 16 }, () => ({ an: rand(0, TAU), r: rand(2, 12), v: rand(10, 34), at: BURST + rand(0, 0.12), life: rand(0.7, 1.2), s: rand(3, 8) })) };
    P.faceAngle = Math.atan2(Y - P.y, X - P.x); P.d8 = dir8(P.faceAngle); P.iframes = 0; P.flash = 0; // you watch it (and don't blink from the last hit)
    this.modal = 'freeing';
    this.ui.prompt(null);
    document.body.classList.add('freeing');
  },
  updateFreeing(dt) {
    const F = this.freeing;
    if (!F) { this.modal = null; return; }
    F.t += Math.min(dt, 0.05);
    const at = (t, id, fn) => { if (F.t >= t && !F.played.has(id)) { F.played.add(id); fn(); } };
    at(0, 'in', () => Audio.fx('impact', 0.5, 0.7));
    [0.5, 0.8, 1.02, 1.2, 1.35, 1.47, 1.57, 1.65].forEach((t, i) => at(t, 'c' + i, () => { Audio.fx('hit', 0.28 + i * 0.03, 0.8 + i * 0.13); if (i > 2) Audio.fx('gem', 0.2, 0.8 + i * 0.1); }));
    at(BURST, 'burst', () => { Audio.fx('explode', 0.42, 1.25); Audio.fx('starfall', 0.45, 1.3); Audio.play('hatch'); });
    at(BURST + 0.45, 'free', () => { Audio.play('victory'); this.banner(`${F.name} is free!`, '#ffe07a', true, F.joined ? 'The star has let go of it. It wants to come with you!' : 'The star has let go of it. It waits for you at the Ranch.'); this.ui.el.banners.lastChild?.classList.add('high'); });
    at(LAND, 'hop1', () => Audio.fx('heal', 0.3, 1.2)); at(LAND + 0.36, 'hop2', () => Audio.fx('coin', 0.3, 1.2));
    if (F.t >= END) this.endFreeing();
  },
  endFreeing() {
    const F = this.freeing, P = this.player;
    if (!F) return;
    this.freeing = null;
    if (this.modal === 'freeing') this.modal = null;
    document.body.classList.remove('freeing');
    // a moment to find your feet again: the ones close by are pushed back
    P.iframes = Math.max(P.iframes || 0, 1.5);
    for (const e of this.enemies) {
      const d2 = dist2(e.x, e.y, P.x, P.y); if (e.dead || e.boss || d2 > 90 * 90) continue;
      const d = Math.sqrt(d2) || 1; e.kbx += ((e.x - P.x) / d) * 220; e.kby += ((e.y - P.y) / d) * 220;
    }
    F.done?.(F.x, F.y);
  },

  // the world stands still, so one picture of it is enough: the view closes in on that
  drawFreeing(ctx, cam) {
    const F = this.freeing, V = this.view, t = F.t, cv = this.canvas;
    if (!F.snap) { F.snap = canvas(cv.width, cv.height); F.snap.getContext('2d').drawImage(cv, 0, 0); F.fx = F.x - cam.x; F.fy = F.y - 13 - cam.y; }
    const k = ease(t / IN) * (1 - ease((t - OUT) / (END - OUT))), near = Math.max(3, Math.round(V.h / 62)), z = 1 + (near - 1) * k;
    const X = F.fx + (V.w / 2 - F.fx) * k, Y = F.fy + (V.h * 0.66 - F.fy) * k; // where its middle stands on the screen
    const shake = t < BURST ? ease((t - 0.3) / 1.3) : Math.max(0, 1 - (t - BURST) / 0.35) * 1.6;
    const jx = shake * Math.sin(t * 71) * 1.1, jy = shake * Math.cos(t * 57) * 0.7;
    ctx.fillStyle = '#0d0716'; ctx.fillRect(0, 0, V.w, V.h);
    ctx.drawImage(F.snap, X - F.fx * z + jx, Y - F.fy * z + jy, V.w * z, V.h * z);
    // the dark closes in, and lifts when it is free
    const night = k * (t < BURST ? 0.86 : 0.86 - 0.5 * ease((t - BURST) / 0.8)), gr = ctx.createRadialGradient(X, Y, 14 * z, X, Y, V.w * 0.6);
    gr.addColorStop(0, `rgba(14,5,26,${night * 0.35})`); gr.addColorStop(0.45, `rgba(14,5,26,${night * 0.85})`); gr.addColorStop(1, `rgba(8,2,16,${night})`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, V.w, V.h);

    ctx.save(); ctx.translate(X + jx, Y + jy); ctx.scale(z, z); ctx.imageSmoothingEnabled = false; // from here on: 0, 0 is its middle, in the world's own size
    const A = F.art, feet = 13;
    // light behind it: thin beams out of the cracks, then a slow golden wheel once it is free
    const free = t >= BURST, u = t - BURST, wheel = free ? ease(u / 0.25) * (1 - ease((t - LAND - 0.2) / 0.8)) : 0, leak = free ? 0 : ease((t - 0.8) / 0.95);
    if (wheel > 0 || leak > 0) {
      const n = free ? 12 : 3 + Math.floor(leak * 7), R = free ? 62 : 22 + 46 * leak;
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const an = (i / n) * TAU + (free ? t * 0.5 : Math.sin(i * 7.3) * 0.5 + t * 0.12), w = free ? 0.11 : 0.03 + 0.05 * leak * (0.6 + 0.4 * Math.sin(t * 23 + i * 2));
        const rg = ctx.createRadialGradient(0, 0, 3, 0, 0, R); rg.addColorStop(0, free ? `rgba(255,232,150,${0.55 * wheel})` : `rgba(255,240,190,${0.85 * leak})`); rg.addColorStop(1, 'rgba(255,200,80,0)');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(an - w) * R, Math.sin(an - w) * R); ctx.lineTo(Math.cos(an + w) * R, Math.sin(an + w) * R); ctx.closePath(); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // its shadow on the ground
    const lift = free ? 9 * ease(u / 0.35) * (1 - ease((t - LAND + 0.22) / 0.22)) : 0, h2 = t - LAND, hop = h2 > 0 && h2 < 0.72 ? Math.abs(Math.sin((h2 / 0.36) * Math.PI)) * 7 : 0;
    ctx.fillStyle = 'rgba(10,6,20,.38)'; ctx.beginPath(); ctx.ellipse(0, feet, 9 - (lift + hop) * 0.25, 3 - (lift + hop) * 0.08, 0, 0, TAU); ctx.fill();
    const dx = -F.ax / WS, dy = feet - A.ay / WS;
    if (!free) {
      // its own colours show wherever a chip has come off
      const S = F.shell, g = S.getContext('2d'), CELL = F.cell, fine = S.width / 96;
      ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 9);
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(F.rim, dx + ox * 0.75, dy + oy * 0.75, S.width / WS, S.height / WS);
      ctx.globalAlpha = 1;
      drawCreature(ctx, A, 0, feet, { left: F.left });
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, S.width, S.height); g.drawImage(F.dark, 0, 0);
      g.globalCompositeOperation = 'source-atop'; g.lineCap = 'round'; g.lineJoin = 'round';
      const glow = 0.75 + 0.25 * Math.sin(t * 18);
      for (const [w, c] of [[4.2 * fine, `rgba(190,90,255,${0.6 * glow})`], [2.4 * fine, `rgba(255,214,110,${glow})`], [1.1 * fine, '#ffffff']]) {
        g.strokeStyle = c; g.lineWidth = w; g.beginPath();
        for (const cr of F.cracks) { const n = clamp((t - cr.at) / cr.for) * (cr.pts.length - 1); if (n <= 0) continue; g.moveTo(...cr.pts[0]); for (let i = 1; i <= Math.floor(n); i++) g.lineTo(...cr.pts[i]); const i = Math.floor(n), f = n - i; if (i < cr.pts.length - 1) g.lineTo(cr.pts[i][0] + (cr.pts[i + 1][0] - cr.pts[i][0]) * f, cr.pts[i][1] + (cr.pts[i + 1][1] - cr.pts[i][1]) * f); }
        g.stroke();
      }
      g.globalCompositeOperation = 'source-over';
      for (const c of F.chips) if (t >= c.at) g.clearRect(c.x, c.y, CELL, CELL);
      ctx.drawImage(S, dx, dy, S.width / WS, S.height / WS);
      // white heat right before it breaks
      const hot = ease((t - (BURST - 0.22)) / 0.22);
      if (hot > 0) drawCreature(ctx, A, 0, feet, { left: F.left, flash: true, alpha: hot });
    } else {
      // the dark leaves as smoke, behind it
      for (const s of F.smoke) { const q = (t - s.at) / s.life; if (q < 0 || q > 1) continue; ctx.globalAlpha = 0.5 * (1 - q); ctx.fillStyle = '#3a1656'; ctx.beginPath(); ctx.arc(Math.cos(s.an) * (s.r + s.v * q), Math.sin(s.an) * (s.r + s.v * q) * 0.6 - 26 * q, s.s * (0.6 + q), 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
      const sq = h2 > 0 && h2 < 0.72 ? 1 - 0.12 * (1 - hop / 7) : 1;
      drawCreature(ctx, A, 0, feet, { left: F.left, anim: 'idle', at: t, bob: lift + hop, sx: 2 - sq, sy: sq });
      if (u < 0.22) drawCreature(ctx, A, 0, feet, { left: F.left, flash: true, alpha: 1 - u / 0.22, bob: lift });
    }
    // the chips: the early ones drift up like ash, the rest fly
    for (const c of F.chips) {
      const s = t - c.at; if (s < 0 || s > c.life) continue;
      const early = c.at < BURST, r = c.v * s * (early ? 0.22 : 1), x = dx + c.x / WS + Math.cos(c.an) * r, y = dy + c.y / WS + Math.sin(c.an) * r * 0.8 + (early ? -c.up * s * 0.7 : -c.up * s + 150 * s * s);
      ctx.globalAlpha = clamp((c.life - s) / 0.3); ctx.fillStyle = c.c; ctx.fillRect(x, y, F.cell / WS, F.cell / WS);
      if (!early && s < 0.12) { ctx.fillStyle = '#ffe9a8'; ctx.fillRect(x, y, 1, 1); }
    }
    // the bit of star that held it flees into the sky
    if (free) {
      if (u < 0.75) for (let i = 0; i < 7; i++) { const q = clamp(u / 0.75 - i * 0.045); ctx.globalAlpha = (1 - i / 7) * (1 - ease((u - 0.5) / 0.25)); ctx.fillStyle = i ? '#a040e0' : '#ffffff'; const s = i ? 3 - i * 0.35 : 3; ctx.fillRect(Math.sin(q * 9) * 7 * q - s / 2, -10 - 92 * q * q - s / 2, s, s); if (!i) { ctx.fillStyle = '#c050ff'; ctx.globalAlpha *= 0.45; ctx.beginPath(); ctx.arc(Math.sin(q * 9) * 7 * q, -10 - 92 * q * q, 5, 0, TAU); ctx.fill(); } }
      // rings over the ground
      for (const [from, col, w] of [[0, '#ffffff', 3], [0.09, F.col, 2]]) { const q = (u - from) / 0.55; if (q > 0 && q < 1) { ctx.globalAlpha = 1 - q; ctx.strokeStyle = col; ctx.lineWidth = w * (1 - q * 0.6); ctx.beginPath(); ctx.ellipse(0, feet - 2, 8 + 78 * Math.sqrt(q), (8 + 78 * Math.sqrt(q)) * 0.5, 0, 0, TAU); ctx.stroke(); } }
      // sparks of light round it
      for (const m of F.motes) { const s = t - m.at; if (s < 0 || s > 0.9) continue; ctx.globalAlpha = Math.sin((s / 0.9) * Math.PI); ctx.fillStyle = m.s > 1 ? '#fff6cf' : F.col; const x = Math.cos(m.an) * m.r, y = feet - 6 + Math.sin(m.an) * m.r * 0.4 - m.v * s; ctx.fillRect(x, y, m.s, m.s); if (m.s > 1) { ctx.fillRect(x - 1, y + 0.5, 4, 1); ctx.fillRect(x + 0.5, y - 1, 1, 4); } }
      // hearts, once it has landed
      for (const [from, ox, big] of [[0.05, 0, 1], [0.32, -10, 0.6], [0.5, 10, 0.6]]) { const s = h2 - from; if (s < 0 || s > 0.95) continue; const p = Math.min(1, s / 0.12) * big; ctx.globalAlpha = clamp((0.95 - s) / 0.3); ctx.fillStyle = '#ff5a8a'; const hx = ox - 3.5 * p, hy = feet - (A.ch || 24) - 9 - hop - s * 10; HEART.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') ctx.fillRect(hx + i * p, hy + j * p, p, p); }); }
    }
    ctx.globalAlpha = 1; ctx.restore();
    // the flash
    if (free && u < 0.4) { ctx.globalAlpha = 0.9 * (1 - u / 0.4) ** 1.7; ctx.fillStyle = '#fffaf0'; ctx.fillRect(0, 0, V.w, V.h); ctx.globalAlpha = 1; }
  },
};
