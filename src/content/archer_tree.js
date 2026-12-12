// (1.34) The archer's skill tree (the Dec 10-11 design, mockups/skill_tree): 100 Ranger Ranks + 25 bonus points =
// 125 points at most. The Archer basics open with the hero's own upgrades; 25 points in them unlock a path (one of the
// bow's three first evolves); 70 points in the basics and the path unlock one of three second evolves; 100 points in
// all of those unlock the path's ultimate. Each path, second evolve and ultimate costs 1 point. A node: id, n (name),
// i (icon), max (ranks), k (the number per rank: # in d; an array = by rank), d (what it does).
// What each node does in a run: systems/treefx.js.
const N = (id, n, i, max, k, d, x = {}) => ({ id, n, i, max, k, d, ...x });
const ULT = (p, name, i, d, extra) => ({ id: p + '_ult', n: name, i, max: 1, d: 'Ultimate. ' + d, nodes: [
  N(p + '_uch', 'Charge', 'starseed', 5, 5, 'The ultimate meter fills #% faster.'), ...extra] });
export const TRUNK = { id: 'trunk', name: 'Archer', c: '#d9c27a', nodes: [
  N('t_fl', 'Fletcher', 'up_damage', 5, 4, '+#% bow damage.'),
  N('t_sh', 'Steady Hands', 'up_haste', 5, 3, '+#% attack speed.'),
  N('t_ke', 'Keen Eye', 'up_crit', 5, 2, '+#% crit chance.'),
  N('t_st', 'Sharp Tips', 'up_critdmg', 5, 6, '+#% crit damage.'),
  N('t_lb', 'Long Bow', 'monocle', 3, 25, 'Your bow aims # px farther.'),
  N('t_sa', 'Swift Arrows', 'feather', 3, 10, 'Arrows fly #% faster.'),
  N('t_sv', 'Survivalist', 'up_hp', 5, 10, '+# max HP.'),
  N('t_ph', 'Pack Hunt', 'team_power', 5, 3, 'Your survivalmons do +#% to a foe your arrow hit in the last 2 s.'),
  N('t_hd', 'Herding', 'collar', 3, 6, 'A foe your survivalmon hits is slowed #% for 1 s.'),
  N('t_fm', 'Field Medic', 'berry', 3, 10, 'Berries heal #% more.'),
  N('t_ld', 'Lucky Draw', 'up_luck', 2, 1, '+# hero card reroll(s) each run.'),
  N('t_hm', 'Hunter’s Focus', 't_hm', 1, [8], 'Every #th arrow is a sure crit.', { fx: { p: 'critEvery' } }) ] };
