import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  Matrix4,
  MeshBasicMaterial,
  NearestFilter,
  OrthographicCamera,
  RGBAFormat,
  SRGBColorSpace,
  Scene,
  UnsignedByteType,
  type Texture,
} from "three";
import type { ReadonlyRect } from "../contracts/geometry.js";
import type { HudLayer } from "../core/HudLayer.js";
import { cssRectToDevice } from "../viewport/hostSurface.js";
import { HudResourcePool } from "./resourcePool.js";
import type { HudFrameInfo, HudRendererAdapter } from "./contracts.js";
import {
  OVERLAY_COLOR_POLICY,
  resolveOverlayRendererProfile,
  type OverlayRendererProfile,
} from "./overlayProfile.js";
import type { RenderQueueSnapshot } from "./renderQueue.js";
import {
  restoreRendererOverlayState,
  snapshotRendererOverlayState,
  type OverlayRendererLike,
} from "./overlayState.js";
import { createOverlayShaderMaterial, createTextMaterial } from "./overlayMaterial.js";
import {
  HudInstanceStream,
  INSTANCE_FLOATS,
  I_A,
  I_B,
  I_C,
  I_COLOR,
  I_D,
  I_PARAMS,
  I_SHAPE,
  I_TX,
  I_TY,
  I_UV,
  SHAPE_IMAGE,
  SHAPE_RECT,
  buildHudInstances,
  createHudInstanceFrame,
} from "./overlayInstances.js";
import {
  ASCII_ATLAS_HEIGHT,
  ASCII_ATLAS_WIDTH,
  rasterAsciiAtlas,
  type GlyphAtlasImage,
} from "../text/asciiAtlas.js";

export type HudOverlayAdapterOptions = Readonly<{
  renderer: OverlayRendererLike;
  /** Replaces the built-in 5×7 SDF atlas used by non-pixel fonts; same 16×6 ASCII grid. */
  textAtlas?: GlyphAtlasImage;
  clearDepth?: boolean;
  cssViewport?: ReadonlyRect;
  /** Host-owned textures keyed by HudTextureHandle.id. The adapter never disposes them. */
  textures?: ReadonlyMap<string, Texture>;
}>;

export type HudOverlayAdapter = HudRendererAdapter & {
  readonly clearDepth: boolean;
  readonly ownedResourceCount: number;
  readonly profile: OverlayRendererProfile;
  readonly colorPolicy: typeof OVERLAY_COLOR_POLICY;
  readonly lastQueue: RenderQueueSnapshot | null;
  readonly debugMeshCount: number;
  debugInstanceUv(index: number): readonly [number, number, number, number];
  debugInstanceShape(index: number): number;
  debugInstanceScale(index: number): { x: number; y: number };
  debugShapeUv(index: number): readonly [number, number, number, number];
  debugTextInstanceShape(index: number): number;
  debugShapeMaterial(): unknown;
  debugTextMaterial(): unknown;
};

type DisposableResource = { dispose: () => void };

