/* Touch minigames. No clock, no losing: a wrong try gives a friendly wiggle, waiting long enough gives a hint.
   MINI.name = async (api, options). Open one with playMini(name, options): resolves true when finished, false when closed. */
'use strict';
const MINI = {};
const CLOSED = Symbol('closed'), sleep = ms => new Promise(r => setTimeout(r, ms * (window.FAST || 1)));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
const mk = (cls = '', kids = [], tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.append(...[].concat(kids)); return e; };
let miniOpen = null;

function playMini(name, opts = {}) {
  return new Promise(resolve => {
    const pips = mk('pips'), again = mk('btn', Art.el('iVoice', 2), 'button'), x = mk('btn red', Art.el('iX', 2), 'button'), stage = mk('stage'), box = mk('mini bg-' + (opts.bg || name), [mk('minibar', [again, pips, x]), stage]);
    document.getElementById('ui').append(box); let closed = false, lines = [], idle = 0, hintFn = null; const subs = [];
    const fit = () => { const r = stage.getBoundingClientRect(), land = r.width > r.height * 1.05; box.classList.toggle('land', land); const u = Math.min(r.width / (land ? 170 : 100), r.height / (land ? 92 : 138)); box.style.setProperty('--u', u + 'px'); subs.forEach(f => f()); };
    const ro = new ResizeObserver(fit); ro.observe(stage); fit();
    const end = ok => { if (closed) return; closed = true; ro.disconnect(); clearInterval(tm); Sound.stopVoice(); box.classList.add('bye'); setTimeout(() => box.remove(), 260); miniOpen = null; subtitle(null); resolve(ok); };
    const chk = () => { if (closed) throw CLOSED; };
    const say = async (...ids) => { for (const [i, id] of ids.entries()) { if (i) await sleep(350); chk(); subtitle(id); const done = await Sound.speak(id); chk(); if (!done) return; } subtitle(null); };
    const tm = setInterval(() => { if (Sound.speaking) return; if (++idle === 7 && hintFn) { idle = 0; const e = hintFn(); if (e) { e.classList.remove('hint'); void e.offsetWidth; e.classList.add('hint'); } } }, 1000);
    box.addEventListener('pointerdown', () => idle = 0);
    const api = {
      root: stage, say, sleep: async ms => { await sleep(ms); chk(); }, get closed() { return closed; }, onfit: f => { subs.push(f); f(); }, hint: f => hintFn = f,
      ask: (...ids) => { lines = ids; say(...ids).catch(() => { }); }, pips(n, k) { pips.replaceChildren(...Array.from({ length: n }, (_, i) => mk('pip' + (i < k ? ' on' : '')))); },
      ok(e) { Sound.fx('good'); if (e) { e.classList.add('yay'); setTimeout(() => e.classList.remove('yay'), 600); } }, no(e) { Sound.fx('oops'); if (e) { e.classList.remove('wiggle'); void e.offsetWidth; e.classList.add('wiggle'); } },
      praise: () => say('ok' + (1 + Math.random() * 4 | 0)),
      /* a ghost hand shows the move once */
      async demo(a, b) { const h = mk('ghost', Art.el('iHand', 2)); box.append(h); const c = e => { const r = e.getBoundingClientRect(), q = box.getBoundingClientRect(); return [r.x + r.width / 2 - q.x, r.y + r.height / 2 - q.y]; }; const [x0, y0] = c(a), [x1, y1] = c(b || a); h.style.transform = `translate(${x0}px,${y0}px)`; await sleep(500); h.style.transform = `translate(${x1}px,${y1}px)`; await sleep(1000); h.style.opacity = 0; setTimeout(() => h.remove(), 400); },
      drag(e, { drops, drop, tap, move, start }) {
        e.classList.add('drag'); let id = null, sx, sy, moved, off = false;
        e.addEventListener('pointerdown', v => { if (id !== null || e.dataset.off) return; v.preventDefault(); id = v.pointerId; try { e.setPointerCapture(id); } catch (_) { } sx = v.clientX; sy = v.clientY; moved = 0; e.classList.add('held'); Sound.fx('pick'); start && start(v); });
        e.addEventListener('pointermove', v => { if (v.pointerId !== id) return; const dx = v.clientX - sx, dy = v.clientY - sy; moved = Math.max(moved, Math.hypot(dx, dy)); if (move) move(v); else e.style.transform = `translate(${dx}px,${dy}px) scale(1.08)`; });
        const up = v => { if (v.pointerId !== id) return; id = null; e.classList.remove('held'); e.style.transform = ''; if (closed) return; if (v.type === 'pointercancel') { drop && drop(null, v); return; } if (moved < 9 && tap) { tap(); return; }
          let best = null, bd = 1e9; for (const d of drops ? drops() : []) { const r = d.getBoundingClientRect(), m = Math.max(18, r.width * .3); if (v.clientX > r.left - m && v.clientX < r.right + m && v.clientY > r.top - m && v.clientY < r.bottom + m) { const k = Math.hypot(v.clientX - r.x - r.width / 2, v.clientY - r.y - r.height / 2); if (k < bd) { bd = k; best = d; } } } drop && drop(best, v); };
        e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
      },
    };
    again.onclick = () => { Sound.unlock(); if (lines.length) say(...lines).catch(() => { }); }; x.onclick = () => { Sound.fx('tap'); end(false); }; miniOpen = { name, api, end };
    MINI[name](api, opts).then(async quiet => { if (quiet) return end(true); Sound.fx('win'); confetti(box); await say('ok' + (1 + Math.random() * 4 | 0)); await sleep(300); end(true); }).catch(e => { if (e !== CLOSED) { console.error(e); end(true); } });
  });
}
function confetti(box) { for (let i = 0; i < 36; i++) { const c = mk('conf'); c.style.cssText = `left:${Math.random() * 100}%;background:${['#e2433f', '#ffd23f', '#4f8fe8', '#55b066', '#ec6aa0', '#8a5fd0'][i % 6]};animation-delay:${Math.random() * .5}s;--dx:${Math.random() * 120 - 60}px`; box.append(c); setTimeout(() => c.remove(), 2600); } }
const until = () => { let r; const p = new Promise(a => r = a); p.done = r; return p; };

