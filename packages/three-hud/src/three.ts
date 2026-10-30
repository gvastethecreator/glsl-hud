/**
 * Three.js renderer adapter. The main entry is renderer-agnostic; this subpath is the only
 * public entry that imports `three`.
 */
export {
  createHudOverlayAdapter,
  type HudOverlayAdapter,
  type HudOverlayAdapterOptions,
} from "./render/createHudOverlayAdapter.js";
export {
  HudResourcePool,
  type HudResourcePoolOptions,
  type PoolDiagnostics,
} from "./render/resourcePool.js";