export function createHudOverlayAdapter(options: HudOverlayAdapterOptions): HudOverlayAdapter {
  const renderer = options.renderer;
  const profile = resolveOverlayRendererProfile(renderer);
  const clearDepth = options.clearDepth === true;
  const cssViewport = options.cssViewport;
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 10);
  camera.position.z = 1;
  const owned: DisposableResource[] = [];
  const sdfAtlas = own(createAtlasTexture(true, LinearFilter, options.textAtlas));
  const pixelAtlas = own(createAtlasTexture(false, NearestFilter));
  const webgpuSafe = profile === "webgpu";
  const shapeMaterial = own(
    webgpuSafe
      ? new MeshBasicMaterial({
          transparent: true,
          depthTest: OVERLAY_COLOR_POLICY.depthTest,
          depthWrite: OVERLAY_COLOR_POLICY.depthWrite,
          toneMapped: OVERLAY_COLOR_POLICY.toneMapped,
        })
      : createOverlayShaderMaterial(false),
  );
  const sdfTextMaterial = own(
    webgpuSafe
      ? new MeshBasicMaterial({
          map: sdfAtlas,
          transparent: true,
          depthTest: OVERLAY_COLOR_POLICY.depthTest,
          depthWrite: OVERLAY_COLOR_POLICY.depthWrite,
          toneMapped: OVERLAY_COLOR_POLICY.toneMapped,
        })
      : createTextMaterial(sdfAtlas),
  );
  const pixelTextMaterial = own(
    webgpuSafe
      ? new MeshBasicMaterial({
          map: pixelAtlas,
          transparent: true,
          depthTest: OVERLAY_COLOR_POLICY.depthTest,
          depthWrite: OVERLAY_COLOR_POLICY.depthWrite,
          toneMapped: OVERLAY_COLOR_POLICY.toneMapped,
        })
      : createTextMaterial(pixelAtlas),
  );
  const pool = own(
    new HudResourcePool({ initialCapacity: 64, maxCapacity: 4096, material: shapeMaterial }),
  );
  pool.mesh.renderOrder = 1;
  scene.add(pool.mesh);
  const textPool = own(
    new HudResourcePool({
      initialCapacity: 64,
      maxCapacity: 4096,
      material: sdfTextMaterial,
    }),
  );
  textPool.mesh.renderOrder = 2;
  scene.add(textPool.mesh);
  const pixelTextPool = own(
    new HudResourcePool({
      initialCapacity: 64,
      maxCapacity: 4096,
      material: pixelTextMaterial,
    }),
  );
  pixelTextPool.mesh.renderOrder = 3;
  scene.add(pixelTextPool.mesh);
  const rectMatrix = new Matrix4();
  const instances = createHudInstanceFrame();
  const emptyStream = new HudInstanceStream();
  const imagePools = new Map<string, HudResourcePool>();

  let disposed = false;
  let lastQueue: RenderQueueSnapshot | null = null;

  return {
    id: "three-hud-overlay",
    clearDepth,
    profile,
    colorPolicy: OVERLAY_COLOR_POLICY,
    get ownedResourceCount() {
      return owned.length;
    },
    get lastQueue() {
      return lastQueue;
    },
    get debugMeshCount() {
      return scene.children.length;
    },
    debugInstanceUv(index: number) {
      return textPool.instanceUv(index);
    },
    debugInstanceShape(index: number) {
      return pool.instanceShape(index);
    },
    debugInstanceScale(index: number) {
      const array = pool.mesh.instanceMatrix.array;
      const base = index * 16;
      return { x: Number(array[base] ?? 0), y: Number(array[base + 5] ?? 0) };
    },
    debugShapeUv(index: number) {
      return pool.instanceUv(index);
    },
    debugTextInstanceShape(index: number) {
      return textPool.instanceShape(index);
    },
    debugShapeMaterial() {
      return pool.mesh.material;
    },
    debugTextMaterial() {
      return textPool.mesh.material;
    },
    initialize() {},
    resize() {},
    render(layers: readonly HudLayer[], _frame: HudFrameInfo) {
      if (disposed) return;
      const snapshot = snapshotRendererOverlayState(renderer);
      try {
        const viewport = cssViewport ?? readCssViewport(renderer);
        lastQueue = buildHudInstances(
          layers,
          profile,
          viewport,
          renderer.getPixelRatio?.() ?? 1,
          instances,
        );
        for (const images of imagePools.values()) images.beginFrame();
        upload(pool, instances.shapes);
        upload(textPool, webgpuSafe ? emptyStream : instances.sdfText);
        upload(pixelTextPool, webgpuSafe ? emptyStream : instances.pixelText);
        for (const images of imagePools.values()) images.endFrame();
        renderer.autoClear = false;
        renderer.autoClearColor = false;
        renderer.autoClearDepth = clearDepth;
        renderer.autoClearStencil = false;
        if (cssViewport) {
          const dpr = renderer.getPixelRatio?.() ?? 1;
          const device = cssRectToDevice(cssViewport, dpr);
          renderer.setViewport?.(device.x, device.y, device.width, device.height);
          renderer.setScissor?.(device.x, device.y, device.width, device.height);
          renderer.setScissorTest?.(true);
        } else {
          renderer.setScissorTest?.(false);
        }
        if (clearDepth) renderer.clear?.(false, true, false);
        scene.updateMatrixWorld(true);
        camera.updateMatrixWorld(true);
        renderer.render?.(scene, camera);
      } finally {
        restoreRendererOverlayState(renderer, snapshot);
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      scene.clear();
      for (const resource of owned) {
        if (typeof resource.dispose === "function") resource.dispose();
      }
      owned.length = 0;
    },
  };

  function own<T extends DisposableResource>(resource: T): T {
    owned.push(resource);
    return resource;
  }

  function imagePool(key: string, texture: Texture): HudResourcePool {
    const existing = imagePools.get(key);
    if (existing) return existing;
    const material = webgpuSafe
      ? new MeshBasicMaterial({
          map: texture,
          transparent: true,
          depthTest: OVERLAY_COLOR_POLICY.depthTest,
          depthWrite: OVERLAY_COLOR_POLICY.depthWrite,
          toneMapped: OVERLAY_COLOR_POLICY.toneMapped,
        })
      : createTextMaterial(texture);
    const images = own(new HudResourcePool({ initialCapacity: 16, maxCapacity: 4096, material }));
    images.mesh.renderOrder = 1;
    imagePools.set(key, images);
    scene.add(images.mesh);
    return images;
  }

  function upload(target: HudResourcePool, stream: HudInstanceStream): void {
    target.beginFrame();
    const f = stream.data;
    let imageCursor = 0;
    for (let index = 0; index < stream.count; index += 1) {
      const o = index * INSTANCE_FLOATS;
      const shape = f[o + I_SHAPE] ?? SHAPE_RECT;
      if (shape === SHAPE_IMAGE && stream === instances.shapes) {
        const key = instances.imageKeys[imageCursor] ?? "";
        imageCursor += 1;
        const texture = options.textures?.get(key);
        if (!texture) continue;
        const images = imagePool(key, texture);
        writeOne(images, f, o, shape);
        continue;
      }
      if (webgpuSafe && shape !== SHAPE_RECT && shape !== SHAPE_IMAGE) continue;
      writeOne(target, f, o, shape);
    }
    target.endFrame();
  }

  function writeOne(target: HudResourcePool, f: Float32Array, o: number, shape: number): void {
    const at = (offset: number): number => f[o + offset] ?? 0;
    rectMatrix.set(
      at(I_A),
      at(I_C),
      0,
      at(I_TX),
      at(I_B),
      at(I_D),
      0,
      at(I_TY),
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1,
    );
    target.writeInstance(target.acquireSlot(), rectMatrix, at(I_COLOR), {
      shape,
      params: [at(I_PARAMS), at(I_PARAMS + 1), at(I_PARAMS + 2), at(I_PARAMS + 3)],
      uv: [at(I_UV), at(I_UV + 1), at(I_UV + 2), at(I_UV + 3)],
    });
  }
}

function readCssViewport(renderer: OverlayRendererLike): ReadonlyRect | null {
  const target = {
    x: 0,
    y: 0,
    set(x: number, y: number) {
      this.x = x;
      this.y = y;
      return this;
    },
  };
  const size = renderer.getSize?.(target) ?? target;
  if (!Number.isFinite(size.x) || !Number.isFinite(size.y) || size.x <= 0 || size.y <= 0)
    return null;
  return { x: 0, y: 0, width: size.x, height: size.y };
}

function createAtlasTexture(
  sdf: boolean,
  filter: typeof NearestFilter | typeof LinearFilter,
  image?: GlyphAtlasImage,
): Texture {
  const texture = new DataTexture(
    image?.data ?? rasterAsciiAtlas(sdf),
    image?.width ?? ASCII_ATLAS_WIDTH,
    image?.height ?? ASCII_ATLAS_HEIGHT,
    RGBAFormat,
    UnsignedByteType,
  );
  texture.magFilter = filter;
  texture.minFilter = filter;
  texture.generateMipmaps = false;
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  texture.flipY = true;
  return texture;
}
