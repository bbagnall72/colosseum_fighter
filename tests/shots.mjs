// node tests/shots.mjs out.png "m=club" "m=toilet&open=1" ... : renders models into one contact sheet
import { createServer } from 'vite'; import { createRequire } from 'module'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)(process.env.PW ?? '/opt/node22/lib/node_modules/playwright');
const W = +(process.env.W ?? 480), H = +(process.env.H ?? 560), C = +(process.env.C ?? 4); const [out, ...qs] = process.argv.slice(2), srv = await createServer({ server: { port: 5199 }, logLevel: 'error' }); await srv.listen();
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = async () => { const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('console', (m) => /vite|GL Driver/.test(m.text()) || console.log(m.text())); p.on('pageerror', (e) => console.log('ERR', e.message)); return p; };
await (await page()).goto('http://localhost:5199/gallery.html?m=sword');
let free = 4; const wait = []; // four pages at a time
const turn = async (f) => { if (free > 0) free--; else await new Promise((ok) => wait.push(ok)); try { return await f(); } finally { const n = wait.shift(); n ? n() : free++; } };
const imgs = await Promise.all(qs.map((q) => turn(async () => { const p = await page(); await p.goto('http://localhost:5199/gallery.html?' + q); await p.waitForFunction('window.ready', null, { timeout: 60000 }); const s = (await p.screenshot({ type: 'jpeg' })).toString('base64'); await p.close(); return s; }))), p = await page();
await p.setViewportSize({ width: W * Math.min(C, qs.length), height: H * Math.ceil(qs.length / C) }); await p.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap">${imgs.map((i) => `<img src="data:image/jpeg;base64,${i}">`).join('')}`);
fs.mkdirSync('tests/out', { recursive: true }); await p.screenshot({ path: out }); await b.close(); await srv.close();
