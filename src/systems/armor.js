// (1.34) Armor cuts a share of each hit on a fixed curve (systems/power.js armorBlock): A / (A x 10/9 + 100),
// never more than 90%. 10 Armor takes off 8%, 50 about a third, 100 almost half, 300 three quarters.
// (Before 1.34: 20 / (20 + A), and the hero's Armor shielded the survivalmons at half strength; now each has its own.)
import { armorBlock, armorPct as pctOf } from './power.js';
export const armorCut = (armor) => 1 - armorBlock(armor);
export const armorPct = (armor) => pctOf(armor);
