// A robot player, run inside the page. It sees what the game sees and only acts by moving its head and hands,
// pushing sticks and pressing buttons, exactly like a person in a headset would.
window.makeBot = (g, skill = {}) => {
  const V = g.player.head.constructor, Q = g.player.headQuat.constructor, S = { react: 0.25, ...skill }; let t = 0, swing = 0, dir = 1, draw = 0, wait = 0, bow = 0, shieldUp = 0, sinceA = 9, gap = 0, seen = 0;
  const look = (d, up = new V(0, 1, 0)) => { const z = d.clone().normalize().negate(), x = new V().crossVectors(up, z).normalize(), y = new V().crossVectors(z, x); const m = g.cam.matrix.clone().makeBasis(x, y, z); return new Q().setFromRotationMatrix(m); };
  window.botInfo = () => ({ draw, wait, swing });
  return (I, dt) => {
    t += dt; sinceA += dt; const p = g.player, rig = p.rig, inv = rig.quaternion.clone().invert(), toL = (v) => v.clone().sub(rig.position).applyQuaternion(inv), dirL = (v) => v.clone().applyQuaternion(inv);
    I.left.clear(); I.right.clear(); I.left.tracked = I.right.tracked = true; I.headPos.set(0, S.height ?? 1.5, 0); const head = I.headPos.clone().applyQuaternion(rig.quaternion).add(rig.position);
    const main = p.hands.main, off = p.hands.off; let goal = null, face = null, stop = 0; const alive = g.enemies.filter((e) => e.alive && !e.entering && e.counts), pos = (e) => e.kind === 'toilet' || e.kind === 'king' ? e.headPos(new V()) : e.flying ? e.pos.clone() : e.pos.clone().setY(1.25);
    const flat = (v) => Math.hypot(v.x - head.x, v.z - head.z); let foe = null, best = 1e9;
    for (const e of alive) { let s = flat(e.pos); if (e.kind === 'healer') s -= 2; if (e.flying) s += p.mode === 'bow' ? 0 : 4; if (e.kind === 'toilet' || e.kind === 'king') s += e.exposed ? -3 : 2; if (e.state === 'windup' || e.state === 'strike') s -= 6; if (s < best) { best = s; foe = e; } }
    const wantBow = foe && g.hasBow && (foe.flying || (foe.kind === 'king') || (foe.kind === 'toilet' && flat(foe.pos) > 2.5)) && !alive.some((e) => !e.flying && !['toilet', 'king', 'healer'].includes(e.kind) && flat(e.pos) < 3);
    if (!S.passive && foe && wantBow !== (p.mode === 'bow') && g.hasBow && sinceA > 0.6) { main.a = true; sinceA = 0; }
    if (g.phase === 'hub') { const d = g.arena.doors[S.pick ?? 0]; goal = d.pos.clone().addScaledVector(d.dir, 1); face = goal; }
    else if (g.phase === 'cleared') { const d = g.arena.exit(); goal = d.open > 0.8 ? d.pos.clone().addScaledVector(d.dir, 1.4) : d.pos.clone().multiplyScalar(0.7); face = d.pos.clone(); }
    else if (g.phase === 'reward' && g.prize) { goal = g.prize.root.position.clone(); face = goal; }
    else if (foe) { face = pos(foe); const heart = g.hearts.drops.find((d) => d.on); if (!S.passive && heart && p.hp < 75) S.heart = heart; else S.heart = null; goal = S.passive ? null : foe.pos.clone(); stop = p.mode === 'bow' ? (foe.flying ? 99 : 4) : 1.25; if (foe.kind === 'toilet' && p.mode !== 'bow') stop = 1.2; } else face = new V(0, 1.4, 0);
    const f = face.clone().sub(head); if (Math.abs(f.y) > 3) f.y = Math.sign(f.y) * 3; if (f.length() < 0.2) f.set(0, 0, -1); const yaw = Math.atan2(-f.x, -f.z), hl = dirL(new V(-Math.sin(yaw), Math.max(-0.4, Math.min(0.9, f.y / Math.max(1, Math.hypot(f.x, f.z)))), -Math.cos(yaw)).normalize()); I.headQuat.copy(look(hl));
    if (goal) { const d = goal.clone().sub(head); d.y = 0; const l = d.length(); if (l > stop) { for (const o of g.arena.obstacles) { const ox = o.x - head.x, oz = o.z - head.z, q = Math.hypot(ox, oz); if (q < o.r + 1 && ox * d.x + oz * d.z > 0) { const s = Math.sign(ox * d.z - oz * d.x) || 1; d.x += (oz / q) * s * l * -1.3; d.z += (-ox / q) * s * l * -1.3; } } d.normalize(); const c = Math.cos(yaw), s = Math.sin(yaw); I.left.x = d.x * c - d.z * s; I.left.y = d.x * s + d.z * c; } else if (l < stop * 0.6 && stop > 1 && stop < 50) I.left.y = 0.6; }
    if (S.heart?.on && !S.passive && g.phase === 'fight') { const d = S.heart.m.position.clone().sub(head); d.y = 0; d.normalize(); const c = Math.cos(yaw), s = Math.sin(yaw); I.left.x = d.x * c - d.z * s; I.left.y = d.x * s + d.z * c; }
    const bull = alive.find((e) => e.state === 'charge' && flat(e.pos) < 7); if (bull && !S.passive && !S.brave) { I.left.x = 1; I.left.y = 0; }
    // hands, in body space: x right, y up, z back
    const bq = look(dirL(new V(-Math.sin(yaw), 0, -Math.cos(yaw)))), body = (x, y, z) => new V(x, y, z).applyQuaternion(bq).add(new V(0, I.headPos.y, 0)), bd = (x, y, z) => new V(x, y, z).applyQuaternion(bq); const m = g.save.settings.left ? -1 : 1;
    const put = (h, ps, along, up) => { h.pos.copy(ps); h.quat.copy(look(along, up)); h.aimPos.copy(I.headPos); h.aimQuat.copy(I.headQuat); };
    if (p.mode === 'bow') {
      let can = !!foe; if (foe && (foe.kind === 'toilet' || foe.kind === 'king')) can = foe.exposed || draw < 0.95; const B = body(-0.05 * m, -0.12, -0.55), wb = B.clone().applyQuaternion(rig.quaternion).add(rig.position); let a = dirL(new V(-Math.sin(yaw), 0, -Math.cos(yaw)));
      if (foe) { const T = pos(foe), d = T.distanceTo(wb); T.addScaledVector(foe.vel, d / 32); T.y += 0.5 * 4.5 * (d / 32) ** 2; T.x += Math.sin(t * 7) * (S.wobble ?? 0.05) * d * 0.3; T.y += Math.cos(t * 5) * (S.wobble ?? 0.05) * d * 0.3; a = dirL(T.sub(wb).normalize()); }
      wait -= dt; if (can && wait < 0 && foe) { draw = Math.min(1, draw + dt * 2.2); main.trigger = 1; const ready = draw >= 1 && (foe.exposed !== false); if (ready) { main.trigger = 0; draw = 0; wait = 0.3 + (S.gap ?? 0) * Math.random(); } } else if (!can) { draw = 0; } else main.trigger = 0;
      const pull = 0.17 + (main.trigger ? draw : p.drawing ? 1 : 0) * 0.45; put(off, B, new V(0, 1, 0).addScaledVector(a, -a.y).normalize(), a.clone().negate()); put(main, B.clone().addScaledVector(a, -pull), new V(0, 0.7, 0).add(a).normalize());
    } else {
      const near = foe && flat(foe.pos) < 1.75, attack = alive.some((e) => (e.state === 'windup' || e.state === 'strike') && flat(e.pos) < 2.6), aim = near && (foe.exposed !== false); swing = Math.max(0, swing - dt);
      gap -= dt; if (S.passive) {} else if (aim && swing <= 0 && gap <= 0 && !(attack && g.save.shield === false && Math.random() < 0.5)) { swing = 0.5; dir = -dir; gap = 0.5 + (S.gap ?? 0) * (0.5 + Math.random()); }
      const k = swing > 0 ? 1 - swing / 0.5 : 1, a = k < 0.4 ? -0.9 * (k / 0.4) : k < 0.8 ? -0.9 + 1.9 * ((k - 0.4) / 0.4) : 1 - (k - 0.8) / 0.2, y = foe && near ? pos(foe).y - head.y : -0.3; const guard = !S.noGuard && attack && swing <= 0 && (seen += dt) > S.react; if (!attack) seen = 0;
      if (swing > 0) put(main, body(a * 0.35 * dir, Math.max(-0.35, Math.min(0, y)) - 0.02, -0.42), bd(Math.sin(a * 1.1) * dir, Math.max(-0.3, Math.min(0.35, y * 0.4)), -Math.cos(a * 1.1)).normalize()); else if (guard && !S.passive) put(main, body(0.35 * m, -0.4, -0.45), bd(-0.85 * m, 0.45, -0.15).normalize()); else put(main, body(0.3 * m, -0.35, -0.4), bd(0, 0.7, -0.7));
      shieldUp += ((S.noGuard ? 0 : (attack && seen > S.react) || alive.some((e) => e.flying || e.exposed || e.state === 'zap' || e.state === 'bolt' || e.state === 'charge') ? 1 : 0) - shieldUp) * Math.min(1, dt * 8); put(off, body((-0.35 + 0.28 * shieldUp) * m, -0.45 + 0.2 * shieldUp, -0.3 - 0.15 * shieldUp), bd(0.1, 1, -0.2).normalize(), bd(0, 0.2, 1).normalize());
    }
  };
};
