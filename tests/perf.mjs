// Measures what the headset's frame rate depends on, per arena, while the robot fights the last wave:
// draw calls and triangles per eye, time spent in game code, memory churn, and stutter when a new enemy appears.
import { open } from './lib.mjs'; import fs from 'fs';
const T = await open(+(process.argv[2] ?? 5251)), p = await T.page('test', 640, 640); await p.addScriptTag({ content: fs.readFileSync('tests/bot.js', 'utf8') });
for (const a of [0, 1, 2, 3, 4]) {
  const r = await p.evaluate((a) => {
    const g = game, R = g.renderer; document.getElementById('start').style.display = 'none'; g.save.shield = true; g.loadArena(a, 2); g.hasBow = true; g.input.bot = makeBot(g, { pick: a }); const cost = [], calls = [], tris = [], seen = new Set(), compiles = []; let progs = 0, heap0 = performance.memory.usedJSHeapSize, churn = 0, foes = 0;
    for (let i = 0; i < 60 * 75 && (g.phase !== 'cleared' && g.phase !== 'dead'); i++) {
      const t = performance.now(); g.update(1 / 72); cost.push(performance.now() - t); const h = performance.memory.usedJSHeapSize; if (h > heap0) churn += h - heap0; heap0 = h; foes = Math.max(foes, g.enemies.length);
      if (i % 90 === 0) { g.cam.position.copy(g.input.headPos); g.cam.quaternion.copy(g.input.headQuat); R.render(g.scene, g.cam); calls.push(R.info.render.calls); tris.push(R.info.render.triangles); const n = R.info.programs.length; if (n !== progs) { compiles.push([+(i / 72).toFixed(1), n, g.enemies.map((e) => e.kind).join('+')]); progs = n; } }
    }
    cost.sort((x, y) => x - y); const q = (k) => +cost[Math.floor((cost.length - 1) * k)].toFixed(2); return { arena: a + 1, end: g.phase, foes, calls: Math.max(...calls), ktris: Math.round(Math.max(...tris) / 1000), ms50: q(0.5), ms99: q(0.99), msMax: q(1), KBperFrame: +(churn / cost.length / 1024).toFixed(1), textures: R.info.memory.textures, geometries: R.info.memory.geometries, compiles };
  }, a); console.log(JSON.stringify(r));
}
await T.close();
