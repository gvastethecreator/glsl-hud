// The backend seam: what a GPU backend draws for a HUD frame. `buildHudInstances` turns the layers into the overlay queue
// (encodeOverlayQueue) and the queue into three instance streams, in this draw order: shapes (rects, rounded rects, rings, lines,
// images as tinted quads, glow and scanlines), SDF text glyphs, pixel text glyphs. Every instance is the same unit quad
// (-0.5..0.5, uv 0..1 with v up) placed in clip space, so a backend needs one instanced program and two atlas textures.
// No Three, no DOM: the Three adapter (./three) and the raw WebGL2 backend (./webgl) both read these streams.
import type { ReadonlyRect } from "../contracts/geometry.js";
import type { HudLayer } from "../core/HudLayer.js";
import type { HudNode } from "../core/HudNode.js";
import {
  logicalSizeToClip,
  logicalToClip,
  resolveLayerViewport,
  type LayerViewportTransform,
} from "../viewport/layerTransform.js";
import { snapCssToDevicePixel } from "../viewport/resolveViewport.js";
import { intersectRects } from "./clip.js";
import type { HudDrawCommand, ShapeParams } from "./commands.js";
import { encodeOverlayQueue } from "./encodeOverlayQueue.js";
import type { OverlayRendererProfile } from "./overlayProfile.js";
import type { RenderQueueSnapshot } from "./renderQueue.js";

export const SHAPE_RECT = 0;
export const SHAPE_ROUNDED = 1;
export const SHAPE_LINE = 2;
export const SHAPE_RING = 3;
export const SHAPE_IMAGE = 4;
export const SHAPE_TEXT = 5;
export const SHAPE_GLOW = 6;
export const SHAPE_SCANLINES = 7;

/**
 * Floats an instance: the quad's 2D matrix in clip space (a, b, c, d: x' = a x + c y + tx, y' = b x + d y + ty), tx, ty,
 * the colour (0xRRGGBB, exact in a float), the shape, four shape params (the last is opacity) and four uv words
 * (a uv rect u0, v0, u1, v1; a glow's width, height, spread, radius in logical units).
 */
export const INSTANCE_FLOATS = 16;
export const I_A = 0;
export const I_B = 1;
export const I_C = 2;
export const I_D = 3;
export const I_TX = 4;
export const I_TY = 5;
export const I_COLOR = 6;
export const I_SHAPE = 7;
export const I_PARAMS = 8;
export const I_UV = 12;

/** A growable array of instance records; `count` of them are this frame's. */
export class HudInstanceStream {
  data = new Float32Array(INSTANCE_FLOATS * 64);
  count = 0;

  /** The offset of a new record, uv preset to the full quad. */
  alloc(): number {
    const offset = this.count * INSTANCE_FLOATS;
    if (offset + INSTANCE_FLOATS > this.data.length) {
      const grown = new Float32Array(this.data.length * 2);
      grown.set(this.data);
      this.data = grown;
    }
    this.count += 1;
    this.data[offset + I_UV] = 0;
    this.data[offset + I_UV + 1] = 0;
    this.data[offset + I_UV + 2] = 1;
    this.data[offset + I_UV + 3] = 1;
    return offset;
  }
}

export type HudInstanceFrame = Readonly<{
  shapes: HudInstanceStream;
  sdfText: HudInstanceStream;
  pixelText: HudInstanceStream;
  /** Texture ids for SHAPE_IMAGE records, in the order those records were written into `shapes`. */
  imageKeys: string[];
}>;

export function createHudInstanceFrame(): HudInstanceFrame {
  return {
    shapes: new HudInstanceStream(),
    sdfText: new HudInstanceStream(),
    pixelText: new HudInstanceStream(),
    imageKeys: [],
  };
}

/**
 * Encode the layers and fill `into` for a target whose CSS viewport is `viewport` (null: each layer's reference size) at
 * `dpr` device pixels a CSS pixel. Returns the queue the streams came from.
 */