/* ---- connect equal things (also used for the lightning wires) ---- */
MINI.match = async (api, { rounds, wires }) => {
  for (let k = 0; k < rounds.length; k++) {
    api.pips(rounds.length, k); const items = rounds[k], fin = until(); let left = items.length, sel = null;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'lines');
    const face = (n, side) => wires ? mk('plug ' + side + ' p-' + n) : Art.el(n, 4), L = shuffle(items).map(n => Object.assign(mk('card', face(n, 'l')), { n })), R = shuffle(items).map(n => Object.assign(mk('card', face(n, 'r')), { n }));
    api.root.replaceChildren(svg, mk('match', [mk('col', L), mk('col', R)])); const links = [];
    const mid = e => { const r = e.getBoundingClientRect(), q = api.root.getBoundingClientRect(); return [r.x + r.width / 2 - q.x, r.y + r.height / 2 - q.y]; };
    const col = n => (Art.C[(n.split(':')[1] || n).split('-')[0]] || Art.C.teal)[1];
    const seg = c => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('stroke', c); svg.append(l); return l; }, setl = (l, [a, b], [c, d]) => { l.setAttribute('x1', a); l.setAttribute('y1', b); l.setAttribute('x2', c); l.setAttribute('y2', d); };
    api.onfit(() => links.forEach(([l, a, b]) => setl(l, mid(a), mid(b))));
    let live = null; const pick = e => { sel && sel.classList.remove('sel'); sel = e; e && e.classList.add('sel'); };
    const join = (a, b) => { if (live) { live.remove(); live = null; } if (!a || !b || a.dataset.off || b.dataset.off) return; if (a.n !== b.n) { api.no(b); pick(null); return; } const l = seg(col(a.n)); setl(l, mid(a), mid(b)); links.push([l, a, b]); a.dataset.off = b.dataset.off = 1; pick(null); api.ok(a); api.ok(b); if (wires) Sound.fx('volt'); a.classList.add('done'); b.classList.add('done'); if (!--left) fin.done(); };
    for (const [me, other] of [[L, R], [R, L]]) for (const e of me) api.drag(e, { drops: () => other, move: v => { live ??= seg(col(e.n)); const q = api.root.getBoundingClientRect(); setl(live, mid(e), [v.clientX - q.x, v.clientY - q.y]); }, drop: d => join(e, d), tap: () => { live && live.remove(); live = null; if (sel && other.includes(sel)) join(sel, e); else pick(e); } });
    api.hint(() => L.find(e => !e.dataset.off)); if (!k) { api.ask(wires ? 'ivolt' : 'q_match'); api.demo(L[0], R.find(r => r.n === L[0].n)); } await fin; await api.sleep(700);
  }
  api.pips(rounds.length, rounds.length);
};

