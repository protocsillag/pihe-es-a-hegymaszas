# Pihe és a nagy hegy / Pihe and the Great Mountain

Open index.html through a web server. No build step.

- js/lines.js: every spoken line in Hungarian and English
- js/episode-k2.js: episode 1 (maps as letters, people, goals). A new episode is one more file like this
- Toys (things that react and stay changed) are entries with `toy`, `lines` and `fun` in the episode file; `G.play` in js/world.js runs them
- js/world.js: walking engine, js/mini.js: minigames, js/art.js: all drawn art, js/audio.js: music, effects, voices
- voice/: recorded voices, made with Supertonic 3 (MIT) through sherpa-onnx; tools/ holds the scripts used
- Fonts: Pixelify Sans and Baloo 2 (SIL Open Font License)
