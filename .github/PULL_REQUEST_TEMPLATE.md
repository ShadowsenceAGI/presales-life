## Summary
Briefly describe what this PR changes and why.

## Type of Change
- [ ] Bug fix
- [ ] New feature (presales workflow, UI, or scene)
- [ ] Art / Animation / Sprite asset update
- [ ] Performance / Rendering optimization
- [ ] Documentation / Localization

## Verification Checklist
- [ ] Ran `npm run stamp:assets` (if any `source/*.js` or `source/*.css` changed)
- [ ] `node source/stamp-assets.mjs --check` passes
- [ ] `node source/build-hero-v16.mjs --check` passes
- [ ] `npm run validate` passes
- [ ] `npm run validate:life` passes
- [ ] `node source/test-locomotion.mjs && node source/test-scene-locomotion.mjs && node source/test-patrol.mjs` pass
- [ ] Verified in browser with zero console errors and zero 404s

## Screenshots (for visual changes)
Attach before/after screenshots if applicable.
