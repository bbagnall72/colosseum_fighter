// Checks the design rules one by one, inside the running game.
import { open } from './lib.mjs'; import fs from 'fs';
const T = await open(5221), p = await T.page('test'); await p.addScriptTag({ content: fs.readFileSync('tests/bot.js', 'utf8') });
const res = await p.evaluate(() => {
  const g = game, V = g.player.head.constructor, out = [], ok = (n, c, x = '') => out.push([!!c, n, x]), run = (s, f) => { for (let i = 0; i < s * 60; i++) { g.update(1 / 60); if (f?.()) return true; } return false; };
  const clean = (lv, bot = { passive: true }) => { g.save.shield = g.save.bow = lv > 0; g.loadArena(lv); g.fade = g.fadeTo = 0; g.input.bot = makeBot(g, bot); g.update(1 / 60); g.phase = 'fight'; g.queue = []; }, add = (t, x = 0, z = 0) => { const e = g.spawn(t); e.entering = false; e.place(new V(x, e.flying ? 3.6 : 0, z), 0); e.set('go'); return e; };
  const hit = (e, v, kind) => e.hit({ dmg: 40, dir: new V(0, 0, -1), point: e.pos.clone(), kind, vol: v });
  // weapons
  clean(0); ok('starts with only the sword', !g.save.shield && !g.save.bow && g.player.mode === 'melee' && !g.player.shieldUp);
  g.player.toggle(); ok('cannot switch to a bow you do not have', g.player.mode === 'melee');
  // toilet armour, with real arrows and a real blade
  clean(3); let t = add('toilet', 0, 5); t.think = () => {}; t.yaw = Math.PI; const from = () => new V(0, 0.75, 9), aim = (to) => to.clone().sub(from()).normalize(); g.audio.log.length = 0;
  t.up = 0; t.lid = 0; g.shots.arrow(from(), aim(new V(0, 0.6, 5)), 1); run(0.5); ok('arrow on closed toilet clangs and does no harm', t.hp === 3 && g.audio.log.includes('clang'));
  g.audio.log.length = 0; const armor = t.vols.find((v) => v.armor), soft = t.vols.find((v) => !v.armor); ok('sword on porcelain deflects', hit(t, armor, 'blade') === 'clang' && t.hp === 3);
  t.state = 'charge'; t.animate = function () { this.up = 1; this.rig.b.neck.position.y = 0.62; this.rig.b.head.scale.setScalar(1); }; run(0.05); g.shots.arrow(from(), aim(t.headPos(new V())), 1); run(0.4); ok('arrow in the head hurts', t.hp === 2, t.hp);
  t.state = 'charge'; hit(t, soft, 'blade'); t.state = 'charge'; hit(t, soft, 'blade'); ok('three head hits break it', !t.alive);
  // every style of toilet follows the same armour rule, and the plain one comes first
  for (const st of ['gentleman', 'swamp', 'gladiator', 'king']) { clean(3); const u = add(st, 0, 5); u.think = () => {}; u.yaw = Math.PI; u.up = 0; g.audio.log.length = 0; const h0 = u.hp; g.shots.arrow(from(), aim(new V(0, 0.6, 5)), 1); run(0.5); const closed = u.hp === h0 && g.audio.log.includes('clang'); u.state = 'charge'; u.animate = function () { this.up = 1; this.rig.b.neck.position.y = 0.62; this.rig.b.head.scale.setScalar(1); }; run(0.05); g.shots.arrow(from(), aim(u.headPos(new V())), 1); run(0.4); ok(st + ' toilet: shell deflects, head is hurt', closed && u.hp === h0 - 1, closed + ' ' + u.hp); }
  const seenT = []; for (let lv = 0; lv < 5; lv++) for (let w = 0; w < 3; w++) { clean(lv); g.wave = w; g.startWave(); for (const f of g.queue) if (['toilet', 'gentleman', 'swamp', 'gladiator'].includes(f) && !seenT.includes(f)) seenT.push(f); } ok('the white toilet is met first', seenT[0] === 'toilet' && seenT.length === 4, seenT.join(','));
  // toilet behaviour: squeaks, pops out, shoots, ducks
  clean(3); t = add('toilet', 0, 4); g.audio.log.length = 0; const seen = new Set(); let outT = 0; run(25, () => { seen.add(t.state); if (t.exposed) outT += 1 / 60; g.player.hp = 100; }); ok('toilet rolls, pops open, charges, fires and ducks', ['go', 'stop', 'peek', 'charge', 'fire', 'shut'].every((s) => seen.has(s)), [...seen].join(',')); ok('head stays out about 2 seconds per peek', outT / t.opens > 1 && outT / t.opens < 3, (outT / t.opens).toFixed(2) + 's, ' + t.opens + ' peeks in 25s');
  const lasers = (sk) => { clean(3, sk); add('toilet', 0, 4); g.stats.hurt = g.stats.blocks = 0; run(40, () => { g.player.hp = 100; }); return { hurt: g.stats.hurt, blocks: g.stats.blocks }; }; const L0 = lasers({ passive: true, noGuard: true }), L1 = lasers({ passive: true }); ok('lasers hurt without a shield raised, and the shield stops them', L0.hurt > 20 && L1.blocks > 0 && L1.hurt < L0.hurt * 0.5, JSON.stringify([L0, L1]));
  // healer
  clean(2); const h = add('healer', 2, 0), r = add('club', -2, 0); r.think = () => {}; r.vel.set(0, 0, 0); r.hp = 20; const n0 = g.enemies.length; let maxN = 0; run(8, () => { maxN = Math.max(maxN, g.enemies.length); }); ok('healer mends a hurt fighter', r.hp > 50, r.hp.toFixed(0)); ok('healer never summons', maxN === n0); 
  // the family's choices: which one comes first
  const first = (names) => { const o = []; for (let lv = 0; lv < 5; lv++) for (let w = 0; w < 3; w++) { clean(lv); g.wave = w; g.startWave(); for (const f of g.queue) if (names.includes(f) && !o.includes(f)) o.push(f); } return o; };
  const f1 = first(['sky', 'wasp', 'puffer', 'pilot']), f2 = first(['healer', 'hermit', 'toadstool', 'stump']); ok('the barrel flier is met first, the others later', f1[0] === 'sky' && f1.length === 4, f1.join(',')); ok('the bird doctor is met first, the others later', f2[0] === 'healer' && f2.length === 4, f2.join(','));
  for (const k of ['wasp', 'puffer', 'pilot']) { clean(1); const e = add(k, 0, 3); e.think = () => {}; const n = e.hp; g.shots.arrow(new V(0, 1.6, 9), e.pos.clone().sub(new V(0, 1.6, 9)).normalize(), 1); run(0.6); ok(k + ' can be shot', e.hp < n, e.hp.toFixed(0)); }
  for (const k of ['hermit', 'toadstool', 'stump']) { clean(2); add(k, 2, 0); const r2 = add('club', -2, 0); r2.think = () => {}; r2.vel.set(0, 0, 0); r2.hp = 20; run(8); ok(k + ' heals', r2.hp > 50, r2.hp.toFixed(0)); }
  // sky beasts
  const sky = (sk) => { clean(1, sk); for (let i = 0; i < 4; i++) add('sky', i * 2 - 3, 0); g.stats.hurt = g.stats.blocks = 0; let max = 0; run(30, () => { max = Math.max(max, 100 - g.player.hp); g.player.hp = 100; }); return { hurt: g.stats.hurt, blocks: g.stats.blocks, max }; }; const S0 = sky({ passive: true, noGuard: true }), S1 = { hurt: 0, blocks: 0 }; for (let i = 0; i < 4; i++) { const f = sky({ passive: true }); S1.hurt += f.hurt; S1.blocks += f.blocks; } // one fight varies too much to judge
  ok('darts are weak but keep coming from several beasts', S0.max <= 9 && S0.hurt > 20, JSON.stringify(S0)); ok('shield stops most darts', S1.blocks > S1.hurt / 4, JSON.stringify(S1));
  // melee
  const mel = (sk) => { clean(1, sk); add('club', 0, 5); add('sword', 2, 5); g.stats.hurt = g.stats.blocks = 0; run(30, () => { g.player.hp = 100; }); return { hurt: g.stats.hurt, blocks: g.stats.blocks }; }; const M0 = mel({ passive: true, noGuard: true }), M1 = mel({ passive: true }); ok('ground fighters hurt an idle player', M0.hurt > 60, JSON.stringify(M0)); ok('raising the shield blocks them', M1.blocks > 2 && M1.hurt < M0.hurt * 0.4, JSON.stringify(M1));
  // losing
  g.save.settings.difficulty = 2; g.loadArena(4, 1); g.fade = g.fadeTo = 0; g.input.bot = makeBot(g, { passive: true, noGuard: true }); const d0 = g.stats.deaths, died = run(120, () => g.stats.deaths > d0); run(6); ok('losing restarts the same wave with full health', died && g.level === 4 && g.wave === 1 && g.player.hp === 100 && g.phase !== 'dead', g.phase); g.save.settings.difficulty = 1;
  // doors
  clean(0); g.wave = 2; g.save.shield = g.save.bow = true; run(4); ok('after wave 3 the doors open', g.phase === 'cleared' && g.arena.exit().open > 0.9, g.phase); g.input.bot = makeBot(g); run(12, () => g.level === 1); ok('walking through leads to the next arena', g.level === 1);
  // pause
  g.pause(true); const t1 = g.pt, e1 = g.enemies.length; run(3); ok('pause freezes the fight', g.pt === t1 && g.enemies.length === e1); g.pause(false);
  return out;
});
for (const [c, n, x] of res) console.log(c ? 'PASS' : 'FAIL', n, x === '' ? '' : `(${x})`); await T.close(); const bad = res.filter((r) => !r[0]).length + T.errors.length; console.log(bad ? `${bad} problem(s)` : 'All rules hold'); process.exit(bad ? 1 : 0);
