// Pixel particles and floating damage numbers.
import { T } from '../core/lang.js';
import { rand, TAU } from '../core/util.js';
import { drawNumber } from '../gfx/assets.js';
import { snap } from '../gfx/art.js';

const MAX_NUMS = 36; // numbers of the fight on the screen at once

export class Particles {
  constructor() { this.list = []; this.nums = []; }
  clear() { this.list.length = 0; this.nums.length = 0; if (this.texts) this.texts.length = 0; }
  add(p) {
    // (1.84) the more there are, the fewer new ones: past 200 some are left out, past 500 all
    const n = this.list.length;
    if (n > 200 && Math.random() < (n - 200) / 300) return;
    p.age = 0; p.size = p.size ?? 1; p.gravity = p.gravity ?? 0; p.z = p.z ?? 0;
    this.list.push(p);
  }
  burst(x, y, { n = 8, color = '#ffffff', speed = 60, life = 0.4, up = 0, size = 1, gravity = 0, colors } = {}) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), s = rand(speed * 0.3, speed);
      this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.75 - up, life: rand(life * 0.6, life), color: colors ? colors[i % colors.length] : color, size, gravity });
    }
  }
  text(x, y, str, color = '#ffffff') {
    str = T(str); // (1.83) in the player's language
    (this.texts ||= []).push({ x, y, str, color, age: 0, life: 1.3 });
    if (this.texts.length > 30) this.texts.shift();
  }
  number(x, y, value, kind = 'white') {
    // (1.84) numbers never pile up: where a fresh one still stands, the bigger of the two stays (what heals or hurts the
    // hero always shows), and in a big fight only the bigger hits get one
    x += rand(-4, 4);
    const N = this.nums, own = kind === 'hurt' || kind === 'heal' || kind === 'xp', big = kind === 'crit', w = String(Math.round(value)).length * (big ? 4 : 2) + 2, life = big ? 0.8 : 0.6;
    if (!own) {
      for (const n of N) {
        if (n.own || n.age > 0.35 || Math.abs(n.x - x) > w + n.w || Math.abs(n.y - y) > (big || n.kind === 'crit' ? 14 : 9)) continue;
        if (value > n.value) { n.value = value; n.kind = kind; n.w = w; n.life = life; }
        return;
      }
      if (N.length >= MAX_NUMS) { if (!big) return; const i = N.findIndex((n) => !n.own); if (i >= 0) N.splice(i, 1); }
    }
    N.push({ x, y, value, kind, w, own, age: 0, life });
  }
  update(dt) {
    if (this.texts) for (const n of this.texts) n.age += dt;
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.age += dt;
      if (p.age >= p.life) { L[i] = L[L.length - 1]; L.pop(); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 1 - 2.5 * dt; p.vy *= 1 - 2.5 * dt;
    }
    const N = this.nums;
    for (let i = N.length - 1; i >= 0; i--) {
      const n = N[i];
      n.age += dt;
      if (n.age >= n.life) N.splice(i, 1);
    }
  }
  draw(ctx, cam) {
    for (const p of this.list) {
      const a = 1 - p.age / p.life;
      ctx.globalAlpha = a > 0.5 ? 1 : a * 2;
      ctx.fillStyle = p.color;
      const s = p.size;
      ctx.fillRect(snap(p.x - cam.x - s / 2), snap(p.y - cam.y - s / 2), s, s);
    }
    ctx.globalAlpha = 1;
  }
  // hero: the numbers of the fight turn faint where they stand, so nothing covers them (1.84)
  drawNumbers(ctx, cam, hero = null) {
    if (this.texts?.length) {
      ctx.save();
      ctx.font = '800 7px Nunito, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      this.texts = this.texts.filter((n) => n.age < n.life);
      for (const n of this.texts) {
        const k = n.age / n.life, x = Math.round(n.x - cam.x), y = Math.round(n.y - cam.y - k * 10);
        ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#0e1a1d'; ctx.strokeText(n.str, x, y);
        ctx.fillStyle = n.color; ctx.fillText(n.str, x, y);
      }
      ctx.restore();
    }
    for (const n of this.nums) {
      const k = n.age / n.life;
      const rise = Math.min(1, k * 3) * 10 + k * 4;
      if (k > 0.75) ctx.globalAlpha = (1 - k) * 4;
      if (hero && !n.own && Math.abs(n.x - hero.x) < 11 + n.w && n.y - 18 - rise < hero.y + 4 && n.y - 18 - rise > hero.y - 42) ctx.globalAlpha *= 0.25;
      drawNumber(ctx, n.value, n.x - cam.x, n.y - cam.y - 18 - rise, n.kind, n.kind === 'crit' ? 2 : 1);
      ctx.globalAlpha = 1;
    }
  }
}