/* ---- mix two base colours ---- */
MINI.mix = async api => {
  const mixes = shuffle([['orange', 'red', 'yellow'], ['green', 'blue', 'yellow'], ['purple', 'red', 'blue']]);
  for (let k = 0; k < 3; k++) {
    api.pips(3, k); const [goal, a, b] = mixes[k], want = mk('want', [Art.el('iCoat:' + goal, 4)]), soup = mk('soup'), pot = mk('pot', [mk('potrim', soup), mk('potbody')]), fin = until(); let inn = [];
    const bs = ['red', 'yellow', 'blue'].map(c => Object.assign(mk('bucket', Art.el('bucket:' + c, 4)), { c }));
    api.root.replaceChildren(mk('mix', [mk('mixtop', [want, pot]), mk('buckets', bs)]));
    const pour = async e => { if (inn.length > 1 || inn.includes(e.c)) return api.no(e); inn.push(e.c); Sound.fx('splash'); e.classList.add('used'); if (inn.length === 1) { soup.style.background = Art.C[e.c][1]; api.say('c_' + e.c).catch(() => { }); return; }
      const m = mixes.find(q => inn.includes(q[1]) && inn.includes(q[2])); soup.style.background = `conic-gradient(${Art.C[inn[0]][1]},${Art.C[inn[1]][1]},${Art.C[inn[0]][1]})`; soup.classList.add('spin'); await api.sleep(1100); soup.classList.remove('spin'); soup.style.background = Art.C[m[0]][1];
      if (m[0] === goal) { api.ok(want); await api.say('c_' + goal); fin.done(); } else { api.no(pot); await api.say('c_' + m[0], 'mixno'); inn = []; soup.style.background = ''; bs.forEach(b => b.classList.remove('used')); } };
    const safe = e => pour(e).catch(x => { if (x !== CLOSED) throw x; }); bs.forEach(e => api.drag(e, { drops: () => [pot], drop: d => d && safe(e), tap: () => safe(e) }));
    api.hint(() => bs.find(e => (e.c === a || e.c === b) && !inn.includes(e.c))); api.ask('q_mix', 'c_' + goal); if (!k) api.demo(bs[0], pot); await fin; await api.sleep(500);
  } api.pips(3, 3);
};

/* ---- pick one of several pictures; the choice is confirmed with the green tick ---- */
MINI.choose = async (api, { items, line, out }) => {
  const ok = mk('btn green big', Art.el('iOk', 3), 'button'), fin = until(); let sel = null; ok.style.visibility = 'hidden';
  const cs = items.map(i => { const e = mk('pick', i.pics.map(p => Art.el(p, 4)), 'button'); e.dataset.v = i.v; e.onclick = () => { sel = i; Sound.fx('tap'); cs.forEach(c => c.classList.toggle('sel', c === e)); ok.style.visibility = ''; api.say(i.say).catch(() => { }); }; return e; });
  api.root.replaceChildren(mk('choose', [mk('picks', cs), ok])); ok.onclick = () => fin.done(); if (line) api.ask(line); api.hint(() => sel ? ok : cs[Math.random() * cs.length | 0]); await fin; out(sel.v);
};

/* ---- numbers in order: rope knots, bridge planks, ice stairs ---- */
MINI.order = async (api, { from, to, given = [], look, line }) => {
  const nums = Array.from({ length: to - from + 1 }, (_, i) => from + i), need = nums.filter(n => !given.includes(n)), fin = until(); let left = need.length; api.pips(need.length, 0);
  const slots = nums.map(n => Object.assign(mk('slot'), { n })), tiles = shuffle(need).map(n => Object.assign(mk('tile', String(n)), { n })); slots.forEach(s => { if (given.includes(s.n)) { s.textContent = s.n; s.classList.add('full'); } });
  api.root.replaceChildren(mk('order look-' + look + (nums.length > 7 ? ' many' : ''), [mk('slots', slots), mk('tiles', tiles)])); const next = () => slots.find(s => !s.classList.contains('full'));
  const put = (e, s) => { if (e.dataset.off) return; if (s && s.n === e.n && !s.classList.contains('full')) { e.dataset.off = 1; e.classList.add('gone'); s.textContent = e.n; s.classList.add('full'); Sound.fx('drop'); api.ok(s); api.say('n' + e.n).catch(() => { }); api.pips(need.length, need.length - --left); if (!left) fin.done(); } else if (s) { api.no(e); api.say('n' + e.n).catch(() => { }); } };
  tiles.forEach(e => api.drag(e, { drops: () => slots.filter(s => !s.classList.contains('full')), drop: s => put(e, s), tap: () => put(e, next()) })); api.hint(() => { const s = next(); return s && tiles.find(t => t.n === s.n); });
  api.ask(line); const f = next(); api.demo(tiles.find(t => t.n === f.n), f); await fin; await api.sleep(900);
};

