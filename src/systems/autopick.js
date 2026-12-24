// (1.85, players on Discord: "auto random upgrade... this window pops up all the time and stops my gameplay") Cards that pick
// themselves in a run. Off: every card is yours to pick, as before. Random: any of the three. A focus: the card that fits it
// best, a better rarity winning among equals; with none that fits, one of the free rerolls is spent first. It covers what comes
// every few seconds (level-ups, the berry bar, cards from chests); a boss's three cards and a weapon's evolve are always asked.
import { applyLevelCard } from './loot.js';
import { cardText } from '../ui/card_preview.js';
import { MW } from './monweapons.js';
import { wName } from '../content/evolve.js';

export const AUTO = [
  { id: 'off', name: 'Off', line: 'You pick every card' },
  { id: 'random', name: 'Random', icon: 'up_luck', line: 'Any of the three' },
  { id: 'attack', name: 'Attack', icon: 'up_damage', line: 'Damage, speed and crits first' },
  { id: 'defense', name: 'Defense', icon: 'up_armor', line: 'HP, armor and healing first' },
  { id: 'weapons', name: 'Mon weapons', icon: 'team_power', line: 'Weapons from your team first, then attack' },
];
export const autoMode = (g) => AUTO.find((m) => m.id === g.settings.autoCards) || AUTO[0];
const KINDS = ['hero', 'team', 'bonus', 'house'];

// how well a card fits a focus: 3 or more = it's what was asked for
const FIT = {
  attack: { power: 4, haste: 4, precision: 3.6, ferocity: 3.4, weapon: 3.8, tree: 3.4, t_power: 4, t_haste: 4, t_focus: 3.6, type: 3.2, t_pass: 2, t_heal: 2 },
  defense: { vitality: 4, armor: 4, regen: 3.4, t_guard: 4, t_vigor: 4, t_heal: 4.5, weapon: 1.4, t_pass: 2, tree: 1.2 },
  weapons: { weapon: 6, power: 4, haste: 4, precision: 3.4, ferocity: 3.2, tree: 3.2, t_power: 4, t_haste: 4, t_focus: 3.6, type: 3.2, t_pass: 2, t_heal: 2 },
};
const CHEST = { wisdom: 3.4, swift: 3.2, magnet: 3 }; // (the chest-only three: every focus likes them in this order)
const RARE = { rare: 0.7, epic: 1.4 };
export function fit(g, card, mode) {
  const F = FIT[mode]; if (!F) return 3;
  if (card.kind === 'mw' || card.kind === 'wcard') return F.weapon + (card.to > 1 ? 0.3 : 0);
  const id = card.up?.id, rare = RARE[card.rarity?.id] || 0;
  if (CHEST[id]) return CHEST[id] + rare;
  let v = F[id];
  // a card for one kind of attack is worth more the more of the team attacks that way
  if (v == null && card.kind === 'team' && card.up.atk) v = F.type ? F.type + 0.15 * g.player.pets.filter((p) => !p.fainted && p.attacks.some((a) => a.type === card.up.atk)).length : null;
  if (v == null && card.kind === 'stat' && card.up.max) v = F.tree;
  return (v ?? 1) + rare;
}
const best = (g, cards, mode) => {
  if (mode === 'random') return { card: cards[(Math.random() * cards.length) | 0], v: 9 };
  return cards.map((card) => ({ card, v: fit(g, card, mode) + Math.random() * 0.2 })).sort((a, b) => b.v - a.v)[0];
};
export const autoCovers = (g, kind) => autoMode(g).id !== 'off' && KINDS.includes(kind);
// The card it takes out of these; roll(): three new ones, or null when no reroll is left
export function autoChoose(g, cards, roll) {
  const mode = autoMode(g).id;
  let b = best(g, cards, mode);
  while (b.v < 2.9) { const more = roll?.(); if (!more?.length) break; const n = best(g, more, mode); if (n.v > b.v || n.v >= 2.9) b = n; }
  return b.card;
}
// Takes it, with one small line in the feed instead of a page
export function autoTake(g, card) {
  const name = card.kind === 'mw' ? MW[card.id].n : card.kind === 'wcard' ? wName(card.w) : cardText(g, card).title;
  applyLevelCard(g.player, card);
  g.feed(`Auto-pick: ${name}`, '#ffe9a0');
}
