/* The walking-around engine. It knows nothing about K2: an episode object supplies maps, people, goals and scenes. */
'use strict';
const T = 16, $ = id => document.getElementById(id);
const subtitle = id => { const s = $('sub'); if (!id || !G.set.subs) { s.classList.remove('on'); return; } const L = LINES[id]; s.textContent = L[G.set.lang === 'hu' ? 1 : 2]; s.classList.add('on'); };
/* decoration letters usable on every map; [sprite, options] */
const DECO = { t: ['pine', { solid: 1 }], T: ['pineSnow', { solid: 1 }], b: ['bush', { solid: 1 }], r: ['rock', { solid: 1 }], R: ['rockSnow', { solid: 1 }], f: ['flower:pink', { flat: 1 }], F: ['flower:blue', { flat: 1 }], y: ['flower:yellow', { flat: 1 }], c: ['crate', { solid: 1 }], '1': ['crysPink', { solid: 1, fun: 'f_crys', fx: 'bell', glow: '#ec6aa0' }], '2': ['crysBlue', { solid: 1, fun: 'f_crys', fx: 'bell', glow: '#4f8fe8' }], '3': ['crysGreen', { solid: 1, fun: 'f_crys', fx: 'bell', glow: '#55b066' }] };
const MATS = { '#': 'rock', ',': 'path', '~': 'water', '_': 'void', o: 'ice', v: 'gap', X: 'path', E: 'path', '=': 'path' };

