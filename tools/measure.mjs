// (1.76) Measures every picture the game measures while it starts, once and for all: node tools/measure.mjs
// The dev server (node server.js 5173) must be running. The real game is started in a hidden Chrome and tells what it finds
// (bbox and blank in src/gfx/art.js); that is written to src/content/measured.js. Run it after changing or adding a picture.
//   node tools/measure.mjs check   changes nothing: says whether the file is still right (0) or not (1)
// (needs playwright-core and Chrome; PLAYWRIGHT=<a folder with node_modules> if it isn't in mockups/trailer2)
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'src/content/measured.js');
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT || path.join(ROOT, 'mockups/trailer2'), 'x.js'))('playwright-core');
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true }), c = await b.newContext({ serviceWorkers: 'block' });
await c.route(/posthog|supabase/, (r) => r.abort()); const p = await c.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message));
await p.addInitScript(() => { const L = (window.__found = {}); window.__measure = (k, kind, v, W) => { if (!k) { window.__noKey = (window.__noKey || 0) + 1; return; } const i = k.indexOf('|'), left = k.endsWith('~'), file = (L[k.slice(0, i)] ||= [0, {}, {}]), cell = k.slice(i + 1).replace('~', ''); if (kind === 2) file[2][cell] = +v; else file[1][cell] = (left ? [W - 1 - v.x1, v.y0, W - 1 - v.x0, v.y1] : [v.x0, v.y0, v.x1, v.y1]).join(); }; });
await p.goto(`http://localhost:${process.env.PORT || 5173}/?src=claude-test`); await p.waitForFunction(() => window.game?.mode && window.game.mode !== 'boot', null, { timeout: 120000 }); await p.waitForTimeout(9000);
const { found, noKey } = await p.evaluate(() => ({ found: window.__found, noKey: window.__noKey || 0 })); await b.close();
const files = Object.keys(found).sort(); if (files.length < 100) { console.log('only', files.length, 'pictures: something is wrong, nothing written'); process.exit(1); }
const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [z]) => (a < z ? -1 : 1)));
const text = `// Built by tools/measure.mjs (don't edit): what the game would otherwise read from its pictures at every start (src/gfx/art.js).\n// picture: [its size in bytes, { part: the box of what is drawn }, { part: is it empty }]; a part is x,y,w,h ('' = all of it)\nexport const MEASURED = {\n${files.map((f) => { const [, box, empty] = found[f], n = fs.statSync(path.join(ROOT, 'assets/sprites', f)).size; return `  '${f}': ${JSON.stringify(Object.keys(empty).length ? [n, sorted(box), sorted(empty)] : [n, sorted(box)])},`; }).join('\n')}\n};\n`;
const n = files.reduce((a, f) => a + Object.keys(found[f][1]).length + Object.keys(found[f][2]).length, 0); console.log(files.length, 'pictures,', n, 'measures,', Math.round(text.length / 1024), 'KB;', noKey, 'without a name (read as before)');
if (process.argv[2] === 'check') { const was = fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n'), ok = was === text; if (!ok) { const A = was.split('\n'), Z = new Set(text.split('\n')); console.log('NOT up to date:', A.filter((l) => !Z.has(l)).map((l) => l.trim().split(':')[0]).slice(0, 12).join(', ') || 'new pictures'); } else console.log('up to date'); process.exit(ok ? 0 : 1); }
fs.writeFileSync(OUT, text); console.log('written: src/content/measured.js'); process.exit(0);
