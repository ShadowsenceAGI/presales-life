# Changelog

All notable changes to **Xingxun Future Street (售前人生 · 星讯未来街)** are documented in this file.

## [v17.2] — Native 2× Retina Sharpness & 8-Frame Relaxed Stroll

### Added
- **Native 2× Retina Rendering Pipeline** (`source/cozy-camera.js`): Device-pixel resolution static backdrop caching and 2× crisp character rendering with **60.0 FPS** locked across desktop (`0.54–0.65 ms` avg render) and mobile viewports (`0.94–2.77 ms`).
- **4px/World-Unit Speech Bubble Crispness** (`source/cozy-acting.js`): Razor-sharp speech bubbles even at `1.65×` zoom with cached offscreen rendering.
- **8-Frame Relaxed Casual Stroll** (`walk1 → down1 → pass1 → up1 → walk2 → down2 → pass2 → up2`): Expanded patrolling NPC walk cycles (`guyan`, `linche`, `xuan`) with 36 additional intermediate frames (`112` NPC walk plates total), achieving `0.0000%` head width/height deviation and `0 px` vertical jump (`source/normalize-v17-npc-walks.py`).
- **Open-Source Release Package**: Multilingual illustrated READMEs (`EN` / `ZH` / `JA`), curated showcase visuals (`docs/images/`), MIT License, GitHub Actions CI, issue/PR templates, and clean `.gitignore`.

### Improved
- Hotspot alignment accuracy tightened to `≤ 0.0235 CSS px` under 2× Retina scaling.
- Smoothed NPC patrol easing (`0.28s` ease-in / ease-out, `1.8s` endpoint pause, `0%` idle/greet frame flicker during movement).

---

## [v17.1] — Zero-Deformation Painted NPC Walks, Living Blink & Anti-Clipping

### Added
- **Living Facial Expressions & Asynchronous Eye Blinking** (`source/detect-v17-faces.py`, `source/v17-sprite-rig.js`): Natural asynchronous blinking, joyful `^ ^` greeting eyes, and subtle talking mouth animations across all 13 characters.
- **Town & Room Anti-Clipping Depth Occlusion**: Separated physical collision footprints from visual foreground occlusion silhouettes (buildings, hover shuttle, planters, crystal fountain, indoor desks) for seamless Y-sorted layering.

### Fixed
- **Stop-Facing Lock**: Releasing WASD keys or arriving at a clicked destination preserves the exact final travel direction without snapping back to default facing.
- **Cross-Direction Replanning Normalization**: Fixed angle wrap-around edge case during rapid mid-stride click rerouting across 8 directions.
- **Zero-Deformation NPC Walk Normalization**: Rebuilt all NPC walk plates with strict collar seam registration and eye-to-sole height locking.

---

## [v17.0] — Neo-Futuristic Clean-Tech AI Visual Overhaul & NOVA-AI HUD

### Added
- **9 All-New Neo-Futuristic Clean-Tech AI Scenes** (`1536×1024`): Futuristic Work Plaza, 6 AI Presales Labs (Intel Hub, Tender Review, Solution Workshop, XR Demo Theater, Delivery Port, Knowledge Library), Futuristic Life Street (Holo-Gacha, Unmanned Smart Mart, Holo-Arcade), and Cloud Smart Loft.
- **13 All-New Anime Chibi Characters & Portraits** (`assets/v17/chars/`, `assets/v17/portraits/`): Protagonist Xingche (`hero`) with floating `NOVA-AI` companion drone, 4 core presales partners, and 8 futuristic street residents.
- **Dark Frosted-Glass HUD & Free Camera**: Smooth deadzone follow, mouse/touch drag-pan, scroll-wheel zoom (`0.96×–1.65×`), and `[C]` instant camera recenter.
- **NOVA-AI Copilot (`[Q]`)**: Holographic scene scan wave, smart next-station navigation recommendations, 60-second `+25%` Star Coin efficiency boost, and AI-assisted tactical clues across all 6 presales workflow stages.

---

## [v16.0] — Foundational Interactive Presales Workbench Engine

- Core 6-stage enterprise presales workflow workbench (`index.html`), 34 interactive workstations, 232 room navigation routes.
- After-hours Street & Smart Loft recharge loop (`life.html`), 11 quick-break activities, 62 street/home routes, local storage persistence.
- Hero 8-direction locomotion physics, interactive labs (`hero-lab.html`, `cast-b-lab.html`, `npc-lab.html`, `character-lab.html`), and automated regression test suite.
