// Pickups mixin for Game: EXP gems, coins, hearts, magnets, bombs, eggs, and (1.72) the run's treasure chests ('tchest',
// kept closed until the run is over: systems/chests.js) and the Torn Map's buried one ('buried').
import { rand, dist2, TAU } from '../core/util.js';
import { Audio } from '../core/audio.js';
import { SPR, ICON } from '../gfx/assets.js';
import { ICON_ART, snap } from '../gfx/art.js';
import { STONES, TYPES } from '../content/species.js';
import { Box } from './collection.js';
import { Chests, chestName, landName } from './chests.js';
import { CHESTS, MYTHIC, STAR } from '../content/chests.js';
import { drawChest } from '../gfx/chestart.js';
import { GEAR_SETS, TIERS, gearIcon } from '../content/gear.js';
import { TILE } from '../world/world.js';

// A gear drop by tier: [beam half-width, beam height, sparkles, how much bigger the piece floats]
const GEAR_DROP = { r: [3.5, 32, 4, 1.2], e: [5, 44, 7, 1.3], l: [7, 64, 11, 1.5], m: [8, 76, 14, 1.6] };

// (1.82) An egg and an evolution stone stand in a beam too (a player: "rare drops are really hard to notice"), a stone's in its type's colour
const RARE_DROP = { egg: [5, 44, 7, 1.15], stone: [5, 44, 7, 1.15] };
const EGG_COLOR = '#ffd23f', stoneColor = (id) => TYPES[STONES[id]?.type]?.color || EGG_COLOR;
// What a badge at the edge of the screen points to: its rank (the higher one shows when two are in one spot) and its colour, or null
const dropMark = (k) => {
  if (k.kind === 'tchest') return [4 + k.value.t, CHESTS[k.value.t].c];
  if (k.kind === 'egg') return [3, EGG_COLOR];
  if (k.kind === 'stone') return [2, stoneColor(k.value)];
  if (k.kind === 'gear') { const T = GEAR_SETS[k.value.set]?.tier || 'r'; return T === 'r' ? null : [T === 'e' ? 1 : T === 'l' ? 5 : 8, TIERS[T].color]; }
  return null;
};
const MARKS = 3; // badges at once: the nearest ones

const SPRITE = { xp1: 'gem_s', xp5: 'gem_m', xp25: 'gem_l', coin: 'coin', heart: 'heart', magnet: 'magnet_pick', bomb: 'bomb_pick', egg: 'egg' };

const PULLED = new Set(['xp', 'coin', 'heart', 'berry', 'shard', 'stone', 'egg', 'gear', 'tchest']);

