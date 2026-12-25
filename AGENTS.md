# TabletopX Repository Guide

The complete offline engine and animation library lives in **`out-of-the-x-box-youtube-kit/tabletopx-engine/`**.

- **Read first:** `out-of-the-x-box-youtube-kit/tabletopx-engine/AGENTS.md`
- **Add new plugins:** `out-of-the-x-box-youtube-kit/tabletopx-engine/docs/ADDING_ANIMATIONS.md`
- **Preview in browser:** Run `node server.mjs` (port 3000) and open `/engine/preview.html` (Animation Library Lab + Episode Stage).
- **Zero cloud / zero build:** No Gemini SDK, no React/Vite runtime, no external fonts. All 16 `.woff2` fonts, 11 WAV foley cues, 3 themes, and 36 self-registering plugins are bundled locally inside `engine/`.
