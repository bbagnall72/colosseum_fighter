// Can every kind of ground enemy walk to its goal from anywhere, in every look of every arena?
// The player hides behind each obstacle in turn, with the enemy on the far side of it.
import { open } from './lib.mjs'; const only = process.argv[3]?.split(',').map(Number) ?? [0, 1, 2, 3, 4];
const T = await open(+(process.argv[2] ?? 5241)), p = await T.page('test', 200, 120); let bad = 0;
if (!process.env.WAVES) for (const lv of only) for (const look of [0, 1, 2]) {
  const r = await p.evaluate(([lv, look]) => {
    const g = game, V = g.player.head.constructor; g.save.shield = true; g.save.visits = [0, 0, 0, 0, 0].map((_, i) => (i === lv ? look : 0)); g.level = -1; g.loadArena(lv); g.hasBow = true; g.fade = g.fadeTo = 0; g.input.bot = () => {}; g.update(1 / 60); g.phase = 'fight'; g.queue = []; g.hurt = () => {}; g.melee = () => {};
    const A = g.arena, out = { name: A.T.name, obstacles: A.obstacles.length, runs: 0, stuck: [], slow: 0, ms: 0, n: 0, max: 0 }, dir = new V(0, 0, 1);
    const kinds = [['axe'], ['brute'], ['axe', 'legL'], ['brute', 'legR'], ['axe', 'legL', 'legR'], ['toilet'], ['healer'], ['king']];
    for (const [k, ...cut] of kinds) A.obstacles.forEach((o, oi) => { for (let s = 0; s < 4; s++) {
      const a = (s / 4) * Math.PI * 2 + oi, at = (d, t) => { const v = new V(o.x + Math.sin(t) * d, 0, o.z + Math.cos(t) * d); return v; };
      const P = at(o.r + 0.32, a); A.collide(P, 0.28, false); if (Math.hypot(P.x, P.z) > A.R - 0.8) continue; g.player.place(P.x, P.z, a); g.input.bot = () => {}; g.player.head.set(P.x, 1.5, P.z); g.frontYaw = a;
      for (const e of g.enemies) e.remove?.(); g.enemies.length = 0; const e = g.spawn(k); e.entering = false; e.hp = e.maxHp = 1e6; const S = at(o.r + e.radius + 0.7, a + Math.PI); A.collide(S, e.radius); if (Math.hypot(S.x, S.z) > A.R - e.radius - 0.4) { continue; } e.place(S, 0); e.set('go'); for (const c of cut) e.sever(c, dir); if (k === 'healer') { e.zapIn = 1e9; e.tired = 1e9; }
      // toilets and healers are given a spot behind the obstacle to go to; fighters look for the player
      const goal = P.clone(); A.collide(goal, e.radius + 0.1); const walker = !['toilet', 'king', 'healer'].includes(k); let ok = false, t = 0; const lim = cut.length === 2 ? 40 : cut.length ? 22 : 14;
      const think = e.think; if (!walker) e.think = function (dt) { this.steer(goal, 1.3, dt); };
      for (; t < lim && !ok; t += 1 / 60) { A.time += 1 / 60; const t0 = performance.now(); e.update(1 / 60); const m = performance.now() - t0; out.ms += m; out.n++; out.max = Math.max(out.max, m); ok = walker ? e.state === 'windup' : Math.hypot(e.pos.x - goal.x, e.pos.z - goal.z) < 0.4; }
      out.runs++; g.release(e); e.think = think; if (!ok) out.stuck.push(k + cut.length + '@' + oi);
    } });
    return out;
  }, [lv, look]);
  bad += r.stuck.length; const c = {}; for (const s of r.stuck) { const k = s.split('@')[0]; c[k] = (c[k] ?? 0) + 1; }
  console.log(r.stuck.length ? 'FAIL' : 'PASS', `arena ${lv + 1} ${r.name}: ${r.obstacles} obstacles, ${r.runs - r.stuck.length} of ${r.runs} walks arrive`, JSON.stringify(c), `${(r.ms / r.n).toFixed(4)} ms a step, worst ${r.max.toFixed(1)}`);
}
// Whole waves at once: the player stands beside one obstacle after another, and nobody may stay in one place while still far from its goal.
for (const lv of only) for (const look of [0, 1, 2]) {
  const r = await p.evaluate(([lv, look]) => {
    const g = game; g.save.visits = [0, 0, 0, 0, 0].map((_, i) => (i === lv ? look : 0)); g.level = -1; g.loadArena(lv); g.fade = g.fadeTo = 0; g.input.bot = () => {}; g.update(1 / 60); const A = g.arena, out = { name: A.T.name, watched: 0, stuck: {}, ms: 0, n: 0, max: 0 }, W = new Map();
    for (let w = 0; w < 3; w++) { for (const e of g.enemies) e.remove?.(); g.enemies.length = 0; g.wave = w; g.startWave(); g.phase = 'fight'; const wave = g.queue.slice();
      for (let i = 0; i < 40 * 60; i++) {
        if (i % 480 === 0) { const o = A.obstacles[(w * 5 + i / 480) % A.obstacles.length], a = Math.atan2(-o.x, -o.z) + (i / 480) * 2.1, P = g.player.head.clone(); P.set(o.x + Math.sin(a) * (o.r + 0.5), 0, o.z + Math.cos(a) * (o.r + 0.5)); A.collide(P, 0.3, false); g.player.place(P.x, P.z, a); W.clear(); }
        const t0 = performance.now(); g.update(1 / 60); const m = performance.now() - t0; out.ms += m; out.n++; if (i > 120) out.max = Math.max(out.max, m); g.player.hp = 100;
        for (const e of g.enemies) { if (!e.alive || e.flying || e.entering) continue; if (!e.w8) { e.w8 = e.steer; e.steer = function (to, s, dt) { const d = this.w8(to, s, dt); this.far = d > 0.6 && s > 0.2 && this.stagger <= 0; this.at8 = A.time; return d; }; }
          let q = W.get(e); if (!q || !e.far || e.at8 < A.time - 0.05) { W.set(e, { x: e.pos.x, z: e.pos.z, t: 0 }); continue; } if (Math.hypot(e.pos.x - q.x, e.pos.z - q.z) > 0.3) { q.x = e.pos.x; q.z = e.pos.z; q.t = 0; } else if ((q.t += 1 / 60) > 2.5 && !q.done) { q.done = 1; const k = e.kind + ':' + e.state; out.stuck[k] = (out.stuck[k] ?? 0) + 1; (out.where ??= []).push([k, e.pos.x.toFixed(1), e.pos.z.toFixed(1), 'player', g.player.head.x.toFixed(1), g.player.head.z.toFixed(1)].join(' ')); } out.watched += 1 / 60; }
      } }
    return out;
  }, [lv, look]);
  const n = Object.values(r.stuck).reduce((a, b) => a + b, 0); bad += n; console.log(n ? 'FAIL' : 'PASS', `arena ${lv + 1} ${r.name}: three waves, ${r.watched.toFixed(0)} s of walking, ${n} stuck`, n ? JSON.stringify(r.where.slice(0, 6)) : '', `${(r.ms / r.n).toFixed(3)} ms a frame, worst ${r.max.toFixed(1)}`);
}
await T.close(); bad += T.errors.length; console.log(bad ? `${bad} problem(s)` : 'Nobody gets stuck'); process.exit(bad ? 1 : 0);
