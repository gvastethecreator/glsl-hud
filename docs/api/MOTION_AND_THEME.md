# Motion, effects, and the sci-fi theme

## Animation clock

`hud.animator` is a `HudAnimator`. `hud.update(delta)` steps it with the host's delta before invalidation runs. The package reads no wall clock, so the same delta sequence gives the same frames and the same raster hashes.

```ts
hud.animator.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

hud.animator.tween({ from: 0, to: 1, duration: 0.3, onUpdate: (v) => node.setOpacity(v) });
hud.animator.to(node, { x: 120, opacity: 1 }, { duration: 0.25, ease: HudEasings.outCubic });
const spring = hud.animator.spring({ value: 0, onUpdate: (v) => crosshair.setSpread(v) });
spring.impulse(140); // kick, then settle back to the target
```

- Tweens with the same `key` replace each other. `animator.to` keys by node and property.
- Springs integrate in fixed 1/240 s substeps, so splitting a delta never changes the result.
- With `reducedMotion`, tweens finish on their next step and springs snap to their target.

## Helpers

| Helper                                     | Use                                                                              |
| ------------------------------------------ | -------------------------------------------------------------------------------- |
| `enter(animator, node, { preset })`        | Show with `fade`, `slide-up/down/left/right`, or `pop`.                          |
| `exit(animator, node, { preset })`         | Animate out, hide, then restore the resting transform.                           |
| `animateValue(animator, widget, to)`       | Interpolate `LinearBar`, `RadialBar`, `Gauge`, or any `{ id, value, setValue }`. |
| `animateBar(animator, bar, to)`            | Damage readout: the fill drops fast and the delayed chip trails.                 |
| `bindInteraction(hud, node, { onChange })` | Hover and press scale spring plus a state callback for theme repaints.           |

`bindInteraction` reads `hud.pointer.hovered` and `hud.pointer.pressed`, so a hit on any descendant counts.

## Effects

- `Glow`: soft, mostly additive halo. `wrap(target)` sizes it around a sibling. `inset: true` lights the inner edge for vignettes and damage flashes.
- `Scanlines`: device-pixel line overlay. Drive `setPhase` from the animator for a rolling effect.

Both default to `pointerEvents: "none"`. They render only on the WebGL overlay; the WebGPU overlay skips them and the CPU raster harness ignores them.

## Text atlas

`rasterCanvasGlyphAtlas()` rasterizes a monospace system font into an SDF atlas on the built-in 16×6 grid. Pass it as `createHudOverlayAdapter({ textAtlas })` from `@gvaste/three-hud/three`. Non-`pixel` labels then draw crisp glyphs with lowercase. Layout metrics stay those of the built-in face. No font file is bundled.

## Sci-fi theme

`SCIFI_THEME` (or `createSciFiTheme({ accent, info, glow, scanlines })`) is an amber-on-glass cockpit palette. It adds the color tokens `accent`, `info`, `warning`, `health`, `edge`, `hover`, `pressed`, `disabled`, and `disabledText`. It also adds `effects.glow` and `effects.scanlines` hints. Widget sets cover `hovered`, `pressed`, `selected`, `disabled`, and a `warning` variant for `Slot`, `LinearBar`, `RadialMenu`, and `Button`. `Slot.setInteraction({ hovered, pressed, variant })` applies them.

## Widgets added with the theme

- `Icon`: first-party vector icons (`HUD_ICON_NAMES`) drawn with line and ring primitives.
- `RadialMenu`: direction-picked wheel. `indexAt(x, y)` maps a logical pointer to an item; `setHighlight(index)` repaints from the theme.

## Showcase

`apps/playground/showcase.html` is a cockpit scene that uses all of the above. See the [playground README](../../apps/playground/README.md).
