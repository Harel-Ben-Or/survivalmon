// (1.34) Short clips of the mon weapons and the archer's ultimates in a real run, for the art review page.
// For one clip: starts a run on the save that is open (USE A THROWAWAY SAVE), stops the monster waves, puts
// slow tough foes round the hero, gives the weapon (or fires the ultimate), plays the game in steps and sends
// every frame (a close-up round the hero) to the dev server, which saves mockups/snapshots/mwc_<id>_<nn>.png.
// mockups/mw_fx/clips.py turns those into one animated picture per clip.
//   const { clip } = await import('/tools/mwclips.js'); await clip('leafkit')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// id -> { lv (a weapon's level), ult (the path whose ultimate fires), at: where the foes stand ('ring' all round,
// 'near' close all round, 'east' a group to one side, 'far' spread further out), walk: how the hero moves,
// come: the foes walk at the hero, sec }
export const CLIPS = {
  leafkit: { lv: 8, at: 'near' }, pebblet: { lv: 6, at: 'ring', come: true, sec: 5 }, emberpup: { lv: 8, walk: 'circle', at: 'ring' },
  voltowl: { lv: 7, at: 'far' }, puddlit: { lv: 8, at: 'far' }, glimmoth: { lv: 8, at: 'near' }, duskit: { lv: 7, at: 'east' },
  snowpip: { lv: 9, at: 'near', sec: 5 }, venewt: { lv: 8, at: 'group', sec: 5 }, ferrit: { lv: 8, at: 'far' },
  lumilamb: { lv: 7, at: 'near', sec: 5 }, drakling: { lv: 8, at: 'east' }, psylotl: { lv: 8, at: 'far' }, cometail: { lv: 8, at: 'far', sec: 5 },
  conchling: { lv: 10, at: 'ring', come: true, sec: 5 }, lilybug: { lv: 10, at: 'ring', come: true, sec: 6 }, // (1.65)
  stormgryph: { lv: 9, at: 'far', sec: 5 }, astrawhale: { lv: 10, at: 'east', sec: 5 }, iriswyrm: { lv: 7, at: 'near', sec: 5 }, // (Dec 19) the Legendaries
  ult_v: { ult: 'v', at: 'far', sec: 5 }, ult_l: { ult: 'l', at: 'far', sec: 5 }, ult_q: { ult: 'q', at: 'far', sec: 5, walk: 'run', come: true },
};
const TREES = {
  v: { v: 1, v_rain: 1, v_ult: 1 }, l: { l: 1, l_blast: 1, l_ult: 1 }, q: { q: 1, q_rico: 1, q_ult: 1 },
};

