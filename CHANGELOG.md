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
- Fix: a grown instance pool keeps its render order, so text no longer drops under panels once a scene passes 64 glyphs.
- Playground: `showcase.html` cockpit demo.

- Toolchain pins: pnpm 11.22.0, Vitest 4.1.11, oxlint 1.79.0, oxfmt 0.64.0.
- Keep Three.js 0.185.1, TypeScript 7.0.2, Vite 8.2.1, and Playwright 1.62.1 (already latest stable).
- Skip Vitest 5 RC, pnpm 12 RC, TypeScript 7.1-dev, Playwright 1.63 alpha, and unpublished Three.js r186.

## 0.1.0

- Canvas-native Three.js HUD overlay with host-owned renderer and loop.
- Layout: two-pass box, absolute anchors, stack, grid.
- Input: pointer mapping, hit testing, capture, click.
- Widgets: panel, label, bars, gauge, crosshair, inventory, hotbar.
- Text backends on isolated experimental/compat subpaths: Windfoil (`@gvaste/hud/text/windfoil`, experimental native-WebGPU), SDF (`./text/sdf`), bitmap (`./text/bitmap`). The testing harness is `@gvaste/hud/testing` and is not a runtime HUD API.
- Quality gates: `validate:fast`, `validate:full`, `validate:release`.
- Known limitations and rollback: [KNOWN_LIMITATIONS.md](docs/api/KNOWN_LIMITATIONS.md).
