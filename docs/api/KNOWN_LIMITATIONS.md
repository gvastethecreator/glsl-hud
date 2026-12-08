# v0.1 known limitations

- The public API is pre-1.0. A breaking change increments the minor version.
- Windfoil is experimental and native-WebGPU only. Import `@gvaste/hud/text/windfoil`. The main entry never selects it.
- SDF and bitmap backends are isolated subpaths. Bitmap claims integer nearest scaling only.
- v0.1 does not include Flexbox, CSS Grid, world-space HUD, XR, keyboard or gamepad focus, or React bindings.
- Complex-script and bidi text are not claimed.
- Third-party fonts are not bundled. Hosts supply licensed `FontSource` bytes.
- Compatibility cells outside Chromium WebGL and Node import are unverified until their evidence exists.
- Text batches draw after all shapes in a layer. A shape drawn over a label (modal panel, dim overlay) does not cover that label; hide it instead.
- `zIndex` orders single nodes and is not inherited by children. Stack containers by insertion order.
- `Glow` and `Scanlines` render on the WebGL overlay only. The CPU raster harness skips them.
- Native WebGPU overlay uses `MeshBasicMaterial` and skips line, ring, rounded-rect, and atlas text. Use WebGL for the full primitive set.
- `@gvaste/hud` is not published yet. A registry release needs npm auth for the `@gvaste` scope.

## Rollback

CAUTION: never overwrite a published version.

Deprecate the bad version. Then publish a patch from a verified commit. Keep the failed tarball under `release/`.