const G = {
  ep: null, st: null, set: { lang: 'hu', voice: true, music: true, subs: true }, map: null, ents: [], hero: { x: 0, y: 0, dir: 'd', step: 0 }, cam: { x: 0, y: 0 }, busy: 0, parts: [], t: 0, path: null, joy: null, near: null,
  has: f => !!G.st.flags[f], flag(f, v = true) { G.st.flags[f] = v; G.refresh(); G.save(); },
  save() { try { G.st.x = G.hero.x; G.st.y = G.hero.y; localStorage.setItem('pihe.' + G.ep.id, JSON.stringify(G.st)); } catch (e) { } },
  saved() { try { return JSON.parse(localStorage.getItem('pihe.' + G.ep.id)); } catch (e) { return null; } },
  saveSet() { try { localStorage.setItem('pihe.set', JSON.stringify(G.set)); } catch (e) { } },
  fresh() { return { flags: {}, stars: [], map: G.ep.start, form: 'pup', coat: '', flagArt: null, owned: [], worn: [], eaten: 0, x: null, y: null }; },
  heroOpt(extra = '') { const o = ['form=' + G.st.form]; if (G.st.coat) o.push('coat=' + G.st.coat); if (G.has('tank')) o.push('tank'); if (G.st.worn.length) o.push('wear=' + G.st.worn.join('+')); if (extra) o.push(extra); return ':' + o.join(','); },

  /* ---- maps ---- */
  enter(name, from) {
    const m = G.ep.maps[name], w = Math.max(...m.rows.map(r => r.length)), rows = m.rows.map(r => r.padEnd(w, '#')); G.map = { ...m, name, rows, w, h: rows.length }; G.st.map = name; G.ents = []; G.parts = []; G.path = null; const mats = [];
    const own = ch => m.ents && m.ents[ch];
    rows.forEach((r, y) => mats.push([...r].map((ch, x) => { const e = own(ch); if (e && e.on) return e.on; if (MATS[ch] && !e) return MATS[ch]; if (ch === '+') return m.plus || 'path'; if (e || DECO[ch] || ch === '*') { const L = r[x - 1], U = rows[y - 1] && rows[y - 1][x]; if ((L === ',' && r[x + 1] === ',') || (U === ',' && rows[y + 1] && rows[y + 1][x] === ',')) return 'path'; } return m.base; })));
    G.map.mats = mats; const key = name; G.grounds ??= {}; G.map.pic = G.grounds[key] ??= Art.ground(rows, (x, y) => { const k = mats[y][x]; return k === 'path' ? (m.pathMat || 'path') : k; }, m.rock);
    let sn = 0; rows.forEach((r, y) => [...r].forEach((ch, x) => { const d = own(ch); if (d) G.ents.push({ id: d.id || ch, w: 1, h: 1, ...d, x, y, ch }); else if (ch === '*') { const id = name + sn++; G.ents.push({ id, star: true, spr: 'star', x, y, w: 1, h: 1 }); } else if (DECO[ch]) G.ents.push({ id: ch + x + '_' + y, spr: DECO[ch][0], x, y, w: 1, h: 1, ...DECO[ch][1] }); }));
    for (const f of m.fixed || []) G.ents.push({ ...f });
    const find = ch => { for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf(ch); if (x >= 0) return [x, y]; } return null; }; G.map.exitUp = find('X'); G.map.exitDown = find('E'); G.refresh();
    const H = G.hero; if (from === 'up' && G.map.exitUp) { H.x = (G.map.exitUp[0] + 1) * T; H.y = (G.map.exitUp[1] + 2) * T; H.dir = 'd'; } else if (from === 'load' && G.st.x != null && !G.hit(G.st.x, G.st.y)) { H.x = G.st.x; H.y = G.st.y; } else { const p = m.spawn || [G.map.exitDown[0] + 1, G.map.exitDown[1] - 1]; H.x = p[0] * T; H.y = p[1] * T; H.dir = 'u'; }
    G.bug = { x: H.x - 14, y: H.y - 24 }; Sound.music(m.music); UI.hud(); G.save(); G.center(true);
  },
  refresh() { if (!G.map) return; for (const e of G.ents) { e.gone = e.star ? G.st.stars.includes(e.id) : !!(e.hide && e.hide(G)); const p = e.pos && e.pos(G); e.dx = p ? p[0] : 0; e.dy = p ? p[1] : 0; } UI.hud(); },
  spr: e => typeof e.spr === 'function' ? e.spr(G) : e.spr,
  solidEnt(tx, ty) { let walk = false; for (const e of G.ents) { if (e.gone || e.flat || e.star || e.zone) continue; const x = e.x + (e.dx || 0), y = e.y + (e.dy || 0); if (tx >= x && tx < x + e.w && ty >= y && ty < y + e.h) { const s = typeof e.solid === 'function' ? e.solid(G) : e.solid ?? true; if (s) return true; walk = true; } } return walk ? false : null; },
  solid(tx, ty) { const M = G.map; if (tx < 0 || ty < 0 || tx >= M.w || ty >= M.h) return true; const s = G.solidEnt(tx, ty); if (s !== null) return s; const k = M.mats[ty][tx]; return k === 'rock' || k === 'water' || k === 'void' || k === 'gap'; },
  hit(x, y) { for (const [a, b] of [[-5, -7], [5, -7], [-5, 0], [5, 0]]) if (G.solid(Math.floor((x + a) / T), Math.floor((y + b) / T))) return true; return false; },
  tile: () => [Math.floor(G.hero.x / T), Math.floor((G.hero.y - 3) / T)],
  /* breadth-first path to a tile test */
  route(goal, near) {
    const [sx, sy] = G.tile(), W = G.map.w, prev = new Map([[sy * W + sx, -1]]), q = [[sx, sy]]; let best = [sx, sy], bd = 1e9;
    while (q.length) { const [x, y] = q.shift(), d = near ? Math.hypot(x - near[0], y - near[1]) : 0; if (goal(x, y)) { best = [x, y]; bd = -1; break; } if (d < bd) { bd = d; best = [x, y]; } for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const k = (y + b) * W + x + a; if (!prev.has(k) && !G.solid(x + a, y + b)) { prev.set(k, y * W + x); q.push([x + a, y + b]); } } }
    const out = []; let k = best[1] * W + best[0]; while (k !== -1 && k !== undefined) { out.unshift([k % W, Math.floor(k / W)]); k = prev.get(k); } return { pts: out, found: bd === -1 };
  },
  mid: e => [(e.x + (e.dx || 0) + e.w / 2) * T, (e.y + (e.dy || 0) + e.h) * T],
  touching(e, x, y) { const ex = e.x + (e.dx || 0), ey = e.y + (e.dy || 0); return x >= ex - 1 && x <= ex + e.w && y >= ey - 1 && y <= ey + e.h && !(x < ex && y < ey) && !(x >= ex + e.w && y < ey) && !(x < ex && y >= ey + e.h) && !(x >= ex + e.w && y >= ey + e.h); },
  goEnt(e, then) { const c = [e.x + (e.dx || 0) + e.w / 2, e.y + (e.dy || 0) + e.h / 2], r = G.route((x, y) => G.touching(e, x, y), c); G.path = { pts: r.pts, i: 1, then: r.found ? then : null }; },
  goTile(x, y) { const r = G.route((a, b) => a === x && b === y, [x, y]); G.path = { pts: r.pts, i: 1 }; },

  /* ---- people talking and scenes ---- */
  async scene(fn) { if (G.busy) return; G.busy++; G.path = null; UI.mode(); try { await fn(G); } catch (e) { console.error(e); } finally { G.busy--; UI.talk(null); subtitle(null); UI.mode(); G.save(); } },
  async say(...ids) { for (const id of ids) await UI.talk(id); UI.talk(null); },
  async mini(name, opt) { UI.talk(null); return playMini(name, opt); },
  act(e) { if (e.gone || G.busy) return; const [mx] = G.mid(e); G.hero.dir = Math.abs(mx - G.hero.x) > 14 ? (mx > G.hero.x ? 'r' : 'l') : (G.mid(e)[1] < G.hero.y ? 'u' : 'd'); if (e.act) return G.scene(e.act); if (e.toy && G.toy(e) < e.toy) return G.play(e); if (e.fun) { e.hop = .5; Sound.fx(e.fx || 'boing'); if (e.time) e.tm = e.time; if (e.poke) e.poke(e, G); UI.bubble(e.fun); } },
  /* toys: poked 'toy' times they change for good (counter in flag x_<id>) and give one star */
  toy: e => G.st.flags['x_' + (e.id || e)] || 0,
  async play(e) {
    const k = G.toy(e) + 1, last = k === e.toy, id = 'x_' + e.id; e.hop = .5; Sound.fx(e.fx || 'boing'); G.flag(id, k); G.stepBack(e); G.playing = e; const said = UI.bubble(e.lines[k - 1]); if (!last || G.st.stars.includes(id)) return;
    G.st.stars.push(id); G.save(); e.prize = 1.6; G.burst(...G.mid(e), '#ffe169', 22); Sound.fx('star'); UI.hud(true); if (await said) UI.bubble(G.st.stars.length === G.ep.stars ? 'starall' : 'star1');
  },
  /* standing right below a toy she would hide the surprise, so she takes one step back */
  stepBack(e) { const [x, y] = G.mid(e), H = G.hero, [tx, ty] = G.tile(); if (H.y > y && H.y - y < 18 && Math.abs(H.x - x) < e.w * 8 + 6 && !G.solid(tx, ty + 1)) G.path = { pts: [[tx, ty], [tx, ty + 1]], i: 1, then: () => { H.dir = 'u'; } }; },
  star(e) { G.st.stars.push(e.id); e.gone = true; Sound.fx('star'); G.burst(...G.mid(e), '#ffe169', 14); UI.hud(true); G.save(); UI.bubble(G.st.stars.length === G.ep.stars ? 'starall' : G.st.stars.length === 1 ? 'star0' : 'star1'); },
  burst(x, y, c, n = 12) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 20 + Math.random() * 40; G.parts.push({ x, y: y - 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, g: 60, c, life: .8 }); } },
  /* stars still in her pocket: found minus spent */
  purse: () => G.st.stars.length - (G.st.eaten || 0) - G.st.owned.reduce((s, w) => s + (G.ep.clothes.find(c => c.id === w) || { cost: 0 }).cost, 0),
  goal() { return G.ep.goals.find(g => !g.done(G)); },
  target() { const g = G.goal(); if (!g) return null; const order = G.ep.order, a = order.indexOf(G.map.name), b = order.indexOf(g.map); if (b > a && G.map.exitUp) return { up: true, x: G.map.exitUp[0], y: G.map.exitUp[1], w: 2, h: 1, hint: 'h_up' }; if (b < a) return { x: G.map.exitDown[0], y: G.map.exitDown[1], w: 2, h: 1, hint: g.hint }; const e = G.ents.find(e => e.id === g.to); return e && { ...e, x: e.x + (e.dx || 0), y: e.y + (e.dy || 0), dx: 0, dy: 0, hint: g.hint }; },
  hint() { const t = G.target(); if (!t || G.busy) return; UI.bubble(t.hint); const r = G.route((x, y) => x >= t.x - 1 && x <= t.x + t.w && y >= t.y - 1 && y <= t.y + t.h, [t.x, t.y]); G.trail = { pts: r.pts, t: 0 }; },
  async travel(name, from) { G.busy++; UI.mode(); await UI.fade(true); G.enter(name, from); await UI.fade(false); G.busy--; UI.mode(); const m = G.map; if (m.intro && !G.has('seen_' + name)) { G.st.flags['seen_' + name] = true; G.scene(g => m.intro(g)); } },
  async walk(dx, dy, n) { for (let i = 0; i < n; i++) { const t0 = performance.now(); G.auto = [dx, dy]; await sleep(T / 60 * 1000); if (performance.now() - t0 > 2000) break; } G.auto = null; },

  /* ---- each frame ---- */
  update(dt) {
    G.t += dt; const H = G.hero; let vx = 0, vy = 0, sp = 74;
    if (G.auto) { [vx, vy] = G.auto; sp = 60; }
    else if (!G.busy) {
      const k = G.keys; if (k.size) { vx = (k.has('ArrowRight') || k.has('d') ? 1 : 0) - (k.has('ArrowLeft') || k.has('a') ? 1 : 0); vy = (k.has('ArrowDown') || k.has('s') ? 1 : 0) - (k.has('ArrowUp') || k.has('w') ? 1 : 0); if (vx || vy) G.path = null; }
      if (G.joy) { [vx, vy] = G.joy; if (vx || vy) G.path = null; }
      if (G.path) { const p = G.path, q = p.pts[p.i]; if (!q) { G.path = null; if (p.then) p.then(); } else { const tx = q[0] * T + 8, ty = q[1] * T + 12, dx = tx - H.x, dy = ty - H.y, d = Math.hypot(dx, dy); if (d < 2) p.i++; else { vx = dx / d; vy = dy / d; sp = Math.min(sp, d / dt); } p.stuck = (p.stuck || 0) + dt; if (p.i !== p.last) { p.last = p.i; p.stuck = 0; } if (p.stuck > 1) G.path = null; } }
    }
    const L = Math.hypot(vx, vy); H.moving = L > .1;
    if (H.moving) {
      if (L > 1) { vx /= L; vy /= L; } const nx = H.x + vx * sp * dt, ny = H.y + vy * sp * dt; let mv = false; if (!G.hit(nx, H.y)) { H.x = nx; mv = mv || Math.abs(vx) > .1; } else if (Math.abs(vx) > .6 && Math.abs(vy) < .4) for (const s of [-1, 1]) if (!G.hit(nx, H.y + s * 6)) { H.y += s * 40 * dt; break; }
      if (!G.hit(H.x, ny)) { H.y = ny; mv = mv || Math.abs(vy) > .1; } else if (Math.abs(vy) > .6 && Math.abs(vx) < .4) for (const s of [-1, 1]) if (!G.hit(H.x + s * 6, ny)) { H.x += s * 40 * dt; break; }
      H.dir = Math.abs(vx) > Math.abs(vy) * 1.1 ? (vx > 0 ? 'r' : 'l') : (vy > 0 ? 'd' : 'u'); const o = Math.floor(H.step); H.step += dt * 8 * Math.min(1, L); if (Math.floor(H.step / 2) !== Math.floor(o / 2) && Math.floor(H.step) !== o) Sound.fx('step');
      const [tx, ty] = G.tile(); G.idle = 0;
      if (!G.busy) {
        for (const e of G.ents) { if (e.gone) continue; if (e.star && Math.hypot((e.x + .5) * T - H.x, (e.y + .6) * T - H.y) < 13) G.star(e); if (e.zone && e.when(G) && tx >= e.x && tx < e.x + e.w && ty >= e.y && ty < e.y + e.h) { G.scene(e.zone); return; } if (e.bump && !mv && e.bump.when(G) && G.touching(e, tx, ty) && G.t > (e.cool || 0)) { e.cool = G.t + 6; G.scene(e.bump.run); return; } }
        const ch = G.map.rows[ty] && G.map.rows[ty][tx], o = G.ep.order.indexOf(G.map.name); if (ch === 'X' && G.ep.order[o + 1]) return void G.travel(G.ep.order[o + 1], 'down'); if (ch === 'E' && G.ep.order[o - 1] && H.dir === 'd') return void G.travel(G.ep.order[o - 1], 'up');
      }
    } else { H.step = 0; G.idle = (G.idle || 0) + dt; if (G.idle > 25 && !G.busy) { G.idle = 0; G.hint(); } }
    // nearest thing to do
    let best = null, bd = 40; if (!G.busy) for (const e of G.ents) { if (e.gone || !(e.act || e.fun) || (e.act && e.can && !e.can(G))) continue; const [x, y] = G.mid(e), d = Math.hypot(Math.max(0, Math.abs(x - H.x) - e.w * 8), Math.max(0, Math.abs(y - 8 * e.h - (H.y - 4)) - e.h * 8)) + (e.act ? 0 : 6) - (e === G.playing && G.toy(e) < e.toy ? 16 : 0); if (d < bd && d < (e.toy ? 34 : 20)) { bd = d; best = e; } } if (best !== G.near) { G.near = best; UI.action(best); }
    for (const e of G.ents) { if (e.hop > 0) e.hop -= dt; if (e.tm > 0) e.tm -= dt; if (e.prize > 0) e.prize -= dt; } const b = G.bug, bx = H.x + (H.dir === 'l' ? 14 : -14), by = H.y - 30 + Math.sin(G.t * 3) * 3; b.x += (bx - b.x) * Math.min(1, dt * 4); b.y += (by - b.y) * Math.min(1, dt * 4);
    for (const p of G.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; } G.parts = G.parts.filter(p => p.life > 0); G.center(); if (G.trail && (G.trail.t += dt) > 5) G.trail = null;
    G.saveT = (G.saveT || 0) + dt; if (G.saveT > 5 && !G.busy) { G.saveT = 0; G.save(); }
  },
  center(snap) { const M = G.map, W = G.map.w * T, Hh = G.map.h * T, f = (p, v, s) => s <= v ? (s - v) / 2 : Math.max(0, Math.min(s - v, p - v / 2)), x = f(G.hero.x, G.vw, W), tb = UI.next ? $('talk').offsetHeight / G.zoom + 10 : 0, y = f(G.hero.y - 10, G.vh - tb, Hh); if (snap) { G.cam.x = x; G.cam.y = y; } else { G.cam.x += (x - G.cam.x) * .18; G.cam.y += (y - G.cam.y) * .18; } },

  draw() {
    const g = G.g, M = G.map, cx = Math.round(G.cam.x), cy = Math.round(G.cam.y), t = G.t; g.fillStyle = M.outside || '#4b3835'; g.fillRect(0, 0, G.vw, G.vh); if (M.back) M.back(g, G.vw, G.vh, t, cx, cy); g.drawImage(M.pic, -cx, -cy);
    if (M.water !== false) { g.fillStyle = '#d9f3ff'; for (let y = Math.max(0, cy >> 4); y <= Math.min(M.h - 1, (cy + G.vh) >> 4); y++) for (let x = Math.max(0, cx >> 4); x <= Math.min(M.w - 1, (cx + G.vw) >> 4); x++) if (M.mats[y][x] === 'water') { const p = (t * .7 + Art.hash(x, y) * 5) % 5; if (p < 1.4) g.fillRect(x * T - cx + (Art.hash(x, y, 2) * 8 | 0) + (p * 3 | 0), y * T - cy + 4 + (Art.hash(x, y, 3) * 9 | 0), p < .3 || p > 1.1 ? 2 : 5, 1); } }
    if (G.trail) G.trail.pts.forEach((p, i) => { const k = (G.trail.t * 9 - i); if (k > 0 && k < 26) { const r = 1 + (Math.sin(t * 8 + i) > 0 ? 1 : 0); g.fillStyle = i % 2 ? '#ffe169' : '#ffffff'; g.fillRect(p[0] * T + 8 - r - cx, p[1] * T + 9 - r - cy, r * 2, r * 2); } });
    const H = G.hero, list = [...G.ents.filter(e => !e.gone && e.spr), { hero: true, sy: H.y }]; for (const e of list) if (!e.hero) e.sy = e.flat || e.under ? -1 : (e.y + (e.dy || 0) + e.h) * T - (e.lift || 0); list.sort((a, b) => a.sy - b.sy);
    const sh = (x, y, w) => { g.fillStyle = 'rgba(30,25,60,.22)'; for (let j = -2; j <= 2; j++) { const k = Math.round(w * Math.sqrt(1 - j * j / 9)); g.fillRect(Math.round(x) - k, Math.round(y) + j, k * 2, 1); } };
    for (const e of list) {
      if (e.hero) { const n = `hero.${H.dir}${H.moving ? Math.floor(H.step) % 4 : 0}` + G.heroOpt(G.cheer ? 'happy' : ''), c = Art.spr(n), hop = G.cheer ? Math.abs(Math.sin(t * 9)) * 7 : H.moving && Math.floor(H.step) % 2 ? 1 : 0; sh(H.x - cx, H.y - cy, 8); g.drawImage(c, Math.round(H.x - 14 - cx), Math.round(H.y - 25 - cy - hop)); if (e.gone) continue; }
      else { let n = G.spr(e); if (e.fire) n = 'fire' + (Math.floor(t * 6) % 2); const c = Art.spr(n); let [mx, my] = G.mid(e); if (e.slide && e.tm > 0) mx += e.slide * Math.sin(Math.PI * e.tm / e.time); if (mx - cx < -60 || mx - cx > G.vw + 60 || my - cy < -20 || my - cy > G.vh + 60) continue; let oy = e.hop > 0 ? Math.sin((.5 - e.hop) / .5 * Math.PI) * 7 : 0; if (e.star) oy = 3 + Math.sin(t * 4 + e.x) * 2; if (e.npc) oy += M.dance && M.dance(G) ? Math.abs(Math.sin(t * 6 + e.x)) * 4 : Math.sin(t * 2.4 + e.x) > .6 ? 1 : 0; if (e.float && G.toy(e) === e.toy) oy += 5 + Math.sin(t * 1.6) * 3; if (!e.flat && !e.under && !e.noshadow) sh(mx - cx, my - cy - 2, Math.min(18, c.width * .38)); g.drawImage(c, Math.round(mx - c.width / 2 - cx), Math.round(my - c.height - cy - oy + (e.oy || 0))); if (e.star && Math.sin(t * 5 + e.y) > .8) { g.fillStyle = '#fff'; g.fillRect(Math.round(mx - cx + 5), Math.round(my - cy - 15), 1, 3); g.fillRect(Math.round(mx - cx + 4), Math.round(my - cy - 14), 3, 1); } if (e.extra) e.extra(g, mx - cx, my - cy, t, G); if (e.prize > 0) { g.globalAlpha = Math.min(1, e.prize * 2); g.drawImage(Art.spr('star'), Math.round(mx - 8 - cx), Math.round(my - c.height - 4 - (1.6 - e.prize) * 16 - cy)); g.globalAlpha = 1; } }
    }
    for (const p of G.parts) { g.fillStyle = p.c; const s = p.s || 2; g.fillRect(Math.round(p.x - cx), Math.round(p.y - cy), s, s); }
    if (M.dark) { const a = M.dark(G); if (a > 0) { const d = G.dk, k = d.getContext('2d'); k.globalCompositeOperation = 'source-over'; k.clearRect(0, 0, d.width, d.height); k.fillStyle = `rgba(20,16,62,${a})`; k.fillRect(0, 0, d.width, d.height); k.globalCompositeOperation = 'destination-out'; const lights = [[H.x, H.y - 12, 46 + Math.sin(t * 3) * 2], ...G.ents.filter(e => e.glow && !e.gone).map(e => { const [x, y] = G.mid(e); return [x, y - 12, e.glowr ? e.glowr(G) : 30]; })]; for (const [x, y, r] of lights) for (const [q, al] of [[1, .3], [.78, .45], [.55, .8]]) { k.globalAlpha = al; Art.disc(k, x - cx, y - cy, r * q, '#000'); } k.globalAlpha = 1; g.drawImage(d, 0, 0); } }
    if (M.over) M.over(g, G.vw, G.vh, t, cx, cy, G);
    if (M.snow) for (let i = 0; i < M.snow; i++) { const sp = 12 + i % 5 * 5, x = ((Art.hash(i, 1) * 400 + t * sp * .5 + Math.sin(t + i) * 5 - cx * .5) % G.vw + G.vw) % G.vw, y = ((Art.hash(i, 2) * 600 + t * sp - cy * .6) % G.vh + G.vh) % G.vh; g.fillStyle = i % 3 ? '#ffffff' : '#cfe4f7'; g.fillRect(x | 0, y | 0, i % 4 ? 1 : 2, i % 4 ? 1 : 2); }
    const b = G.bug, bx = Math.round(b.x - cx), by = Math.round(b.y - cy); g.globalAlpha = .3; Art.disc(g, bx, by, 6 + Math.sin(t * 5), '#fff3a0'); g.globalAlpha = 1; g.fillStyle = '#e8f7ff'; const wf = Math.floor(t * 14) % 2; g.fillRect(bx - 4, by - 4 + wf, 3, 2); g.fillRect(bx + 2, by - 4 + wf, 3, 2); Art.disc(g, bx, by, 2, '#ffd95a'); g.fillStyle = '#4a3a6e'; g.fillRect(bx - 1, by - 2, 3, 1);
    if (!G.busy) { const tg = G.target(); if (tg) { const tx = (tg.x + tg.w / 2) * T - cx, sp = tg.spr ? Art.spr(G.spr(tg)).height : 10, ty = (tg.y + tg.h) * T - cy - Math.min(sp, 44) - 6, on = tx > 10 && tx < G.vw - 10 && ty > 34 && ty < G.vh - 10, bo = Math.round(Math.sin(t * 5) * 2); if (on) G.arrow(tx, ty + bo, Math.PI / 2); else { const a = Math.atan2(ty - G.vh / 2, tx - G.vw / 2), k = Math.min((G.vw / 2 - 16) / Math.abs(Math.cos(a) || .01), (G.vh / 2 - 44) / Math.abs(Math.sin(a) || .01)); G.arrow(G.vw / 2 + Math.cos(a) * (k + bo), G.vh / 2 + Math.sin(a) * (k + bo), a); } } }
  },
  arrow(x, y, a) { const c = G.arr ??= {}, k = Math.round(a / (Math.PI / 4)); const s = c[k] ??= (() => { const p = new Art.Pix(20, 20), r = k * Math.PI / 4, q = (u, v) => [10 + u * Math.cos(r) - v * Math.sin(r), 10 + u * Math.sin(r) + v * Math.cos(r)]; p.poly([q(8, 0), q(0, 7), q(0, 3), q(-7, 3), q(-7, -3), q(0, -3), q(0, -7)], '#ffd23f').outline('#6b3a10'); return p.canvas(); })(); G.g.drawImage(s, Math.round(x - 10), Math.round(y - 10)); },
  resize() { const c = $('game'), w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1, z = Math.max(1, Math.round(Math.min(w, h) * dpr / 172)); G.vw = Math.ceil(w * dpr / z); G.vh = Math.ceil(h * dpr / z); G.zoom = z / dpr; c.width = G.vw; c.height = G.vh; c.style.width = G.vw * G.zoom + 'px'; c.style.height = G.vh * G.zoom + 'px'; G.g = c.getContext('2d'); G.g.imageSmoothingEnabled = false; G.dk = document.createElement('canvas'); G.dk.width = G.vw; G.dk.height = G.vh; if (G.map) G.center(true); },
  tapAt(px, py) {
    if (G.busy || !G.map) return; const x = px / G.zoom + G.cam.x, y = py / G.zoom + G.cam.y; let hit = null; for (const e of G.ents) { if (e.gone || !(e.act || e.fun)) continue; const [mx, my] = G.mid(e), c = Art.spr(G.spr(e) || 'star'); if (Math.abs(x - mx) < Math.max(11, c.width / 2) && y < my + 4 && y > my - Math.max(20, c.height) && (!e.can || e.can(G))) if (!hit || my > G.mid(hit)[1]) hit = e; }
    Sound.fx('tap'); G.parts.push({ x: x - 1, y: y - 1, vx: 0, vy: 0, c: '#fff', life: .3, s: 3 }); if (hit && hit.fun) { G.path = null; G.act(hit); } else if (hit) G.goEnt(hit, () => G.act(hit)); else G.goTile(Math.floor(x / T), Math.floor(y / T));
  },
  keys: new Set(),
};
