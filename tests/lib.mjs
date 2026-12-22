import { createServer } from 'vite'; import { createRequire } from 'module'; import fs from 'fs';
const require = createRequire(import.meta.url);
/** Playwright is not a dependency; it is found wherever it is installed on the machine. */
const { chromium } = require(process.env.PW ?? 'playwright');
export async function open(port) {
  fs.mkdirSync('tests/out', { recursive: true });
  const srv = await createServer({ server: { port, hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  const page = async (q, w = 960, h = 600) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', (e) => { errors.push(e.stack); console.log('PAGE ERROR', e.stack); }); p.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('CONSOLE', m.text()); } }); await p.goto(`http://localhost:${port}/?${q}`); await p.waitForFunction('window.frame && !document.getElementById("flat").disabled', null, { timeout: 60000 }); return p; };
  return { page, errors, close: async () => { await b.close(); await srv.close(); } };
}