/* ---- count berries into the basket ---- */
MINI.berry = async (api, { counts }) => {
  for (let k = 0; k < counts.length; k++) {
    api.pips(counts.length, k); const N = counts[k], fin = until(); let c = 0; const bask = mk('basket', [Art.el('basket', 5), mk('inside')]), big = mk('bignum', [mk('', String(N)), mk('dots', Array.from({ length: N }, () => mk('dot')))]);
    const berries = Array.from({ length: 10 }, () => mk('berry', Art.el('berry', 4))), bush = mk('bush', berries); api.root.replaceChildren(mk('feed', [mk('feedtop', [mk('', Art.el('npc.yak', 4)), big]), bush, bask]));
    const put = e => { if (e.dataset.off || c >= N) return; e.dataset.off = 1; e.classList.add('gone'); c++; bask.lastChild.append(Art.el('berry', 3)); big.querySelectorAll('.dot')[c - 1].classList.add('on'); Sound.fx('drop'); api.say('n' + c).then(() => c === N && fin.done(), () => { }); };
    berries.forEach(e => api.drag(e, { drops: () => [bask], drop: d => d && put(e), tap: () => put(e) })); api.hint(() => berries.find(e => !e.dataset.off)); api.ask('q_berry', 'n' + N); if (!k) api.demo(berries[4], bask);
    /* quick little fingers may interrupt the counting voice */
    const poll = setInterval(() => { if (api.closed) clearInterval(poll); else if (c >= N && !Sound.speaking) { clearInterval(poll); fin.done(); } }, 300); await fin; clearInterval(poll); Sound.fx('good'); await api.sleep(700);
  } api.pips(counts.length, counts.length);
};

/* ---- repeat the crystal tune ---- */
MINI.simon = async (api, { rounds }) => {
  const cs = ['pink', 'yellow', 'blue', 'green'], ks = cs.map((c, i) => Object.assign(mk('gem g-' + c, mk('gemin'), 'button'), { i })), seq = api.seq = []; api.root.replaceChildren(mk('gems', ks)); let turn = null; const ring = i => { Sound.fx('note', i); const e = ks[i]; e.classList.add('lit'); setTimeout(() => e.classList.remove('lit'), 380); };
  const show = async () => { await api.sleep(500); for (const i of seq) { ring(i); await api.sleep(680); } };
  ks.forEach(e => e.onpointerdown = v => { v.preventDefault(); if (!turn) return; ring(e.i); turn.press(e.i); }); api.hint(() => turn && ks[seq[turn.at]]);
  await api.say('cv1');
  for (let k = 0; k < rounds.length; k++) {
    api.pips(rounds.length, k); while (seq.length < rounds[k]) { let n; do n = Math.random() * 4 | 0; while (n === seq[seq.length - 1]); seq.push(n); }
    for (let good = false; !good;) { api.root.classList.remove('myturn'); await show(); api.root.classList.add('myturn'); if (!k) api.say('q_turn').catch(() => { });
      const p = until(); turn = { at: 0, press(i) { if (i !== seq[this.at]) { turn = null; p.done(false); } else if (++this.at === seq.length) { turn = null; p.done(true); } } }; good = await p; await api.sleep(550); if (!good) { Sound.fx('oops'); await api.say('no2'); } }
    Sound.fx('good'); await api.sleep(500);
  } api.pips(rounds.length, rounds.length);
};

/* ---- fire: rub the ice away ---- */
MINI.melt = async api => {
  const N = 20, fin = until(), bl = Array.from({ length: N }, () => Object.assign(mk('iceb', Art.el('ice', 3)), { hp: 1 })); let left = N; api.pips(5, 0); api.root.replaceChildren(mk('melt', [mk('behind', Art.el('hero.d0:form=fire,happy', 5)), mk('icegrid', bl)]));
  let last = null; const rub = v => { const e = document.elementFromPoint(v.clientX, v.clientY), b = e && e.closest('.iceb'); if (!b || b.hp <= 0) return; const d = last ? Math.hypot(v.clientX - last[0], v.clientY - last[1]) : 14; if (d < 5) return; last = [v.clientX, v.clientY]; b.hp -= .11 + Math.min(.12, d / 300); b.style.opacity = Math.max(0, b.hp) * .8 + .2; b.firstChild.style.transform = `scale(${.6 + .4 * Math.max(0, b.hp)})`; if (Math.random() < .3) Sound.fx('ice'); if (b.hp <= 0) { b.classList.add('melted'); Sound.fx('puff'); left--; api.pips(5, 5 - Math.ceil(left / 4)); if (!left) fin.done(); } };
  api.root.onpointerdown = v => { last = null; rub(v); }; api.root.onpointermove = v => { if (v.buttons || v.pointerType === 'touch') rub(v); }; api.hint(() => bl.find(b => b.hp > 0)); api.ask('ifire'); api.demo(bl[0], bl[7]); await fin; await api.sleep(700); api.root.onpointerdown = api.root.onpointermove = null;
};