export function buildHudInstances(
  layers: readonly HudLayer[],
  profile: OverlayRendererProfile,
  viewport: ReadonlyRect | null,
  dpr: number,
  into: HudInstanceFrame,
): RenderQueueSnapshot {
  into.shapes.count = 0;
  into.sdfText.count = 0;
  into.pixelText.count = 0;
  into.imageKeys.length = 0;
  const queue = encodeOverlayQueue(layers, profile).snapshot();
  if (queue.commands.length === 0) return queue;
  const layerByNodeId = new Map<string, HudLayer>();
  for (const layer of layers) if (layer.enabled) indexLayerNodes(layer, layer, layerByNodeId);
  const fallback = layers.find((layer) => layer.enabled) ?? layers[0];
  if (!fallback) return queue;
  const transforms = new Map<HudLayer, LayerViewportTransform>();
  for (const command of queue.commands) {
    const layer = layerByNodeId.get(command.sourceNodeId) ?? fallback;
    let transform = transforms.get(layer);
    if (!transform) {
      transform = resolveLayerViewport({
        referenceSize: layer.referenceSize,
        viewport: viewport ?? {
          x: 0,
          y: 0,
          width: layer.referenceSize.width,
          height: layer.referenceSize.height,
        },
        mode: layer.scaleMode,
        zoom: layer.zoom,
        zoomAnchor: layer.zoomAnchor,
        dpr,
        safeInsets: layer.safeInsets,
        pixelSnap: layer.pixelSnap,
        integerDownscale: layer.integerDownscale,
      });
      transforms.set(layer, transform);
    }
    writeCommand(command, transform, into);
  }
  return queue;
}

function writeCommand(
  command: HudDrawCommand,
  transform: LayerViewportTransform,
  into: HudInstanceFrame,
): void {
  if (command.kind === "text") {
    const pixel = command.fontId === "pixel";
    const stream = pixel ? into.pixelText : into.sdfText;
    const snapTransform = pixel ? { ...transform, pixelSnap: true } : transform;
    for (const glyph of command.glyphs) {
      if (command.clip && !intersectRects(glyph, command.clip)) continue;
      const o = placeRect(stream, glyph, snapTransform);
      head(stream.data, o, command.fill, SHAPE_TEXT, 0, pixel ? 1 : 0, 0, command.opacity);
      uv(stream.data, o, glyph.u0, glyph.v0, glyph.u1, glyph.v1);
    }
    return;
  }
  const shapes = into.shapes;
  if (command.kind === "image") {
    if (command.clip && !intersectRects(command.bounds, command.clip)) return;
    const o = placeRect(shapes, command.bounds, transform);
    head(shapes.data, o, command.tint, SHAPE_IMAGE, 0, 0, 0, command.opacity);
    clipToUv(shapes.data, o, command.bounds, command.clip);
    into.imageKeys.push(command.resource.id.replace(/:(nearest|linear)$/, ""));
    return;
  }
  if (command.kind !== "shape") return;
  const params = command.shapeParams;
  if (command.shape === "glow" || command.shape === "scanlines") {
    if (command.clip && !intersectRects(command.bounds, command.clip)) return;
    const o = placeRect(shapes, command.bounds, transform);
    if (command.shape === "glow") {
      head(
        shapes.data,
        o,
        command.fill,
        SHAPE_GLOW,
        params?.inset === true ? 1 : 0,
        0,
        0,
        command.opacity,
      );
      uv(
        shapes.data,
        o,
        command.bounds.width,
        command.bounds.height,
        params?.spread ?? 12,
        params?.radius ?? 0,
      );
    } else {
      const dpr = transform.dpr;
      head(
        shapes.data,
        o,
        command.fill,
        SHAPE_SCANLINES,
        Math.max(2, (params?.spacing ?? 3) * dpr),
        params?.intensity ?? 0.18,
        (params?.phase ?? 0) * dpr,
        command.opacity,
      );
    }
    return;
  }
  if (command.shape === "line" && params) {
    const o = placeLine(shapes, params, transform);
    head(shapes.data, o, command.fill, SHAPE_LINE, params.strokeWidth ?? 1, 0, 0, command.opacity);
    return;
  }
  if (command.clip && !intersectRects(command.bounds, command.clip)) return;
  const o = placeRect(shapes, command.bounds, transform);
  clipToUv(shapes.data, o, command.bounds, command.clip);
  if (command.shape === "ring") {
    const inner = params?.innerRadius ?? 0;
    const outer = params?.outerRadius ?? 1;
    head(
      shapes.data,
      o,
      command.fill,
      SHAPE_RING,
      outer <= 0 ? 0 : inner / outer,
      params?.startAngle ?? 0,
      params?.sweep ?? Math.PI * 2,
      command.opacity,
    );
    return;
  }
  if (command.shape === "rounded-rect") {
    const radius = params?.radius ?? 0;
    const minSide = Math.min(command.bounds.width, command.bounds.height);
    head(
      shapes.data,
      o,
      command.fill,
      SHAPE_ROUNDED,
      minSide <= 0 ? 0 : Math.min(0.5, radius / minSide),
      0,
      0,
      command.opacity,
    );
    return;
  }
  head(shapes.data, o, command.fill, SHAPE_RECT, 0, 0, 0, command.opacity);
}

