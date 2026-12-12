// What a level-up card says: its title and rise (cardText), and what it would change as short
// "now → after" rows: [label, now, after].
// Shown under each card, e.g. "Crit chance 9% → 13%" or, for a skill, "Hit 21 → 25".
import { SPECIES, ATK_TYPES } from '../content/species.js';
import { TYPE_PERK } from '../entities/pet.js';
import { TIER_POWER, PASSIVES } from '../content/skills.js';
import { armorCut } from '../systems/armor.js';
import { wStats } from '../content/evolve.js';

const pct = (v) => `${Math.round(v * 100)}%`;
const plus = (v) => `+${Math.round(v * 100)}%`;

// The hero's stats, each with ONE name used everywhere: the card's title, its "+6% attack" line, its
// "Attack 175% → 181%" line and the pause menu. get: the stat as the number shown; show: how that reads;
// gain: how a rise reads. A card's gain is worked out from the two numbers shown, so they always agree.
const P100 = (n) => `${n}%`;
const stat = (name, get, unit = '%', word = name.toLowerCase()) => ({ name, get, show: unit === '%' ? P100 : (n) => `${n}`, gain: (d) => `+${d}${unit === '%' ? '%' : ''} ${word}` });
export const HERO_STATS = {
  maxHp: stat('Max HP', (s) => s.maxHp, '', 'max HP'),
  might: stat('Attack', (s) => s.might * 100),
  haste: stat('Attack speed', (s) => 100 / s.cooldown),
  speed: stat('Move speed', (s) => (s.speed / 64) * 100),
  area: stat('Area', (s) => s.area * 100),
  amount: { name: 'Extra projectiles', get: (s) => s.amount, show: (n) => `${n}`, gain: (d) => `+${d} extra projectile${d > 1 ? 's' : ''}` },
  crit: stat('Crit chance', (s) => s.crit * 100),
  critMult: stat('Crit damage', (s) => s.critMult * 100),
  regen: { name: 'Regen', dec: true, get: (s) => s.regen, show: (n) => `${n} HP/s`, gain: (d) => `+${d} regen` },
  armor: stat('Armor', (s) => s.armor, ''),
  magnet: stat('Pickup range', (s) => (s.magnet / 30) * 100),
  growth: stat('EXP gain', (s) => s.growth * 100, '%', 'EXP gain'),
  luck: stat('Luck', (s) => s.luck * 100),
  projSpeed: stat('Projectile speed', (s) => s.projSpeed * 100),
  duration: stat('Effect duration', (s) => s.duration * 100),
  // Bond: the survivalmons' damage, as the pause menu shows it ("Team damage +20%")
  petPower: { name: 'Team damage', get: (s, g) => ((1 + (g.team?.dmg || 0) + (g.cry || 0)) * s.petPower - 1) * 100, show: (n) => `+${n}%`, gain: (d) => `+${d}% team damage` },
};
// the number a stat shows: whole numbers, or two decimals for regen
export const statNum = (st, s, g) => { const v = st.get(s, g); return st.dec ? +v.toFixed(2) : Math.round(v); };
// the team's stats on the survivalmon cards (T = g.team), named as the pause menu names them
const plusPct = (n) => `+${n}%`;
const TEAM_STATS = {
  dmg: { name: 'Team damage', get: (T, s, g) => ((1 + T.dmg + (g.cry || 0)) * s.petPower - 1) * 100, show: plusPct },
  haste: { name: 'Team attack speed', get: (T) => T.haste * 100, show: plusPct },
  def: { name: 'Team defense', get: (T) => T.def * 100, show: plusPct },
  hp: { name: 'Team max HP', word: 'team max HP', get: (T) => T.hp * 100, show: plusPct },
  crit: { name: 'Team crit chance', get: (T, s) => (s.crit + T.crit) * 100, show: P100 },
};