/* ---- water: turn the pipes ---- */
MINI.pipes = async api => {
  const W = 3, H = 3, path = [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]], fin = until(), DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]], cells = [], dirOf = (a, b) => DIR.findIndex(d => a[0] + d[0] === b[0] && a[1] + d[1] === b[1]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = path.findIndex(p => p[0] === x && p[1] === y); if (i < 0) { cells.push(Object.assign(mk('pipe none', Art.el('rockSnow', 3)), {})); continue; } const inn = i ? dirOf(path[i], path[i - 1]) : 3, out = i < path.length - 1 ? dirOf(path[i], path[i + 1]) : 2, straight = (inn + 2) % 4 === out, c = document.createElement('canvas'); c.width = c.height = 20; const e = Object.assign(mk('pipe', c, 'button'), { i, inn, out, c, straight, rot: 0, shown: 0 }); cells.push(e); do e.rot = Math.random() * 4 | 0; while (straight ? e.rot % 2 === 0 : e.rot === 0); if (i === 0) e.rot = 0; e.shown = e.rot; }
  const ps = path.map((_, i) => cells.find(c => c.i === i)), right = e => e.straight ? e.rot % 2 === 0 : e.rot % 4 === 0;
  const paint = () => { let wet = true; ps.forEach(e => { wet = wet && right(e); e.wet = wet; const g = e.c.getContext('2d'); g.clearRect(0, 0, 20, 20); const arm = (d, w, col) => { g.fillStyle = col; const [x, y] = DIR[d], h = w / 2; if (x) g.fillRect(x > 0 ? 10 - h : 0, 10 - h, 10 + h, w); else g.fillRect(10 - h, y > 0 ? 10 - h : 0, w, 10 + h); }; for (const [w, c] of [[12, '#2b3a5e'], [10, '#8b97b8'], [6, wet ? '#4f9bea' : '#3d4a70'], ...(wet ? [[2, '#c9eeff']] : [])]) { arm(e.inn, w, c); arm(e.out, w, c); } e.c.style.transform = `rotate(${e.shown * 90}deg)`; }); return wet; };
  api.root.replaceChildren(mk('pipewrap', [mk('pipeside', Art.el('hero.r0:form=water', 3)), mk('pipes', cells), mk('pipeside', Art.el('icewall', 2))]));
  ps.forEach(e => e.onclick = () => { if (right(e)) { Sound.fx('tap'); e.classList.remove('wiggle'); void e.offsetWidth; e.classList.add('wiggle'); return; }   /* a good piece stays good */ e.rot = (e.rot + 1) % 4; e.shown++; Sound.fx('tap'); if (right(e)) e.rot = 0; const all = paint(); if (e.wet) Sound.fx('splash'); api.pips(5, Math.floor(ps.filter(p => p.wet).length / ps.length * 5)); if (all) fin.done(); }); paint(); api.pips(5, 0); api.hint(() => ps.find(e => !right(e))); api.ask('iwater'); api.demo(ps.find(e => !right(e))); await fin; await api.sleep(1200);
};

/* ---- mend the oxygen tank, then pump to ten ---- */
MINI.tank = async api => {
  const kinds = ['circle', 'square', 'tri', 'star', 'heart'], fin = until(); let left = 5; api.pips(2, 0); const holes = shuffle(kinds).map(k => Object.assign(mk('hole', Art.el('shape:' + k + '-hole', 3)), { k })), bits = shuffle(kinds).map(k => Object.assign(mk('bit', Art.el('shape:' + k, 3)), { k }));
  api.root.replaceChildren(mk('tankgame', [mk('tankbody', holes), mk('bits', bits)])); let sel = null;
  const put = (e, h) => { if (!h || e.dataset.off) return; if (h.k !== e.k) return api.no(e); e.dataset.off = 1; e.classList.add('gone'); h.replaceChildren(Art.el('shape:' + h.k, 3)); h.dataset.full = 1; Sound.fx('drop'); api.ok(h); if (!--left) fin.done(); };
  bits.forEach(e => api.drag(e, { drops: () => holes.filter(h => !h.dataset.full), drop: h => put(e, h), tap: () => { sel && sel.classList.remove('sel'); sel = e; e.classList.add('sel'); } })); holes.forEach(h => h.onclick = () => sel && !h.dataset.full && put(sel, h)); api.hint(() => bits.find(b => !b.dataset.off)); api.ask('q_shapes'); api.demo(bits[0], holes.find(h => h.k === bits[0].k)); await fin; await api.sleep(700); api.pips(2, 1);
  const f2 = until(), fill = mk('fill'), num = mk('gnum', '0'), pump = mk('pumpbtn', [mk('phandle'), mk('pbody')], 'button'); let c = 0; api.root.replaceChildren(mk('pumpgame', [mk('gauge', [fill, num]), pump])); pump.onclick = () => { if (c >= 10) return; c++; Sound.fx('pump'); pump.classList.remove('press'); void pump.offsetWidth; pump.classList.add('press'); fill.style.height = c * 10 + '%'; num.textContent = c; const p = api.say('n' + c).catch(() => { }); if (c === 10) p.then(() => f2.done()); };
  api.hint(() => pump); api.ask('q_pump'); api.demo(pump); await f2; api.pips(2, 2);
};

