/* Sound: recorded voices, little synth effects, and tunes composed on the fly from chord rules. */
'use strict';
const Sound = (() => {
  const LOUD = .62, SOFT = .17; let ac, master, meter, quiet, tag, musicBus, voiceBus, sfxBus, tune = null, timer = 0, nextT = 0, step = 0, current = null;
  const opt = { voice: true, music: true, lang: 'hu' }, packs = {}, bufs = {};
  function unlock() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createDynamicsCompressor(); master.connect(ac.destination); meter = ac.createAnalyser(); master.connect(meter);
      musicBus = ac.createGain(); voiceBus = ac.createGain(); sfxBus = ac.createGain(); musicBus.gain.value = LOUD; sfxBus.gain.value = .6; voiceBus.gain.value = 1.5;
      for (const b of [musicBus, voiceBus, sfxBus]) b.connect(master);
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
    }
    if (ac.state !== 'running') ac.resume().catch(() => { });
    /* iPhones mute Web Audio when the side switch is on silent, unless a media element is playing: keep a soundless one going */
    if (!quiet) { quiet = new Audio(silence()); quiet.loop = true; quiet.setAttribute('playsinline', ''); }
    if (quiet.paused) quiet.play().catch(() => { });
    if (!tag) { tag = new Audio(silence()); tag.setAttribute('playsinline', ''); tag.play().catch(() => { }); }
  }
  function silence() { const n = 8000, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), w = (o, s) => [...s].forEach((c, i) => b[o + i] = c.charCodeAt(0)); w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); return URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); }
  /* touch screens only allow sound from the END of a touch, so listen to every kind of tap */
  for (const n of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(n, unlock, true);
  document.addEventListener('visibilitychange', () => { if (ac) { if (document.hidden) { ac.suspend(); quiet && quiet.pause(); } else { ac.resume().catch(() => { }); quiet && quiet.play().catch(() => { }); } } });

  /* voices: every line is its own small mp3, voice/<language>/<line id>.mp3, listed in voice/index.js */
  const url = (lang, id) => `voice/${lang}/${id}.mp3`, raw = {}, late = ms => new Promise((_, no) => setTimeout(() => no(Error('late')), ms));
  const file = (lang, id) => raw[lang + id] ??= fetch(url(lang, id), { signal: AbortSignal.timeout && AbortSignal.timeout(20000) }).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).catch(e => { delete raw[lang + id]; throw e; });
  /* fetch the lines ahead of time, in story order and only two at once, so a line she needs right now is never stuck behind them */
  const load = lang => packs[lang] ??= (async () => { const ids = Object.keys(LINES).filter(i => VOICES[lang].includes(i)); let bad = 0; const run = async () => { while (ids.length && bad < 4 && opt.lang === lang) await file(lang, ids.shift()).then(() => { bad = 0; }, () => { bad++; }); }; await Promise.all([run(), run()]); if (ids.length) delete packs[lang]; })();
  function buffer(lang, id) {
    const k = lang + id; if (bufs[k]) return bufs[k]; const keys = Object.keys(bufs); if (keys.length > 60) delete bufs[keys[0]];
    return bufs[k] = file(lang, id).then(b => ac.decodeAudioData(b.slice(0))).catch(e => { delete bufs[k]; throw e; });
  }
  function stopVoice() { if (current) { const c = current; current = null; try { c.src && c.src.stop(); } catch (e) { } clearTimeout(c.t); c.res(false); duck(false); } }
  function duck(on) { if (ac) musicBus.gain.setTargetAtTime(opt.music ? (on ? SOFT : LOUD) : 0, ac.currentTime, .15); }
  /* resolves when the line has been spoken (or would have been, if voices are off) */
  function speak(id) {
    stopVoice(); const text = LINES[id][opt.lang === 'hu' ? 1 : 2];
    return new Promise(res => {
      const me = current = { res, t: 0 }, end = () => { if (current === me) { current = null; clearTimeout(me.t); duck(false); res(true); } }, wait = () => me.t = setTimeout(end, (700 + text.length * 65) * (window.FAST || 1));
      if (!opt.voice || !ac || !VOICES[opt.lang].includes(id)) return wait();
      Promise.race([buffer(opt.lang, id), late(5000)]).then(b => { if (current !== me) return; duck(true); const s = ac.createBufferSource(); s.buffer = b; s.connect(voiceBus); s.onended = end; me.src = s; s.start(); me.t = setTimeout(end, b.duration * 1000 + 1500); }, () => { delete bufs[opt.lang + id]; delete raw[opt.lang + id]; if (current === me) viaElement(me, id, end, wait); });
    });
  }

  /* second way to speak, if the line does not arrive in time or cannot be decoded: a plain audio element, which the first tap has already allowed to play */
  function viaElement(me, id, end, wait) {
    if (!tag) return wait(); tag.onended = end; tag.onerror = () => current === me && wait(); tag.src = url(opt.lang, id); me.src = { stop: () => tag.pause() }; me.t = setTimeout(() => { if (current === me && !tag.currentTime) { tag.pause(); end(); } else me.t = setTimeout(end, 12000); }, 5000);
    tag.play().then(() => { if (current !== me) return tag.pause(); duck(true); }, () => { if (current === me) { clearTimeout(me.t); wait(); } });
  }

  /* effects */
  function tone(f, t0, d, type = 'triangle', v = .3, to, bus) { if (!ac) return; const t = ac.currentTime + t0, o = ac.createOscillator(), g = ac.createGain(); if (type[0] === 'p') o.setPeriodicWave(pulse(+type.slice(1) / 100)); else o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + d + .02); }
  /* the thin, buzzy pulse waves of old handheld consoles */
  const waves = {}; const pulse = w => waves[w] ??= (() => { const n = 24, a = new Float32Array(n), b = new Float32Array(n); for (let k = 1; k < n; k++) a[k] = 2 / (k * Math.PI) * Math.sin(k * Math.PI * w); return ac.createPeriodicWave(a, b); })();
  let nb; function hiss(t0, d, f = 1200, v = .2, bus) { if (!ac) return; if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const t = ac.currentTime + t0, s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; q.type = 'bandpass'; q.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(q); q.connect(g); g.connect(bus || sfxBus); s.start(t, Math.random()); s.stop(t + d + .02); }
  const m2f = m => 440 * 2 ** ((m - 69) / 12);
  const FX = {
    tap: () => tone(620, 0, .07, 'square', .1, 820), pick: () => tone(420, 0, .09, 'triangle', .3, 640), drop: () => { tone(300, 0, .1, 'triangle', .35, 200); hiss(0, .05, 900, .15); },
    good: () => [72, 76, 79].forEach((m, i) => tone(m2f(m), i * .07, .22, 'triangle', .3)), oops: () => { tone(330, 0, .16, 'triangle', .22, 290); tone(270, .14, .2, 'triangle', .2, 235); },
    win: () => [67, 72, 76, 79, 76, 79, 84].forEach((m, i) => { tone(m2f(m), i * .1, .32, 'triangle', .3); tone(m2f(m + 12), i * .1, .16, 'square', .05); }),
    star: () => [84, 88, 91, 96].forEach((m, i) => tone(m2f(m), i * .06, .4, 'sine', .25)), step: () => hiss(0, .04, 700, .05), bump: () => tone(140, 0, .1, 'triangle', .3, 90),
    open: () => { hiss(0, .4, 500, .3); tone(110, 0, .5, 'triangle', .4, 180); }, ice: () => { for (let i = 0; i < 4; i++) tone(1400 + Math.random() * 900, i * .04, .12, 'sine', .12); hiss(0, .15, 3500, .15); },
    splash: () => { hiss(0, .3, 1400, .3); tone(500, 0, .2, 'sine', .2, 900); }, quack: () => { tone(420, 0, .12, 'sawtooth', .12, 300); tone(400, .18, .14, 'sawtooth', .12, 280); }, bell: () => { tone(880, 0, 1.4, 'sine', .3); tone(1320, 0, .9, 'sine', .15); tone(740, .5, 1.4, 'sine', .3); },
    boing: () => tone(200, 0, .28, 'triangle', .35, 620), snore: () => { hiss(0, .7, 220, .5); hiss(1, .7, 180, .5); }, pump: () => { hiss(0, .22, 900, .3); tone(160, 0, .2, 'triangle', .3, 260); }, puff: () => hiss(0, .5, 500, .3),
    frog: () => { for (let i = 0; i < 3; i++) tone(180, i * .13, .1, 'sawtooth', .14, 320); }, hoot: () => { tone(420, 0, .22, 'sine', .4, 380); tone(420, .32, .5, 'sine', .4, 340); }, baa: () => { for (let i = 0; i < 6; i++) tone(470 - i * 8, i * .07, .08, 'sawtooth', .13, 430); }, knock: () => { for (const t of [0, .16]) { tone(190, t, .09, 'triangle', .5, 120); hiss(t, .04, 900, .2); } },
    motor: () => { for (let i = 0; i < 14; i++) tone(70 + i * 5, i * .06, .07, 'sawtooth', .2, 90 + i * 6); }, crunch: () => { for (const t of [0, .09, .2]) hiss(t, .06, 1600 + Math.random() * 1200, .35); }, giggle: () => [79, 83, 79, 84, 81].forEach((m, i) => tone(m2f(m), i * .08, .08, 'triangle', .28, m2f(m + 3))), squeak: () => { for (let i = 0; i < 3; i++) tone(1500, i * .1, .07, 'sine', .16, 2200); }, tune: () => [72, 76, 79, 76, 81, 79, 76, 72, 74, 76, 72].forEach((m, i) => tone(m2f(m), i * .14, .2, 'square', .08)),
    magic: () => { for (let i = 0; i < 18; i++) tone(m2f(60 + [0, 2, 4, 7, 9][i % 5] + 12 * (i / 5 | 0)), i * .075, .5, 'sine', .16); }, volt: () => { for (let i = 0; i < 5; i++) tone(200 + Math.random() * 900, i * .04, .05, 'square', .1); },
    note: i => { const m = [60, 64, 67, 72][i]; tone(m2f(m), 0, .7, 'sine', .4); tone(m2f(m + 12), 0, .5, 'triangle', .15); tone(m2f(m + 19), 0, .3, 'sine', .08); },
  };
  const fx = (n, a) => { try { if (ac) FX[n](a); } catch (e) { } };

  /* music: a seeded composer. Chord notes on strong beats, neighbour steps between, form A A' B A */
  const SONGS = {
    title: { bpm: 92, root: 60, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 4, 5, 3, 0, 3, 4, 0], seed: 11, lead: 'p25', arp: 'p12', dens: .62 }, base: { bpm: 104, root: 62, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 5, 3, 4, 0, 5, 1, 4], seed: 23, lead: 'p50', arp: 'p25', dens: .7 },
    forest: { bpm: 96, root: 57, scale: [0, 2, 3, 5, 7, 9, 10], prog: [0, 3, 0, 4, 2, 3, 6, 0], seed: 37, lead: 'p25', arp: 'p12', dens: .6 }, cave: { bpm: 72, root: 57, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 2, 6, 0, 3, 5, 4], seed: 41, lead: 'p12', arp: 'triangle', dens: .42, bells: true },
    ice: { bpm: 88, root: 64, scale: [0, 2, 4, 6, 7, 9, 11], prog: [0, 1, 4, 0, 5, 1, 3, 4], seed: 59, lead: 'p25', arp: 'triangle', dens: .52, bells: true }, ridge: { bpm: 68, root: 59, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 2, 5, 4, 0, 5, 6, 2], seed: 73, lead: 'p50', arp: 'triangle', dens: .4, bells: true },
    summit: { bpm: 108, root: 65, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 3, 4, 5, 3, 0, 1, 4], seed: 83, lead: 'p25', arp: 'p25', dens: .72 },
  };
  function compose(s) {
    let q = s.seed; const R = () => (q = (q * 16807) % 2147483647) / 2147483647, bar = (c, prev) => { const o = []; let p = prev; for (let i = 0; i < 8; i++) { const strong = i % 4 === 0; if (strong || R() < s.dens * (i % 2 ? .7 : 1)) { if (strong) { const near = [c, c + 2, c + 4, c + 7, c + 9].sort((a, b) => Math.abs(a - p) - Math.abs(b - p)); p = near[R() < .65 ? 0 : 1]; } else p += R() < .5 ? 1 : -1; p = Math.max(1, Math.min(11, p)); o.push(p); } else o.push(null); } return [o, p]; };
    const sect = pr => { let p = 4; return pr.map(c => { const [o, e] = bar(c, p); p = e; return o; }); }, A = sect(s.prog), B = sect([...s.prog.slice(4), ...s.prog.slice(0, 4)]);
    const A2 = A.map((b, i) => i > 5 ? sect([s.prog[i]])[0] : b); return { bars: [...A, ...A2, ...B, ...A], prog: [...s.prog, ...s.prog, ...s.prog.slice(4), ...s.prog.slice(0, 4), ...s.prog] };
  }
  function note(s, deg, oct) { const n = s.scale.length; return s.root + 12 * (oct + Math.floor(deg / n)) + s.scale[((deg % n) + n) % n]; }
  function tick() {
    if (!ac || !tune || ac.state !== 'running') return; const s = tune.s, d = 30 / s.bpm; if (nextT < ac.currentTime) nextT = ac.currentTime + .05;
    while (nextT < ac.currentTime + .3) {
      const t = nextT - ac.currentTime, i = step % 8, b = (step / 8 | 0) % tune.bars.length, c = tune.prog[b], n = tune.bars[b][i];
      if (opt.music) {
        if (n !== null) { tone(m2f(note(s, n, 0)), t, d * 2, s.lead, .11, 0, musicBus); if (s.bells) tone(m2f(note(s, n, 1)), t + d * .5, d * 2, s.lead, .035, 0, musicBus); }
        if (i % 4 === 0) tone(m2f(note(s, c + (i ? 4 : 0), -1)), t, d * 3.2, 'triangle', .3, 0, musicBus);
        if (s.bells ? i % 2 : true) tone(m2f(note(s, c + [0, 2, 4, 2, 7, 4, 2, 4][i], 0)), t, d * .9, s.arp, s.arp === 'triangle' ? .09 : .04, 0, musicBus);
        if (!s.bells && i % 2) hiss(t, .03, 6000, .06, musicBus); if (!s.bells && i === 4) hiss(t, .08, 1800, .08, musicBus);
      }
      nextT += d; step++;
    }
  }
  function music(name) { if (tune && tune.name === name) return; const s = SONGS[name]; tune = { name, s, ...compose(s) }; step = 0; nextT = 0; clearInterval(timer); timer = setInterval(tick, 90); }
  function set(k, v) { opt[k] = v; if (k === 'music') duck(false); if (k === 'lang' && ac) load(v).catch(() => { }); if (k === 'voice' && !v) stopVoice(); }
  return { unlock, speak, stopVoice, fx, music, set, opt, load, get speaking() { return !!current; }, level() { const a = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(a); return Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length); }, get state() { return ac && ac.state; } };
})();
