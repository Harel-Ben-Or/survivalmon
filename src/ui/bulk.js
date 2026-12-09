// (1.28) Buying many at once. The owner's ask, Dec 9: with millions of coins, card packs and upgrades one tap
// at a time is too slow. Every shop screen (Training Hall, Spirit Shrine, Workshop, Merchant goods and card
// packs) has the same "×1 ×5 ×10" picker in its header (UI.buyN, kept while the game is open), and every buy
// button there then buys that many: as many as you can pay for, up to that many and up to the top level. The
// button says how many it will buy and what they cost all together.
import { Meta } from '../systems/meta.js';

export const BUY_NS = [1, 5, 10];
export const qtyBar = (n = 1) => `<span class="qty-bar" role="group" aria-label="How many to buy at once">${BUY_NS.map((k) => `<button class="pg-tool ${k === n ? 'on' : ''}" data-mact="buy-n" data-n="${k}">×${k}</button>`).join('')}</span>`;

// What up to n steps cost, from step `from` on. costAt(i) is one step's cost (null past the top): a number in
// one currency, or a cost object ({ coins, shards, wood, ... }). afford(total) says if a total can be paid.
// Returns { k: how many you can buy (0..n), cost: their total (or one step's cost when k is 0), top: no step left }.
export function plan(n, from, costAt, afford) {
  let total = null, k = 0, first = null;
  for (let i = 0; i < n; i++) {
    const c = costAt(from + i);
    if (c == null) break;
    if (first == null) first = c;
    const next = add(total, c);
    if (!afford(next)) break;
    total = next; k++;
  }
  return { k, cost: k ? total : first, top: first == null };
}
const add = (a, b) => {
  if (a == null) return typeof b === 'number' ? b : { ...b };
  if (typeof b === 'number') return a + b;
  const o = { ...a };
  for (const [key, v] of Object.entries(b)) o[key] = (o[key] || 0) + v;
  return o;
};
// the usual "can I pay for it": a number of coins, or a cost object
export const affordCoins = (t) => t <= Meta.coins;
export const affordSpirit = (t) => t <= Meta.spirit;
export const affordCost = (t) => Meta.canAfford(t);
// "Buy" / "Buy ×5" (the word given)
export const times = (word, k) => (k > 1 ? `${word} ×${k}` : word);