function head(
  f: Float32Array,
  o: number,
  color: number,
  shape: number,
  p0: number,
  p1: number,
  p2: number,
  p3: number,
): void {
  f[o + I_COLOR] = color & 0xffffff;
  f[o + I_SHAPE] = shape;
  f[o + I_PARAMS] = p0;
  f[o + I_PARAMS + 1] = p1;
  f[o + I_PARAMS + 2] = p2;
  f[o + I_PARAMS + 3] = p3;
}

function uv(f: Float32Array, o: number, u0: number, v0: number, u1: number, v1: number): void {
  f[o + I_UV] = u0;
  f[o + I_UV + 1] = v0;
  f[o + I_UV + 2] = u1;
  f[o + I_UV + 3] = v1;
}

function placeRect(
  stream: HudInstanceStream,
  bounds: ReadonlyRect,
  transform: LayerViewportTransform,
): number {
  const o = stream.alloc();
  const f = stream.data;
  const snapped = snapDrawBounds(bounds, transform);
  const center = logicalToClip(
    { x: snapped.x + snapped.width / 2, y: snapped.y + snapped.height / 2 },
    transform,
  );
  const size = logicalSizeToClip({ width: snapped.width, height: snapped.height }, transform);
  f[o + I_A] = size.width;
  f[o + I_B] = 0;
  f[o + I_C] = 0;
  f[o + I_D] = size.height;
  f[o + I_TX] = center.x;
  f[o + I_TY] = center.y;
  return o;
}

function placeLine(
  stream: HudInstanceStream,
  params: ShapeParams,
  transform: LayerViewportTransform,
): number {
  const o = stream.alloc();
  const f = stream.data;
  const x1 = params.x1 ?? 0;
  const y1 = params.y1 ?? 0;
  const x2 = params.x2 ?? 0;
  const y2 = params.y2 ?? 0;
  const stroke = Math.max(1, params.strokeWidth ?? 1);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.max(stroke, Math.hypot(dx, dy));
  const center = logicalToClip({ x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, transform);
  const size = logicalSizeToClip({ width: length, height: stroke }, transform);
  // HUD y points down and clip y up: the angle turns the other way.
  const angle = -Math.atan2(dy, dx);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  f[o + I_A] = cos * size.width;
  f[o + I_B] = sin * size.width;
  f[o + I_C] = -sin * size.height;
  f[o + I_D] = cos * size.height;
  f[o + I_TX] = center.x;
  f[o + I_TY] = center.y;
  return o;
}

function indexLayerNodes(layer: HudLayer, node: HudNode, into: Map<string, HudLayer>): void {
  into.set(node.id, layer);
  for (const child of node.children) indexLayerNodes(layer, child, into);
}

/** The visible part of `bounds` as a uv rect of the quad (v up), so a clip cuts the shape instead of squashing it. */
function clipToUv(
  f: Float32Array,
  o: number,
  bounds: ReadonlyRect,
  clip: ReadonlyRect | null | undefined,
): void {
  if (!clip || bounds.width === 0 || bounds.height === 0) return;
  const u0 = (clip.x - bounds.x) / bounds.width;
  const u1 = (clip.x + clip.width - bounds.x) / bounds.width;
  const vHud0 = (clip.y - bounds.y) / bounds.height;
  const vHud1 = (clip.y + clip.height - bounds.y) / bounds.height;
  uv(f, o, clamp01(u0), clamp01(1 - vHud1), clamp01(u1), clamp01(1 - vHud0));
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function snapDrawBounds(bounds: ReadonlyRect, transform: LayerViewportTransform): ReadonlyRect {
  if (!transform.pixelSnap || transform.scaleX === 0 || transform.scaleY === 0) return bounds;
  const dpr = transform.dpr;
  const x0 = snapCssToDevicePixel(transform.offsetX + bounds.x * transform.scaleX, dpr);
  const y0 = snapCssToDevicePixel(transform.offsetY + bounds.y * transform.scaleY, dpr);
  const x1 = snapCssToDevicePixel(
    transform.offsetX + (bounds.x + bounds.width) * transform.scaleX,
    dpr,
  );
  const y1 = snapCssToDevicePixel(
    transform.offsetY + (bounds.y + bounds.height) * transform.scaleY,
    dpr,
  );
  return {
    x: (x0 - transform.offsetX) / transform.scaleX,
    y: (y0 - transform.offsetY) / transform.scaleY,
    width: Math.max(0, x1 - x0) / transform.scaleX,
    height: Math.max(0, y1 - y0) / transform.scaleY,
  };
}
