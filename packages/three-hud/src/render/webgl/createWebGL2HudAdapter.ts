import type { ReadonlyRect } from "../../contracts/geometry.js";
import type { HudLayer } from "../../core/HudLayer.js";
import {
  ASCII_ATLAS_HEIGHT,
  ASCII_ATLAS_WIDTH,
  rasterAsciiAtlas,
  type GlyphAtlasImage,
} from "../../text/asciiAtlas.js";
import type { HudFrameInfo, HudRendererAdapter } from "../contracts.js";
import {
  buildHudInstances,
  createHudInstanceFrame,
  type HudInstanceFrame,
} from "../overlayInstances.js";
import type { RenderQueueSnapshot } from "../renderQueue.js";
import { HudInstancePass } from "./HudInstancePass.js";

export type WebGL2HudAdapterOptions = Readonly<{
  /** The host's context. The HUD draws into its canvas after the host's frame and never clears it. */
  gl: WebGL2RenderingContext;
  /** Replaces the built-in 5×7 SDF atlas used by non-pixel fonts; same 16×6 ASCII grid. */
  textAtlas?: GlyphAtlasImage;
}>;

export type WebGL2HudAdapter = HudRendererAdapter & {
  readonly lastQueue: RenderQueueSnapshot | null;
  /** The instance streams of the last frame drawn. */
  readonly instances: HudInstanceFrame;
  /** Draw calls of the last frame: one a non-empty stream, three at most. */
  readonly drawCalls: number;
};

/**
 * The HUD on raw WebGL2, with no Three: the same instance streams the Three adapter uploads, drawn by one instanced pass
 * into the canvas. GL is the host's: `render` sets the state it needs and leaves Black Flag's normal state (premultiplied
 * blend, nothing bound); a host with its own state cache (Three's `renderer.resetState()`) resets it after.
 */
export function createWebGL2HudAdapter(options: WebGL2HudAdapterOptions): WebGL2HudAdapter {
  const gl = options.gl;
  const pass = new HudInstancePass(gl);
  const sdfAtlas = createAtlasTexture(gl, true, options.textAtlas);
  const pixelAtlas = createAtlasTexture(gl, false);
  const instances = createHudInstanceFrame();
  let lastQueue: RenderQueueSnapshot | null = null;
  let disposed = false;

  return {
    id: "webgl2-hud",
    get lastQueue() {
      return lastQueue;
    },
    instances,
    get drawCalls() {
      return pass.draws;
    },
    initialize() {},
    resize() {},
    render(layers: readonly HudLayer[], _frame: HudFrameInfo) {
      if (disposed || gl.isContextLost()) return;
      const width = gl.drawingBufferWidth;
      const height = gl.drawingBufferHeight;
      const css = cssViewport(gl);
      lastQueue = buildHudInstances(layers, "webgl", css, css ? width / css.width : 1, instances);
      pass.begin({ framebuffer: null, width, height });
      pass.draw(instances.shapes, null);
      pass.draw(instances.sdfText, sdfAtlas);
      pass.draw(instances.pixelText, pixelAtlas);
      pass.end();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      pass.destroy();
      gl.deleteTexture(sdfAtlas);
      gl.deleteTexture(pixelAtlas);
    },
  };
}

/** The canvas's CSS box, which the layers lay out in; null when the canvas has no layout (an offscreen canvas). */
function cssViewport(gl: WebGL2RenderingContext): ReadonlyRect | null {
  const canvas = gl.canvas as { clientWidth?: number; clientHeight?: number };
  const width = canvas.clientWidth ?? 0;
  const height = canvas.clientHeight ?? 0;
  return width > 0 && height > 0 ? { x: 0, y: 0, width, height } : null;
}

function createAtlasTexture(
  gl: WebGL2RenderingContext,
  sdf: boolean,
  image?: GlyphAtlasImage,
): WebGLTexture {
  const filter = sdf ? gl.LINEAR : gl.NEAREST;
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  // The atlas rows go top first; turned over on the way up, as the Three adapter's DataTexture is (atlasUv has v up).
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA8,
    image?.width ?? ASCII_ATLAS_WIDTH,
    image?.height ?? ASCII_ATLAS_HEIGHT,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    image?.data ?? rasterAsciiAtlas(sdf),
  );
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return texture;
}
