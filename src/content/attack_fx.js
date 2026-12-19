// Which pictures each survivalmon's attack uses. Looked up by the attack skill's species, so an
// inherited skill keeps its own look. Base forms and breeds fire basic projectiles; evolutions
// fire one big animated signature move (sig) instead (see pet.js).
import { SPECIES, TYPES } from './species.js';
import { legendPower } from './legendary.js';
import { hasVfx, warmVfx } from '../gfx/art.js';

// Chain-lightning colours: the bolt takes the colour of the breed's other type
const BOLT = {
  storm: ['#ffe680', '#ffffff'], fire: ['#ff8a3c', '#fff0b0'], water: ['#5ac8ff', '#e8fbff'], fairy: ['#ff9ae0', '#fff0fa'],
  shadow: ['#9a70ff', '#e8d8ff'], ice: ['#9ff0ff', '#ffffff'], toxic: ['#b8e040', '#f4ffb0'], metal: ['#a8c0e0', '#ffffff'],
  grass: ['#8ae060', '#f0ffd0'], rock: ['#d8c8a8', '#ffffff'],
  light: ['#ffe27a', '#ffffff'], dragon: ['#ff6a5a', '#ffe0c8'], mind: ['#f07ae8', '#ffe8fc'], cosmic: ['#8f9cff', '#f0f2ff'],
  sand: ['#f0c878', '#fff4d8'], bug: ['#6cd8b0', '#e8fff4'],
};
// Lobbers: whose blob and pool a species uses (a same-species breed borrows its parent's)
const LOB_OF = { venomander: 'venewt' };

const cache = {};
export function attackFx(spId) {
  if (cache[spId]) return cache[spId];
  const sp = SPECIES[spId];
  if (!sp) return (cache[spId] = {});
  // the basic look comes from the form the line started as (a same-species breed: its species)
  let root = sp; while (root.from) root = SPECIES[root.from];
  const own = root.kind === 'pure' ? root.line : root.id;
  const fx = {};
  if (sp.arch === 'shooter') {
    const id = `pr_${own}`;
    if (hasVfx(id)) { fx.proj = id; fx.spin = SPIN.has(own); }
    fx.scale = sp.stage === 4 ? 1.5 : sp.kind === 'pure' || sp.stage === 3 ? 1.35 : 1; // grown-up forms shoot bigger
  } else if (sp.arch === 'zapper') {
    const ty = sp.types.find((t) => t !== 'storm') || 'storm';
    fx.bolt = BOLT[ty] || BOLT.storm;
    fx.hit = hasVfx(`zap_${own}`) ? `zap_${own}` : hasVfx(`zap_${ty}`) ? `zap_${ty}` : undefined;
  } else if (sp.arch === 'lobber') {
    const k = LOB_OF[own] || own;
    if (hasVfx(`glob_${k}`)) fx.glob = `glob_${k}`;
    if (hasVfx(`zone_${k}`)) fx.zone = `zone_${k}`;
  } else if (sp.arch === 'slam') {
    if (hasVfx(`slam_${own}`)) fx.slam = `slam_${own}`;
  }
  // an evolution's own big signature move: its own, else the one of the form it evolved from, else one
  // borrowed from an evolved mixed breed of its line that attacks the same way
  if (sp.legend) {
    fx.sig = has(`evo_${root.evo}`); fx.first = !sp.form; // (its line's own big move: small at first)
    if (hasVfx(`evm_${root.evo}`)) fx.missile = `evm_${root.evo}`;
  } else if (sp.stage >= 3) {
    let s = sp; while (s && !hasVfx(`evo_${s.id}`)) s = SPECIES[s.from];
    const sig = s?.id || Object.values(SPECIES).find((o) => o.stage === 3 && o.arch === sp.arch && o.lines.includes(sp.line) && hasVfx(`evo_${o.id}`))?.id
      || Object.values(SPECIES).find((o) => o.stage === 3 && o.arch === sp.arch && hasVfx(`evo_${o.id}`))?.id;
    if (sig) { fx.sig = `evo_${sig}`; if (hasVfx(`evm_${sig}`)) fx.missile = `evm_${sig}`; }
  }
  // (Dec 19) the Legendaries: pictures no other survivalmon has (a comet round a dive, a ring on the ground), and
  // every form bigger than the one before
  if (sp.legend) {
    const n = sp.form;
    fx.legend = true;
    const big = { lobber: 0.72, zapper: 0.78 }[sp.arch] || 1; // (these land on many foes, or often: smaller, so the screen stays clear)
    fx.sigK = big * [0.65, 1, 1.2][n];
    if (sp.arch === 'lobber') fx.zoneA = 0.62;
    if (sp.arch === 'roller') { fx.trail = has(`dv_${own}`); fx.trailK = [1, 1.15, 1.3][n]; fx.crash = has(`evo_${root.evo}`); } // (crash: a first form in Tower Defense, which has no big move there)
    if (sp.arch === 'aura') fx.ring = has(`au_${own}`);
    if (sp.arch === 'zapper') { fx.bolt = ['#2fc4c0', '#fff3b0']; fx.wide = true; }
    if (sp.arch === 'shooter') { if (n) fx.proj = has(fx.missile) || fx.proj; fx.scale = [1, 0.85, 1][n]; fx.volley = true; } // (it keeps its volley; the first hit bursts)
  }
  fx.color = TYPES[sp.types[1] || sp.types[0]]?.color;
  warmVfx([fx.proj, fx.hit, fx.glob, fx.zone, fx.slam, fx.sig, fx.missile, fx.trail, fx.crash, fx.ring, ...legendPower(sp).flatMap((p) => POWER_FX[p])]); // (the new families' pictures are fetched now, before its first attack)
  return (cache[spId] = fx);
}
const SPIN = new Set(['vinegear', 'shurikat']);
const has = (id) => (hasVfx(id) ? id : undefined);
// the Legendaries' powers (entities/pet.js legendTick)
const POWER_FX = { bolt: ['lp_bolt'], wave: ['lp_wave'], prism: ['lp_rainbow_in', 'lp_rainbow'] };
