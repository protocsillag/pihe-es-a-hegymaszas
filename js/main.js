/* Start-up: input, settings and the frame loop. */
'use strict';
{
  G.ep = EP_K2; try { Object.assign(G.set, JSON.parse(localStorage.getItem('pihe.set')) || { lang: /^hu/i.test(navigator.language || 'hu') ? 'hu' : 'hu' }); } catch (e) { }
  for (const k of ['voice', 'music', 'lang']) Sound.set(k, G.set[k]); G.st = G.fresh(); G.resize(); addEventListener('resize', G.resize); UI.title();
  const icon = (id, n, s = 2) => $(id).prepend(Art.el(n, s)); icon('gearbtn', 'iGear'); icon('bagbtn', 'iBag', 3); icon('bagpic', 'iBag', 4); icon('closebag', 'iOk', 3); icon('hint', 'npc.dot', 2); icon('stars', 'star', 2); icon('play', 'iPlay', 4); icon('new', 'iRedo', 2); icon('closeset', 'iOk', 3); icon('t-voice', 'iVoice'); icon('t-music', 'iNote'); icon('t-subs', 'iSub'); icon('home', 'iPlay'); icon('reset', 'iRedo'); icon('tset', 'iGear', 2);
  for (const b of document.querySelectorAll('[data-lang]')) { b.prepend(Art.el(b.dataset.lang === 'hu' ? 'flagHU' : 'flagEN', 2)); b.onclick = () => { Sound.unlock(); UI.setLang(b.dataset.lang); Sound.speak(b.closest('#title') ? 'title' : 'ok2'); }; }
  $('play').onclick = () => UI.start(false); $('new').onclick = () => UI.start(true);
  document.addEventListener('pointerdown', () => Sound.unlock(), true); document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault()); document.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); document.addEventListener('gesturestart', e => e.preventDefault());

  /* world taps */
  $('game').addEventListener('pointerdown', e => { e.preventDefault(); G.tapAt(e.clientX, e.clientY); }); $('talk').addEventListener('pointerdown', () => UI.next && UI.next()); $('shade').addEventListener('pointerdown', () => UI.next && UI.next());
  $('act').addEventListener('pointerdown', e => { e.preventDefault(); if (G.near) { Sound.fx('tap'); G.path = null; G.act(G.near); } }); $('hint').addEventListener('pointerdown', e => { e.preventDefault(); G.hint(); });
  /* round stick */
  { const pad = $('joy'), nub = $('nub'); let id = null; const mv = e => { const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.x - R) / R, y = (e.clientY - r.y - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } nub.style.transform = `translate(${x * R * .55}px,${y * R * .55}px)`; G.joy = l < .22 ? [0, 0] : [x / Math.max(.6, Math.min(1, l)), y / Math.max(.6, Math.min(1, l))]; }; pad.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; try { pad.setPointerCapture(id); } catch (_) { } mv(e); }); pad.addEventListener('pointermove', e => e.pointerId === id && mv(e)); for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { if (e.pointerId === id) { id = null; G.joy = null; nub.style.transform = ''; } }); }
  addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { if (UI.next) UI.next(); else if (G.near && !G.busy) G.act(G.near); if (!$('title').classList.contains('on') && !miniOpen) e.preventDefault(); } else G.keys.add(e.key); }); addEventListener('keyup', e => G.keys.delete(e.key)); addEventListener('blur', () => G.keys.clear());

  $('stars').onclick = () => { if (!G.busy) { Sound.fx('star'); UI.bubble('shopgo'); } };

  /* backpack */
  const closeBag = () => { Sound.fx('tap'); Sound.stopVoice(); subtitle(null); UI.bag(false); }; $('bagbtn').onclick = () => UI.bag(true); $('closebag').onclick = closeBag; $('bagbox').addEventListener('click', e => e.target.id === 'bagbox' && closeBag());

  /* settings */
  const openSet = () => { Sound.unlock(); Sound.fx('tap'); $('settings').classList.add('on'); G.paused = true; }; $('gearbtn').onclick = openSet; $('tset').onclick = openSet; $('closeset').onclick = () => { Sound.fx('tap'); $('settings').classList.remove('on'); G.paused = $('title').classList.contains('on'); };
  for (const k of ['voice', 'music', 'subs']) $('t-' + k).onclick = () => { G.set[k] = !G.set[k]; if (k !== 'subs') Sound.set(k, G.set[k]); Sound.fx('tap'); G.saveSet(); UI.words(); }; $('home').onclick = () => { if (G.busy) return; Sound.fx('tap'); if (!$('title').classList.contains('on')) { G.save(); Sound.music('title'); UI.title(); } $('settings').classList.remove('on'); };
  { let tm; const r = $('reset'); r.addEventListener('pointerdown', () => { if (G.busy) return; r.classList.add('holding'); tm = setTimeout(() => { r.classList.remove('holding'); $('settings').classList.remove('on'); Sound.stopVoice(); UI.start(true); }, 2000); }); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) r.addEventListener(n, () => { clearTimeout(tm); r.classList.remove('holding'); }); }
  addEventListener('pagehide', () => { if (G.map && !G.paused) G.save(); });

  let last = 0, altT = 0; const loop = now => { requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (!G.map || $('title').classList.contains('on')) return; if (!G.paused) { G.update(dt); altT += dt; if (altT > 1) { altT = 0; UI.alt(); } } G.draw(); }; requestAnimationFrame(loop);
}
