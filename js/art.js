/* All pictures in the game are painted here in code: small shape lists turned into pixels.
   Sprites are described once in "units" and can be baked at any scale (world, icon, portrait). */
'use strict';
const Art = (() => {
  const colCache = {};
  const rgb = c => colCache[c] ??= (() => {
    let h = c.slice(1); if (h.length === 3) h = [...h].map(x => x + x).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  })();
  const pack = c => { const [r, g, b] = rgb(c); return (255 << 24 | b << 16 | g << 8 | r) >>> 0; };
  const packCache = {}; const pk = c => packCache[c] ??= pack(c);

  class Pix {
    constructor(w, h, s = 1) { this.s = s; this.W = Math.ceil(w * s); this.H = Math.ceil(h * s); this.d = new Uint32Array(this.W * this.H); }
    put(x, y, c, on) { if (x < 0 || y < 0 || x >= this.W || y >= this.H) return; const i = y * this.W + x; if (on && !this.d[i]) return; this.d[i] = c ? pk(c) : 0; }
    each(x0, y0, x1, y1, f) { const s = this.s; for (let y = Math.floor(y0 * s); y <= Math.ceil(y1 * s); y++) for (let x = Math.floor(x0 * s); x <= Math.ceil(x1 * s); x++) f((x + .5) / s, (y + .5) / s, x, y); }
    /* colour may be one hex, or [dark, base, light] for soft round shading */
    ell(cx, cy, rx, ry, c, on) {
      this.each(cx - rx, cy - ry, cx + rx, cy + ry, (u, v, x, y) => {
        const a = (u - cx) / rx, b = (v - cy) / ry; if (a * a + b * b > 1) return;
        const k = a * .45 + b * .85;
        this.put(x, y, Array.isArray(c) ? (k > .5 ? c[0] : k < -.45 ? c[2] : c[1]) : c, on);
      }); return this;
    }
    rect(x, y, w, h, c, on) { const s = this.s; for (let j = Math.round(y * s); j < Math.round((y + h) * s); j++) for (let i = Math.round(x * s); i < Math.round((x + w) * s); i++) this.put(i, j, c, on); return this; }
    poly(p, c, on) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      this.each(x0, y0, x1, y1, (u, v, x, y) => {
        let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > v) !== (p[j][1] > v) && u < (p[j][0] - p[i][0]) * (v - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) k = !k;
        if (k) this.put(x, y, c, on);
      }); return this;
    }
    line(x0, y0, x1, y1, t, c, on) {
      const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1;
      this.each(Math.min(x0, x1) - t, Math.min(y0, y1) - t, Math.max(x0, x1) + t, Math.max(y0, y1) + t, (u, v, x, y) => {
        const k = Math.max(0, Math.min(1, ((u - x0) * dx + (v - y0) * dy) / L)); if (Math.hypot(u - x0 - k * dx, v - y0 - k * dy) <= t / 2) this.put(x, y, c, on);
      }); return this;
    }
    outline(c) {
      const o = this.d.slice(), W = this.W, H = this.H, p = pk(c);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (o[i]) continue; if ((x && o[i - 1]) || (x < W - 1 && o[i + 1]) || (y && o[i - W]) || (y < H - 1 && o[i + W])) this.d[i] = p; }
      return this;
    }
    flip() { const o = this.d.slice(); for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) this.d[y * this.W + x] = o[y * this.W + this.W - 1 - x]; return this; }
    canvas() {
      const c = document.createElement('canvas'); c.width = this.W; c.height = this.H; const g = c.getContext('2d'), im = g.createImageData(this.W, this.H);
      new Uint32Array(im.data.buffer).set(this.d); g.putImageData(im, 0, 0); return c;
    }
  }

  /* ---------- Pihe, the heroine: lilac fluff, round ears, white mask, forehead curl, ringed tail, red scarf ---------- */
  const COATS = { orange: ['#b8551f', '#ee8a3c', '#ffb566'], green: ['#2f7a45', '#55b066', '#8fd98a'], purple: ['#5c3a94', '#8a5fd0', '#b893ee'] };
  const FORMS = {
    pup:   { fur: ['#8d7cc0', '#b5a4e2', '#d8ccf6'], mark: '#5d4b8e', mask: '#fffaf2', sock: '#5d4b8e', cheek: '#f5a3bd', line: '#352a58', eye: '#2a1f49' },
    fire:  { fur: ['#33263f', '#523f5e', '#745c7d'], mark: '#ff7a4d', mask: '#ffe3cf', sock: '#ff7a4d', cheek: '#ff9a6a', line: '#1e1428', eye: '#2a1420' },
    water: { fur: ['#27458f', '#3f68bd', '#6d97de'], mark: '#e9fbff', mask: '#f4fdff', sock: '#e9fbff', cheek: '#ff9fc0', line: '#14234f', eye: '#101b40' },
    volt:  { fur: ['#5f6587', '#8b93b6', '#c0c8e2'], mark: '#ffd83d', mask: '#ffffff', sock: '#ffd83d', cheek: '#ffc14d', line: '#2b2d49', eye: '#22233c' },
  };
  function tail(p, f, form, x, y, up, t) {
    // big ringed tail; each form changes its silhouette
    const w = t % 2 ? .5 : -.5;
    if (form === 'volt') { // stacked storm-cloud puffs with a bolt tip
      p.ell(x, y + 2, 3.6, 3, f.fur).ell(x + w - 1, y - 2, 4, 3.2, f.fur).ell(x + w + 1, y - 5, 3.2, 2.6, f.fur);
      p.poly([[x + w - 1, y - 6], [x + w + 3, y - 11], [x + w + 1.5, y - 7.5], [x + w + 4, y - 7.5], [x + w - 1, y - 2.5], [x + w + 1, y - 6]], f.mark);
    } else if (form === 'water') { // curling wave with foam
      p.ell(x, y, 4, 5, f.fur).ell(x + w + 1, y - 4, 3.6, 3, f.fur).ell(x + w - 1.5, y - 6, 2.4, 1.8, f.mark).ell(x + w + 2, y - 6.2, 2, 1.6, f.mark).ell(x + w + 4, y - 4, 1.5, 1.5, f.mark).ell(x - 1, y + 1, .9, .9, f.mark).ell(x + 1.4, y - 1, .8, .8, f.mark);
    } else if (form === 'fire') { // dark tail ending in a lantern flame
      p.ell(x, y + 1, 3.6, 4, f.fur).ell(x + w, y - 4, 3.6, 4, '#ff7a4d').poly([[x + w - 3, y - 5], [x + w + (t % 2 ? 1.5 : -1), y - 12], [x + w + 3, y - 5]], '#ff7a4d').ell(x + w, y - 3.4, 2.2, 2.6, '#ffb347').ell(x + w, y - 2.6, 1.1, 1.5, '#fff1b0');
    } else {
      p.ell(x, y, 4.4, 5.2, f.fur).ell(x + w, y - 4, 3.6, 3.4, f.fur);
      p.line(x - 5, y + 1.6, x + 5, y + .4, 1.5, f.mark, true).line(x - 5, y - 2, x + 5, y - 3, 1.5, f.mark, true); p.ell(x + w, y - 6, 2.2, 1.6, f.mark, true);
    }
  }
  function curl(p, f, form, x, y) {
    if (form === 'fire') p.poly([[x - 2, y + 1], [x - .5, y - 4], [x + 2, y + 1]], '#ff7a4d').ell(x, y, 1, 1.2, '#ffd27a');
    else if (form === 'water') p.poly([[x - 1.6, y], [x, y - 4], [x + 1.6, y]], f.mark).ell(x, y, 1.7, 1.5, f.mark);
    else if (form === 'volt') p.poly([[x - 2, y + 1], [x + 1, y - 4], [x + .4, y - 1.4], [x + 2, y - 1.4], [x - 1, y + 2]], f.mark);
    else p.ell(x, y - .6, 2, 1.8, f.mark).ell(x + .7, y - .9, .8, .7, f.fur[1]).ell(x - 1.7, y - 1.8, .9, .9, f.mark);
  }
  /* clothes from the shop. view: d (front), r (side), u (back); hx, hy = top of the head */
  const RAIN = ['#e2433f', '#ee8a3c', '#ffd23f', '#55b066', '#4f8fe8', '#8a5fd0'];
  const HATS = {
    beanie(p, x, y) { p.poly([[x - 5.6, y + 1.4], [x - 5, y - 1], [x - 2.8, y - 2.8], [x + 2.8, y - 2.8], [x + 5, y - 1], [x + 5.6, y + 1.4]], '#3fb5a8').poly([[x - 5.6, y + 1.4], [x - 5, y - 1], [x - 2.8, y - 2.8], [x - .6, y - 2.8], [x - 2, y + 1.4]], '#9beadb').rect(x - 5.8, y + 1, 11.6, 2, '#fff3dc').ell(x, y - 3, 1.7, 1.6, '#fff3dc'); },
    crown(p, x, y) { p.poly([[x - 4.6, y + 2], [x - 5.2, y - 3.4], [x - 2.4, y - .8], [x, y - 4.4], [x + 2.4, y - .8], [x + 5.2, y - 3.4], [x + 4.6, y + 2]], '#ffd23f').rect(x - 4.6, y + .6, 9.2, 1.5, '#e8a21c').ell(x, y + .2, 1, 1, '#e2433f').ell(x - 3, y + .4, .8, .8, '#4f8fe8').ell(x + 3, y + .4, .8, .8, '#4f8fe8'); },
    flowers(p, x, y) { p.line(x - 5.4, y + 1.8, x, y, 1.2, '#3a9159').line(x, y, x + 5.4, y + 1.8, 1.2, '#3a9159');['#ec6aa0', '#ffd23f', '#ffffff', '#ee8a3c', '#ec6aa0'].forEach((c, i) => { const a = x - 5.2 + i * 2.6, b = y + Math.abs(i - 2) * .7 - .4; p.ell(a, b, 1.5, 1.5, c).ell(a, b, .6, .6, i === 1 ? '#ee8a3c' : '#ffd23f'); }); },
    bow(p, x, y) { p.poly([[x + 3.4, y], [x - .6, y - 3], [x - .6, y + 3]], '#ff5d8f').poly([[x + 3.4, y], [x + 7.4, y - 3], [x + 7.4, y + 3]], '#ff5d8f').poly([[x + 3.4, y], [x - .6, y + .6], [x - .6, y + 3]], '#c93a6c').poly([[x + 3.4, y], [x + 7.4, y + .6], [x + 7.4, y + 3]], '#c93a6c').ell(x + 3.4, y, 1.3, 1.4, '#ffd0de'); },
    wizard(p, x, y) { p.poly([[x - 4.6, y + 1.6], [x + 1.6, y - 6.4], [x + 4.6, y + 1.6]], '#5b4fc4').poly([[x - 4.6, y + 1.6], [x + 1.6, y - 6.4], [x - 1, y + 1.6]], '#8478ea').rect(x - 6, y + 1, 12, 1.7, '#ffd23f').rect(x + .4, y - 2.4, 1.3, 1.3, '#fff3a0').rect(x + 2, y - .6, 1, 1, '#fff3a0').rect(x - 2, y - .8, 1, 1, '#fff3a0'); },
  };
  const cape = (p, pts, sx, sy) => { p.poly(pts, '#3f6fd8'); const n = pts.length; p.line(...pts[n - 2], ...pts[n - 1], 1.3, '#ffd23f'); if (sx) p.poly([[sx, sy - 2.4], [sx + .8, sy - .8], [sx + 2.4, sy - .6], [sx + 1.2, sy + .6], [sx + 1.5, sy + 2.2], [sx, sy + 1.4], [sx - 1.5, sy + 2.2], [sx - 1.2, sy + .6], [sx - 2.4, sy - .6], [sx - .8, sy - .8]], '#ffd23f'); };
  const rainbow = (p, x, y, w) => { for (let i = 0; i < w / 1.6; i++) p.rect(x + i * 1.6, y, 1.6, 2.7, RAIN[i % 6], true); };
  /* dir: d u r l ; step 0..3 ; opt {form, coat, tank, sleep, happy} */
  function hero(dir, step, opt = {}, s = 1) {
    const f = FORMS[opt.form || 'pup'], form = opt.form || 'pup', p = new Pix(28, 28, s), bob = step % 2 ? 0 : (step ? 0 : 0), a = [0, 1, 0, -1][step], coat = opt.coat && COATS[opt.coat];
    const oy = 2 + bob, W = opt.wear ? opt.wear.split('+') : [], has = w => W.includes(w), hat = (x, y) => { for (const w of W) if (HATS[w]) HATS[w](p, x, y); };
    if (dir === 'r' || dir === 'l') {
      tail(p, f, form, 5.6, oy + 14, 0, step);
      for (const [x, k] of [[8.5, a], [11, -a], [15, a], [17.4, -a]]) p.rect(x + k - 1, oy + 19, 2.4, 4 - Math.abs(k) * .6, f.sock);
      p.ell(12.5, oy + 16.6, 6.4, 4.4, f.fur);
      if (coat) p.ell(12, oy + 16, 5, 4.2, coat).rect(8, oy + 18.6, 8, 1, coat[0], true);
      if (has('cape')) cape(p, [[14.4, oy + 14], [16, oy + 16.4], [11.6, oy + 21.4], [4.6 - step % 2, oy + 20.6]]);
      if (opt.tank) p.rect(8.6, oy + 9.6, 5.4, 4.4, '#4cb7a8').rect(8.6, oy + 9.6, 5.4, 1.2, '#9fe8d8').rect(14, oy + 10.8, 1.4, 1.8, '#dfe7ee');
      p.ell(12.6, oy + 4, 2.7, 2.9, f.fur).ell(12.8, oy + 4.3, 1.4, 1.6, f.mark); p.ell(19, oy + 3.6, 2.4, 2.7, f.fur).ell(19.2, oy + 4, 1.2, 1.4, f.mark);
      p.ell(16.4, oy + 9.4, 6.6, 5.6, f.fur); p.ell(20.4, oy + 11, 3.2, 2.8, f.mask); p.ell(17.6, oy + 12.4, 2.6, 1.8, f.mask);
      curl(p, f, form, 16.4, oy + 4.6);
      p.rect(22.6, oy + 9.8, 1.4, 1.2, f.line);
      if (opt.happy) p.line(17.4, oy + 9.4, 18.6, oy + 8.4, 1, f.eye).line(18.6, oy + 8.4, 19.8, oy + 9.4, 1, f.eye); else p.rect(17.8, oy + 7.6, 2, 3, f.eye).rect(18.8, oy + 7.6, 1, 1, '#fff');
      p.ell(17, oy + 11.8, 1.1, .7, f.cheek);
      p.rect(11.4, oy + 14, 7.4, 2, '#e2433f').rect(11.4, oy + 15.2, 7.4, .9, '#a92a35').poly([[12, oy + 15], [7 - (step % 2), oy + 16], [8 - (step % 2), oy + 18.6], [13, oy + 16.6]], '#e2433f'); if (has('scarf')) rainbow(p, 11.4, oy + 13.8, 7.4);
      if (has('shades')) p.rect(16.8, oy + 7.2, 4.6, 3.6, '#ec3f7a').rect(17.4, oy + 7.8, 3.4, 2.4, '#2a2440').rect(17.8, oy + 7.8, 1, 1, '#fff').rect(12.6, oy + 8, 4.4, .9, '#ec3f7a'); hat(15.8, oy + 4.2);
      p.outline(f.line); if (dir === 'l') p.flip();
    } else if (dir === 'd') {
      tail(p, f, form, 21, oy + 14.6, 0, step); if (has('cape')) cape(p, [[10, oy + 14.6], [18, oy + 14.6], [22, oy + 21.6], [6, oy + 21.6]]);
      p.rect(9.6, oy + 19 - Math.max(0, a), 3, 4, f.sock).rect(15.4, oy + 19 - Math.max(0, -a), 3, 4, f.sock);
      p.ell(14, oy + 17, 5.4, 4.4, f.fur); if (coat) p.ell(14, oy + 17, 5.4, 4, coat).rect(13.5, oy + 15, 1, 6, coat[0], true).rect(11, oy + 18, 1, 1, '#fff3c4').rect(16, oy + 18, 1, 1, '#fff3c4'); else p.ell(14, oy + 18.4, 2.8, 2.6, f.mask);
      if (opt.tank) p.rect(6.6, oy + 13, 2.8, 6, '#4cb7a8').rect(6.6, oy + 13, 2.8, 1.4, '#dfe7ee');
      p.ell(8, oy + 4.2, 2.9, 3, f.fur).ell(8, oy + 4.6, 1.6, 1.8, f.mark).ell(20, oy + 4.2, 2.9, 3, f.fur).ell(20, oy + 4.6, 1.6, 1.8, f.mark);
      p.ell(14, oy + 9.4, 8.2, 5.8, f.fur); p.ell(9.8, oy + 11, 3.4, 2.9, f.mask).ell(18.2, oy + 11, 3.4, 2.9, f.mask).ell(14, oy + 12.4, 3, 2.3, f.mask);
      curl(p, f, form, 14, oy + 4.8);
      if (opt.happy) for (const x of [10.4, 17.6]) p.line(x - 1.3, oy + 9.6, x, oy + 8.3, 1, f.eye).line(x, oy + 8.3, x + 1.3, oy + 9.6, 1, f.eye);
      else for (const x of [9.4, 16.6]) p.rect(x, oy + 7.6, 2, 3, f.eye).rect(x, oy + 7.6, 1, 1, '#fff');
      p.rect(13.3, oy + 10.8, 1.5, 1.1, f.line).ell(7.8, oy + 12, 1.3, .8, f.cheek).ell(20.2, oy + 12, 1.3, .8, f.cheek);
      if (opt.eat) p.ell(14, oy + 13.4, 2, 1.7, '#7a2740').ell(14, oy + 14, 1.1, .7, '#ff8fa8'); else if (s > 1) p.line(12.8, oy + 13, 14, oy + 13.5, .5, f.line).line(14, oy + 13.5, 15.2, oy + 13, .5, f.line);
      p.rect(9.4, oy + 14.4, 9.2, 1.8, '#e2433f').rect(9.4, oy + 15.6, 9.2, .8, '#a92a35').poly([[10, oy + 15.4], [12.4, oy + 15.4], [11.6, oy + 20], [9, oy + 19.6]], '#e2433f'); if (has('scarf')) { rainbow(p, 9.4, oy + 14, 9.2); RAIN.slice(0, 4).forEach((c, i) => p.rect(8.6, oy + 16.4 + i, 3.6, 1, c, true)); }
      if (has('shades')) p.rect(8, oy + 7, 5, 3.9, '#ec3f7a').rect(15, oy + 7, 5, 3.9, '#ec3f7a').rect(12.6, oy + 7.8, 3, .9, '#ec3f7a').rect(8.7, oy + 7.7, 3.6, 2.5, '#2a2440').rect(15.7, oy + 7.7, 3.6, 2.5, '#2a2440').rect(9.2, oy + 7.7, 1, 1, '#fff').rect(16.2, oy + 7.7, 1, 1, '#fff'); hat(14, oy + 4.2);
      p.outline(f.line);
    } else {
      p.rect(9.6, oy + 19 - Math.max(0, a), 3, 4, f.sock).rect(15.4, oy + 19 - Math.max(0, -a), 3, 4, f.sock);
      p.ell(14, oy + 17, 5.4, 4.4, f.fur); if (coat) p.ell(14, oy + 16.8, 5.4, 4, coat);
      p.ell(8, oy + 4.2, 2.9, 3, f.fur).ell(20, oy + 4.2, 2.9, 3, f.fur).ell(14, oy + 9.4, 8.2, 5.8, f.fur); curl(p, f, form, 14, oy + 4.4);
      p.rect(9.4, oy + 14.4, 9.2, 1.8, '#e2433f').rect(9.4, oy + 15.6, 9.2, .8, '#a92a35');
      if (has('scarf')) rainbow(p, 9.4, oy + 14, 9.2); if (has('cape')) cape(p, [[8.4, oy + 15.2], [19.6, oy + 15.2], [24, oy + 21.8], [4, oy + 21.8]]); hat(14, oy + 4.2);
      if (opt.tank) p.rect(9, oy + 13.6, 4.4, 6.4, '#4cb7a8').rect(9, oy + 13.6, 1.4, 6.4, '#9fe8d8').rect(10.2, oy + 12.2, 2, 1.6, '#dfe7ee');
      p.ell(14 + (opt.tank ? 3 : 0), oy + 17, 5.2, 6, f.line).ell(14 + (opt.tank ? 3 : 0), oy + 13, 4.3, 4.2, f.line); tail(p, f, form, 14 + (opt.tank ? 3 : 0), oy + 17, 1, step); p.outline(f.line);
    }
    return p.canvas();
  }

  /* ---------- the animals she meets (front view) ---------- */
  const eyes = (p, xs, y, c = '#2a2030', w = 1.6, h = 2.4) => { for (const x of xs) p.rect(x - w / 2, y, w, h, c).rect(x - w / 2, y, .9, .9, '#fff'); };
  const NPC = {
    goat(p) {
      const w = ['#cfc3b0', '#f3ecdd', '#ffffff'];
      p.line(9, 7, 5, 3, 2.4, '#b08a5a').line(5, 3, 3, 7, 2.2, '#8d6a40').line(19, 7, 23, 3, 2.4, '#b08a5a').line(23, 3, 25, 7, 2.2, '#8d6a40');
      p.rect(9.5, 21, 3, 5, '#6b5748').rect(15.5, 21, 3, 5, '#6b5748').ell(14, 18.6, 6.6, 5.2, w);
      p.poly([[7, 15], [21, 15], [23, 20], [14, 24], [5, 20]], '#c2478a').line(6, 19.6, 14, 23, 1, '#ffd36e', true).line(22, 19.6, 14, 23, 1, '#ffd36e', true);
      p.ell(6.6, 10, 2.6, 1.4, w).ell(21.4, 10, 2.6, 1.4, w).ell(14, 10.6, 6.2, 5.8, w).ell(14, 14, 3.6, 2.6, '#f6cdbd').rect(12.6, 13, 1, 1, '#7d5147').rect(14.6, 13, 1, 1, '#7d5147');
      eyes(p, [11, 17], 8.8); p.ell(14, 5.6, 3, 1.8, '#ffffff').poly([[12.6, 16], [15.4, 16], [14, 20]], '#ffffff');
      p.rect(8.8, 8, 4.4, .7, '#d9a13b').rect(14.8, 8, 4.4, .7, '#d9a13b').rect(8.8, 11.4, 4.4, .7, '#d9a13b').rect(14.8, 11.4, 4.4, .7, '#d9a13b').rect(13, 9.4, 2, .7, '#d9a13b');
      p.outline('#46342c');
    },
    marmot(p) {
      const b = ['#a8713a', '#d39a55', '#efc583'];
      p.rect(8.6, 23, 4, 3, '#7d4f28').rect(15.4, 23, 4, 3, '#7d4f28').ell(14, 18.4, 7.4, 6.4, b).rect(9, 15, 10, 8.6, '#3f8f8a').rect(9, 15, 10, 1.2, '#7fcac0').rect(11.4, 18.6, 5.2, 3, '#2d6d6d').rect(12.4, 17.6, 1, 3, '#ffd36e');
      p.ell(7.6, 4.6, 2.2, 2.2, b).ell(20.4, 4.6, 2.2, 2.2, b).ell(14, 9.4, 7.8, 6.2, b).ell(10, 11.6, 3.2, 2.6, '#fbe6bd').ell(18, 11.6, 3.2, 2.6, '#fbe6bd').ell(14, 10.4, 1.6, 1.1, '#4a2b1a').rect(12.7, 12.4, 1.3, 2.2, '#fff').rect(14.2, 12.4, 1.3, 2.2, '#fff');
      eyes(p, [9.8, 18.2], 6.8); p.ell(6.6, 18, 2, 3, b).ell(21.4, 18, 2, 3, b); p.outline('#4a2b1a');
    },
    panda(p) {
      const r = ['#94341f', '#c9512f', '#ea7d4c'];
      p.ell(23, 17, 3.2, 6, r).line(19, 15, 27, 14, 1.4, '#f4d2a0', true).line(19, 19, 27, 18, 1.4, '#f4d2a0', true).line(19, 22.5, 27, 21.6, 1.4, '#f4d2a0', true);
      p.rect(8.8, 21, 3.6, 5, '#3a1f22').rect(14.6, 21, 3.6, 5, '#3a1f22').ell(13.6, 18.4, 6.4, 5.4, r).ell(13.6, 20, 3.4, 3.4, '#4a2326');
      p.ell(6, 5, 2.8, 2.8, '#fff3e0').ell(21.4, 5, 2.8, 2.8, '#fff3e0').ell(6.2, 5.4, 1.4, 1.5, '#c9512f').ell(21.2, 5.4, 1.4, 1.5, '#c9512f').ell(13.6, 9.8, 7.8, 6, r).ell(8.6, 12, 2.8, 2.6, '#fff3e0').ell(18.6, 12, 2.8, 2.6, '#fff3e0').ell(13.6, 12.6, 2.8, 2.2, '#fff3e0').rect(8, 5.6, 2.6, 1.3, '#fff3e0').rect(16.8, 5.6, 2.6, 1.3, '#fff3e0');
      eyes(p, [9.8, 17.4], 7.8); p.rect(12.8, 11, 1.6, 1.1, '#2a1518'); p.ell(8, 17.4, 1.2, 1.2, '#4f9be8').ell(17.6, 19, 1.3, 1.1, '#ffd83d').ell(11, 15.6, 1, 1, '#66c26e'); p.outline('#3a1618');
    },
    yak(p) {
      const b = ['#3f2f33', '#5e474a', '#806264'];
      p.line(9, 8, 3, 5, 2.6, '#efe2c4').line(3, 5, 3, 1.6, 2.2, '#d6c39a').line(23, 8, 29, 5, 2.6, '#efe2c4').line(29, 5, 29, 1.6, 2.2, '#d6c39a');
      p.rect(7, 24, 4, 5, '#2f2226').rect(21, 24, 4, 5, '#2f2226').ell(16, 18, 13, 9, b); for (let i = 0; i < 9; i++) p.poly([[3 + i * 3, 22], [6.4 + i * 3, 22], [4.6 + i * 3, 28 - Math.abs(4 - i) * .4]], i % 2 ? b[0] : b[1]);
      p.poly([[7, 15], [25, 15], [26, 19], [6, 19]], '#d8483f', true).line(6, 17, 26, 17, 1, '#ffd36e', true);
      p.ell(16, 11.4, 7.4, 6.6, b).ell(16, 15, 4.8, 3.2, '#d9b8a5').rect(13.6, 14, 1.2, 1.2, '#6b4640').rect(17.2, 14, 1.2, 1.2, '#6b4640');
      eyes(p, [12.4, 19.6], 9.6); p.poly([[10, 5.4], [22, 5.4], [20, 10], [18, 7.6], [16, 10.4], [14, 7.6], [12, 10]], b[2]); p.outline('#1f1519');
    },
    goose(p) {
      const g = ['#8b97a8', '#c3ccd8', '#eef3f8'];
      p.rect(10.6, 23, 1.6, 3, '#e58a2e').rect(15.8, 23, 1.6, 3, '#e58a2e').rect(9, 25, 4, 1, '#e58a2e').rect(15, 25, 4, 1, '#e58a2e').ell(14, 18.4, 7, 5.8, g).ell(7.6, 18, 2.2, 4.6, g).ell(20.4, 18, 2.2, 4.6, g).rect(10.4, 14, 7.2, 3, '#8a5a34').rect(12, 11, 4, 4, '#5a6270');
      p.ell(14, 8.2, 5, 4.8, '#ffffff').rect(9, 5.2, 10, 1.4, '#39414e', true).ell(14, 11.2, 2.8, 1.7, '#f39a2f').rect(12, 11, 4, .8, '#c96f18');
      p.rect(9, 3.4, 10, 2, '#8a5a34').ell(14, 3.8, 4.8, 2.4, '#a8703f').ell(11.4, 4, 1.9, 1.7, '#bfeaf5').ell(16.6, 4, 1.9, 1.7, '#bfeaf5'); eyes(p, [11.6, 16.4], 7); p.poly([[17, 14], [23, 15.4], [22, 18], [17, 16.6]], '#e2433f'); p.outline('#2c3140');
    },
    cub(p, o) {
      const g = ['#a7adc0', '#d9dde8', '#ffffff'], m = '#5d6479';
      p.ell(22.6, 17, 2.4, 6, g).line(20, 14, 26, 14, 1.2, m, true).line(20, 18, 26, 18, 1.2, m, true);
      p.rect(9, 21.6, 3.4, 4.4, o && o.mitt ? '#ec5f8a' : g[1]).rect(15.4, 21.6, 3.4, 4.4, o && o.mitt ? '#ec5f8a' : g[1]).ell(14, 18.4, 5.8, 5, g).ell(7.4, 4.8, 2.4, 2.4, g).ell(20.6, 4.8, 2.4, 2.4, g).ell(7.4, 5, 1.2, 1.2, m).ell(20.6, 5, 1.2, 1.2, m).ell(14, 9.8, 7.8, 6, g);
      for (const [x, y] of [[11, 5.4], [14, 4.8], [17, 5.4], [10, 17], [17.8, 17.4], [13, 21], [7.6, 9], [20.4, 9]]) p.ell(x, y, .8, .8, m, true);
      p.ell(14, 12.4, 2.8, 2, '#fff').rect(13.2, 11, 1.6, 1.1, '#e07a92').ell(8.6, 12, 1.2, .8, '#f7b2c4').ell(19.4, 12, 1.2, .8, '#f7b2c4'); eyes(p, [10.2, 17.8], 7.6, '#2b4a6b', 2, 2.8); p.outline('#363b52');
    },
    dot(p) { p.ell(10, 8, 3.4, 2.6, '#e8f7ff').ell(18, 8, 3.4, 2.6, '#e8f7ff').ell(14, 14, 6, 6, ['#e0a22b', '#ffd95a', '#fff4b8']).ell(14, 10.6, 4.6, 3, '#4a3a6e').line(12, 8, 10.6, 5, .8, '#4a3a6e').line(16, 8, 17.4, 5, .8, '#4a3a6e'); eyes(p, [12, 16], 11, '#2a2030', 1.6, 2.4); p.ell(14, 15.4, 1, .6, '#c25a3c').outline('#3a2c55'); },
    bunny(p) { p.ell(11, 9, 1.8, 5, '#f5f1ff').ell(17, 9, 1.8, 5, '#f5f1ff').ell(11, 9, .8, 3.4, '#f3b1c4').ell(17, 9, .8, 3.4, '#f3b1c4').ell(14, 20, 5.6, 5, ['#c9c4de', '#f5f1ff', '#fff']).ell(14, 15.4, 5, 4, ['#d9d4ea', '#f5f1ff', '#fff']); eyes(p, [12, 16], 14); p.rect(13.4, 16.4, 1.2, .8, '#e07a92').outline('#4b456b'); },
  };
  const NPCSIZE = { yak: [32, 30] };

  /* a tiny 3x5 (M: 5x5) lettering for signs */
  const GLYPH = { K: '101101110101101', 2: '110001010100111', 8: '111101111101111', 6: '111100111101111', 1: '010110010010111', M: '1000111011101011000110001' };
  const tiny = (p, s, x, y) => { for (const c of s) { const g = GLYPH[c], w = g.length / 5; [...g].forEach((b, i) => b === '1' && p.rect(x + i % w, y + (i / w | 0), 1, 1, '#4a2f1a')); x += w + 1; } };
  /* ---------- props and icons : [w, h, painter(p, option)] ---------- */
  const pine = (p, snow) => { const g = snow ? ['#2c6a63', '#3f8a7a', '#6db5a0'] : ['#256b47', '#3a9159', '#6cc070']; p.rect(12, 31, 4, 6, '#7a4e2e').rect(12, 31, 1.4, 6, '#a06a3e'); for (const [y, w] of [[33, 12], [26, 10.4], [19, 8.4], [12, 6]]) { p.poly([[14 - w, y], [14, y - 13], [14 + w, y]], g[1]).ell(14, y - .4, w, 1.8, g[0]).poly([[14 - w * .75, y - 1.6], [14 - 1, y - 11], [14 - w * .1, y - 2.6]], g[2]); if (snow) p.poly([[14 - w * .5, y - 5.4], [14, y - 13], [14 + w * .5, y - 5.4], [14 + w * .2, y - 6.6], [14, y - 4.4], [14 - w * .25, y - 6.6]], '#f4faff'); } p.outline(snow ? '#1c3f4a' : '#173f33'); };
  const tent = (p, c) => { p.poly([[2, 28], [20, 4], [38, 28]], c[1]).poly([[2, 28], [20, 4], [14, 28]], c[2]).poly([[30, 28], [20, 4], [38, 28]], c[0]).poly([[14, 28], [20, 10], [26, 28]], '#3b2a45').poly([[14, 28], [20, 10], [17, 28]], c[1]).rect(19, 1, 2, 5, '#7a4e2e').poly([[21, 1], [27, 2.6], [21, 4.4]], '#ffd36e').outline('#3b2436'); };
  const crystal = (p, c, x, y, h, w) => p.poly([[x - w, y], [x - w, y - h * .7], [x, y - h], [x + w, y - h * .7], [x + w, y]], c[1]).poly([[x - w, y], [x - w, y - h * .7], [x, y - h], [x - w * .2, y]], c[2]).poly([[x + w * .4, y], [x + w * .3, y - h * .75], [x + w, y - h * .7], [x + w, y]], c[0]);
  const boot = (p, c, x = 0) => p.rect(x + 5, 3, 7, 11, c[1]).rect(x + 5, 3, 2, 11, c[2]).ell(x + 12, 15, 7, 4, c).rect(x + 4, 17, 16, 2.6, '#4a3524').rect(x + 4, 2, 9, 3, '#fff3dc').rect(x + 8, 8, 4, 1, '#fff3dc').rect(x + 9, 11, 4, 1, '#fff3dc');
  const mit = (p, c, t) => { p.ell(12, 11, 6, 7, c).ell(5.6, 12, 2.6, 3.6, c).rect(7, 17, 10, 4, '#fff6e6'); if (t === 'star') p.poly([[12, 6], [13.4, 9.6], [17, 9.8], [14.2, 12], [15.2, 15.6], [12, 13.4], [8.8, 15.6], [9.8, 12], [7, 9.8], [10.6, 9.6]], '#fff'); if (t === 'stripe') p.rect(4, 7, 16, 1.8, '#fff', true).rect(4, 11, 16, 1.8, '#fff', true).rect(4, 15, 16, 1.6, '#fff', true); if (t === 'dot') for (const [x, y] of [[10, 7], [14, 9], [9.6, 11.6], [14, 13.6]]) p.ell(x, y, 1.2, 1.2, '#fff'); if (t === 'heart') p.ell(10.3, 9.6, 2.2, 2, '#fff').ell(13.7, 9.6, 2.2, 2, '#fff').poly([[8.2, 10.4], [15.8, 10.4], [12, 15]], '#fff'); };
  const C = { red: ['#a92a35', '#e2433f', '#ff8573'], blue: ['#2b5bb0', '#4f8fe8', '#9cc8ff'], green: ['#2f7a45', '#55b066', '#9be08f'], yellow: ['#c98d17', '#ffd23f', '#fff09a'], purple: ['#5c3a94', '#8a5fd0', '#c3a3f5'], orange: ['#b8551f', '#ee8a3c', '#ffc27a'], pink: ['#b13a72', '#ec6aa0', '#ffb0cf'], teal: ['#1f7a78', '#3fb5a8', '#9beadb'], ice: ['#6fb3dd', '#aee0f7', '#eefbff'] };
  const flame = (p, x, y, k, t = 0) => p.ell(x, y - 3 * k, 4 * k, 4 * k, '#ff6a3d').poly([[x - 3.8 * k, y - 4 * k], [x + (t % 2 ? 1.5 : -1.5) * k, y - 13 * k], [x + 3.8 * k, y - 4 * k]], '#ff6a3d').ell(x, y - 2.6 * k, 2.6 * k, 3 * k, '#ffb03d').poly([[x - 2.4 * k, y - 3.4 * k], [x + (t % 2 ? -1 : 1) * k, y - 9 * k], [x + 2.4 * k, y - 3.4 * k]], '#ffb03d').ell(x, y - 1.8 * k, 1.3 * k, 1.8 * k, '#fff3b0');
  /* little helpers for the toys below */
  const board = (p, x, y, w, h) => p.rect(x, y, w, h, '#c08a4e').rect(x, y, w, 1.4, '#e3b273').rect(x, y + h - 1.4, w, 1.4, '#8d5f30');
  const mound = (p, x, y) => p.ell(x, y, 8, 4.6, ['#6b4a30', '#94694a', '#b98a63']).ell(x, y - 2, 4.4, 1.7, '#3a261c');
  const moleHead = (p, x, y) => { p.ell(x, y, 4.8, 5, ['#3d3a52', '#5b5674', '#827c9e']).ell(x, y + 1.4, 2.4, 1.6, '#f3c9b8').ell(x, y + .6, 1.3, 1, '#ec6aa0'); eyes(p, [x - 2.4, x + 2.4], y - 2.4, '#1c1828', 1.2, 1.6); };
  const yetiFace = (p, x, y, r) => { p.ell(x, y, r, r * .92, ['#a9c3e2', '#eaf4ff', '#fff']).ell(x, y + r * .15, r * .66, r * .56, '#8fc3ea').ell(x - r * .5, y + r * .4, r * .16, r * .1, '#ff9fc0').ell(x + r * .5, y + r * .4, r * .16, r * .1, '#ff9fc0').rect(x - r * .22, y + r * .36, r * .44, r * .14, '#2a4a78'); eyes(p, [x - r * .3, x + r * .3], y - r * .2, '#1b2b4d', 1.6, 2.4); };
  const foot = (p, x, y, up) => { p.ell(x, y, 4.6, 6, ['#a9c3e2', '#eaf4ff', '#fff']).ell(x, y + .8, 2.6, 3.4, '#8fc3ea'); for (const i of [-1, 0, 1]) p.ell(x + i * 3, y - 6 - (up && i ? 1.4 : 0), 1.7, 1.8, '#8fc3ea'); };
  const PROPS = {
    pine: [28, 38, p => pine(p, false)], pineSnow: [28, 38, p => pine(p, true)],
    bush: [20, 18, p => p.ell(6, 11, 5, 5, C.green).ell(14, 11, 5, 5, C.green).ell(10, 8, 6, 6, C.green).ell(7, 9, 1, 1, '#f26d8f').ell(13, 7, 1, 1, '#f26d8f').ell(11, 13, 1, 1, '#f26d8f').outline('#1d4a35')],
    berrybush: [24, 22, p => { p.ell(7, 14, 6, 6, C.green).ell(17, 14, 6, 6, C.green).ell(12, 9, 7.6, 7, C.green); for (const [x, y] of [[6, 13], [10, 7], [15, 9], [18, 14], [11, 15], [14, 4]]) p.ell(x, y, 1.6, 1.6, ['#8f1d3c', '#e23a5f', '#ff91a6']); p.outline('#1d4a35'); }],
    rock: [20, 16, p => p.ell(10, 9, 8, 6, ['#6c6f86', '#9b9fb5', '#c9cddd']).ell(6, 11, 4.6, 3.6, ['#6c6f86', '#8a8ea6', '#b5b9cc']).outline('#3d3f56')],
    rockSnow: [20, 16, p => p.ell(10, 9, 8, 6, ['#6c7a9c', '#8f9fbf', '#b9c8e0']).ell(9.6, 5.4, 6.8, 3.2, '#f6fbff').outline('#3a4568')],
    tentRed: [40, 30, p => tent(p, C.red)], tentBlue: [40, 30, p => tent(p, C.blue)], tentGreen: [40, 30, p => tent(p, C.green)],
    fire0: [20, 24, p => { p.line(4, 21, 16, 18, 3, '#7a4e2e').line(4, 18, 16, 21, 3, '#9b663c'); flame(p, 10, 18, 1.1, 0); p.outline('#5a2320'); }], fire1: [20, 24, p => { p.line(4, 21, 16, 18, 3, '#7a4e2e').line(4, 18, 16, 21, 3, '#9b663c'); flame(p, 10, 18, 1.1, 1); p.outline('#5a2320'); }],
    crate: [18, 18, p => p.rect(2, 3, 14, 13, '#c08a4e').rect(2, 3, 14, 2, '#e3b273').rect(2, 14, 14, 2, '#8d5f30').line(3, 5, 15, 14, 1.4, '#8d5f30').rect(2, 3, 1.6, 13, '#a87440').rect(14.4, 3, 1.6, 13, '#a87440').outline('#4a2f1a')],
    cauldron: [22, 22, p => p.ell(11, 13, 8, 7, ['#3a3f57', '#565d7c', '#858dad']).ell(11, 8, 7.4, 2.8, '#f08a5a').ell(9, 7.6, 1.6, 1, '#ffd79a').ell(13.4, 8.6, 1.4, .8, '#ffd79a').rect(5, 18, 2, 3, '#3a3f57').rect(15, 18, 2, 3, '#3a3f57').outline('#1f2338')],
    paints: [26, 20, p => { for (const [x, c] of [[2, 'red'], [10, 'yellow'], [18, 'blue']]) p.rect(x, 8, 6.6, 9, '#d9dee8').rect(x, 8, 1.6, 9, '#fff').ell(x + 3.3, 8, 3.3, 1.8, C[c][1]).rect(x + 1, 9, 1.8, 5, C[c][1]); p.outline('#3d3f56'); }],
    gate: [34, 30, p => { p.rect(1, 4, 5, 25, '#8d5f30').rect(28, 4, 5, 25, '#8d5f30').rect(1, 4, 1.6, 25, '#c08a4e').rect(28, 4, 1.6, 25, '#c08a4e').rect(4, 10, 26, 4, '#c08a4e').rect(4, 20, 26, 4, '#c08a4e').line(6, 23, 28, 11, 3, '#a87440').rect(12, 6, 10, 9, '#ffd23f').rect(12, 6, 10, 2, '#fff09a').ell(17, 10, 1.6, 1.6, '#6b4a10').rect(16.4, 10, 1.3, 4, '#6b4a10'); p.outline('#3f2817'); }],
    gateOpen: [34, 30, p => p.rect(1, 4, 5, 25, '#8d5f30').rect(28, 4, 5, 25, '#8d5f30').rect(1, 4, 1.6, 25, '#c08a4e').rect(28, 4, 1.6, 25, '#c08a4e').ell(3.4, 3.4, 2.6, 2.6, C.red).ell(30.4, 3.4, 2.6, 2.6, C.red).outline('#3f2817')],
    sign: [20, 22, p => p.rect(9, 10, 3, 11, '#8d5f30').rect(2, 3, 16, 9, '#e3b273').rect(2, 10.4, 16, 1.6, '#a87440').poly([[6, 9.6], [10, 4.6], [14, 9.6]], '#5b7fae').poly([[8.6, 6.4], [10, 4.6], [11.4, 6.4]], '#fff').outline('#4a2f1a')],
    flags: [48, 18, p => { p.rect(0, 1, 2, 17, '#8d5f30').rect(46, 1, 2, 17, '#8d5f30'); ['blue', 'yellow', 'red', 'green', 'pink', 'orange'].forEach((c, i) => { const y = 3 + Math.sin((i + .5) / 6 * Math.PI) * 4; p.rect(3 + i * 7.2, y, 5.6, 6.4, C[c][1]).rect(3 + i * 7.2, y, 5.6, 1.4, C[c][2]); }); p.outline('#4a2f3a'); }],
    snowman: [22, 28, p => p.ell(11, 20, 7.6, 6.6, ['#a9c3e2', '#e6f2ff', '#fff']).ell(11, 10.6, 5.4, 5, ['#a9c3e2', '#e6f2ff', '#fff']).rect(6.4, 3.8, 9.2, 1.8, '#3b3350').rect(8, 0, 6, 4.4, '#3b3350').rect(8, 3, 6, 1, '#e2433f').rect(8.8, 9, 1.4, 1.6, '#2a2030').rect(12.2, 9, 1.4, 1.6, '#2a2030').poly([[10.6, 11], [16, 12.4], [10.6, 13]], '#ee8a3c').rect(6.6, 14, 9, 1.8, '#4f8fe8').ell(11, 18.4, .8, .8, '#2a2030').ell(11, 21.4, .8, .8, '#2a2030').outline('#5a7198')],
    snowmanBig: [22, 28, p => PROPS.snowman[2](p)],
    mushroom: [16, 16, p => p.rect(6, 8, 4, 6, '#fff1da').ell(8, 7, 6, 4.6, C.red).rect(1, 9, 14, 3, null).rect(6, 9, 4, 5, '#fff1da').ell(5.4, 5.6, 1.1, .9, '#fff').ell(9.6, 5, 1.2, 1, '#fff').outline('#5a1f2a')],
    bell: [18, 26, p => p.rect(1, 2, 2, 23, '#8d5f30').rect(15, 2, 2, 23, '#8d5f30').rect(0, 1, 18, 2.4, '#a87440').ell(9, 9, 4.4, 5, C.yellow).rect(4, 11, 10, 2.6, '#e8b02b').ell(9, 14.6, 1.4, 1.4, '#8d5f30').outline('#4a2f1a')],
    scope: [20, 24, p => p.line(10, 12, 4, 23, 1.6, '#8d5f30').line(10, 12, 16, 23, 1.6, '#8d5f30').line(10, 12, 10, 23, 1.6, '#a87440').line(5, 14, 16, 5, 5, '#4f8fe8').line(14, 6.6, 16.6, 4.4, 6.4, '#ffd23f').outline('#2b2f52')],
    duck: [16, 14, p => p.ell(7, 9, 5.4, 3.6, C.yellow).ell(11, 5.4, 3, 3, C.yellow).rect(13, 5, 3, 1.6, '#ee8a3c').rect(11.4, 4, 1.2, 1.4, '#2a2030').outline('#7a5310')],
    fish: [16, 12, p => p.ell(8, 6, 5, 3.4, C.orange).poly([[4, 6], [0.6, 2.6], [0.6, 9.4]], C.orange[1]).rect(10, 4.6, 1.2, 1.2, '#2a2030').outline('#6b2f14')],
    star: [16, 16, p => p.poly([[8, 1], [10, 5.6], [15, 6], [11.2, 9.2], [12.4, 14.2], [8, 11.4], [3.6, 14.2], [4.8, 9.2], [1, 6], [6, 5.6]], '#ffe169').poly([[8, 1], [8, 11.4], [3.6, 14.2], [4.8, 9.2], [1, 6], [6, 5.6]], '#fff6c0').outline('#b0791c')],
    bridge: [32, 48, p => { p.rect(2, 0, 3, 48, '#8d5f30').rect(27, 0, 3, 48, '#8d5f30'); for (let i = 0; i < 8; i++) p.rect(3, i * 6 + .6, 26, 4.6, '#c98f52').rect(3, i * 6 + .6, 26, 1.2, '#ecbd80').rect(3, i * 6 + 4.4, 26, .9, '#8d5f30'); }],
    bridgeBroken: [32, 48, p => p.rect(2, 0, 3, 9, '#8d5f30').rect(27, 0, 3, 8, '#8d5f30').rect(2, 39, 3, 9, '#8d5f30').rect(27, 40, 3, 8, '#8d5f30').rect(3, 1, 26, 4.6, '#c98f52').rect(3, 1, 26, 1.2, '#ecbd80').rect(3, 43, 26, 4.6, '#c98f52').rect(3, 43, 26, 1.2, '#ecbd80')],
    planks: [24, 20, p => { for (let i = 0; i < 4; i++) p.rect(2 + (i % 2), 4 + i * 3.6, 20, 3, i % 2 ? '#c98f52' : '#dba566').rect(2 + (i % 2), 4 + i * 3.6, 20, .8, '#f3cd97'); p.outline('#4a2f1a'); }],
    crysPink: [18, 26, p => { crystal(p, C.pink, 6, 24, 14, 3.4); crystal(p, C.pink, 12, 24, 21, 4); p.outline('#5a1f4a'); }],
    crysBlue: [18, 26, p => { crystal(p, C.blue, 12, 24, 14, 3.4); crystal(p, C.ice, 6, 24, 21, 4); p.outline('#1f3a6b'); }],
    crysGreen: [18, 26, p => { crystal(p, C.teal, 5, 24, 12, 3); crystal(p, C.green, 11, 24, 19, 4.4); p.outline('#1a4a44'); }],
    singer: [44, 34, p => { p.ell(22, 29, 20, 4.6, ['#4a3a6e', '#6b579a', '#8f7bc0']); crystal(p, C.pink, 8, 28, 16, 4); crystal(p, C.yellow, 17, 28, 23, 4.4); crystal(p, C.blue, 27, 28, 26, 4.6); crystal(p, C.green, 36, 28, 17, 4); p.outline('#251a45'); }],
    altar: [26, 30, (p, k) => { p.ell(13, 25, 11, 4, ['#4a3a6e', '#6b579a', '#8f7bc0']).rect(7, 16, 12, 8, '#7c68ad').rect(7, 16, 12, 1.6, '#a996d8').rect(7, 16, 2.4, 8, '#a996d8'); if (k === 'fire') flame(p, 13, 16, 1); if (k === 'water') p.ell(13, 10, 4.6, 4.6, C.blue).poly([[8.8, 8.6], [13, 0], [17.2, 8.6]], C.blue[1]).ell(11.4, 9.4, 1.2, 2, '#e9fbff'); if (k === 'volt') p.poly([[15, 0], [7, 9], [12, 9], [10, 16], [19, 6], [14, 6]], '#ffd83d').poly([[15, 0], [7, 9], [10, 9]], '#fff3a0'); p.outline('#251a45'); }],
    icewall: [36, 38, p => { p.poly([[1, 37], [2, 8], [8, 3], [14, 7], [20, 1], [27, 6], [33, 4], [35, 37]], C.ice[1]).poly([[1, 37], [2, 8], [8, 3], [9, 37]], C.ice[2]).poly([[27, 37], [27, 6], [33, 4], [35, 37]], C.ice[0]).line(12, 12, 9, 26, 1.4, '#fff').line(20, 7, 18, 18, 1.2, '#fff').line(23, 20, 21, 32, 1.2, '#dff5ff'); p.outline('#3f7fae'); }],
    icewallOpen: [36, 38, p => { p.poly([[1, 37], [1, 26], [4, 22], [7, 37]], C.ice[1]).poly([[29, 37], [32, 21], [35, 25], [35, 37]], C.ice[0]).outline('#3f7fae'); }],
    cdoor: [36, 34, p => { for (const [c, x, h, w] of [[C.pink, 5, 22, 4.4], [C.purple, 31, 22, 4.4], [C.purple, 12, 29, 5], [C.pink, 24, 30, 5], [C.ice, 18, 26, 5]]) crystal(p, c, x, 33, h, w); p.outline('#3a1f5a'); }],
    plane: [58, 40, (p, k) => { p.ell(29, 22, 25, 8, C.red).poly([[4, 22], [1, 8], [9, 9], [14, 18]], C.red[0]).rect(14, 25, 34, 4, '#ffd23f').rect(14, 25, 34, 1.2, '#fff09a').ell(32, 15.4, 6, 4.4, '#bfeaf5').rect(24, 9, 26, 3.4, '#ffd23f').rect(24, 9, 26, 1, '#fff09a').rect(27, 12, 1.4, 14, '#6b4a30').rect(46, 12, 1.4, 14, '#6b4a30').ell(54, 22, 2, 2.6, '#6b4a30').rect(54.6, k === '1' ? 18 : 12, k === '1' ? 3 : 1.8, k === '1' ? 8 : 20, '#d9dee8').ell(18, 33, 3.4, 3.4, '#3b3350').ell(40, 33, 3.4, 3.4, '#3b3350').ell(18, 33, 1.4, 1.4, '#d9dee8').ell(40, 33, 1.4, 1.4, '#d9dee8').outline('#421a28'); }],
    tank: [18, 26, p => p.rect(4, 7, 10, 17, '#4cb7a8').rect(4, 7, 3, 17, '#9fe8d8').rect(12, 7, 2, 17, '#2d8580').ell(9, 7, 5, 2.6, '#6fd0c0').rect(7.4, 2, 3.4, 4, '#dfe7ee').rect(5, 1, 8, 2, '#e2433f').rect(4, 13, 10, 4, '#fff').outline('#1d4a4f')],
    lift: [34, 40, p => p.rect(1, 2, 32, 2, '#4a4f66').rect(16, 2, 2, 9, '#6c718c').rect(4, 11, 26, 20, '#ffd23f').rect(4, 11, 26, 3, '#fff09a').rect(4, 28, 26, 3, '#c98d17').rect(7, 16, 8, 8, '#bfeaf5').rect(19, 16, 8, 8, '#bfeaf5').outline('#4a3510')],
    steps: [32, 46, (p, k) => { for (let i = 0; i < 7; i++) if (k !== 'broken' || i > 5) p.rect(3, i * 6.4 + 1, 26, 5, C.ice[1]).rect(3, i * 6.4 + 1, 26, 1.4, '#fff').rect(3, i * 6.4 + 5, 26, 1, C.ice[0]); }],
    lamp: [16, 26, (p, k) => p.rect(7, 9, 2, 16, '#6c718c').ell(8, 7, 5, 5, k === 'on' ? ['#ffb03d', '#ffe169', '#fffbe0'] : ['#4a4f66', '#6c718c', '#9aa0bd']).rect(4, 1, 8, 1.6, '#4a4f66').outline('#22253a')],
    hut: [56, 50, p => { p.rect(7, 24, 42, 24, '#b98253').rect(7, 24, 42, 2, '#8d5f30'); for (let i = 0; i < 5; i++) p.rect(7, 28 + i * 4.4, 42, 1, '#8d5f30'); p.poly([[1, 26], [28, 3], [55, 26]], '#f1f8ff').poly([[28, 3], [55, 26], [36, 26]], '#c3d8ee').rect(23, 33, 10, 15, '#5c3a2a').rect(23, 33, 2, 15, '#7c5238').ell(31, 41, .9, .9, '#ffd23f').rect(11, 31, 8, 7, '#ffe9a0').rect(37, 31, 8, 7, '#ffe9a0').rect(14.6, 31, 1, 7, '#8d5f30').rect(40.6, 31, 1, 7, '#8d5f30').rect(40, 6, 5, 10, '#8a6a68').rect(39.4, 5, 6.2, 2.4, '#fff').outline('#3f2817'); }],
    flower: [10, 12, (p, k) => { const c = C[k || 'pink']; p.rect(4.6, 6, 1, 6, '#3a9159'); for (const [x, y] of [[3, 3.6], [7, 3.6], [5, 2], [3.8, 6], [6.2, 6]]) p.ell(x, y, 1.7, 1.7, c[1]); p.ell(5, 4.2, 1.2, 1.2, '#fff09a'); }],
    peak: [40, 34, p => p.ell(20, 27, 17, 6, ['#a9c3e2', '#e9f4ff', '#fff']).ell(20, 20, 11, 8, ['#a9c3e2', '#f2f9ff', '#fff']).outline('#7d9cc4')],
    flagpole: [36, 48, (p, k) => { p.rect(8, 3, 2.4, 43, '#8d5f30').rect(8, 3, .9, 43, '#c08a4e').ell(9, 2.6, 2.2, 2.2, '#ffd23f').outline('#3f2817'); }],
    peakflag: [28, 28, p => p.poly([[1, 25], [14, 3], [27, 25]], '#8396c2').poly([[14, 3], [27, 25], [15, 25]], '#5f6f9d').poly([[8.7, 12], [14, 3], [19.3, 12], [16.4, 10.6], [14, 13.6], [11.4, 10.6]], '#fff').outline('#352a58')],
    sun: [28, 28, p => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p.line(14, 14, 14 + Math.cos(a) * 11.4, 14 + Math.sin(a) * 11.4, 3, '#ffb03d'); } p.ell(14, 14, 7.6, 7.6, C.yellow).rect(11, 12, 1.4, 2.2, '#5a3a10').rect(15.6, 12, 1.4, 2.2, '#5a3a10').line(12, 16.6, 14, 17.8, 1, '#5a3a10').line(14, 17.8, 16, 16.6, 1, '#5a3a10').outline('#8a4a10'); }],
    shopTent: [44, 38, p => { p.poly([[3, 36], [22, 10], [41, 36]], C.pink[1]).poly([[3, 36], [22, 10], [15, 36]], C.pink[2]).poly([[32, 36], [22, 10], [41, 36]], C.pink[0]).poly([[14, 36], [22, 16], [29, 36]], '#5a2350').rect(20, 25, 4, 6, '#ffd36e').rect(18, 26, 8, 2, '#ffd36e').poly([[22, 0], [24, 4.6], [29, 5], [25.2, 8.2], [26.4, 13], [22, 10.4], [17.6, 13], [18.8, 8.2], [15, 5], [20, 4.6]], '#ffe169').outline('#4a1c3a'); }],
    wearhat: [16, 14, (p, k) => { HATS[k](p, k === 'bow' ? 4.6 : 8, 9); p.outline('#352a58'); }],
    wear: [24, 22, (p, k) => { if (HATS[k]) HATS[k](p, k === 'bow' ? 8.6 : 12, k === 'wizard' ? 13 : 11.6); if (k === 'shades') p.rect(2, 7, 8.6, 7, '#ec3f7a').rect(13.4, 7, 8.6, 7, '#ec3f7a').rect(10, 8.4, 4, 1.6, '#ec3f7a').rect(3.4, 8.4, 5.8, 4.2, '#2a2440').rect(14.8, 8.4, 5.8, 4.2, '#2a2440').rect(4, 8.6, 1.6, 1.6, '#fff').rect(15.4, 8.6, 1.6, 1.6, '#fff'); if (k === 'scarf') { RAIN.forEach((c, i) => p.rect(3 + i * 3, 5, 3, 5, c)); RAIN.slice(0, 5).forEach((c, i) => p.rect(4, 10 + i * 2, 5, 2, c)); } if (k === 'cape') cape(p, [[8, 3], [16, 3], [22, 19], [2, 19]], 12, 11); p.outline('#352a58'); }],
    ladder: [32, 52, p => { for (const x of [6, 23]) p.rect(x, 0, 3, 52, '#c9ced9').rect(x, 0, 1, 52, '#ffffff'); for (let i = 0; i < 9; i++) p.rect(9, i * 5.8 + 1.4, 14, 2.2, '#aab2c4').rect(9, i * 5.8 + 1.4, 14, .9, '#eef2f8'); p.outline('#2c3557'); }],
    k2sign: [40, 32, p => { p.rect(6, 14, 3, 17, '#8d5f30').rect(31, 14, 3, 17, '#8d5f30').rect(1, 2, 38, 18, '#e3b273').rect(1, 2, 38, 1.6, '#f7d6a2').rect(1, 18, 38, 2, '#a87440'); tiny(p, 'K2', 16, 4); tiny(p, '8611M', 10, 11); p.outline('#4a2f1a'); }],
    /* toys: things that react when Pihe comes near. The part after ':' is the state */
    gramo: [26, 32, (p, k) => { const t = k === 'off' ? 0 : +k; board(p, 4, 19, 18, 10); p.rect(6, 29, 3, 2, '#8d5f30').rect(17, 29, 3, 2, '#8d5f30').ell(11, 18, 7, 2, '#2a2440').ell(11, 18, 2, .8, t % 2 ? '#ffd23f' : '#ec6aa0').line(18, 18, 18, 11, 1.8, '#c98d17').poly([[17, 12], [8, 2 + t], [21, 0], [25, 9 - t], [20, 13]], C.yellow[1]).poly([[17, 12], [8, 2 + t], [14, 1]], C.yellow[2]).ell(16.4, 3.6, 7.4, 3, C.yellow[0]).ell(16.4, 3.8, 5.4, 1.9, '#7a4a12').rect(11, 22, 4, 4, C.red[1]).outline('#4a2f1a'); }],
    mill: [48, 58, (p, k) => { p.poly([[15, 56], [18, 22], [30, 22], [33, 56]], '#f5ead2').poly([[27, 56], [26, 22], [30, 22], [33, 56]], '#d9c49c').poly([[15, 24], [24, 11], [33, 24]], C.red[1]).poly([[24, 11], [33, 24], [27, 24]], C.red[0]).rect(21, 45, 6, 11, '#8d5f30').rect(21, 45, 1.6, 11, '#c08a4e').rect(21.6, 32, 5, 5, k === 'off' ? '#5b7fae' : '#ffe169'); const r = k === '1' ? Math.PI / 4 : k === 'off' ? .3 : 0; for (let i = 0; i < 4; i++) { const a = r + i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), q = (u, v) => [24 + u * c - v * s, 21 + u * s + v * c]; p.poly([q(4, 0), q(19, 0), q(19, 6), q(6, 5)], ['#ffffff', '#ffd9e6', '#ffffff', '#d5e8ff'][i]).line(24, 21, ...q(19, 0), 1.6, '#8d5f30'); } p.ell(24, 21, 2.4, 2.4, C.yellow).rect(36, 44, 2, 12, '#6c718c'); if (k === 'off') p.line(37, 45, 42, 40, 1.8, '#8d5f30').ell(42, 40, 2, 2, C.red); else p.line(37, 45, 43, 48, 1.8, '#8d5f30').ell(43, 48, 2, 2, C.green); p.outline('#4a2f1a'); }],
    mole: [56, 24, (p, k) => { const at = +k; for (let i = 0; i < 3; i++) { const x = 9 + i * 19; mound(p, x, 18); if ((at < 3 && i === [0, 2, 1][at]) || (at === 3 && i === 1)) { moleHead(p, x, at === 3 ? 10.6 : 12.6); p.ell(x, 19.4, 6, 2.6, ['#6b4a30', '#94694a', '#b98a63']); } } if (at === 3) { p.line(34, 14, 36, 8, 1, '#3a9159'); for (const [x, y] of [[34, 6], [38, 6], [36, 4], [36, 8]]) p.ell(x, y, 1.6, 1.6, C.pink[1]); p.ell(36, 6, 1.2, 1.2, '#ffd23f'); } p.outline('#33211a'); }],
    frog: [22, 18, (p, k) => { p.ell(11, 14.4, 10, 3.2, ['#2f7a45', '#4c9e58', '#7cc766']); const y = k === 'jump' ? 7 : 10; p.ell(5.6, y + 2, 2.6, 2.4, C.green).ell(16.4, y + 2, 2.6, 2.4, C.green).ell(11, y, 6, 4.4, C.green).ell(7.8, y - 4, 2.2, 2.2, C.green).ell(14.2, y - 4, 2.2, 2.2, C.green).rect(7.2, y - 4.8, 1.4, 1.8, '#1d2a20').rect(13.6, y - 4.8, 1.4, 1.8, '#1d2a20').rect(8, y + .6, 6, 1, '#1d4a35'); if (k === 'jump') p.ell(11, y + 1.6, 2, 1.4, '#ec6aa0'); p.outline('#1d4a35'); }],
    lever: [22, 24, (p, k) => { board(p, 3, 15, 16, 7); if (k === 'on') p.line(11, 16, 17, 6, 2.4, '#d9dee8').ell(17, 5.4, 3, 3, C.green); else p.line(11, 16, 5, 6, 2.4, '#9aa0bd').ell(5, 5.4, 3, 3, C.red); p.ell(11, 16, 3, 2, '#6c718c').outline('#1a1232'); }],
    egg: [28, 28, (p, k) => { p.ell(14, 25, 11, 2.6, ['#8d5f30', '#c08a4e', '#e3b273']); if (k === '3') { p.poly([[8, 17], [1, 12], [3, 19]], C.pink[1]).poly([[20, 17], [27, 12], [25, 19]], C.pink[1]).ell(14, 18, 6, 6, C.teal).ell(14, 19.4, 3.4, 4, '#fff3c4').ell(14, 9.6, 7, 6, C.teal).poly([[8, 5], [8.6, .6], [11, 4]], '#ffd23f').poly([[20, 5], [19.4, .6], [17, 4]], '#ffd23f').ell(14, 12.4, 4, 2.2, C.teal[2]).ell(8.6, 11, 1.3, .9, '#ffb0cf').ell(19.4, 11, 1.3, .9, '#ffb0cf').rect(12.4, 13, 3.2, .9, '#1a4a44'); eyes(p, [10.8, 17.2], 7.4, '#16323a', 2, 2.8); p.poly([[5, 20], [7.6, 22.6], [10, 20], [12.6, 22.6], [15, 20], [17.6, 22.6], [20, 20], [23, 22], [20, 26.6], [8, 26.6]], '#fff3dc'); } else { p.ell(14, 15.4, 8, 10, ['#d9b9d8', '#fff3dc', '#ffffff']); for (const [x, y, c] of [[10, 11, 'pink'], [17, 9, 'teal'], [18, 17, 'yellow'], [11, 19, 'blue'], [14.4, 14.4, 'purple']]) p.ell(x, y, 1.8, 1.8, C[c][1]); if (k > 0) p.line(8, 12, 11, 14, 1, '#6b4a5a').line(11, 14, 13, 11, 1, '#6b4a5a').line(13, 11, 16, 14, 1, '#6b4a5a'); if (k > 1) p.line(16, 14, 18, 11, 1, '#6b4a5a').line(18, 11, 21, 14, 1, '#6b4a5a').line(12, 18, 15, 21, 1, '#6b4a5a').line(15, 21, 17, 18, 1, '#6b4a5a'); } p.outline('#3a1f4a'); }],
    bat: [30, 26, (p, k) => { if (k === 'fly' || k === 'fly2') { const u = k === 'fly' ? 0 : 5; p.poly([[13, 12], [1, 4 + u], [3, 12 + u], [7, 11 + u / 2], [9, 16]], '#8a5fd0').poly([[17, 12], [29, 4 + u], [27, 12 + u], [23, 11 + u / 2], [21, 16]], '#8a5fd0').ell(15, 13, 5, 5, C.purple).poly([[11, 9], [11, 4], [14, 8]], C.purple[1]).poly([[19, 9], [19, 4], [16, 8]], C.purple[1]); eyes(p, [13, 17], 11, '#1c1230', 1.6, 2.4); p.rect(13.6, 15, 2.8, 1, '#fff'); } else { p.rect(3, 1, 3, 24, '#5c4b90').rect(3, 1, 22, 3, '#7f6cb8').ell(17, 11, 4.6, 6, C.purple).poly([[12.4, 6], [17, 4], [15.4, 17], [12, 13]], C.purple[0]).poly([[21.6, 6], [17, 4], [18.6, 17], [22, 13]], C.purple[0]).ell(17, 18, 4.4, 3.8, C.purple).poly([[13.4, 20], [13, 24.4], [16, 21.6]], C.purple[1]).poly([[20.6, 20], [21, 24.4], [18, 21.6]], C.purple[1]).rect(14.2, 17.6, 2, .9, '#1c1230').rect(18, 17.6, 2, .9, '#1c1230'); } p.outline('#1a1232'); }],
    penguin: [24, 26, (p, k) => { if (k === 'slide') p.ell(11, 18, 9, 5, ['#1f2c4d', '#33456f', '#5a70a0']).ell(12, 20.4, 8, 3, '#fff').ell(19, 15, 4.4, 4.4, ['#1f2c4d', '#33456f', '#5a70a0']).ell(20.4, 16, 2.6, 2.4, '#fff').rect(22, 15.4, 2, 1.6, '#ee8a3c').rect(19.4, 13.6, 1.6, 2, '#1b2030').poly([[8, 14], [3, 8], [12, 13]], '#33456f').rect(1, 17, 3, 2, '#ee8a3c').outline('#141c34'); else { p.ell(8.6, 24, 3, 1.4, '#ee8a3c').ell(15.4, 24, 3, 1.4, '#ee8a3c').ell(3.8, 15, 2, 5, '#33456f').ell(20.2, 15, 2, 5, '#33456f').ell(12, 14, 7.6, 10, ['#1f2c4d', '#33456f', '#5a70a0']).ell(12, 17, 5.4, 6.6, '#fff').ell(9.4, 9, 2.8, 2.8, '#fff').ell(14.6, 9, 2.8, 2.8, '#fff').poly([[10, 10.4], [14, 10.4], [12, 13.4]], '#ee8a3c').rect(6, 13.4, 12, 2, C.pink[1]).rect(7, 14, 2.4, 5, C.pink[1]); eyes(p, [10, 14], 7.6, '#1b2030', 1.6, 2.2); p.outline('#141c34'); } }],
    igloo: [46, 34, (p, k) => { p.ell(23, 30, 21, 26, ['#9fc4e4', '#d9ecfa', '#ffffff']).rect(0, 31, 46, 20, null); for (const y of [12, 19, 26]) p.line(4, y, 42, y, .8, '#a3c6e2', true); for (const [x, y] of [[14, 6], [26, 6], [9, 13], [20, 13], [33, 13], [7, 20], [38, 20], [40, 27], [5, 27]]) p.rect(x, y, .9, 6, '#a3c6e2', true); p.ell(23, 31, 10, 12, ['#7fa9cc', '#b9d8f0', '#e6f4ff']).ell(23, 32, 7.6, 9.6, '#1b2b4d').rect(0, 31.4, 46, 3, null); if (k === '1') eyes(p, [20, 26], 25, '#ffe169', 2.2, 2.2); if (k === '2') { eyes(p, [20, 26], 23, '#ffe169', 2.2, 2.2); p.rect(20, 28, 6, 1.4, '#ff8fa8'); } if (k === '3') yetiFace(p, 23, 24.6, 7.4); p.outline('#3f5f8a'); }],
    aurora: [28, 32, (p, k) => { board(p, 4, 20, 20, 10); p.rect(8, 23, 5, 4, k === 'off' ? '#5d5a7a' : '#5ff0b4').rect(15, 23, 5, 4, k === 'off' ? '#5d5a7a' : '#ff8fd0').line(23, 24, 26, k === 'off' ? 18 : 27, 1.8, '#d9dee8').ell(26, k === 'off' ? 17 : 27.6, 1.8, 1.8, k === 'off' ? C.red : C.green).rect(12, 14, 4, 6, '#6c718c').ell(14, 9.4, 7.4, 7.4, k === 'off' ? ['#3a4568', '#5d6a94', '#8f9fc8'] : k === '0' ? ['#2fb58a', '#5ff0b4', '#d8fff0'] : ['#b04fb8', '#ff8fd0', '#ffe3f5']).ell(11.6, 6.6, 1.8, 1.8, '#fff').outline('#1b2240'); }],
    feet: [48, 40, (p, k) => { if (k === '3') { p.poly([[2, 38], [14, 14], [26, 38]], C.green[1]).poly([[2, 38], [14, 14], [9, 38]], C.green[2]).ell(32, 27, 11, 11, ['#a9c3e2', '#eaf4ff', '#fff']).ell(32, 29, 6, 6.4, '#8fc3ea').ell(44, 14, 3, 6, ['#a9c3e2', '#eaf4ff', '#fff']).line(40, 22, 44, 15, 4, '#eaf4ff'); yetiFace(p, 32, 12, 9.4); p.ell(26, 37, 5, 2.6, '#8fc3ea').ell(38, 37, 5, 2.6, '#8fc3ea'); } else { p.poly([[2, 38], [24, 4], [46, 38]], C.green[1]).poly([[2, 38], [24, 4], [17, 38]], C.green[2]).poly([[35, 38], [24, 4], [46, 38]], C.green[0]).poly([[12, 38], [24, 14], [36, 38]], '#26304d').rect(23, 1, 2, 5, '#7a4e2e'); foot(p, 18.6, 33, k === '1'); foot(p, 29.4, 33, k !== '0'); } p.rect(0, 39.4, 48, 1, null).outline('#22304a'); }],
    owl: [22, 32, (p, k) => { p.rect(8, 20, 6, 11, '#8d5f30').rect(8, 20, 2, 11, '#c08a4e').ell(11, 20.6, 6, 2, '#e3b273').ell(11, 13.4, 6.6, 7.6, ['#6b4a30', '#a8784e', '#d9a877']).ell(11, 16, 4, 4.4, '#f5e3c4'); const f = k === 'turn' ? 1 : 0; p.poly([[5, 6], [5.4, 1], [9, 4.6]], '#a8784e').poly([[17, 6], [16.6, 1], [13, 4.6]], '#a8784e').ell(8.2, 9 + f, 3, 3, '#fff6e0').ell(13.8, 9 + f, 3, 3, '#fff6e0'); if (f) p.rect(6.8, 10, 3, .9, '#2a2030').rect(12.4, 10, 3, .9, '#2a2030').ell(3.6, 11, 1.8, 5, '#6b4a30').ell(18.4, 11, 1.8, 5, '#6b4a30'); else p.ell(8.4, 9, 1.4, 1.6, '#2a2030').ell(13.6, 9, 1.4, 1.6, '#2a2030'); p.poly([[10, 11], [12, 11], [11, 13.4]], '#ee8a3c').outline('#33211a'); }],
    balloon: [44, 62, (p, k) => { const n = +k, r = [0, 7, 12, 18][n], cy = n === 3 ? 20 : 44 - r; if (n) { p.ell(22, cy, r, r * 1.05, C.red); for (const [i, c] of [[-.62, 'yellow'], [0, 'blue'], [.62, 'green']]) p.ell(22 + i * r, cy, r * .2, r * (i ? .82 : 1.04), C[c], true); p.poly([[22 - r * .5, cy + r * .84], [22 + r * .5, cy + r * .84], [25, 46], [19, 46]], C.red[1]); } else p.ell(20, 57, 17, 3.4, C.red).ell(10, 56, 6, 2.4, C.yellow).ell(27, 56, 6, 2.2, C.blue); const by = n === 3 ? 46 : 48; p.line(17, by - 4, 17, by + 2, 1, '#6b4a30').line(27, by - 4, 27, by + 2, 1, '#6b4a30').rect(15, by, 14, 10, '#c98f52').rect(15, by, 14, 2, '#ecbd80'); for (let i = 0; i < 4; i++) p.rect(16 + i * 3.4, by + 3 + (i % 2) * 3, 3, 2, '#a87440'); p.outline('#4a2030'); }],
    lamb: [30, 24, (p, k) => { for (const [x, y, r] of [[8, 14, 6], [15, 10, 7], [22, 14, 6], [15, 16, 7]]) p.ell(x, y, r, r * .86, ['#c4ddf8', '#ffffff', '#ffffff']); const y = k === 'baa' ? 10 : 12; p.ell(24, y, 4.4, 4.6, ['#8d7f9c', '#c9bdd6', '#e6dcf0']).ell(24, y - 4, 3.6, 2.2, '#fff').ell(20, y - .6, 2, 1.2, '#c9bdd6').ell(28, y - .6, 1.6, 1.2, '#c9bdd6').rect(22, y - .8, 1.4, 1.8, '#2a2030').rect(25.4, y - .8, 1.4, 1.8, '#2a2030'); if (k === 'baa') p.ell(24.2, y + 2.8, 1.5, 1.3, '#b0435f'); else p.rect(23, y + 2.4, 2.4, .7, '#5d4b6e'); p.outline('#7d9cc4'); }],
    garland: [50, 24, (p, k) => { p.rect(1, 2, 2, 21, '#8d5f30').rect(47, 2, 2, 21, '#8d5f30'); if (k === 'off') p.ell(4, 20, 4, 2.6, C.blue).ell(9, 21, 4, 2, C.yellow).ell(14, 21, 4, 1.8, C.red).line(42, 14, 46, 10, 1.6, '#d9dee8'); else ['blue', 'yellow', 'red', 'green', 'pink', 'orange'].forEach((c, i) => { const y = 3 + Math.sin((i + .5) / 6 * Math.PI) * 4, w = k === '1' ? 1.4 : -1; p.rect(3 + i * 7.3, y, 7.3, .9, '#6b4a30').poly([[4 + i * 7.3, y + .9], [9.6 + i * 7.3, y + .9], [9.6 + i * 7.3 + w, y + 8], [4 + i * 7.3 + w, y + 8]], C[c][1]).rect(4 + i * 7.3, y + .9, 5.6, 1.4, C[c][2]); }); p.outline('#3f2817'); }],
    /* the meals in the hut: 'name-bites', from 0 (full plate) to 4 (empty) */
    food: [40, 26, (p, k) => { const [n, b] = k.split('-'), left = 4 - b, has = i => i < left; p.ell(20, 19, 18, 6, ['#a9b6d4', '#e9eefa', '#fff']).ell(20, 18.4, 13, 3.8, '#d3dcf0');
      if (n === 'dumpling') [[20, 9], [28, 14], [12, 14], [20, 16]].map((q, i) => [q, i]).filter(q => has(3 - q[1])).forEach(([[x, y]]) => p.ell(x, y, 6, 5.4, ['#d9a860', '#f3d9a4', '#fff3d4']).ell(x, y - 2.6, 3.6, 2, '#6b4030').ell(x - 1.4, y - 3, .8, .6, '#fff').ell(x + 1.6, y - 2.4, .7, .5, '#fff'));
      if (n === 'pasta') { [[20, 16, 13, 5], [20, 13.6, 10.6, 5], [20, 11, 8, 4.6]].forEach(([x, y, a, h], i) => { if (!has(i)) return; p.ell(x, y, a, h, ['#d99a2e', '#ffd36e', '#fff0b0']); for (let j = -2; j <= 2; j++) p.line(x + j * a * .36 - 2, y - h * .5, x + j * a * .36 + 2, y + h * .4, .9, '#e0a22b', true); }); if (has(3)) p.ell(20, 7.4, 6, 3.4, C.red).ell(17.6, 5.6, 2, 1.8, ['#6b3a22', '#94532f', '#b9744a']).ell(22.4, 6, 2, 1.8, ['#6b3a22', '#94532f', '#b9744a']).ell(20, 4.4, 1.2, .8, '#55b066'); }
      if (n === 'fries') { if (has(3)) for (const [x, y, d] of [[6, 5, 1], [11, 3, 0], [15, 6, -1]]) p.line(x, y, x + d * 2 + 1, 16, 2.4, '#ffd23f').line(x - .6, y, x + d * 2 + .4, 16, .7, '#fff09a'); if (has(2)) for (const [x, y, d] of [[8, 8, 1], [13, 7, 0], [4, 10, 1]]) p.line(x, y, x + d * 2 + 1, 18, 2.4, '#f7bd2f').line(x - .6, y, x + d * 2 + .4, 18, .7, '#ffe98a'); const M = ['#a8601f', '#d98a35', '#f5b862']; if (has(1)) p.ell(30, 12.6, 6, 5.4, M).ell(31, 11, 1, .8, '#ffe0a0').ell(29, 15, 1, .8, '#a8601f'); if (has(0)) p.ell(24, 14.6, 6.4, 5, M).ell(23, 13, 1, .8, '#ffe0a0').ell(25, 16.6, 1, .8, '#a8601f').poly([[20, 9], [25, 9], [22.4, 12.6]], '#fff09a'); }
      if (n === 'pancake') [[20, 17], [20, 14], [20, 11], [20, 8]].forEach(([x, y], i) => { if (!has(i)) return; p.ell(x, y, 12 - i, 3.8, ['#b9742e', '#eeb45e', '#ffdc9a']); if (i === left - 1) p.ell(x, y - .8, 7, 1.8, C.red[1]).ell(x - 2, y - 1.2, 2, .7, C.red[2]).ell(x + 5, y + 1.8, 1.6, 1.8, C.red[1]); });
      p.outline('#4a3a5e'); }],
    /* gear + ui icons */
    iBag: [28, 28, p => { p.line(10, 6, 10, 3, 2.4, '#8d5f30').line(10, 3, 18, 3, 2.4, '#8d5f30').line(18, 3, 18, 6, 2.4, '#8d5f30').rect(5, 6, 18, 20, C.orange[1]).ell(14, 7, 9, 4, C.orange[1]).rect(5, 7, 4, 19, C.orange[2]).rect(20, 8, 3, 18, C.orange[0]).rect(1.6, 14, 4, 10, C.teal[1]).rect(22.4, 14, 4, 10, C.teal[1]).rect(5, 11, 18, 3, '#8d4a1c').rect(12, 10, 4, 6, '#ffd23f').rect(8, 17.4, 12, 6.6, C.orange[2]).rect(8, 17.4, 12, 1.6, '#8d4a1c').outline('#4a2412'); }],
    iBoots: [26, 22, p => { boot(p, C.orange, 2); p.outline('#4a2412'); }],
    iRope: [24, 24, p => { p.ell(12, 12, 10, 10, C.yellow).ell(12, 12, 7.6, 7.6, '#8d5f1a').ell(12, 12, 6.8, 6.8, C.yellow).ell(12, 12, 4, 4, '#8d5f1a').ell(12, 12, 3.2, 3.2, null).line(18, 18, 22, 22, 2.6, '#ffd23f').outline('#5a3a10'); }],
    iCoat: [26, 24, (p, k) => { const c = COATS[k] || C.pink; p.poly([[8, 3], [18, 3], [25, 8], [22, 14], [19, 12], [19, 22], [7, 22], [7, 12], [4, 14], [1, 8]], c[1]).poly([[8, 3], [13, 3], [13, 22], [7, 22], [7, 12], [4, 14], [1, 8]], c[2]).rect(12.4, 6, 1.4, 16, c[0]).ell(13, 4, 5, 2, '#fff3dc').ell(16, 12, .9, .9, '#fff3dc').ell(16, 17, .9, .9, '#fff3dc').outline('#4a2340'); }],
    iTank: [18, 26, p => PROPS.tank[2](p)], iLamp: [18, 24, p => p.rect(5, 2, 8, 2, '#8d5f30').rect(4, 6, 10, 13, '#fff09a').ell(9, 13, 2.8, 4, '#ffb03d').rect(3, 4, 12, 2.6, '#4a4f66').rect(3, 18, 12, 3, '#4a4f66').rect(3, 6, 1.4, 13, '#6c718c').rect(13.6, 6, 1.4, 13, '#6c718c').outline('#22253a')],
    iTalk: [28, 24, p => { p.ell(14, 10, 12, 8.4, '#fff').poly([[7, 15], [6, 23], [14, 17]], '#fff'); for (const x of [8.6, 14, 19.4]) p.ell(x, 10, 1.7, 1.7, '#5d4b8e'); p.outline('#352a58'); }],
    iPaw: [26, 26, p => { const c = ['#8d7cc0', '#fff', '#fff']; p.ell(13, 17, 6.4, 5.4, '#fff').ell(5, 11, 2.6, 3.2, '#fff').ell(21, 11, 2.6, 3.2, '#fff').ell(10, 6, 2.6, 3.4, '#fff').ell(16.6, 6, 2.6, 3.4, '#fff').outline('#352a58'); }],
    iHand: [26, 30, p => p.rect(9, 2, 5, 16, '#ffe2c8').rect(14, 9, 4, 9, '#ffe2c8').rect(18, 10, 4, 9, '#ffe2c8').ell(14.6, 20, 8, 7, '#ffe2c8').line(8, 22, 4, 15, 4, '#ffe2c8').rect(9, 2, 1.6, 14, '#fff').outline('#5a3426')],
    iGear: [24, 24, p => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p.line(12, 12, 12 + Math.cos(a) * 9.4, 12 + Math.sin(a) * 9.4, 4.4, '#fff'); } p.ell(12, 12, 7.4, 7.4, '#fff').ell(12, 12, 3.4, 3.4, '#5d4b8e').outline('#352a58'); }],
    iX: [20, 20, p => p.line(4, 4, 16, 16, 4, '#fff').line(16, 4, 4, 16, 4, '#fff').outline('#6b1f35')],
    iPlay: [24, 24, p => p.poly([[5, 2], [21, 12], [5, 22]], '#fff').outline('#1d5a35')],
    iRedo: [24, 24, p => { p.ell(12, 13, 9, 9, '#fff').ell(12, 13, 5, 5, null).rect(12, 2, 11, 10, null).poly([[12, 0], [20, 6], [12, 12]], '#fff').outline('#352a58'); }],
    iOk: [24, 22, p => p.line(4, 11, 10, 17, 4.6, '#fff').line(10, 17, 20, 5, 4.6, '#fff').outline('#1d5a35')],
    iNote: [22, 24, p => p.ell(6, 19, 4, 3, '#fff').ell(17, 17, 4, 3, '#fff').rect(8, 4, 2.4, 15, '#fff').rect(18.6, 2, 2.4, 15, '#fff').poly([[8, 4], [21, 1], [21, 6], [8, 9]], '#fff').outline('#352a58')],
    iVoice: [28, 24, p => p.rect(2, 8, 6, 8, '#fff').poly([[7, 8], [15, 1], [15, 23], [7, 16]], '#fff').line(19, 8, 20.6, 12, 2, '#fff').line(20.6, 12, 19, 16, 2, '#fff').line(23, 5, 25.6, 12, 2, '#fff').line(25.6, 12, 23, 19, 2, '#fff').outline('#352a58')],
    iSub: [28, 22, p => p.rect(2, 2, 24, 18, '#fff').rect(5, 11, 11, 2, '#5d4b8e').rect(18, 11, 5, 2, '#5d4b8e').rect(5, 15, 5, 2, '#5d4b8e').rect(12, 15, 11, 2, '#5d4b8e').outline('#352a58')],
    berry: [16, 16, p => p.ell(8, 9.4, 5.8, 5.6, ['#8f1d3c', '#e23a5f', '#ff91a6']).poly([[8, 5], [4, 1.6], [8, 2.6], [12, 1.6]], '#3a9159').rect(7.5, 1, 1, 3, '#3a9159').outline('#4a0f24')],
    basket: [44, 28, p => { p.poly([[2, 8], [42, 8], [37, 27], [7, 27]], '#c98f52'); for (let y = 0; y < 4; y++) for (let x = 0; x < 11; x++) if ((x + y) % 2) p.rect(2 + x * 3.8, 9 + y * 4.6, 3.8, 4.4, '#a87440', true); p.rect(1, 6, 42, 4, '#e3b273').outline('#4a2f1a'); }],
    bucket: [28, 30, (p, k) => { const c = C[k]; p.poly([[3, 8], [25, 8], [22, 28], [6, 28]], '#d9dee8').poly([[3, 8], [9, 8], [10, 28], [6, 28]], '#fff').ell(14, 8, 11, 4, c).poly([[18, 10], [23, 10], [22, 20], [20, 23], [18, 20]], c[1]).outline('#3d3f56'); }],
    boot: [24, 22, (p, k) => { boot(p, C[k]); p.outline('#3a2418'); }], mitten: [22, 24, (p, k) => { const [c, t] = k.split('-'); mit(p, C[c], t); p.outline('#3a2440'); }],
    hat: [24, 22, (p, k) => p.ell(12, 14, 9, 9, C[k]).rect(1, 15, 22, 9, null).rect(2, 14, 20, 5, '#fff3dc').ell(12, 4, 3, 3, '#fff3dc').outline('#3a2418')],
    goggles: [26, 18, (p, k) => p.rect(0, 7, 26, 4, '#4a4f66').ell(8, 9, 6.6, 6.4, C[k]).ell(18, 9, 6.6, 6.4, C[k]).ell(8, 9, 4.2, 4, '#bfeaf5').ell(18, 9, 4.2, 4, '#bfeaf5').ell(6.6, 7.6, 1.3, 1.2, '#fff').ell(16.6, 7.6, 1.3, 1.2, '#fff').outline('#22253a')],
    shape: [28, 28, (p, k) => { const [t, hole] = k.split('-'), c = hole ? ['#1b4a4c', '#27666a', '#1b4a4c'] : { circle: C.red, square: C.blue, tri: C.yellow, star: C.pink, heart: C.purple }[t]; if (t === 'circle') p.ell(14, 14, 11, 11, c); if (t === 'square') p.rect(4, 4, 20, 20, c[1]).rect(4, 4, 20, 4, c[2]).rect(4, 20, 20, 4, c[0]); if (t === 'tri') p.poly([[14, 2], [26, 24], [2, 24]], c[1]).poly([[14, 2], [10, 24], [2, 24]], c[2]); if (t === 'star') p.poly([[14, 1], [17.6, 9.6], [27, 10.4], [20, 16.4], [22, 26], [14, 21], [6, 26], [8, 16.4], [1, 10.4], [10.4, 9.6]], c[1]).poly([[14, 1], [14, 21], [6, 26], [8, 16.4], [1, 10.4], [10.4, 9.6]], c[2]); if (t === 'heart') p.ell(8.6, 9.6, 6, 6, c[2]).ell(19.4, 9.6, 6, 6, c[1]).poly([[3, 12], [25, 12], [14, 25]], c[1]).poly([[3, 12], [14, 12], [14, 25]], c[2]); p.outline(hole ? '#123236' : '#352a58'); }],
    ice: [28, 28, p => { p.rect(2, 2, 24, 24, C.ice[1]).rect(2, 2, 24, 3, C.ice[2]).rect(2, 2, 3, 24, C.ice[2]).rect(2, 23, 24, 3, C.ice[0]).line(9, 18, 18, 8, 2, '#fff').line(16, 20, 21, 14, 1.4, '#fff'); p.outline('#3f7fae'); }],
    flagHU: [30, 20, p => p.rect(2, 2, 26, 5.4, '#cd3b45').rect(2, 7.4, 26, 5.4, '#fff').rect(2, 12.8, 26, 5.4, '#43734f').outline('#352a58')],
    flagEN: [30, 20, p => { p.rect(2, 2, 26, 16, '#2c3f7c').line(2, 2, 28, 18, 3.6, '#fff', true).line(28, 2, 2, 18, 3.6, '#fff', true).line(2, 2, 28, 18, 1.4, '#cd3b45', true).line(28, 2, 2, 18, 1.4, '#cd3b45', true).rect(12, 2, 6, 16, '#fff').rect(2, 7, 26, 6, '#fff').rect(13.4, 2, 3.2, 16, '#cd3b45').rect(2, 8.4, 26, 3.2, '#cd3b45').outline('#352a58'); }],
  };

  const cache = {};
  /* spr('crate'), spr('altar:fire'), spr('npc.goat'), spr('hero.d0:form=fire,coat=green'), second value = pixel scale */
  function spr(name, s = 1) {
    const key = name + '@' + s; if (cache[key]) return cache[key];
    const [n, o] = name.split(':'); let c;
    if (n.startsWith('hero.')) { const opt = {}; (o || '').split(',').filter(Boolean).forEach(k => { const [a, b] = k.split('='); opt[a] = b ?? true; }); c = hero(n[5], +n[6] || 0, opt, s); }
    else if (n.startsWith('npc.')) { const id = n.slice(4), [w, h] = NPCSIZE[id] || [28, 28], p = new Pix(w, h, s); NPC[id](p, o && { [o]: 1 }); c = p.canvas(); }
    else { const d = PROPS[n]; if (!d) throw Error('no sprite ' + n); const p = new Pix(d[0], d[1], s); d[2](p, o); c = p.canvas(); }
    return cache[key] = c;
  }
  /* a DOM copy sized by CSS */
  function el(name, s = 3, cls = '') { const src = spr(name, s), c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); c.className = 'px ' + cls; return c; }

  /* ---------- ground painting ---------- */
  const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const sm = t => t * t * (3 - 2 * t);
  const noise = (x, y, k = 0) => { const X = Math.floor(x), Y = Math.floor(y), a = sm(x - X), b = sm(y - Y); return (hash(X, Y, k) * (1 - a) + hash(X + 1, Y, k) * a) * (1 - b) + (hash(X, Y + 1, k) * (1 - a) + hash(X + 1, Y + 1, k) * a) * b; };
  const MAT = {
    grass: { c: ['#6cb85c', '#7cc766', '#8ed674'], tuft: ['#4f9c50', '#a6e588'] },
    meadow: { c: ['#5aa866', '#69b86f', '#7ac87c'], tuft: ['#3f8a58', '#96da92'] },
    path: { c: ['#d9b87c', '#e6c98f', '#f0d9a6'], rim: '#b78f58', tuft: ['#c7a268', '#f8e8c0'] },
    gap: { c: ['#16234f', '#1b2b5e', '#213469'], rim: '#ffffff', tuft: ['#111b40', '#2c4582'] },
    water: { c: ['#4a93d6', '#57a4e2', '#6db7ee'], rim: '#eaf9ff', tuft: ['#8fd0f7', '#c9eeff'] },
    snow: { c: ['#dcebf8', '#ebf5fd', '#f8fcff'], tuft: ['#c3d9ee', '#ffffff'] },
    ice: { c: ['#a5d8f0', '#b9e5f7', '#cdf0fb'], rim: '#7fbfe0', tuft: ['#ffffff', '#e8faff'] },
    trail: { c: ['#c3d3e6', '#cfdded', '#dbe7f3'], rim: '#a5bbd6', tuft: ['#b1c5dc', '#eef5fb'] },
    cave: { c: ['#4b3d73', '#554680', '#5f508c'], tuft: ['#3f3264', '#7565a6'] },
    cavepath: { c: ['#6f5f9e', '#7a6aaa', '#8576b6'], rim: '#4b3d73', tuft: ['#64548f', '#a091d0'] },
  };
  const ROCK = {
    earth: { top: ['#93a06f', '#a3b07b', '#b2bf88'], face: ['#7a5f55', '#94756a', '#ae8d7e'], edge: '#cfd8a0', line: '#4b3835' },
    snow: { top: ['#dfeaf7', '#edf5fd', '#fbfdff'], face: ['#5f6d92', '#7886ab', '#94a2c4'], edge: '#ffffff', line: '#3e4a6e' },
    cave: { top: ['#241b42', '#2a204b', '#302554'], face: ['#3d2f66', '#4b3b7a', '#5c4b90'], edge: '#7f6cb8', line: '#1a1232' },
  };
  function ground(rows, matOf, rockStyle) {
    const T = 16, w = rows[0].length, h = rows.length, W = w * T, H = h * T, R = ROCK[rockStyle], c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), im = g.createImageData(W, H), d = new Uint32Array(im.data.buffer), M = new Array(W * H);
    const at = (x, y) => matOf(Math.max(0, Math.min(w - 1, x)), Math.max(0, Math.min(h - 1, y)));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const nx = (noise(x / 7, y / 7, 1) - .5) * .5, ny = (noise(x / 7, y / 7, 2) - .5) * .5, u = (x + .5) / T - .5 + nx, v = (y + .5) / T - .5 + ny, X = Math.floor(u), Y = Math.floor(v), a = u - X, b = v - Y;
      const ws = {}; let best = null, bv = -1;
      for (const [i, j, k] of [[0, 0, (1 - a) * (1 - b)], [1, 0, a * (1 - b)], [0, 1, (1 - a) * b], [1, 1, a * b]]) { const m = at(X + i, Y + j); ws[m] = (ws[m] || 0) + k; if (ws[m] > bv) { bv = ws[m]; best = m; } }
      M[y * W + x] = best;
    }
    const m = (x, y) => M[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = m(x, y), i = y * W + x; let col; if (k === 'void') continue;
      const n = noise(x / 9, y / 9, 3) * .7 + noise(x / 3, y / 3, 4) * .3, q = n < .4 ? 0 : n < .62 ? 1 : 2, r = hash(x, y, 5);
      if (k === 'rock') {
        let f = 0; while (f < 15 && y + f < H && m(x, y + f) === 'rock') f++;
        if (y + f >= H) f = 15;
        if (f <= 13) { const cr = noise(x / 3.2, y / 9, 6), z = cr < .36 ? 0 : cr < .68 ? 1 : 2; col = f === 1 ? R.line : f === 13 ? R.edge : R.face[Math.max(0, z - (f < 5 ? 1 : 0))]; }
        else col = f === 14 ? R.edge : R.top[q];
        if (m(x, y - 1) !== 'rock' || m(x - 1, y) !== 'rock' || m(x + 1, y) !== 'rock') col = R.line;
      } else {
        const t = MAT[k]; col = t.c[q];
        if (r > .985) col = t.tuft[0]; else if (r < .012) col = t.tuft[1];
        if (t.rim && (m(x, y - 1) !== k || m(x - 1, y) !== k || m(x + 1, y) !== k || m(x, y + 1) !== k)) col = t.rim;
        if (k === 'water' && m(x, y - 3) !== 'water') col = '#3a7cc0';
        if (k === 'gap' && col !== t.rim) { let f = 1; while (f < 18 && m(x, y - f) === 'gap') f++; if (f < 17) { const z = noise(x / 3, y / 10, 6); col = f < 6 ? (z < .5 ? '#a9d9f2' : '#c9ecfa') : f < 12 ? (z < .5 ? '#5f9fd0' : '#7dbbe3') : (z < .5 ? '#2f5596' : '#3d6cb0'); } }
        if (m(x, y - 1) === 'rock' || m(x, y - 2) === 'rock' || m(x, y - 3) === 'rock') col = t.c[0];
      }
      d[i] = pk(col);
    }
    g.putImageData(im, 0, 0);
    // little tufts and pebbles
    for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) { const k = at(tx, ty); if (k === 'rock' || k === 'void' || k === 'water' || k === 'gap') continue; if (hash(tx, ty, 9) > .55) { const x = tx * T + 3 + (hash(tx, ty, 10) * 9 | 0), y = ty * T + 4 + (hash(tx, ty, 11) * 8 | 0), t = MAT[k]; g.fillStyle = t.tuft[0]; g.fillRect(x, y, 1, 3); g.fillRect(x + 2, y + 1, 1, 2); g.fillRect(x - 2, y + 1, 1, 2); g.fillStyle = t.tuft[1]; g.fillRect(x + 1, y + 1, 1, 1); } }
    return c;
  }

  /* ---------- the big picture: title and finale ---------- */
  function panorama(g, W, H, t, mode, heroOpt = '') {
    const top = mode === 'win', R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h)); };
    const sky = top ? ['#2d2a6e', '#4a3f92', '#7a58ae', '#b572b4', '#ec94a4', '#ffbe94', '#ffe0a0'] : ['#5aa9e6', '#72b9ec', '#8ac8f1', '#a4d6f5', '#bfe4f8', '#d8effa', '#ecf7fb'];
    const hz = H * (top ? .66 : .74); sky.forEach((c, i) => { const y0 = hz * i / sky.length, y1 = hz * (i + 1) / sky.length; R(0, y0, W, y1 - y0 + 1, c); if (i) for (let x = 0; x < W; x += 2) R(x + (i % 2), y0 - 1, 1, 1, c); });
    if (top) { for (let i = 0; i < 60; i++) { const x = hash(i, 1) * W, y = hash(i, 2) * hz * .55; if (Math.sin(t * 2 + i) > -.3) R(x, y, 1, 1, '#fff'); } const sx = W * .2, sy = hz * .95; for (let r = 26; r > 10; r -= 5) { g.globalAlpha = .18; disc(g, sx, sy, r, '#fff0b0'); } g.globalAlpha = 1; disc(g, sx, sy, 11, '#fff6cf'); }
    const mount = (cx, by, w, h, cs, seed, cut) => { for (let x = -w; x <= w; x++) { const k = 1 - Math.abs(x) / w, j = noise(x / 9 + 50, seed) * .2 + noise(x / 3 + 50, seed + 5) * .07, y = by - h * Math.max(0, Math.pow(k, 1.15) * (1 - j * (1 - k)) - (1 - k) * j * .3), X = Math.round(cx + x); if (X < 0 || X >= W || y > by) continue; const sl = h * (.3 + noise(x / 4 + 9, seed + 2) * .2), lit = x + noise(x / 5, seed + 8) * 14 - 6 < 0 || (x > w * .12 && noise(x / 6, seed + 12) > .62); R(X, y, 1, by - y + 1, lit ? cs[1] : cs[0]); const sn = by - h * (cut + (noise(x / 4 + 30, seed + 3) - .5) * .22); if (y < sn) R(X, y, 1, Math.min(sl, sn - y), lit ? cs[3] : cs[2]); } };
    const cloud = (x, y, k, c, c2) => { for (const [a, b, r] of [[-14, 1, 7], [-5, -3, 9], [6, -2, 8], [15, 2, 6]]) disc(g, x + a * k, y + b * k + 1.5, r * k, c2); for (const [a, b, r] of [[-14, 1, 7], [-5, -3, 9], [6, -2, 8], [15, 2, 6]]) disc(g, x + a * k, y + b * k, r * k, c); };
    if (!top) {
      const hs = ['#c5d9ec', '#d5e5f3', '#f0f7fc', '#ffffff']; mount(W * .12, hz, W * .42, H * .24, hs, 3, .1); mount(W * .92, hz, W * .4, H * .28, hs, 7, .1);
      mount(W * .55, hz + 2, Math.min(W * .62, H * .55), H * .56, ['#5f6f9d', '#8396c2', '#c9dbf0', '#ffffff'], 11, .32);
      for (let i = 0; i < 5; i++) cloud(((i * .27 * W + t * (3 + i)) % (W + 60)) - 30, H * (.2 + .1 * ((i * 7) % 4)), .8 + (i % 3) * .25, '#ffffff', '#d5e8f6');
      R(0, hz, W, H - hz, '#7cc766'); for (let x = 0; x < W; x++) { const y = noise(x / 14, 5) * 9; R(x, hz - y, 1, y + 2, '#5fae62'); } for (let i = 0; i < W * 1.2; i++) { const x = hash(i, 21) * W, y = hz + 3 + hash(i, 22) * (H - hz); R(x, y, 1, 2, i % 3 ? '#5fae5a' : '#a6e588'); if (i % 9 === 0) { R(x, y, 2, 2, ['#ff9fc0', '#fff6c0', '#ffffff'][i % 3]); } }
      const pn = spr('pine'); for (const x of [.02, .13, .84, .95]) g.drawImage(pn, Math.round(W * x - 14), Math.round(hz - 28 + hash(x * 100 | 0, 3) * 8));
    } else {
      mount(W * .9, H * .8, W * .22, H * .2, ['#5c5f9a', '#8a7fb8', '#d9b9d8', '#ffe6e6'], 4, .1); mount(W * .08, H * .8, W * .16, H * .13, ['#5c5f9a', '#8a7fb8', '#d9b9d8', '#ffe6e6'], 9, .1);
      for (let l = 0; l < 3; l++) { const y = hz + 4 + l * H * .07; for (let i = -1; i < W / 26 + 2; i++) cloud(((i * 30 + t * (2 + l * 2) + l * 13) % (W + 90)) - 45, y + hash(i, l) * 5, 1 + l * .25, ['#ffd9cf', '#ffe9e0', '#fff8f4'][l], ['#e3a9bb', '#f0c0c4', '#f3d5d6'][l]); R(0, y + 8 + l * 3, W, H, ['#ffd9cf', '#ffe9e0', '#fff8f4'][l]); }
      mount(W * .55, H + 4, Math.max(W * .5, 90), H * .47, ['#6a78a6', '#8b9ac4', '#cfe0f4', '#ffffff'], 11, .12);
    }
  }
  function disc(g, x, y, r, c) { g.fillStyle = c; x = Math.round(x); y = Math.round(y); for (let j = -Math.floor(r); j <= r; j++) { const w = Math.floor(Math.sqrt(r * r - j * j)); g.fillRect(x - w, y + j, w * 2 + 1, 1); } }
  return { Pix, spr, el, ground, panorama, disc, hash, noise, C, COATS, FORMS };
})();