/* ---- find the mitten pairs under the snow ---- */
MINI.memory = async (api, { items }) => {
  const fin = until(); let open = [], left = items.length, busy = false; api.pips(items.length, 0); const cards = shuffle([...items, ...items]).map(n => { const e = Object.assign(mk('mem', [mk('mitt', Art.el(n, 4)), mk('snowp', Art.el('peak', 3))], 'button'), { n }); e.onclick = () => flip(e).catch(x => { if (x !== CLOSED) throw x; }); return e; });
  const flip = async e => { if (busy || e.classList.contains('up')) return; e.classList.add('up'); Sound.fx('pick'); open.push(e); if (open.length < 2) return; busy = true; const [a, b] = open; open = []; await api.sleep(650); if (a.n === b.n) { api.ok(a); api.ok(b); a.classList.add('done'); b.classList.add('done'); api.pips(items.length, items.length - --left); if (!left) fin.done(); } else { await api.sleep(650); a.classList.remove('up'); b.classList.remove('up'); Sound.fx('drop'); } busy = false; };
  api.root.replaceChildren(mk('memory', cards)); api.hint(() => { const o = open[0]; return cards.find(c => o ? c !== o && c.n === o.n : !c.classList.contains('up')); }); api.ask('q_memory'); await fin; await api.sleep(700);
};

/* ---- join the stars, one to six: slide from star to star, or tap them. Only the next star matters, so a sloppy finger is fine ---- */
MINI.stars = async api => {
  const P = [[50, 34], [80, 16], [88, 50], [50, 86], [12, 50], [20, 16]], N = P.length, fin = until(), NS = 'http://www.w3.org/2000/svg'; let k = 0, down = false; api.pips(N, 0);
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'sky');
  const st = P.map(([x, y], i) => { const e = mk('nstar', [Art.el('star', 4), mk('', String(i + 1))]); e.style.left = x + '%'; e.style.top = y + '%'; return e; }), sky = mk('starfield', [svg, ...st]); api.root.replaceChildren(sky);
  const seg = (a, b, live) => { const l = document.createElementNS(NS, 'line');['x1', 'y1', 'x2', 'y2'].forEach((n, i) => l.setAttribute(n, [a[0], a[1], b[0], b[1]][i])); if (live) l.setAttribute('class', 'live'); svg.append(l); return l; }, next = () => st.forEach((e, i) => e.classList.toggle('next', i === k)); let live = null; const drop = () => { live && live.remove(); live = null; };
  const at = v => { const r = sky.getBoundingClientRect(); return [(v.clientX - r.x) / r.width * 100, (v.clientY - r.y) / r.height * 100, r]; };
  const reach = v => { if (k >= N) return; const e = st[k].getBoundingClientRect(); if (Math.hypot(v.clientX - e.x - e.width / 2, v.clientY - e.y - e.height / 2) > Math.max(52, e.width * .62)) return; drop(); st[k].classList.add('on'); Sound.fx('star'); if (k) seg(P[k - 1], P[k]); k++; next(); api.pips(N, k); api.say('n' + k).catch(() => { }); if (k === N) { seg(P[N - 1], P[0]); sky.classList.add('glow'); fin.done(); } };
  api.root.onpointerdown = v => { v.preventDefault(); down = true; reach(v); }; api.root.onpointermove = v => { if (!down || k >= N) return; reach(v); if (k && k < N) { const [x, y] = at(v); drop(); live = seg(P[k - 1], [x, y], true); } }; api.root.onpointerup = api.root.onpointercancel = api.root.onpointerleave = () => { down = false; drop(); };
  next(); api.hint(() => st[k]); api.ask('st1'); api.demo(st[0], st[1]); await fin; await api.sleep(1500); api.root.onpointerdown = api.root.onpointermove = api.root.onpointerup = api.root.onpointercancel = api.root.onpointerleave = null;
};