export const Pickups = {
  spawnPickup(kind, x, y, value = 1) {
    if (kind === 'xp') {
      const gems = this.pickupCount.xp;
      if (gems > 320) {
        // Too many gems on the ground (they never fade): this one joins a gem right where it fell, or
        // else takes over the gem farthest from you, so the EXP always lands where the fighting is.
        // (It used to join a random gem, usually far behind you: past 320 gems, kills gave nothing.)
        const P = this.player;
        let near = null, nd = 36 * 36, far = null, fd = -1;
        for (const o of this.pickups) {
          if (o.kind !== 'xp' || o.magnet || o.taken) continue;
          const d = (o.x - x) ** 2 + (o.y - y) ** 2;
          if (d < nd) { nd = d; near = o; }
          const dp = P ? (o.x - P.x) ** 2 + (o.y - P.y) ** 2 : 0;
          if (dp > fd) { fd = dp; far = o; }
        }
        const icon = (v) => (v >= 25 ? 'xp25' : v >= 5 ? 'xp5' : 'xp1');
        if (near) { near.value += value; near.icon = icon(near.value); return; }
        if (far) { value += far.value; far.taken = true; } // the far one goes, its EXP comes along
      }
      this.pickupCount.xp = gems + 1;
    }
    const a = rand(0, TAU), s = rand(10, 40);
    const icon = kind === 'xp' ? (value >= 25 ? 'xp25' : value >= 5 ? 'xp5' : 'xp1')
      : kind === 'stone' ? STONES[value].icon : kind === 'gear' ? gearIcon(value.set, value.slot) : kind;
    this.pickups.push({ kind, x, y, value, icon, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, magnet: false, bob: rand(0, TAU) });
    if (kind === 'gear') { // it lands with a flash in its tier's colour (an Epic or Legendary one is heard too)
      const T = GEAR_SETS[value.set]?.tier || 'r';
      this.addEffect({ type: 'flashring', x, y, R: T === 'm' ? 40 : T === 'l' ? 34 : T === 'e' ? 24 : 16, life: 0.35, color: TIERS[T].color });
      if (T !== 'r') { this.particles.burst(x, y - 6, { n: T === 'm' ? 32 : T === 'l' ? 26 : 14, colors: [TIERS[T].color, '#ffffff'], speed: 70, life: 0.6, up: 30 }); Audio.play(T === 'l' || T === 'm' ? 'levelup' : 'chest'); }
    }
    if (kind === 'egg' || kind === 'stone') this.addEffect({ type: 'flashring', x, y, R: 24, life: 0.35, color: kind === 'egg' ? EGG_COLOR : stoneColor(value) });
    if (kind === 'tchest') { // (1.72) a treasure chest lands with a flash in its tier's colour
      const T = CHESTS[value.t];
      this.addEffect({ type: 'flashring', x, y, R: 18 + value.t * 7, life: 0.4, color: T.c });
      this.particles.burst(x, y - 6, { n: 10 + value.t * 6, colors: [T.c, '#ffffff'], speed: 70, life: 0.6, up: 30 });
      Audio.play(value.t >= STAR ? 'levelup' : 'chest');
    }
  },
  updatePickups(dt) {
    const P = this.player, S = P.stats;
    const mr2 = S.magnet * S.magnet;
    for (const k of this.pickups) {
      if (k.taken) continue; // folded into a newer gem (see spawnPickup), going away this frame
      k.t += dt;
      k.x += k.vx * dt; k.y += k.vy * dt;
      k.vx *= 1 - 5 * dt; k.vy *= 1 - 5 * dt;
      // a drop that came down in water (or inside a rock or a tree) washes up on the nearest shore
      if (!k.settled && k.t > 0.3) {
        k.settled = true;
        if (!this.world.walkable(k.x, k.y)) k.shore = this.shoreNear(k.x, k.y);
      }
      if (k.shore && !k.magnet) {
        const dx = k.shore.x - k.x, dy = k.shore.y - k.y, d = Math.hypot(dx, dy);
        if (d < 1.5) k.shore = null;
        else {
          const sp = Math.max(40, Math.min(150, d * 4)) * dt;
          k.x += (dx / d) * Math.min(d, sp); k.y += (dy / d) * Math.min(d, sp);
          if (Math.random() < 10 * dt) this.particles.add({ x: k.x + rand(-3, 3), y: k.y, vx: rand(-6, 6), vy: rand(-8, -2), life: 0.35, color: '#d8f2ff', size: 1 });
        }
      }
      const d2 = dist2(k.x, k.y, P.x, P.y);
      // (1.89) everything you'd always want comes to you within your Pickup range; what you pick the moment for (a magnet, a
      // bomb) and what's still in the ground (a buried chest) waits until you step on it
      const pullable = k.fly || PULLED.has(k.kind);
      if (pullable && (k.magnet || d2 < mr2) && k.t > 0.25) {
        k.magnet = true;
        const d = Math.sqrt(d2) || 1;
        const sp = 140 + k.t * 40;
        k.x += ((P.x - k.x) / d) * sp * dt;
        k.y += ((P.y - 4 - k.y) / d) * sp * dt;
      }
      if (d2 < (k.kind === 'tchest' || k.kind === 'buried' ? 196 : 100) && k.t > 0.25) this.collect(k);
    }
    this.pickups = this.pickups.filter((k) => !k.taken);
    let xp = 0; for (const k of this.pickups) if (k.kind === 'xp') xp++;
    this.pickupCount.xp = xp;
  },
  // The middle of the nearest tile you can stand on (searching outward ring by ring), or null
  shoreNear(x, y) {
    const W = this.world, tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    for (let r = 1; r <= 30; r++) {
      let best = null, bd = Infinity;
      const tryTile = (i, j) => {
        if (W.solidAt(tx + i, ty + j) !== 0) return;
        const cx = (tx + i + 0.5) * TILE, cy = (ty + j + 0.5) * TILE, d = (cx - x) ** 2 + (cy - y) ** 2;
        if (d < bd) { bd = d; best = { x: cx, y: cy }; }
      };
      for (let i = -r; i <= r; i++) { tryTile(i, -r); tryTile(i, r); }
      for (let j = -r + 1; j < r; j++) { tryTile(-r, j); tryTile(r, j); }
      // a little scatter inside the tile, so several drops don't stack on one spot
      if (best) return { x: best.x + rand(-4, 4), y: best.y + rand(-3, 3) };
    }
    return null;
  },
  collect(k) {
    const P = this.player, S = P.stats;
    k.taken = true;
    switch (k.kind) {
      case 'xp': P.addXp(k.value); Audio.play('gem'); break;
      case 'coin': { const v = k.value * (this.tierMult?.coins || 1); P.coins += v; this.runStats.coins += v; Audio.play('coin'); break; }
      case 'heart': P.heal(20 * S.heartMult); this.fx?.heart?.(); Audio.play('heal'); break;
      case 'magnet': for (const o of this.pickups) if (o.kind === 'xp') { o.magnet = true; o.t = Math.max(o.t, 0.3); } Audio.play('levelup'); break;
      case 'bomb':
        this.addEffect({ type: 'flashring', x: P.x, y: P.y, R: 260, life: 0.5, color: '#ffffff' });
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Math.abs(e.x - P.x) < this.view.w / 2 + 20 && Math.abs(e.y - P.y) < this.view.h / 2 + 20)
            this.damageEnemy(e, e.boss ? 300 : 99999, { raw: true, silent: true, bomb: true });
        }
        this.shake(6, 0.4); Audio.play('explode'); break;
      case 'buried':
        this.particles.burst(k.x, k.y, { n: 26, colors: ['#8a5a36', '#c99a6b', '#e3c48c'], speed: 80, life: 0.6, up: 40 });
        this.feed('X marks the spot!', '#ffe07a');
        this.ui.tip('buried');
        // falls through: what was buried is a chest like any other
      case 'tchest': {
        const c = k.value, T = CHESTS[c.t], land = landName(c);
        Chests.take(this, c);
        this.particles.burst(k.x, k.y - 8, { n: 18, colors: [T.c, '#ffffff'], speed: 70, life: 0.5, up: 26 });
        this.feed(`${chestName(c)}${land ? ` from the ${land}` : ''}`, T.c);
        this.ui.chestBump?.();
        this.ui.tip('chest');
        this.fx?.chest?.();
        Audio.play('chest');
        break;
      }
      case 'egg': this.findEgg(k.x, k.y); break;
      case 'gear':
        this.particles.burst(k.x, k.y - 8, { n: 16, colors: [TIERS[GEAR_SETS[k.value.set]?.tier || 'r'].color, '#ffffff'], speed: 60, life: 0.5, up: 24 });
        this.collectGear(k.value); break;
      case 'berry': this.feedTeam(1); break;
      case 'stone': this.gainStone(k.value); break;
      case 'shard':
        P.shards = (P.shards || 0) + k.value;
        this.feed(`+${k.value} Skyfall Shard`, '#c8a8ff');
        this.ui.tip('shard');
        this.particles.burst(k.x, k.y - 6, { n: 14, colors: ['#c8a8ff', '#8fd0ff', '#ffffff'], speed: 60, life: 0.5, up: 20 });
        Audio.play('gem'); break;
    }
  },
  // (1.22) When a run ends, what still lies on the ground comes home with you: gear, coins, evolution
  // stones, Skyfall Shards, eggs, the survivalmon EXP of berries and treasure chests (1.72: a chest still buried stays
  // there). What only matters during the run (EXP gems, hearts, magnets, bombs) stays behind. this.swept counts it for the run
  // summary; no tips pop up while it runs (this.sweeping).
  sweepGround() {
    const P = this.player, s = (this.swept ||= { gear: 0, legend: 0, stones: 0, eggs: 0, chests: 0 });
    this.sweeping = true;
    try {
      for (const k of this.pickups) {
        if (k.taken) continue;
        switch (k.kind) {
          case 'gear': k.taken = true; s.gear++; if ('lm'.includes(GEAR_SETS[k.value.set]?.tier)) s.legend++; this.collectGear(k.value); break;
          case 'coin': { k.taken = true; const v = k.value * (this.tierMult?.coins || 1); P.coins += v; this.runStats.coins += v; break; }
          case 'stone': k.taken = true; Box.addItem(k.value); this.noteStone(k.value); s.stones++; break;
          case 'shard': k.taken = true; P.shards = (P.shards || 0) + k.value; break;
          case 'egg': k.taken = true; this.findEgg(k.x, k.y); s.eggs++; break;
          case 'berry': k.taken = true; if (P.pets.length) this.monPool = (this.monPool || 0) + P.pets.length * (this.tierMult?.petXp || 1); break;
          case 'tchest': k.taken = true; s.chests++; Chests.take(this, k.value); break;
        }
      }
    } finally { this.sweeping = false; }
    this.pickups = this.pickups.filter((k) => !k.taken);
  },
  drawPickups(ctx, cam) {
    for (const k of this.pickups) {
      if (k.kind === 'tchest' || k.kind === 'buried') { this.drawTChest(ctx, k, k.x - cam.x, k.y - cam.y); continue; }
      const key = SPRITE[k.icon] || k.icon;
      const art = ICON_ART[key], s = SPR[key];
      const img = art ? art.img : s ? s.frames[0] : ICON[key];
      if (!img) continue;
      const w = art ? art.w : img.width, h = art ? art.h : img.height;
      const bob = k.kind === 'xp' ? 0 : Math.round(Math.sin(this.time * 4 + k.bob) * 1.5);
      const x = snap(k.x - cam.x - w / 2), y = snap(k.y - cam.y - h - 2 + bob);
      if (x < -20 || y < -20 || x > this.view.w + 20 || y > this.view.h + 20) continue;
      if (k.kind === 'gear' || k.kind === 'egg' || k.kind === 'stone') { this.drawGearDrop(ctx, k, snap(k.x - cam.x), snap(k.y - cam.y), img, w, h, bob); continue; }
      if (k.kind === 'shard') {
        ctx.globalAlpha = 0.35 + 0.2 * Math.sin(this.time * 6);
        ctx.fillStyle = '#b08aff';
        ctx.beginPath(); ctx.ellipse(x + w / 2, y + h, 12, 5, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.drawImage(img, x, y, w, h);
    }
  },
  // The buttons and the small map that lie over the picture, in the picture's own pixels (looked up once a second): a badge stays off them
  coveredSpots() {
    if (this.realTime - (this.coverAt ?? -9) < 1) return this.cover;
    const k = this.view.scale, pad = 13;
    this.coverAt = this.realTime;
    return (this.cover = [...document.querySelectorAll('#touch .tbtn, #hud button, #hud .minimap, #hud .zone-chip')].map((e) => e.getBoundingClientRect()).filter((q) => q.width)
      .map((q) => [q.left / k - pad, q.top / k - pad, q.right / k + pad, q.bottom / k + pad]));
  },
  // (1.82) A pointer at the edge of the screen for a rare drop out of view: a drop shape in its colour that points to it, with its
  // own picture inside. The nearest three, and only the best of several in one spot, so the screen stays clear.
  drawDropArrows(ctx, cam) {
    const V = this.view, P = this.player, top = 20, m = 15, on = [], cx = V.w / 2, cy = V.h / 2;
    for (const k of this.pickups) {
      const mk = !k.taken && dropMark(k); if (!mk) continue;
      const sx = k.x - cam.x, sy = k.y - 6 - cam.y;
      if (sx > 0 && sx < V.w && sy > top && sy < V.h) continue;
      const dx = sx - cx, dy = sy - cy; let s = Math.min((V.w / 2 - m) / Math.abs(dx || 1e-6), (V.h / 2 - m - (dy < 0 ? top / 2 : 0)) / Math.abs(dy || 1e-6));
      for (let i = 0; i < 40 && this.coveredSpots().some(([a, b, c, d]) => cx + dx * s > a && cx + dx * s < c && cy + dy * s > b && cy + dy * s < d); i++) s -= 3 / Math.hypot(dx, dy); // off a button
      on.push({ k, rank: mk[0], col: mk[1], a: Math.atan2(dy, dx), x: cx + dx * s, y: cy + dy * s, d: dist2(k.x, k.y, P.x, P.y) });
    }
    if (!on.length) return;
    on.sort((a, b) => a.d - b.d);
    const show = [];
    for (const o of on) {
      const same = show.find((q) => Math.hypot(q.x - o.x, q.y - o.y) < 19);
      if (same) { if (o.rank > same.rank) { same.k = o.k; same.rank = o.rank; same.col = o.col; } } else if (show.length < MARKS) show.push(o);
    }
    const pulse = 1 + Math.sin(this.realTime * 5) * 0.12;
    for (const o of show) {
      const x = snap(o.x), y = snap(o.y);
      ctx.save(); ctx.translate(x, y); ctx.rotate(o.a);
      for (const [c, e] of [['#0e1a1d', 1.5], [o.col, 0]]) { // the whole pointer in its colour, with a dark edge
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, 10 + e, 0.62, TAU - 0.62); ctx.lineTo((16 + e * 1.6) * pulse, 0); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = '#14262b'; ctx.beginPath(); ctx.arc(x, y, 7.75, 0, TAU); ctx.fill();
      if (o.k.kind === 'tchest' && drawChest(ctx, o.k.value, x, y + 5.5, 0.34)) continue;
      const key = o.k.kind === 'tchest' ? 'chest_pick' : SPRITE[o.k.icon] || o.k.icon, art = ICON_ART[key], spr = SPR[key], img = art ? art.img : spr ? spr.frames[0] : ICON[key];
      if (!img) continue;
      const w = art ? art.w : img.width, h = art ? art.h : img.height, q = 11 / Math.max(w, h);
      ctx.drawImage(img, x - (w * q) / 2, y - (h * q) / 2, w * q, h * q);
    }
  },
  // (1.72) A treasure chest on the ground: its land's own look, a glow and a ring in its tier's colour, a beam of light from Gold
  // up and rising sparkles. A buried one is only an X in the dirt.
  drawTChest(ctx, k, x, y) {
    const V = this.view;
    if (x < -40 || y < -20 || x > V.w + 40 || y > V.h + 60) return;
    x = snap(x); y = snap(y);
    if (k.kind === 'buried') {
      ctx.fillStyle = 'rgba(90,56,30,.55)'; ctx.beginPath(); ctx.ellipse(x, y, 11, 5, 0, 0, TAU); ctx.fill();
      ctx.lineCap = 'round';
      for (const [c, w] of [['#3a1620', 4.5], ['#ff4f6d', 2.5]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x - 6, y - 3); ctx.lineTo(x + 6, y + 3); ctx.moveTo(x + 6, y - 3); ctx.lineTo(x - 6, y + 3); ctx.stroke(); }
      ctx.lineCap = 'butt'; ctx.lineWidth = 1;
      return;
    }
    const c = k.value, col = CHESTS[c.t].c, t = this.time + k.bob, pulse = 0.5 + 0.5 * Math.sin(t * 4), grow = Math.min(1, k.t / 0.25);
    const R = 15 + c.t * 1.5, bh = (c.t >= 2 ? 34 + c.t * 9 : 0) * grow;
    ctx.save();
    if (bh) {
      const g = ctx.createLinearGradient(0, y - bh, 0, y), bw = 5 + c.t;
      g.addColorStop(0, col + '00'); g.addColorStop(0.6, col + '50'); g.addColorStop(1, col + 'a0');
      ctx.fillStyle = g; ctx.fillRect(x - bw, y - bh, bw * 2, bh);
    }
    ctx.translate(x, y); ctx.scale(1, 0.42);
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, R * 1.3);
    g.addColorStop(0, col + 'b0'); g.addColorStop(1, col + '00');
    ctx.globalAlpha = 0.6 + 0.4 * pulse; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 1.3, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = col; ctx.globalAlpha = 0.55 + 0.35 * pulse; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.4, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1; ctx.lineWidth = 1;
    const hop = k.t < 0.45 ? Math.sin((k.t / 0.45) * Math.PI) * 12 : Math.max(0, Math.sin(t * 2.6) - 0.86) * 14; // it drops in, then gives a small hop now and then
    if (!drawChest(ctx, c, x, y + 2 - hop, c.t === MYTHIC ? 0.95 : 0.85)) { const s = SPR.chest_pick; if (s) ctx.drawImage(s.frames[0], x - s.w / 2, y - s.h - hop, s.w, s.h); }
    for (let i = 0; i < 3 + c.t * 2; i++) {
      const ph = (t * 0.5 + i / (3 + c.t * 2)) % 1, sx = x + Math.sin(i * 12.9898 + k.bob) * (R * 0.9), sy = y - 2 - ph * (18 + c.t * 6), s = i % 3 ? 0.5 : 1;
      ctx.globalAlpha = Math.sin(ph * Math.PI);
      ctx.fillStyle = col; ctx.fillRect(snap(sx - s - 0.5), snap(sy - 0.25), s * 2 + 1, 0.5); ctx.fillRect(snap(sx - 0.25), snap(sy - s - 0.5), 0.5, s * 2 + 1);
    }
    ctx.globalAlpha = 1;
  },
  // A gear piece on the ground: a beam of light, a ring and rising sparkles in its tier's colour (pale
  // blue, purple, or gold with slowly turning rays), the piece itself floating a little bigger. (1.82) Eggs and stones too.
  drawGearDrop(ctx, k, cx, gy, img, w, h, bob) {
    const T = k.kind === 'gear' ? GEAR_SETS[k.value.set]?.tier || 'r' : k.kind, col = k.kind === 'gear' ? TIERS[T].color : k.kind === 'egg' ? EGG_COLOR : stoneColor(k.value);
    const [bw, bh0, sparks, big] = GEAR_DROP[T] || RARE_DROP[T];
    const t = this.time + k.bob, pulse = 0.5 + 0.5 * Math.sin(t * 5), grow = Math.min(1, k.t / 0.25), bh = bh0 * (0.9 + 0.1 * pulse) * grow;
    ctx.save();
    // the beam itself first, in plain colour (light added on bright grass would wash out), then its glow
    let g = ctx.createLinearGradient(0, gy - bh, 0, gy);
    g.addColorStop(0, col + '00'); g.addColorStop(0.5, col + '66'); g.addColorStop(1, col + 'd0');
    ctx.fillStyle = g; ctx.fillRect(cx - bw, gy - bh, bw * 2, bh);
    ctx.globalCompositeOperation = 'lighter';
    const R = (bw + 12) * (1 + 0.08 * pulse);
    ctx.save(); ctx.translate(cx, gy); ctx.scale(1, 0.42);
    g = ctx.createRadialGradient(0, 0, 1, 0, 0, R);
    g.addColorStop(0, col + 'aa'); g.addColorStop(1, col + '00');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.restore();
    g = ctx.createLinearGradient(0, gy - bh, 0, gy);
    g.addColorStop(0, col + '00'); g.addColorStop(0.55, col + '40'); g.addColorStop(1, col + '90');
    ctx.fillStyle = g; ctx.fillRect(cx - bw * 1.6, gy - bh, bw * 3.2, bh);
    g = ctx.createLinearGradient(0, gy - bh, 0, gy);
    g.addColorStop(0, '#ffffff00'); g.addColorStop(0.5, '#ffffff60'); g.addColorStop(1, '#ffffffe0');
    ctx.fillStyle = g; ctx.fillRect(cx - Math.max(0.5, bw / 4), gy - bh, Math.max(1, bw / 2), bh);
    if (T === 'l' || T === 'm') { // turning rays behind a Legendary or Mythic piece
      ctx.fillStyle = col + '30';
      for (let i = 0; i < 8; i++) {
        const a = t * 0.5 + (i / 8) * TAU;
        ctx.beginPath(); ctx.moveTo(cx, gy - 9);
        ctx.lineTo(cx + Math.cos(a - 0.1) * 24, gy - 9 + Math.sin(a - 0.1) * 24); ctx.lineTo(cx + Math.cos(a + 0.1) * 24, gy - 9 + Math.sin(a + 0.1) * 24); ctx.fill();
      }
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(10,8,20,.4)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(cx, gy, 9 + bw * 0.4, 3.6 + bw * 0.16, 0, 0, TAU); ctx.stroke(); // a dark edge, so the ring reads on bright ground
    ctx.strokeStyle = col; ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.7 + 0.3 * pulse; ctx.beginPath(); ctx.ellipse(cx, gy, 9 + bw * 0.4, 3.6 + bw * 0.16, 0, 0, TAU); ctx.stroke();
    ctx.lineWidth = 1;
    if (T !== 'r') { const k2 = (t * 0.8) % 1; ctx.globalAlpha = 0.5 * (1 - k2); ctx.beginPath(); ctx.ellipse(cx, gy, (9 + bw * 0.4) * (1 + k2), (3.6 + bw * 0.16) * (1 + k2), 0, 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = 1;
    const dw = w * big, dh = h * big;
    ctx.drawImage(img, snap(cx - dw / 2), snap(gy - dh - 3 + bob), dw, dh);
    for (let i = 0; i < sparks; i++) { // sparkles rise along the beam
      const ph = (t * 0.55 + i / sparks) % 1, sx = cx + Math.sin(i * 12.9898 + k.bob) * (bw + 7), sy = gy - 4 - ph * bh * 0.9, s = i % 3 ? 0.5 : 1;
      ctx.globalAlpha = Math.sin(ph * Math.PI);
      ctx.fillStyle = col; ctx.fillRect(snap(sx - s - 0.5), snap(sy - 0.25), s * 2 + 1, 0.5); ctx.fillRect(snap(sx - 0.25), snap(sy - s - 0.5), 0.5, s * 2 + 1);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(snap(sx - 0.25), snap(sy - 0.25), 0.5, 0.5);
    }
    ctx.globalAlpha = 1;
  },
};