// A level-up card's words: { title, val, rows }. The title is the stat it raises, val is the rise
// ("+6% attack") and rows are "now → after" with the same name. Weapon and skill cards keep their own.
export function cardText(g, c) {
  const P = g.player, S = P.stats;
  if (c.kind === 'stat') {
    const st = HERO_STATS[c.up.key];
    if (!st) return { title: c.up.name, val: c.up.fmt(c.value), rows: [] };
    const after = P.statsWith({ [c.up.key]: c.value });
    const a = statNum(st, S, g), b = statNum(st, after, g);
    const rows = [[st.name, st.show(a), st.show(b)]];
    if (c.up.key === 'armor') rows.push(['Damage taken', pct(armorCut(S.armor)), pct(armorCut(after.armor))]);
    return { title: st.name, val: st.gain(+(b - a).toFixed(2)), rows };
  }
  if (c.kind === 'team') {
    const T = { dmg: 0, haste: 0, def: 0, hp: 0, crit: 0, ...g.team }, v = c.value;
    if (c.up.id === 't_heal') {
      const hp = P.pets.reduce((s, p) => s + (p.fainted ? 0 : p.hp / p.maxHp), 0) / Math.max(1, P.pets.length);
      return { title: 'Team heal', val: 'Heals every survivalmon fully. Fainted ones get back up.', note: 'Heals every survivalmon fully. Fainted ones get back up.', rows: [['Team HP', pct(hp), '100%']] };
    }
    if (c.up.pass) { // (1.34) Passive skills: every passive stronger
      const u = g.passUp || { v: 0, n: 0 }, r100 = (x) => Math.round(x * 100);
      return { title: 'Passive skills', val: `+${r100(v)}% to every passive skill`, note: 'Every survivalmon\'s passive skills (Swift Strike, Gem Nose...) get stronger.',
        rows: [['Passive skills', `${r100(1 + u.v)}%`, `${r100(1 + u.v + v)}%`], ['Cards', `${u.n}/10`, `${u.n + 1}/10`]] };
    }
    if (c.up.atk && c.up.atk !== 'all') {
      // (1.34) one attack type: its attacks get stronger (not the survivalmons' other attacks), up to 10 cards
      const t = c.up.atk, u = { dmg: 0, n: 0, jumps: 0, eff: 0, ...g.typeUp?.[t] }, n = u.n;
      const r100 = (x) => Math.round(x * 100), rows = [];
      let val;
      if (c.jump) { rows.push(['Jumps', `+${u.jumps}`, `+${u.jumps + 1}`]); val = '+1 jump'; }
      else if (t === 'support') { rows.push(['Blessings and slows', `${r100(1 + u.eff)}%`, `${r100(1 + u.eff + v)}%`]); val = `Blessings and slows +${r100(v)}%`; }
      else {
        rows.push(['Damage', `${r100(1 + u.dmg)}%`, `${r100(1 + u.dmg + v)}%`]); val = `+${r100(1 + u.dmg + v) - r100(1 + u.dmg)}% damage`;
        if (t === 'area' || t === 'charge') {
          const a = 1 + TYPE_PERK[t] * n, b = 1 + TYPE_PERK[t] * (n + 1), label = t === 'area' ? 'Size' : 'Roll speed';
          rows.push([label, `${r100(a)}%`, `${r100(b)}%`]); val += `, ${label.toLowerCase()} +${r100(b) - r100(a)}%`;
        }
      }
      rows.push(['Cards', `${n}/10`, `${n + 1}/10`]);
      return { title: `${ATK_TYPES[t].name} attacks`, val, rows };
    }
    const st = TEAM_STATS[c.up.key];
    if (!st) return { title: c.up.name, val: c.up.fmt(v), rows: [] };
    const a = Math.round(st.get(T, S, g)), b = Math.round(st.get({ ...T, [c.up.key]: T[c.up.key] + v }, S, g));
    const rows = [[st.name, st.show(a), st.show(b)]];
    if (c.up.key === 'def') rows.push(['Damage taken', pct(1 - T.def), pct(1 - T.def - v)]);
    return { title: st.name, val: `+${b - a}% ${st.word || st.name.toLowerCase()}`, rows };
  }
  return null;
}
// passive skills: [label, how a value reads]
const PASSIVE_ROWS = {
  swift: ['Attack speed', plus], hide: ['Damage taken', (v) => pct(1 - v)], vamp: ['Lifesteal', pct],
  cry: ['Team damage', plus], wind: ['Gets up with', (v) => `${pct(v)} HP`], heart: ['Max HP', plus],
  claw: ['Double hits', pct], nose: ['Coins', plus], star: ['Wild survivalmons', plus],
};
// what an attack skill gains on top at S grade (see tiered() in pet.js)
const S_TWIST = { shooter: '+1 shot', lobber: '+1 shot', zapper: '+2 jumps', roller: 'charges more often', aura: 'wider aura', slam: 'wider slam', support: 'blesses more often' };

