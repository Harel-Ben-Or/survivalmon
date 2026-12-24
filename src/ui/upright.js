// (1.85) Words for a phone held upright. A page's tabs are above the middle there and its panel below, so a tip that says "on the
// left" means "at the top" and "on the right" means "at the bottom". Works on the finished text, in the player's language.
import { Lang, T } from '../core/lang.js';

export const upright = () => document.body.classList.contains('upright');
const SWAP = {
  en: [[/\bin the small list on the left\b/g, 'in the list at the top'], [/\b(on|at) the left\b/g, 'at the top'], [/\b(on|at) the right\b/g, 'at the bottom'], [/\bthe right side\b/g, 'the part below'], [/\bThe right side\b/g, 'The part below']],
  th: [[/(ทาง|ด้าน)ซ้าย/g, 'ด้านบน'], [/(ทาง|ด้าน)ขวา/g, 'ด้านล่าง']],
  vi: [[/bên trái/g, 'ở trên'], [/bên phải/g, 'ở dưới'], [/Bên trái/g, 'Ở trên'], [/Bên phải/g, 'Ở dưới']],
};
export function place(s) {
  // (the Hatchery's two parents stay side by side, and what is on the screen in a run stays where it was)
  if (!upright() || typeof s !== 'string' || !/\bthe (left|right)\b/i.test(s) || /parent A|top strip|mouse|wide phone/i.test(s)) return T(s);
  let t = T(s);
  for (const [a, b] of SWAP[Lang.id] || SWAP.en) t = t.replace(a, b);
  return t;
}
