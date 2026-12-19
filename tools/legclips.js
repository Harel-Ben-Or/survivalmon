// (Dec 19) Short clips of the Legendaries' attacks and special powers in a real run, for the art review page
// (localhost only; a throwaway save). The same way of filming as tools/mwclips.js: frames go to
// mockups/snapshots/mwc_<name>_<nn>.png and mockups/mw_fx/clips.py makes the moving picture.
//   const { legClip } = await import('/tools/legclips.js'); await legClip('a_stormgryph')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// name -> { sp: the survivalmon, at: where the foes stand, pow: only its power (the attack rests), sec, with: more team members }
export const LEG = {};
const AT = { stormgryph: 'ring', astrawhale: 'ring', iriswyrm: 'near', tidegryph: 'ring', plumewyrm: 'far', moonfin: 'near' };
const F3 = { stormgryph: 'thronegryph', astrawhale: 'cosmowhale', iriswyrm: 'seraphwyrm', tidegryph: 'leviathunder', plumewyrm: 'quetzalord', moonfin: 'galaxadrake' };
for (const id of Object.keys(AT)) { LEG['a_' + id] = { sp: id, at: AT[id], sec: 5 }; LEG['b_' + id] = { sp: F3[id], at: AT[id], sec: 5, lv: 85 }; }
LEG.p_bolt = { sp: 'thundergryph', at: 'far', pow: 'bolt', sec: 4.4, elite: true, every: 1.9 };
LEG.p_wave = { sp: 'novawhale', at: 'near', pow: 'wave', sec: 5, come: 1, every: 2.6, big: true };
LEG.p_prism = { sp: 'spectrawyrm', at: 'near', pow: 'prism', sec: 7, every: 20, with: ['lumilamb', 'drakling'], keep: true };

export async function legClip(name, o = {}) {
  const C = { sec: 5, lv: 60, ...LEG[name], ...o }, g = window.game;
  const { Meta } = await import('/src/systems/meta.js'), { Input } = await import('/src/core/input.js'), { Pet } = await import('/src/entities/pet.js');
  const { VFX, warmVfx } = await import('/src/gfx/art.js'), { rollSkills } = await import('/src/systems/collection.js'), { SPECIES } = await import('/src/content/species.js');
  warmVfx(Object.keys(VFX).filter((k) => /^lp_|gryph|whale|wyrm|plume|prismtalon|moonfin|levi/.test(k)));
  if (Meta.data.guide) Meta.data.guide.on = false;
  g.ui.tip = () => {};
  if (g.mode === 'world' || g.mode === 'house') g.endRun('quit');
  g.ui.closeModal?.(); g.modal = null;
  const gear = Meta.data.gear[Meta.hero]; Meta.data.gear[Meta.hero] = {};
  g.mode = 'title'; g.startRun(Meta.hero); await sleep(50);
  const P = g.player;
  g.director.catchT = 1e9; g.director.update = () => {};
  if (g.ult) { g.ult.auto = false; g.ult.m = 0; }
  P.pets.length = 0;
  const mk = (sp, lv) => { const skills = SPECIES[sp].legend ? [{ k: 'u', sp, t: 2 }] : rollSkills(sp); return new Pet(g, { id: 'film' + sp, species: sp, level: lv, xp: 0, skills, hp: 1, stars: 0, sz: 1, wz: 1 }); };
  P.pets.push(mk(C.sp, C.lv)); for (const w of C.with || []) P.pets.push(mk(w, 30));
  const types = ['blob', 'slime', 'beetle', 'wolf', 'shroom_blue'], foes = [];
  const put = (x, y, o2 = {}) => { const e = g.spawnEnemy(types[(Math.random() * types.length) | 0], x, y, o2); if (e) { e.maxHp = e.hp = 1e9; e.baseSpeed = 0; e.hx = x; e.hy = y; foes.push(e); } return e; };
  const R = { near: [30, 56], ring: [48, 88], far: [66, 100] }[C.at];
  const n = 13; for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + Math.random() * 0.4, d = R[0] + Math.random() * (R[1] - R[0]); put(P.x + Math.cos(a) * d, P.y + Math.sin(a) * d * 0.8); }
  if (C.elite) { const b = put(P.x + 62, P.y - 6, { elite: true }); if (b) b.maxHp = b.hp = 2e9; }
  const num = g.particles.number; g.particles.number = () => {};
  const lp = P.pets[0], seen = {}, play = g.playFx.bind(g);
  g.playFx = (id, x, y, q) => { seen[id] = (seen[id] || 0) + 1; return play(id, x, y, q); };
  const step = (rec) => {
    if (g.modal) { g.ui.closeModal?.(); g.modal = null; }
    if (P.main) P.main.cd = 1e9;
    P.hp = P.stats.maxHp; for (const p of P.pets) p.hp = p.maxHp;
    lp.legT ||= {};
    if (!C.pow || !rec) for (const k of ['bolt', 'wave', 'prism']) lp.legT[k] = 99;
    else { for (const k of ['bolt', 'wave', 'prism']) if (k !== C.pow) lp.legT[k] = 99; if (lp.legT[C.pow] > C.every) lp.legT[C.pow] = lp.first ? C.every : 0.5; if (lp.legT[C.pow] <= 1 / 30) lp.first = true; if (!C.keep) for (const a of lp.attacks) a.cd = 1e9; }
    if (!rec) for (const p of P.pets) for (const a of p.attacks) a.cd = Math.max(a.cd, 0.4);
    g.update(1 / 30); Input.endFrame();
    for (const e of g.enemies) e.flash = 0; // (the white blink of a hit would hide the art)
    for (const e of foes) { e.x += (e.hx - e.x) * 0.05; e.y += (e.hy - e.y) * 0.05; } // (they drift back to their spots)
  };
  P.hurt = () => {}; for (const p of P.pets) p.hurt = () => {};
  for (let f = 0; f < 20; f++) step(false);
  await sleep(500);
  for (let f = 0; f < 4; f++) { g.render(); }
  await sleep(300);
  const k = g.canvas.width / g.view.w, W = C.big || /gryph/.test(C.sp) ? 300 : 240, H = C.big || /gryph/.test(C.sp) ? 200 : 160, cv = document.createElement('canvas'); cv.width = W * k; cv.height = H * k;
  const cx = cv.getContext('2d'); cx.imageSmoothingEnabled = false;
  const N = Math.round(C.sec * 15), sent = [], t0 = performance.now();
  for (let f = 0; f < N; f++) {
    step(true); step(true); g.render();
    const sx = (P.x - g.cam.x) * k - cv.width / 2, sy = (P.y - 10 - g.cam.y) * k - cv.height / 2;
    cx.fillStyle = '#000'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(g.canvas, sx, sy, cv.width, cv.height, 0, 0, cv.width, cv.height);
    const blob = await new Promise((q) => cv.toDataURL && q(cv.toDataURL('image/png')));
    sent.push(fetch('/__snapshot', { method: 'POST', body: JSON.stringify({ name: `mwc_${name}_${String(f).padStart(3, '0').slice(-3)}`, data: blob }) }));
    if (sent.length >= 8) await Promise.all(sent.splice(0));
  }
  await Promise.all(sent);
  g.particles.number = num; delete g.playFx; Meta.data.gear[Meta.hero] = gear;
  const out = { name, frames: N, ms: Math.round(performance.now() - t0), seen, burn: foes.filter((e) => e.burn).length, chill: foes.filter((e) => e.chill > 0).length, poison: foes.filter((e) => e.poison).length };
  g.endRun('quit'); g.ui.closeModal?.(); g.modal = null;
  return out;
}
