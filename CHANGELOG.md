# Changelog

## Unreleased

- Breaking: the package is now `@gvaste/hud` (was `@gvaste/three-hud`) and lives in `packages/hud`; it is renderer-agnostic, with `./three` and `./webgl` backends.
- Breaking: `createHudOverlayAdapter` and `HudResourcePool` moved to `@gvaste/hud/three`. The main entry no longer imports Three.js, and `three` is an optional peer. A boundary check keeps it that way.
- Package scope is now `@gvaste/hud` (was the `@scope` placeholder). Not published.
- Animation: `hud.animator` (tweens, springs, tickers) stepped by `hud.update(delta)`; `enter`/`exit` transitions, `animateValue`, `animateBar`, `bindInteraction`. See [MOTION_AND_THEME.md](docs/api/MOTION_AND_THEME.md).
- Effects: `Glow` and `Scanlines` primitives on the WebGL overlay.
- Theme: `SCIFI_THEME` / `createSciFiTheme` with hover, pressed, selected, disabled, and warning states; `Slot.setInteraction`.
- Widgets: `Icon` (first-party vector icons) and `RadialMenu`.
- Text: `rasterCanvasGlyphAtlas` and `createHudOverlayAdapter({ textAtlas })` for crisp system-font SDF glyphs.
- Fix: overlay shapes and text now output premultiplied, color-space-encoded color, so opacity fades blend correctly.
- Fix: a grown instance pool keeps its render order and does not dispose the shared unit quad.
- Playground: `showcase.html` cockpit demo and the review studio shell.
- Toolchain pins: pnpm 12.0.0, Vitest 5.1.2, Vite 8.4.0, oxlint 1.96.0, oxfmt 0.81.0, Playwright 1.65.1.
- Keep Three.js 0.185.1, TypeScript 7.0.2, and Playwright 1.62.1.
- Skip TypeScript 7.1-dev, Playwright 1.63 alpha, and unpublished Three.js r186.
- GitHub Pages deploys the playground demo (`PLAYGROUND_BASE=/threejs-hud-blueprint/`).

## 0.1.0

- Canvas-native Three.js HUD overlay with host-owned renderer and loop.
- Layout: two-pass box, absolute anchors, stack, grid.
- Input: pointer mapping, hit testing, capture, click.
- Widgets: panel, label, bars, gauge, crosshair, inventory, hotbar.
- Text backends on isolated experimental/compat subpaths: Windfoil (`@gvaste/hud/text/windfoil`, experimental native-WebGPU), SDF (`./text/sdf`), bitmap (`./text/bitmap`). The testing harness is `@gvaste/hud/testing` and is not a runtime HUD API.
- Quality gates: `validate:fast`, `validate:full`, `validate:release`.
- Known limitations and rollback: [KNOWN_LIMITATIONS.md](docs/api/KNOWN_LIMITATIONS.md).