export const PATHS = [
 { id: 'v', n: 'Volley', i: 'up_multi', c: '#74c95a', max: 1, d: '3 arrows in a fan, each with 90% damage. For crowds.', nodes: [
   N('v_wf', 'Wider Fan', 'up_multi', 2, 1, '+# arrow(s) in the fan.'),
   N('v_bt', 'Barbed Tips', 'thornmail', 10, 1, '+# damage per arrow.'),
   N('v_pf', 'Piercing Fan', 'chainlight', 3, 1, 'Arrows go through # more foe(s).'),
   N('v_eq', 'Endless Quiver', 'up_haste', 5, 3, '+#% attack speed while 15 or more foes are near you.'),
   N('v_sn', 'Split Nock', 'bow', 5, [9, 8, 7, 6, 5], 'Every #th volley fires twice.'),
   N('v_ra', 'Rally', 'team_haste', 5, 3, 'Each volley that hits gives your team +1% attack speed for 3 s, up to +#%.'),
   N('v_th', 'Thin the Herd', 'fang', 5, 4, '+#% damage to foes in a crowd of 10 or more.'),
   N('v_cc', 'Crowd Control', 'thornfield', 1, null, 'A foe hit by 2 arrows of one fan is slowed 30% for 1 s.'),
   N('v_mf', 'Marking Fan', 'team_focus', 3, 10, 'The middle arrow marks its foe: your survivalmons do +#% to it for 3 s.'),
   N('v_rl', 'Reload', 'stopwatch', 3, 10, 'After a kill, the next volley comes #% sooner.'),
   N('v_rp', 'Ranger’s Pace', 'up_speed', 3, 2, '+#% move speed.'),
   N('v_hl', 'Hail', 'meteor', 3, 20, 'Arrows that miss fall back down 1 s later for #% damage.'),
   N('v_qc', 'Extra Quiver card', 'bag', 1, null, 'Adds a run card: Extra Quiver, +1 arrow (once a run).', { card: 'Extra Quiver' }),
   N('v_rc', 'Rapid Volley card', 'it_swift', 1, null, 'Adds a run card: Rapid Volley, +10% attack speed (up to 3 times a run).', { card: 'Rapid Volley' }) ],
   evo: [
   { id: 'v_rain', n: 'Arrow Rain', i: 'meteor', max: 1, d: 'Every 4th volley, 8 arrows also rain down on the biggest group.', nodes: [
     N('r_mr', 'More Rain', 'up_multi', 5, 2, '+# arrows in each rain.'),
     N('r_dp', 'Downpour', 'gale', 2, [3, 2], 'It rains every # volleys.'),
     N('r_hd', 'Heavy Drops', 'up_damage', 10, 6, 'Rain arrows do +#% damage.'),
     N('r_dn', 'Rain Dance', 'team_haste', 5, 4, 'Your survivalmons in the rain circle attack #% faster.'),
     N('r_sk', 'Soaked', 'team_focus', 5, 3, 'Foes the rain hits take +#% from your survivalmons for 4 s.'),
     N('r_wr', 'Wide Rain', 'up_area', 3, 10, 'The rain circle is #% bigger.') ] },
   { id: 'v_split', n: 'Splinter', i: 'shard', max: 1, d: 'Each arrow breaks into 3 shards when it hits, 40% damage each.', nodes: [
     N('s_ms', 'More Shards', 'shard_pile', 3, 1, '+# shard(s) per arrow.'),
     N('s_ss', 'Sharp Shards', 'up_damage', 10, 5, 'Shards do +#% damage.'),
     N('s_ps', 'Piercing Shards', 'chainlight', 2, 1, 'Shards go through # foe(s).'),
     N('s_sp', 'Shrapnel', 'thornfield', 5, 5, 'Shards slow foes #% for 1 s.'),
     N('s_sh', 'Shared Prey', 'team_power', 5, 6, 'Shards do +#% to a foe your survivalmon is fighting.'),
     N('s_cs', 'Chain Shatter', 'bombs', 5, 5, 'A foe a shard kills bursts into shards again (#% chance).') ] },
   { id: 'v_ring', n: 'Ring Volley', i: 'ring', max: 1, d: 'Every 5 s, a ring of 12 arrows bursts out around you.', nodes: [
     N('g_br', 'Bigger Ring', 'up_multi', 5, 3, '+# arrows in each ring.'),
     N('g_qr', 'Quick Ring', 'stopwatch', 5, 0.3, 'The ring comes # s sooner.'),
     N('g_rp', 'Ring Pierce', 'chainlight', 2, 1, 'Ring arrows go through # foe(s).'),
     N('g_hr', 'Heavy Ring', 'up_damage', 10, 5, 'Ring arrows do +#% damage.'),
     N('g_gr', 'Guard Ring', 'team_guard', 3, 1, 'A half ring also bursts out of # of your survivalmons.'),
     N('g_rr', 'Ring Rest', 'heal', 5, 1, 'Heal # HP for every 5 foes a ring hits.') ] } ],
   ult: ULT('v', 'Pack Volley', 'gale', 'For 8 s, every survivalmon on your team shoots your volley once a second, with all your upgrades.', [
     N('v_ulo', 'Longer', 'hourglass', 5, 0.6, '+# s.'),
     N('v_usp', 'Strong Pack', 'team_power', 5, 8, 'Your survivalmons’ arrows do +#% damage.'),
     N('v_ubd', 'Bond', 'heal', 5, 1, 'While it lasts, each survivalmon heals # HP a second.') ]) },
 { id: 'l', n: 'Longshot', i: 'lightrod', c: '#62b4f2', max: 1, d: 'One heavy arrow, 2.5× damage, through a whole line of foes. Shoots 40% slower. For bosses.', nodes: [
   N('l_hd', 'Heavy Draw', 'up_damage', 5, 4, '+# damage.'),
   N('l_bh', 'Broadhead', 'up_area', 3, 15, 'The arrow is #% wider.'),
   N('l_sd', 'Smooth Draw', 'up_haste', 5, 5, 'Shoots #% faster.'),
   N('l_sa', 'Steady Aim', 'up_critdmg', 5, 6, '+#% crit damage.'),
   N('l_bg', 'Bounty', 'fang', 10, 4, '+#% damage to elites and bosses.'),
   N('l_ee', 'Eagle Eye', 'monocle', 3, 30, 'Your bow aims # px farther.'),
   N('l_pt', 'Patience', 'hourglass', 5, 6, 'After 1 s standing still, +#% damage until you move.'),
   N('l_mp', 'Mark Prey', 'team_focus', 5, 5, 'Every 5 s your next arrow marks the toughest foe in range: your survivalmons do +#% to it for 5 s.'),
   N('l_pn', 'Pinned', 'thornfield', 3, 10, 'A crit slows the foe #% for 1 s, so your survivalmons catch it.'),
   N('l_sk', 'Skewer', 'chainlight', 3, 3, 'Each foe the arrow goes through adds +#% damage for the next.'),
   N('l_tr', 'Trophies', 'berry', 1, null, 'An elite your arrow kills drops an extra berry.'),
   N('l_bc', 'Big Game card', 'it_power', 1, null, 'Adds a run card: Big Game, +15% damage to bosses (up to 3 times a run).', { card: 'Big Game' }),
   N('l_dc', 'Deadeye card', 'up_crit', 1, null, 'Adds a run card: Deadeye, +4% crit chance (up to 3 times a run).', { card: 'Deadeye' }) ],
   evo: [
   { id: 'l_wind', n: 'Wind Arrow', i: 'gale', max: 1, d: 'The arrow pushes back every foe it passes.', nodes: [
     N('w_gl', 'Gale', 'gale', 5, 20, 'Pushes #% farther.'),
     N('w_dz', 'Daze', 'stopwatch', 5, 0.1, 'Pushed foes are dazed for # s.'),
     N('w_hw', 'Heavy Wind', 'up_damage', 10, 5, '+#% damage.'),
     N('w_tw', 'Tailwind', 'team_haste', 5, 3, 'After a Wind Arrow, your survivalmons move #% faster for 3 s.'),
     N('w_ws', 'Wall Slam', 'shell', 5, 10, 'A pushed foe that slams into another takes #% damage.') ] },
   { id: 'l_blast', n: 'Blast Tip', i: 'bombs', max: 1, d: 'The arrow explodes at its target (40 px, 80% damage), then flies on.', nodes: [
     N('b_bb', 'Big Blast', 'up_area', 5, 8, 'Blasts are #% bigger.'),
     N('b_sb', 'Second Blast', 'bombs', 1, null, 'A second blast at the end of its flight.'),
     N('b_pw', 'Powder', 'up_damage', 10, 5, 'Blasts do +#% damage.'),
     N('b_as', 'Aftershock', 'stopwatch', 3, 0.1, 'Foes in a blast are dazed for # s.'),
     N('b_cl', 'Cluster', 'shard_pile', 3, 1, 'Each blast throws # small bomb(s).'),
     N('b_sf', 'Safe Blast', 'heal', 5, 0.5, 'Your survivalmons in a blast heal #% of their Max HP.'),
     N('b_lf', 'Long Fuse', 'meteor', 3, 15, 'The second blast is #% bigger.') ] },
   { id: 'l_hunt', n: 'Headhunter', i: 'up_crit', max: 1, d: 'Aims at the foe with the most HP, with 75% more damage to big foes.', nodes: [
     N('h_th', 'Trophy Hunter', 'fang', 10, 10, 'Big foes take +#% more.'),
     N('h_qh', 'Quick Hunter', 'up_haste', 5, 5, 'Shoots #% faster.'),
     N('h_cs', 'Called Shot', 'team_focus', 5, 4, 'Your survivalmons attack your target first and do +#% to it.'),
     N('h_ex', 'Execute', 'scythe', 5, 10, 'Foes under 20% HP take +#%.'),
     N('h_ws', 'Weak Spot', 'up_crit', 5, 3, '+#% crit chance on your target.') ] } ],
   ult: ULT('l', 'Trophy Hunt', 'team_focus', 'Marks the strongest foe on screen for 10 s: every hit on it from you and your survivalmons is a crit, and you fire a free Longshot at it every 0.5 s. If it falls in time, the meter refills by half and your team heals 25%.', [
     N('l_ulo', 'Longer', 'hourglass', 5, 1, '+# s.'),
     N('l_upi', 'Pack Instinct', 'team_power', 5, 8, 'Your survivalmons do +#% to the trophy.'),
     N('l_usp', 'Spoils', 'coin', 5, 10, 'A trophy that falls drops a berry and +#% coins.') ]) },
 { id: 'q', n: 'Quickdraw', i: 'up_haste', c: '#ffa04a', max: 1, d: 'Shoots twice as fast, with +15% crit chance. Always moving.', nodes: [
   N('q_qf', 'Quick Fingers', 'up_haste', 10, 3, '+#% attack speed.'),
   N('q_se', 'Sharp Eye', 'up_crit', 5, 2, '+#% crit chance.'),
   N('q_la', 'Light Arrows', 'up_damage', 5, 3, '+#% damage.'),
   N('q_ts', 'Twin String', 'up_multi', 1, null, '+1 arrow, side by side.'),
   N('q_ds', 'Dash Shot', 'up_speed', 3, [3, 4, 5], 'After a dash, your next # arrows fire twice as fast.'),
   N('q_ps', 'Pack Speed', 'team_haste', 5, 3, 'Your survivalmons attack #% faster while you are moving.'),
   N('q_kr', 'Kill Rush', 'stormcharm', 3, 1, 'Each kill gives +#% attack speed for 3 s, up to +20%.'),
   N('q_ev', 'Evasive', 'shell', 5, 3, '#% chance to dodge a hit.'),
   N('q_sw', 'Second Wind', 'heal', 5, 1, 'Each dodge or dash heals # HP.'),
   N('q_ff', 'Fleet Foot', 'gear_boots', 3, 2, '+#% move speed.'),
   N('q_mo', 'Momentum', 'phoenix', 3, 5, 'Each second you keep moving gives +1% damage, up to +#%.'),
   N('q_hc', 'Hair Trigger card', 'it_swift', 1, null, 'Adds a run card: Hair Trigger, +8% attack speed (up to 3 times a run).', { card: 'Hair Trigger' }),
   N('q_sc', 'Sharpshooter card', 'mirror', 1, null, 'Adds a run card: Sharpshooter, +5% crit chance (up to 3 times a run).', { card: 'Sharpshooter' }) ],
   evo: [
   { id: 'q_rico', n: 'Ricochet', i: 'atk_chain', max: 1, d: 'After a hit, each arrow bounces on to 2 more foes.', nodes: [
     N('c_mb', 'More Bounces', 'atk_chain', 3, 1, '+# bounce(s).'),
     N('c_bb', 'Building Bounce', 'up_critdmg', 5, 3, 'Each bounce does #% more than the last.'),
     N('c_bp', 'Bounce Power', 'up_damage', 10, 5, 'Bounces do +#% damage.'),
     N('c_tb', 'Team Bounce', 'team_focus', 5, 4, 'Bounces go for foes your survivalmons are fighting first, and do +#% to them.'),
     N('c_lb', 'Long Bounce', 'up_area', 2, 25, 'Bounces reach # px farther.'),
     N('c_sb', 'Sharp Bounce', 'up_crit', 5, 3, 'Bounces have +#% crit chance.') ] },
   { id: 'q_luck', n: 'Lucky Shot', i: 'clover', max: 1, d: 'Every crit fires a free arrow at another foe. Free arrows can crit too.', nodes: [
     N('k_ls', 'Lucky Streak', 'up_crit', 5, 2, '+#% crit chance.'),
     N('k_dl', 'Double Luck', 'clover', 1, null, 'Crits fire 2 free arrows.'),
     N('k_lp', 'Lucky Power', 'up_critdmg', 5, 10, '+#% crit damage.'),
     N('k_cl', 'Clover Arrows', 'up_damage', 10, 6, 'Free arrows do +#% damage.'),
     N('k_pk', 'Lucky Pack', 'team_power', 5, 4, 'Each crit gives a random survivalmon +#% damage for 2 s.'),
     N('k_lf', 'Lucky Find', 'berry', 4, 1, 'A kill by a free arrow drops a berry (#% chance).') ] },
   { id: 'q_hawk', n: 'Hawk Eye', i: 'atk_shot', max: 1, d: 'Arrows curve toward their target. Each hit on the same foe does 10% more, up to +80%.', nodes: [
     N('e_hs', 'Hawk Stack', 'it_power', 5, 15, 'The stack can go #% higher.'),
     N('e_st', 'Sharp Talon', 'fang', 10, 5, '+#% damage.'),
     N('e_fh', 'Fast Hawk', 'up_haste', 3, 5, 'Shoots #% faster.'),
     N('e_hc', 'Hawk Call', 'team_focus', 5, 4, 'Your survivalmons do +#% to the foe you’re stacking.'),
     N('e_kp', 'Keep the Prey', 'hourglass', 2, 1, 'The stack waits # s when you switch targets.'),
     N('e_tc', 'Talon Crit', 'up_crit', 5, 3, '+#% crit chance on a stacked foe.') ] } ],
   ult: ULT('q', 'Stampede', 'it_horn', 'For 6 s you and your team move as one: +50% move speed, your arrows fire 3× as fast, and your survivalmons run beside you, hitting everything they pass. For the first 2 s nothing can hurt you.', [
     N('q_ulo', 'Longer', 'hourglass', 5, 0.5, '+# s.'),
     N('q_uth', 'Thunder Hooves', 'team_power', 5, 10, 'Your survivalmons’ trample hits do +#% damage.'),
     N('q_uag', 'Afterglow', 'team_haste', 5, 3, 'When it ends, your team keeps +#% attack speed for 5 s.') ]) },
];
export const PATH_KEY = { v: 'volley', l: 'long', q: 'quick' };
export const EVO_KEY = { v_rain: 'rain', v_split: 'splinter', v_ring: 'ring', l_wind: 'wind', l_blast: 'blast', l_hunt: 'hunt', q_rico: 'rico', q_luck: 'luck', q_hawk: 'hawk' };

