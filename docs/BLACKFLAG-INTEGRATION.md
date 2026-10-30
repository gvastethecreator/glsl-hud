# Black Flag integration

Status: proposal. Nothing on the Black Flag side has changed.

Black Flag (`apps/blackflag-web/src/engine/servers/rendering/`) draws with its own WebGL2 renderer: `OwnRenderer` owns the context, `WebRenderingServer` walks canvases and sends commands to `QuadPass` and `ShapePass`, and modules draw through render steps (`GameScene.addRenderStep`). This note explains how that renderer would draw this HUD.

## The backend seam

On each frame the HUD core gives a backend this:

1. `encodeOverlayQueue(layers)`: the painter-ordered draw commands. These are shapes (`rect`, `rounded-rect`, `ring`, `line`, `glow`, `scanlines`), images (tinted quads) and text (glyph quads from the ASCII atlas, `fontId` `"pixel"` or SDF).
2. `buildHudInstances(layers, profile, cssViewport, dpr, frame)` (main entry, no Three, no DOM): this function resolves each layer's scale transform, pixel snapping and clips. It then writes three instance streams in draw order: `shapes`, `sdfText` and `pixelText`.

Every instance is the same unit quad (`-0.5..0.5`, uv `0..1` with v up), placed in clip space. Each instance is 16 floats (`INSTANCE_FLOATS`):

| Floats                     | Meaning                                                            |
| -------------------------- | ------------------------------------------------------------------ |
| `I_A..I_D`, `I_TX`, `I_TY` | 2D matrix: `x' = a x + c y + tx`, `y' = b x + d y + ty`            |
| `I_COLOR`                  | `0xRRGGBB`, sRGB, exact in a float                                 |
| `I_SHAPE`                  | `SHAPE_RECT` … `SHAPE_SCANLINES`                                   |
| `I_PARAMS..+3`             | shape params; the last one is opacity                              |
| `I_UV..+3`                 | uv rect (clip or glyph); for a glow: width, height, spread, radius |

A backend is a `HudRendererAdapter` whose `render` calls `buildHudInstances` and draws the three streams in order. It needs one instanced program (the SDF shapes and text use one shader), two atlas textures (SDF with linear filtering, pixel with nearest) and premultiplied blending (`ONE, ONE_MINUS_SRC_ALPHA`). The adapters:

- `./three`: `createHudOverlayAdapter` copies the streams into three `InstancedMesh` pools.
- `./webgl`: `createWebGL2HudAdapter({ gl, textAtlas? })` uploads each stream as is and makes one `drawArraysInstanced` call per non-empty stream (`HudInstancePass`). This follows Black Flag's `QuadPass` style: a packed stream, attribute divisor 1, and a program compiled when the pass is made. The quad corners come from `gl_VertexID`, so the pass has no vertex buffer.

The host still drives the frame: `hud.update(dt)` with injected time, then `hud.render(info)`. The deterministic loop and the queue hash tests (`overlayRaster.hashRgba`) work as before.

Parity: the cockpit showcase draws the same frame with both backends in one task and compares the pixels it reads back (`__SHOWCASE__.parity()`, e2e `showcase-cockpit.spec.ts`). At 1440×900 the largest difference is 1/255 on 0.07% of the pixels. This is Three's sRGB→linear→sRGB round trip.

## What Black Flag would change

1. **Dependency.** `apps/blackflag-web/package.json` adds `@gvaste/three-hud`. It imports the core from `.` and the adapter from `./webgl`. It does not need `three`.
2. **A HUD render step.** This could be a new `engine/servers/rendering/host/hud.ts`, next to `overlay.ts`:

   ```ts
   const adapter = createWebGL2HudAdapter({ gl: ownRenderer.gl, textAtlas });
   const hud = new HUD({ referenceSize, rendererAdapter: adapter });
   const remove = scene.addRenderStep(
     3000,
     () => camera,
     () => hud.render(info),
   );
   ```

   The depth goes above the crisp overlay (2000), so the HUD draws last, into the canvas. `hud.update(dt)` runs in the scene's update with the game clock.

3. **GL state.** The pass sets the state it needs and leaves `OwnRenderer`'s normal state: premultiplied blend, no VAO, no texture, no program. `YieldContext` and `RebindContext` need no change.
4. **Size.** The adapter reads the CSS size from `gl.canvas.clientWidth/Height` and the DPR from `drawingBufferWidth / clientWidth`. `OwnRenderer.resize` already sets the canvas size, so the HUD layer only needs `setReferenceSize` and `hud.resize()` on the same event.
5. **Input.** `connectHudPointerEvents(hud, canvas, hud.pointer)` goes on the game canvas. Black Flag must decide which of its own handlers yields when the HUD hit-tests a node.

No change is needed in `RenderingServer.ts`, `WebRenderingServer.ts`, `QuadPass.ts`, `ShapePass.ts`, `TextureStore.ts` or `ProgramCompiler.ts`. The HUD owns its pass and its two atlas textures.

## Gaps

- **WebGPU.** Black Flag has no WebGPU path (no `navigator.gpu` in `blackflag-web/src`), and this repository has no raw WebGPU backend. On Three's `WebGPURenderer`, the `./three` adapter draws only rects and images (`overlay-limited`). A WebGPU backend would read the same streams; it needs a WGSL port of `HudInstancePass`'s shader.
- **Text over shapes.** Both backends draw all shapes first and then all text. Text is never covered by a shape drawn after it in painter order. Both backends behave the same today. To fix this, interleave the three streams by command sequence (bind both atlases and choose the atlas per instance). After that fix, both adapters must change together.
- **Glow and scanlines.** These are per-instance shapes in the same pass, not a post pass. Glow is a premultiplied SDF falloff with alpha × 0.35 (close to additive). Scanlines use `gl_FragCoord`. There is no bloom or full-screen post. If Black Flag wants one, `ShaderPass` is the natural place, after the HUD step.
- **Images.** `encodeOverlayQueue` emits images as tinted quads. Neither backend samples the image texture yet. A textured image needs a `TextureStore` id on the instance and a texture slot in the pass.
- **Viewport sub-rect and render targets.** The WebGL2 adapter always draws to the whole canvas (`framebuffer: null`). It has no `cssViewport` option. `HudInstancePass.begin` already takes a target, if Black Flag wants the HUD in a sub-viewport texture.
- **Context loss.** `render` skips a lost context. Restoring it needs a new adapter (the program and the atlases are not rebuilt).