/* ---- over the crevasse: left paw, right paw, left paw... The wrong paw only makes her wobble ---- */
MINI.ladder = async (api, { steps }) => {
  const fin = until(), world = mk('lworld', [mk('lfar'), mk('lladder'), mk('lnear')]), pup = mk('lpup'), scene = mk('lscene', [world, pup]), feet = ['left', 'right'].map(f => { const b = mk('foot ' + f, Art.el('iPaw', 4), 'button'); b.f = f; return b; }); let k = 0, busy = false; api.pips(steps, 0);
  const face = (n, lean) => { pup.replaceChildren(Art.el(`hero.u${n}` + G.heroOpt(), 4)); pup.style.transform = `rotate(${lean}deg)`; }, next = () => feet[k % 2], mark = () => { feet.forEach(b => b.classList.toggle('next', b === next() && k < steps)); };
  api.root.replaceChildren(mk('lgame', [feet[0], scene, feet[1]])); face(0, 0); mark();
  feet.forEach(b => b.onpointerdown = v => { v.preventDefault(); if (busy || k >= steps) return; if (b !== next()) { api.no(pup); api.say(next().f).catch(() => { }); return; }
    busy = true; k++; Sound.fx('drop'); face(b.f === 'left' ? 1 : 3, b.f === 'left' ? -5 : 5); world.style.transform = `translateY(calc(var(--u) * ${k * 12}))`; api.pips(steps, k); mark(); if (k < steps) api.say(next().f).catch(() => { }); setTimeout(() => { busy = false; if (k >= steps) { face(0, 0); fin.done(); } }, 330 * (window.FAST || 1)); });
  api.hint(next); api.ask('left'); api.demo(feet[0]); await fin; await api.sleep(500);
};

/* ---- in the hut: a meal costs one star, then Pihe eats it bite by bite. The wardrobe leads to the clothes ---- */
MINI.hut = async (api, { foods, out }) => {
  const fin = until(), ok = mk('btn green big', Art.el('iOk', 3), 'button'), wardrobe = mk('btn big', Art.el('iCoat:orange', 3), 'button'), purse = mk('purse'), pup = mk('eater'), plate = mk('plate'), table = mk('doll table', [pup, mk('board'), plate]), menu = mk('rack menu'); let busy = false; api.pips(0, 0);
  const face = o => pup.replaceChildren(Art.el('hero.d0' + G.heroOpt(o), 6)), dish = n => plate.replaceChildren(n ? Art.el('food:' + n, 4) : ''), draw = () => { purse.replaceChildren(Art.el('star', 3), mk('', String(G.purse()))); for (const e of menu.children) e.classList.toggle('dear', G.purse() < 1); };
  const eat = async (f, e) => {
    if (busy) return; if (G.purse() < 1) { api.no(e); api.say('shopno').catch(() => { }); return; }
    busy = true; menu.classList.add('wait'); G.st.eaten = (G.st.eaten || 0) + 1; G.save(); UI.hud(); draw(); Sound.fx('star'); dish(f + '-0'); face('happy'); api.say('fd_' + f).catch(() => { }); await api.sleep(1500);
    for (let b = 1; b < 5; b++) { face('eat'); await api.sleep(320); Sound.fx('crunch'); dish(f + '-' + b); face(''); for (let i = 0; i < 5; i++) { const c = mk('crumb'); c.style.setProperty('--x', (Math.random() * 60 - 30) + 'px'); table.append(c); setTimeout(() => c.remove(), 700); } await api.sleep(560); }
    face('happy'); table.classList.remove('yay'); void table.offsetWidth; table.classList.add('yay'); Sound.fx('win'); await api.say(Math.random() < .5 ? 'yum1' : 'yum2'); busy = false; menu.classList.remove('wait');
  };
  menu.append(...foods.map(f => { const e = mk('cloth', [Art.el('food:' + f + '-0', 4), mk('price', Art.el('star', 2))], 'button'); e.dataset.id = f; e.onclick = () => eat(f, e).catch(x => { if (x !== CLOSED) throw x; }); return e; }));
  face(''); draw(); api.root.replaceChildren(mk('shop hutin', [mk('shoptop', [purse, table]), menu, mk('hutbtns', [wardrobe, ok])])); ok.onclick = () => { Sound.fx('tap'); fin.done(); }; wardrobe.onclick = () => { Sound.fx('tap'); out('shop'); fin.done(); }; api.hint(() => busy ? null : G.purse() ? menu.children[0] : ok); api.ask('hut1'); await fin; return true;
};

