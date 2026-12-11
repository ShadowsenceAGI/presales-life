# Contributing to Xingxun Future Street (售前人生 · 星讯未来街)

Thank you for considering contributing to **Presales Life · Xingxun Future Street**! Whether you are adding a new enterprise presales scenario, expanding the deal ledger, refining locomotion, translating UI strings, or improving rendering performance, we welcome pull requests of all sizes.

## Quick Local Setup

This project runs on **zero-dependency vanilla HTML5 Canvas + ES/Classic JS** in the browser, with **Node.js (>= 20)** for local serving and automated verification.

```bash
# 1. Start the built-in static server (auto-picks an open port starting at 18796)
npm start
# Or specify a custom port without auto-opening a browser:
node tools/serve.mjs --port 8080 --no-open
```

Then visit:
- AI Presales District (6 Labs & 34 Workstations): `http://127.0.0.1:8080/index.html#town`
- After-Hours Street & Cloud Smart Loft: `http://127.0.0.1:8080/life.html#street`
- Motion Inspection Lab: `http://127.0.0.1:8080/hero-lab.html`

## Verification & Automated Test Suites

Before opening a Pull Request, please run the core verification commands (zero npm packages required):

```bash
# Verify HTML cache-busting stamps match source script hashes
node source/stamp-assets.mjs --check

# Verify hero build integrity
node source/build-hero-v16.mjs --check

# Validate all 34 workstations & 232 room routes + interactions
npm run validate

# Validate Life Street store, 11 mini-games & 62 routes
npm run validate:life

# Validate locomotion physics, 294 scene routes (81,872 frames) & 336 patrol reroutes
node source/test-locomotion.mjs
node source/test-scene-locomotion.mjs
node source/test-patrol.mjs
```

> **Note:** Whenever you edit any `.js` or `.css` file under `source/`, run `npm run stamp:assets` so that cache-busting query strings (`?v=motion-...`) across all HTML entry pages stay synchronized.

## Coding & Asset Guidelines

1. **Zero-Dependency Runtime**: Keep browser runtime code in pure HTML5 Canvas + JavaScript/CSS with no heavy bundler or framework lock-in.
2. **Retina & 60 FPS Budget**: Avoid per-frame full-canvas redraws of static backgrounds; keep `source/cozy-camera.js` device-pixel backdrop caching and `source/v17-sprite-rig.js` sprite caching intact.
3. **Character Proportion Lock**: Any new character walk or expression frames must maintain `0%` head deformation (`source/normalize-v17-npc-walks.py`) and consistent eye-to-sole vertical height.
4. **No Large Binaries or Local Paths**: Never commit `node_modules/`, `work/`, `exports/`, portable runtimes, private IPs, or personal filesystem paths.

## Pull Request Process

1. Fork the repository and create a feature branch from `main` (e.g., `feat/new-minigame` or `fix/camera-zoom`).
2. Make your changes and run `npm run stamp:assets` if runtime scripts/styles changed.
3. Run all verification tests listed above and make sure CI passes.
4. Fill out the Pull Request template with a clear description and screenshots/GIFs for visual changes.