export function cardRows(g, c) {
  const P = g.player, S = P.stats;
  if (c.kind === 'wcard') {
    // a weapon step: what changes between this level and the next, each named so it reads on its own
    // ("Arrows in each rain 8 → 12", "Goes through 1 foe → 2 foes"). A 4th item is the gain to show
    // ('' for none: "every 4 volleys → 3 volleys" is better but not a "+").
    // (1.32) both with the hero's team-level multiplier (w.hk), and the Damage row with Attack too, so it
    // reads like the numbers the hits show
    const w = c.w, a = wStats(w), b = wStats({ id: w.id, level: c.next.to, path: w.path, gs: w.gs, hk: w.hk });
    const rows = [];
    // past level 4 every level trims damage a little (wStats): only a step that adds damage gets a row
    const trim = (L) => (L > 4 ? 1 - 0.02 * (L - 4) : 1);
    const hit = (v) => Math.round(v * S.might).toLocaleString();
    if (Math.abs(a.dmg / trim(w.level) - b.dmg / trim(c.next.to)) > 0.01 * (a.hk || 1)) rows.push(['Damage', hit(a.dmg), hit(b.dmg)]);
    const num = (v) => `${Math.round(v * 10) / 10}`;
    const foes = (v) => (v === Infinity ? 'every foe' : `${num(v)} foe${v === 1 ? '' : 's'}`);
    const secs = (v) => `${num(v)} s`;
    const keys = [['n', 'Shots per attack'], ['pierce', 'Goes through', foes], ['shards', 'Shards per hit'],
      ['shardK', 'Shard damage', pct], ['shardPierce', 'Shards go through', foes], ['rainN', 'Arrows in each rain'],
      ['rainEvery', 'Arrow rain every', (v) => `${num(v)} volleys`, ''], ['ringN', w.id === 'emberwand' ? 'Orbs around you' : 'Arrows in each ring'],
      ['ringEvery', 'Arrow ring every', secs, ''], ['ringPierce', 'Ring arrows go through', foes], ['ringBack', 'Orbs come back in', secs, ''],
      ['blades', 'Blades'], ['bladePierce', 'Blades go through', foes], ['bounces', 'Bounces'], ['luckyN', 'Free arrows per crit']];
    for (const [k, label, f = num, gain] of keys) {
      if (a[k] === b[k] || b[k] == null) continue;
      const row = [label, a[k] == null ? '' : f(a[k]), f(b[k])];
      if (gain != null) row.push(gain);
      rows.push(row);
    }
    if (a.blastR && b.blastR && a.blastR !== b.blastR) rows.push(['Blast size', '100%', `${Math.round((b.blastR / a.blastR) * 100)}%`]);
    if (a.cd !== b.cd) rows.push(['Attacks per second', (1 / a.cd).toFixed(2), (1 / b.cd).toFixed(2)]);
    if ((a.critAdd || 0) !== (b.critAdd || 0)) rows.push(['Crit chance', plus(a.critAdd || 0), plus(b.critAdd || 0)]);
    if ((a.critMultAdd || 0) !== (b.critMultAdd || 0)) rows.push(['Crit damage', plus(a.critMultAdd || 0), plus(b.critMultAdd || 0)]);
    return rows.slice(0, 3);
  }
  if (c.kind === 'skill') {
    const { pet, skill: s, from } = c, to = from + 1;
    if (s.k === 'p') {
      const [label, f] = PASSIVE_ROWS[s.id] || [PASSIVES[s.id].name, pct];
      return [[label, f(PASSIVES[s.id].vals[from]), f(PASSIVES[s.id].vals[to])]];
    }
    const sp = SPECIES[s.sp];
    const hit = (t) => `${Math.max(1, Math.round(sp.q.dmg * TIER_POWER[t] * pet.power * S.petPower))}`;
    const rows = [['Hit', hit(from), hit(to)]];
    const b = sp.q.bless;
    if (b) { // a support: its heal and its boost matter more than its hit
      const heal = (t) => `${Math.round(b.heal * TIER_POWER[t] * pet.growth)}`;
      const [label, key] = b.dmg ? ['Team damage', 'dmg'] : b.haste ? ['Team speed', 'haste'] : ['Team guard', 'def'];
      const boost = (t) => `+${Math.round(b[key] * TIER_POWER[t] * 100)}%`;
      rows.splice(0, 1, ['Heal', heal(from), heal(to)], [label, boost(from), boost(to)]);
    }
    if (to === 4 && S_TWIST[sp.arch]) rows.push(['At S', '', S_TWIST[sp.arch]]);
    return rows;
  }
  return cardText(g, c)?.rows || [];
}

const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

// The rise between two shown values, worked out from the numbers in them: "140%" → "148%" is "+8%",
// "1 foe" → "2 foes" is "+1". '' when there is no number to compare.
export function gainOf(a, b) {
  const n = (s) => { const m = String(s).match(/\d+(\.\d+)?/); return m ? parseFloat(m[0]) : null; };
  const x = n(a), y = n(b);
  if (x == null || y == null) return '';
  const d = +(y - x).toFixed(2);
  if (!d) return '';
  return `${d > 0 ? '+' : '−'}${Math.abs(d)}${/%$/.test(String(b)) ? '%' : / s$/.test(String(b)) ? ' s' : ''}`;
}
// A level-up card's change: the first row big, as "140% ──+8%──▶ 148%" (with its name above it unless
// the card's title already names it), and the other rows small under it.
export function changeHTML(rows, title = '') {
  if (!rows.length) return '';
  const [[label, a, b, g = gainOf(a, b)], ...rest] = rows;
  const main = a === ''
    ? `<div class="xc-chg one"><span class="b">${esc(b)}</span></div>`
    : `<div class="xc-chg"><span class="a">${esc(a)}</span><span class="ar">${g ? `<b>${esc(g)}</b>` : ''}</span><span class="b">${esc(b)}</span></div>`;
  return `${label === title ? '' : `<div class="xc-lbl">${esc(label)}</div>`}${main}${rest.map(([l, x, y]) =>
    `<div class="xc-sub"><span>${esc(l)}</span>${x === '' ? '' : `<em>${esc(x)}</em><i>→</i>`}<b>${esc(y)}</b></div>`).join('')}`;
}
export function cardRowsHTML(g, c) {
  const rows = cardRows(g, c);
  if (!rows.length) return '';
  return `<div class="deltas">${rows.map(([label, a, b]) => `<div class="delta"><span>${esc(label)}</span>${a === '' ? '' : `<em>${esc(a)}</em><i>→</i>`}<b>${esc(b)}</b></div>`).join('')}</div>`;
}