/* ---- the clothes shop: prices are pictures of stars, so nothing has to be read ---- */
MINI.shop = async api => {
  const fin = until(), ok = mk('btn green big', Art.el('iOk', 3), 'button'), purse = mk('purse'), doll = mk('doll'), rack = mk('rack'); api.pips(0, 0);
  const draw = pop => {
    purse.replaceChildren(Art.el('star', 3), mk('', String(G.purse()))); doll.replaceChildren(Art.el('hero.d0' + G.heroOpt(pop ? 'happy' : ''), 6)); if (pop) { doll.classList.remove('yay'); void doll.offsetWidth; doll.classList.add('yay'); }
    rack.replaceChildren(...G.ep.clothes.map(c => { const own = G.st.owned.includes(c.id), on = G.st.worn.includes(c.id), e = mk('cloth' + (own ? ' own' : G.purse() < c.cost ? ' dear' : '') + (on ? ' on' : ''), [Art.el((c.slot === 'head' ? 'wearhat:' : 'wear:') + c.id, 5), mk('price', own ? (on ? Art.el('iOk', 2) : '') : Array.from({ length: c.cost }, () => Art.el('star', 2)))], 'button'); e.dataset.id = c.id; e.onclick = () => pick(c, e, own, on); return e; }));
  };
  const pick = (c, e, own, on) => {
    if (!own && G.purse() < c.cost) { api.no(e); api.say('shopno').catch(() => { }); return; }
    const others = G.st.worn.filter(w => G.ep.clothes.find(x => x.id === w).slot !== c.slot); if (!own) { G.st.owned.push(c.id); Sound.fx('win'); api.say('shopyes').catch(() => { }); } else Sound.fx('pick'); G.st.worn = on ? others : [...others, c.id]; G.save(); UI.hud(); draw(!on);
  };
  draw(); api.root.replaceChildren(mk('shop', [mk('shoptop', [purse, doll]), rack, ok])); ok.onclick = () => { Sound.fx('tap'); fin.done(); }; api.hint(() => rack.querySelector('.cloth:not(.own):not(.dear)') || ok); api.ask('shop1'); await fin; return true;
};

/* ---- make your own flag: one row of colours for each stripe, one row of pictures for the middle ---- */
MINI.flag = async (api, { out }) => {
  const cols = ['red', 'yellow', 'green', 'blue', 'purple', 'pink'], pics = ['shape:star', 'shape:heart', 'hero.d0', 'peakflag', 'sun', 'iPaw'], st = { c: ['yellow', 'pink', 'blue'], e: 'shape:star' }, ok = mk('btn green big', Art.el('iOk', 3), 'button'), fin = until(); api.pips(0, 0);
  const zones = [0, 1, 2].map(() => mk('zone')), em = mk('emblem'), flag = mk('bigflag', [...zones, em]);
  const rows = [0, 1, 2].map(i => { const mark = mk('mark', [0, 1, 2].map(j => mk('mk' + (i === j ? ' me' : '')))); mark.i = i; const bs = cols.map(c => { const b = mk('pal', [], 'button'); b.c = c; b.style.backgroundColor = Art.C[c][1]; b.onclick = () => { st.c[i] = c; Sound.fx('splash'); draw(zones[i]); if (LINES['c_' + c]) api.say('c_' + c).catch(() => { }); }; return b; }); return Object.assign(mk('palrow', [mark, ...bs]), { mark, bs }); });
  const ems = pics.map(n => { const b = mk('pick small', Art.el(n, 2), 'button'); b.n = n; b.onclick = () => { st.e = n; Sound.fx('pick'); draw(em); }; return b; });
  zones.forEach((z, i) => z.onclick = () => { st.c[i] = cols[(cols.indexOf(st.c[i]) + 1) % cols.length]; Sound.fx('splash'); draw(z); });
  const draw = what => { zones.forEach((z, i) => z.style.backgroundColor = Art.C[st.c[i]][1]); em.replaceChildren(Art.el(st.e, 4)); rows.forEach((r, i) => { r.bs.forEach(b => b.classList.toggle('sel', b.c === st.c[i])); r.mark.children[i].style.background = Art.C[st.c[i]][1]; }); ems.forEach(b => b.classList.toggle('sel', b.n === st.e)); if (what) { what.classList.remove('pop'); void what.offsetWidth; what.classList.add('pop'); } };
  api.root.replaceChildren(mk('flaggame', [flag, mk('flagtools', [...rows, mk('ems', ems), ok])])); draw(); ok.onclick = () => fin.done(); api.ask('su2'); api.demo(rows[0].bs[0]); await fin; out(st);
};