// (Dec 12) the tree's shape: [row, column, parent(s), notable]. Rows open at points spent in their part of the tree
// (content/skilltree.js ROWS); a node needs a point in its parent first; a line joins them on the tree screen.
const L = {
  t_fl: [0, 1], t_sh: [0, 2], t_sv: [0, 3],
  t_ke: [1, 1, 't_fl'], t_sa: [1, 2, 't_sh'], t_ph: [1, 3, 't_sv'],
  t_st: [2, 1, 't_ke'], t_lb: [2, 2, 't_sa'], t_hd: [2, 3, 't_ph'],
  t_ld: [3, 1, 't_st'], t_hm: [3, 2, 't_lb', 1], t_fm: [3, 3, 't_hd'],
  v_bt: [1, 1], v_wf: [1, 2], v_rp: [1, 3],
  v_pf: [2, 0.5, 'v_bt'], v_th: [2, 1.5, 'v_wf'], v_eq: [2, 2.5, 'v_wf'], v_ra: [2, 3.5, 'v_rp'],
  v_hl: [3, 0.5, 'v_pf'], v_cc: [3, 1.5, 'v_th', 1], v_rl: [3, 2.5, 'v_eq'], v_mf: [3, 3.5, 'v_ra'],
  v_qc: [4, 1, 'v_hl'], v_sn: [4, 2, 'v_rl'], v_rc: [4, 3, 'v_mf'],
  r_hd: [1, 1.5], r_mr: [1, 2.5], r_wr: [2, 1.5, 'r_hd'], r_sk: [2, 2.5, 'r_mr'], r_dp: [3, 1.5, 'r_wr', 1], r_dn: [3, 2.5, 'r_sk'],
  s_ss: [1, 1.5], s_ms: [1, 2.5], s_ps: [2, 1.5, 's_ss'], s_sp: [2, 2.5, 's_ms'], s_cs: [3, 1.5, 's_ps', 1], s_sh: [3, 2.5, 's_sp'],
  g_hr: [1, 1.5], g_br: [1, 2.5], g_rp: [2, 1.5, 'g_hr'], g_qr: [2, 2.5, 'g_br'], g_rr: [3, 1.5, 'g_rp'], g_gr: [3, 2.5, 'g_qr', 1],
  l_hd: [1, 1], l_sd: [1, 2], l_ee: [1, 3],
  l_sa: [2, 0.5, 'l_hd'], l_bh: [2, 1.5, 'l_hd'], l_pt: [2, 2.5, 'l_sd'], l_mp: [2, 3.5, 'l_ee'],
  l_sk: [3, 1, 'l_bh'], l_bg: [3, 2, 'l_pt'], l_pn: [3, 3, 'l_mp'],
  l_bc: [4, 1, 'l_sk'], l_tr: [4, 2, 'l_bg', 1], l_dc: [4, 3, 'l_pn'],
  w_hw: [1, 1.5], w_gl: [1, 2.5], w_dz: [2, 1.5, 'w_hw'], w_ws: [2, 2.5, 'w_gl'], w_tw: [3, 2, 'w_ws'],
  b_pw: [1, 1.5], b_bb: [1, 2.5], b_as: [2, 1.5, 'b_pw'], b_cl: [2, 2.5, 'b_bb'], b_sf: [3, 1, 'b_as'], b_sb: [3, 2, 'b_cl', 1], b_lf: [3, 3, 'b_cl'],
  h_th: [1, 1.5], h_qh: [1, 2.5], h_ws: [2, 1.5, 'h_th'], h_ex: [2, 2.5, 'h_qh'], h_cs: [3, 2, 'h_ex', 1],
  q_la: [1, 1], q_qf: [1, 2], q_ff: [1, 3],
  q_se: [2, 0.5, 'q_la'], q_kr: [2, 1.5, 'q_qf'], q_ds: [2, 2.5, 'q_qf'], q_ev: [2, 3.5, 'q_ff'],
  q_mo: [3, 1, 'q_kr'], q_ps: [3, 2, 'q_ds'], q_sw: [3, 3, 'q_ev'],
  q_hc: [4, 1, 'q_mo'], q_ts: [4, 2, 'q_ps', 1], q_sc: [4, 3, 'q_sw'],
  c_bp: [1, 1.5], c_mb: [1, 2.5], c_bb: [2, 1.5, 'c_bp'], c_lb: [2, 2.5, 'c_mb'], c_sb: [3, 1.5, 'c_bb'], c_tb: [3, 2.5, 'c_lb'],
  k_cl: [1, 1.5], k_ls: [1, 2.5], k_lp: [2, 1.5, 'k_cl'], k_pk: [2, 2.5, 'k_ls'], k_dl: [3, 1.5, 'k_lp', 1], k_lf: [3, 2.5, 'k_pk'],
  e_st: [1, 1.5], e_hs: [1, 2.5], e_fh: [2, 1.5, 'e_st'], e_tc: [2, 2.5, 'e_hs'], e_hc: [3, 1.5, 'e_fh'], e_kp: [3, 2.5, 'e_tc'],
};
// each skill's picture: what its 64x64 PixelLab icon shows (tools/skill_icons.py; the pictures are in skills.png)
const ART = {
  t_hm: 'a glowing golden arrow splitting a falling leaf in half mid-air, focus lines',
  v_wf: 'a hand fanning out four arrows like playing cards, green glow', v_bt: 'a cruel barbed arrowhead with hooked spikes, red glint, steel and green',
  v_pf: 'three green arrows punching through a wooden shield, splinters flying', v_eq: 'an overflowing leather quiver with endless arrows spilling out, green magic swirl',
  v_sn: 'an arrow nock splitting into two arrows mid-flight, green twin trails', v_ra: 'a small horn blowing green sound waves over a fan of arrows',
  v_th: 'a crowd of dark monster silhouettes struck by green arrows, red damage sparks', v_cc: 'two crossed arrows pinning a monster shadow to the ground, blue slow swirl',
  v_mf: 'a glowing gold target mark on a monster back with three arrows around it', v_rl: 'a quiver with a spinning arrow and a circular reload arrow, green glow',
  v_rp: 'a running leather boot with green wind lines and a leaf', v_hl: 'arrows falling straight down from the sky like hail, ice-white streaks',
  v_qc: 'a playing card showing a fat quiver of arrows, gold border sparkle', v_rc: 'a playing card with three fast green arrows and speed lines, gold border',
  r_mr: 'a dense green arrow downpour from a dark storm cloud', r_dp: 'a storm cloud with a lightning flash pouring arrows in sheets',
  r_hd: 'huge heavy arrows dropping like anvils from a cloud, red impact', r_dn: 'a small happy monster dancing in a ring of falling arrows, green sparkles',
  r_sk: 'a dripping wet monster silhouette with a blue water mark and arrows', r_wr: 'a wide glowing green circle on the ground filled with falling arrows',
  v_split: 'an arrow shattering into three sharp green crystal shards on impact', s_ms: 'a burst of many glittering wooden shards exploding outward',
  s_ss: 'razor sharp crystal shards with red edges glinting', s_ps: 'a crystal shard piercing through two monster silhouettes in a row',
  s_sp: 'sharp shrapnel lodged in the ground with blue slowing frost', s_sh: 'a monster hit by shards and bitten by a small companion creature',
  s_cs: 'a chain of exploding shards bursting from one monster to the next',
  g_br: 'a huge ring of many arrows bursting out in all directions, green shockwave', g_qr: 'a stopwatch surrounded by a ring of arrows, green speed glow',
  g_rp: 'a ring of arrows each piercing through dark silhouettes', g_hr: 'a ring of heavy red-tipped arrows with impact sparks',
  g_gr: 'a small companion creature with a ring of arrows bursting around it', g_rr: 'a green healing heart at the centre of a ring of arrows',
  v_ult: 'a pack of small monster companions each shooting a green arrow together', v_ulo: 'an hourglass with green arrows instead of sand',
  v_usp: 'three small monsters with glowing red claws and arrows, power aura', v_ubd: 'two paws holding a glowing green heart, bond of friendship',
  l_hd: 'a massive bow drawn to the limit, string glowing blue, straining wood', l_bh: 'a very wide broadhead arrow tip, blue steel, gleaming',
  l_sd: 'a smooth flowing blue ribbon wrapped around a bowstring', l_sa: 'a calm closed eye above a perfectly level arrow, blue glow',
  l_bg: 'a wanted poster of a big monster pinned by a blue arrow, gold coins', l_ee: 'a soaring eagle with a glowing blue eye looking far',
  l_pt: 'a kneeling archer silhouette perfectly still, blue aura, falling leaf', l_mp: 'a blue target sigil floating over a large horned monster',
  l_pn: 'a monster foot pinned to the ground by a blue arrow, frost', l_sk: 'one long blue arrow skewering a row of three monster silhouettes',
  l_tr: 'a mounted trophy head of a horned beast with a red berry, gold plaque', l_bc: 'a playing card with a giant boss monster and an arrow, gold border',
  l_dc: 'a playing card with a bullseye target hit dead centre, gold border',
  l_wind: 'an arrow wrapped in a swirling blue gale pushing everything away', w_gl: 'a fierce blue gust of wind with leaves blasting sideways',
  w_dz: 'a dizzy monster with spinning stars over its head, blue swirl', w_hw: 'a heavy blue tornado slamming down, red impact',
  w_tw: 'a small monster running fast with blue wind at its back', w_ws: 'a monster slammed into another monster, impact stars and dust',
  l_blast: 'an arrow with a lit bomb tip exploding in orange fire', b_bb: 'a huge orange explosion mushroom with sparks',
  b_sb: 'two explosions one after another along a dotted line', b_pw: 'a keg of black powder with a sparking fuse',
  b_as: 'a cracked ground ring with dazed stars after an explosion', b_cl: 'a cluster of small round bombs scattering from one blast',
  b_sf: 'a small companion creature inside an explosion glowing green, healing', b_lf: 'a very long burning fuse leading to a big bomb',
  l_hunt: 'a golden crosshair locked on a huge monster head, blue arrow', h_th: 'a big monster skull with a blue arrow through it, gold glint',
  h_qh: 'a blue arrow with feather wings and speed streaks aimed at a big target', h_cs: 'a pointing hand with a glowing blue target and companion creatures charging',
  h_ex: 'a red skull crack over a nearly beaten monster, blue arrow', h_ws: 'a glowing red weak point on a monster armor plate, arrow aimed',
  l_ult: 'a golden trophy crown over a big monster ringed by blue arrows', l_ulo: 'an hourglass with a blue arrow through it',
  l_upi: 'wolf-like companions circling a marked big monster, blue sigil', l_usp: 'a sack of gold coins and a red berry spilling out',
  q_qf: 'nimble fingers plucking a bowstring with orange speed blur', q_se: 'a sharp orange eye with a star crit glint',
  q_la: 'a bundle of thin light arrows glowing orange', q_ts: 'a bow with two glowing strings firing two arrows side by side',
  q_ds: 'a dashing archer silhouette leaving orange afterimages and arrows', q_ps: 'two small companion creatures running with orange speed lines',
  q_kr: 'a burst of orange flame from a defeated monster powering a speeding arrow', q_ev: 'a ghostly afterimage dodging a monster claw swipe',
  q_sw: 'a swirl of green wind with a heart inside', q_ff: 'a winged boot with orange speed trails',
  q_mo: 'a rolling orange arrow wheel gaining speed, motion arcs', q_hc: 'a playing card with a trigger and quick arrows, gold border',
  q_sc: 'a playing card with a monocle and a crit star, gold border',
  q_rico: 'an arrow bouncing between three monsters in zigzag orange lines', c_mb: 'an arrow zigzagging many times between points, orange trail',
  c_bb: 'an arrow growing bigger with each bounce, orange glow', c_bp: 'a bouncing arrow with red power sparks at each hit',
  c_tb: 'an arrow bouncing to a monster a companion creature is biting', c_lb: 'an arrow making a long high arc bounce, dotted trail',
  c_sb: 'a ricocheting arrow with a gold crit star at the bounce point',
  q_luck: 'a golden four-leaf clover on an arrowhead firing a free arrow', k_ls: 'a streak of gold clovers trailing behind an arrow',
  k_dl: 'two four-leaf clovers spinning together, double sparkle', k_lp: 'a horseshoe glowing with red power energy',
  k_cl: 'arrows with clover-shaped green tips', k_pk: 'a small companion creature holding a four-leaf clover, gold sparkle',
  k_lf: 'a red berry found under a four-leaf clover, sparkle',
  q_hawk: 'a hawk diving with arrows curving after its prey, orange', e_hs: 'stacked glowing orange feathers rising like a tower',
  e_st: 'a sharp hawk talon gripping an arrow, red glint', e_fh: 'a hawk streaking across with speed lines',
  e_hc: 'a hawk screeching orange sound waves, companions answering', e_kp: 'a hawk circling over a marked monster with a dotted ring',
  e_tc: 'a talon striking with a gold crit star burst',
  q_ult: 'a herd of small companion creatures stampeding with dust and hoof prints', q_ulo: 'an hourglass with orange sand and hoof prints',
  q_uth: 'glowing hooves striking the ground with orange lightning', q_uag: 'a warm orange sunset glow over small running creatures',
};
const all = [...TRUNK.nodes, ...PATHS.flatMap((p) => [p, ...p.nodes, ...p.evo.flatMap((e) => [e, ...e.nodes]), p.ult, ...p.ult.nodes])];
for (const n of all) {
  const l = L[n.id];
  if (l) { n.r = l[0]; n.c = l[1]; n.req = l[2] ? [].concat(l[2]) : []; if (l[3]) n.big = true; }
  n.icon = n.id; // its own picture (the old icon id stays in n.i for anywhere that still wants it)
  if (ART[n.id]) n.art = ART[n.id];
}
PATHS.forEach((p) => { p.key = PATH_KEY[p.id]; p.evo.forEach((e) => { e.key = EVO_KEY[e.id]; }); p.ult.nodes.forEach((n, i) => { n.r = 1; n.c = 0.5 + i; }); p.ult.nodes[0].icon = 'ult_charge'; });
export default { hero: 'rowan', weapon: 'bow', pre: '', trunk: TRUNK, paths: PATHS };
