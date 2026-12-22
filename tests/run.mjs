import { execSync } from 'child_process';
execSync('npx vite build', { env: { ...process.env, SINGLE: '1' }, stdio: 'ignore' }); // the mouse and keyboard check opens this build
// Runs every check at the same time and reports each one.
import { spawn } from 'child_process';
const jobs = { rules: ['tests/rules.mjs'], 'full game, normal': ['tests/play.mjs', '0', '1', '5201', '{"gap":0.9,"react":0.45,"wobble":0.2}'], 'mouse and keyboard': ['tests/desktop.mjs'], 'simulated Quest 3': ['tests/xr.mjs', '0'], 'entering VR': ['tests/enter.mjs'], 'fliers and crowd': ['tests/cover.mjs'], 'finding the way': ['tests/paths.mjs'] };
const res = await Promise.all(Object.entries(jobs).map(([n, a]) => new Promise((ok) => { let o = ''; const c = spawn(process.execPath, a); c.stdout.on('data', (d) => (o += d)); c.stderr.on('data', (d) => (o += d)); c.on('close', (k) => ok([n, k, o])); })));
for (const [n, k, o] of res) console.log(`\n=== ${n}: ${k ? 'FAILED' : 'passed'}\n${o}`); process.exit(res.some((r) => r[1]) ? 1 : 0);
