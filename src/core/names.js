// (1.89) Names that other players see: the Hall of Fame. A rude one shows as "Ranger" there (a survivalmon's nickname: as the
// survivalmon's own name). Your own game still calls you what you typed. Every row is checked as it is shown (Ranking.clean),
// so a name sent by an older version, or straight to the table, is covered too.
// The words are written turned around by 13 letters or in base64, so nobody has to read them here. Made by gen_names.mjs.
const turn = (s) => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));
// anywhere in a name / only as a word of its own (they're part of harmless words too) / in other alphabets
const IN = turn('shpx cuhpx zbgureshpx ovgpu onfgneq juber fyhg nffubyr nefrubyr avttre avttn snttbg chffl cravf intvan cbea qvyqb oybjwbo unaqwbo wrexbss encvfg crqbcuvy cnrqbcuvy uvgyre ergneqrq jnaxre obyybpx uherafbua nefpuybpu fpuynzcr jvpufre sbgmr fpurvffr chgnva fnybcr raphyr pbaaneq craqrwb pnoeba zvreqn puvatnq phyreb chgnznqer tvyvcbyynf znevpba pnenyub ohprgn neebzonq inssnaphyb fgebamb pnmmb xhejn fvxgve bebfch znqnepubq ourapubq orurapubq puhgvln oubfqv atragbg xbagby zrzrx onatfng chgnatvan gnatvan pbpxfhpx qvpxurnq fuvgurnq ohyyfuvg phzfubg urvyuvgyre fvrturvy xvyylbhefrys').split(' ');
const WORD = new Set(turn('nff nefr shx fuvg fuvgf fuvggl fuvgr phag phagf pbpx pbpxf qvpx qvpxf gvg gvgf gvggvrf obbo obbof phz nany nahf frk frkl encr encrq encre snt sntf qlxr xvxr fcvp puvax tbbx pbba genaal anmv anmvf xxx cvff ubr ubrf zvys crqb cnrqb chgn chgb chgnf mbeen iretn cbyyn phyb wbqre cbeen ivnqb sbqn sqc nzx avdhr zreqr pbhvyyrf tnaqh xlf fgsh fhxn oylng plxn cvmqn uhl').split(' '));
const OTHER = new TextDecoder().decode(Uint8Array.from(atob('4LiE4Lin4LiiIOC5gOC4q+C4teC5ieC4oiDguYDguKLguYfguJQg4Liq4Lix4LiqIOC5hOC4reC5ieC4quC4seC4leC4p+C5jCDguIHguLDguKvguKPguLXguYggxJHhu4t0IGzhu5NuIGPhurdjIGJ14buTaSDEkeG7pW3DoSDEkcSpxJFp4bq/bSDRhdGD0Lkg0YXRg9C1INC/0LjQt9C0INCx0LvRj9GC0Ywg0LHQu9GP0LQg0LXQsdCw0YIg0YHRg9C60LAg0L/QuNC00L7RgCDXqdeo157XldeY15Qg15vXldeh15DXntenINeR15/XlteV16DXlCDXnteg15nXkNenINmD2LPYp9mF2YMg2LTYsdmF2YjYtyDZgtit2KjYqSDlgrvpgLwg5pON5L2gIOOBoeOCk+OBkyDjgb7jgpPjgZMg7JSo67CcIOuzkeyLoCDqsJzsg4jrgbw='), (c) => c.charCodeAt(0))).split(' ');
const FINE = /scunthorpe|snigger|cockburn|essex|sussex/g; // places and words that only look like one
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'i', '+': 't' };

export function rude(name) {
  const raw = String(name || '').normalize('NFC').toLowerCase(), tight = raw.replace(/[\s._\-*'~]+/g, '');
  if (OTHER.some((w) => tight.includes(w))) return true;
  const plain = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  // as written, and with numbers read as letters (f4ck, sh1t)
  for (const s of new Set([plain(raw), plain(raw).replace(/[0134578@$!|+]/g, (c) => LEET[c])])) {
    const all = s.replace(/[^a-z]/g, '').replace(FINE, '');
    for (const v of [all, all.replace(/(.)\1{2,}/g, '$1$1'), all.replace(/(.)\1+/g, '$1')]) if (IN.some((w) => v.includes(w)) || WORD.has(v)) return true;
    // word by word: at spaces and marks, at numbers, and where a capital starts a new word (BigAss)
    if (s.split(/[^a-z]+/).some((w) => WORD.has(w) || WORD.has(w.replace(/(.)\1{2,}/g, '$1$1')))) return true;
  }
  return plain(String(name || '')).split(/[^A-Za-z]+|(?<=[a-z])(?=[A-Z])/).some((w) => w && WORD.has(w.toLowerCase()));
}
export const boardName = (name) => (rude(name) ? 'Ranger' : String(name || 'Ranger').slice(0, 14));