export async function clip(id, o = {}) {
  const C = { sec: 4, ...CLIPS[id], ...o }, g = window.game;
  const { Meta } = await import('/src/systems/meta.js');
  const { Ranger } = await import('/src/systems/ranger.js');
  const { Input } = await import('/src/core/input.js');
  const { mwTake } = await import('/src/systems/monweapons.js');
  const { fireUlt } = await import('/src/systems/treefx.js');
  const { VFX, warmVfx } = await import('/src/gfx/art.js');
  warmVfx(Object.keys(VFX).filter((k) => /^(mw|ult)_/.test(k))); // the new pictures, loaded before filming
  if (Meta.data.guide) Meta.data.guide.on = false;
  // the tree: a path with its ultimate (the ultimate clips), Volley for the weapon clips
  const T = Ranger.tree('rowan');
  for (const k of Object.keys(T)) if (/^[vlq](_|$)/.test(k)) delete T[k];
  Object.assign(T, TREES[C.ult || 'v']);
  if (g.mode === 'world' || g.mode === 'house') g.endRun('quit');
  g.ui.closeModal?.(); g.modal = null;
  // no gear while filming (its set effects would cover the weapon's); put back before the run ends and saves
  const gear = Meta.data.gear[Meta.hero];
  Meta.data.gear[Meta.hero] = {};
  g.mode = 'title';
  g.startRun(Meta.hero);
  await sleep(50);
  const P = g.player;
  g.director.catchT = 1e9; g.director.update = () => {};
  if (g.ult) { g.ult.auto = false; g.ult.m = 0; }
  if (!C.ult) {
    P.pets.length = 0; // the weapon alone, at the strength 8 points of it give
    g.mw.pts = { [id]: 8 }; g.mw.n = 0;
    for (let i = 0; i < C.lv; i++) mwTake(g, id);
  }
  const types = ['blob', 'slime', 'beetle', 'wolf', 'shroom_blue'];
  const put = (x, y, o2 = {}) => {
    const e = g.spawnEnemy(types[(Math.random() * types.length) | 0], x, y, o2);
    if (e) { e.maxHp = e.hp = 1e9; e.baseSpeed *= C.come ? 0.35 : 0; }
    return e;
  };
  const R = { near: [26, 58], ring: [45, 95], far: [60, 110] }[C.at] || [45, 95];
  if (C.at === 'east' || C.at === 'group') {
    const cx = P.x + (C.at === 'east' ? 40 : 80), cy = P.y;
    for (let k = 0; k < 9; k++) put(cx + (Math.random() - 0.3) * 40, cy + (Math.random() - 0.5) * 50);
    for (let k = 0; k < 3; k++) { const a = Math.PI * (0.6 + Math.random() * 0.8); put(P.x + Math.cos(a) * 70, P.y + Math.sin(a) * 55); }
  } else {
    const n = C.ult ? 14 : 11;
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + Math.random() * 0.4, d = R[0] + Math.random() * (R[1] - R[0]); put(P.x + Math.cos(a) * d, P.y + Math.sin(a) * d * 0.8); }
  }
  if (C.ult === 'l') { const b = put(P.x + 75, P.y - 12, { elite: true }); if (b) b.maxHp = b.hp = 2e9; }
  const num = g.particles.number;
  g.particles.number = () => {}; // no damage numbers over the effects
  // run a moment so things settle, then fire the ultimate
  for (let f = 0; f < 20; f++) step(g, P, Input, C, -1);
  await sleep(400);
  if (C.ult) { g.ult.m = g.ult.need; g.ult.from = -1e9; fireUlt(g); }
  // record: 15 frames a second (two steps of 1/30 s each)
  const k = g.canvas.width / g.view.w, W = 240, H = 160, cv = document.createElement('canvas');
  cv.width = W * k; cv.height = H * k;
  const cx = cv.getContext('2d'); cx.imageSmoothingEnabled = false;
  const n = Math.round(C.sec * 15), sent = [];
  for (let f = 0; f < n; f++) {
    step(g, P, Input, C, f); step(g, P, Input, C, f);
    g.render();
    const sx = (P.x - g.cam.x) * k - cv.width / 2, sy = (P.y - 10 - g.cam.y) * k - cv.height / 2;
    cx.fillStyle = '#000'; cx.fillRect(0, 0, cv.width, cv.height);
    cx.drawImage(g.canvas, sx, sy, cv.width, cv.height, 0, 0, cv.width, cv.height);
    sent.push(fetch('/__snapshot', { method: 'POST', body: JSON.stringify({ name: `mwc_${id}_${String(f).padStart(2, '0')}`, data: cv.toDataURL('image/png') }) }));
  }
  Input.setStick(0, 0);
  g.particles.number = num;
  Meta.data.gear[Meta.hero] = gear;
  await Promise.all(sent);
  const out = { id, frames: n, mw: g.mw?.owned.map((x) => x.id + ':' + x.lv), ult: g.ult && { p: g.ult.p, on: g.ult.on }, foes: g.enemies.filter((e) => !e.dead).length, size: [cv.width, cv.height] };
  g.endRun('quit'); g.ui.closeModal?.(); g.modal = null;
  return out;
}
function step(g, P, Input, C, f) {
  if (g.modal) { if (g.modal === 'levelup' && g.ui.onPick && g.ui.levelCards?.length) { g.ui.onPick(g.ui.levelCards[0]); g.ui.closeModal?.(); } else { g.ui.closeModal?.(); g.modal = null; } }
  if (!C.ult && P.main) P.main.cd = 1e9; // the bow stays quiet in a weapon's clip
  if (C.walk === 'circle') Input.setStick(Math.cos(f / 9) * 0.8, Math.sin(f / 9) * 0.8);
  else if (C.walk === 'run') Input.setStick(Math.cos(f / 25) * 0.9, Math.sin(f / 25) * 0.5);
  P.hp = P.stats.maxHp;
  if (C.ult) for (const pet of P.pets) for (const a of pet.attacks || []) a.cd = 1e9; // only the ultimate's own shots
  g.update(1 / 30);
  Input.endFrame();
}
