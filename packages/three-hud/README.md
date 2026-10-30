# @gvaste/three-hud

Canvas-native retained HUD for Three.js 0.185.

The host owns the renderer, the animation loop, the game state, and the canvas size. The HUD draws after the game scene and then restores renderer state.

```ts
import { HUD, LinearBar } from "@gvaste/three-hud";
import { createHudOverlayAdapter } from "@gvaste/three-hud/three";
```

The main entry does not import Three.js. Only the `@gvaste/three-hud/three` renderer adapter does, so `three` is an optional peer for hosts that bring their own renderer adapter. `@gvaste/three-hud/webgl` (`createWebGL2HudAdapter`) draws the same HUD on a raw `WebGL2RenderingContext` with no Three.

Experimental Windfoil text lives on `@gvaste/three-hud/text/windfoil`. It is native-WebGPU only.

See [getting started](../../docs/api/GETTING_STARTED.md).
