/**
 * Raw WebGL2 renderer adapter, in the style of Black Flag's own renderer: no Three. It draws the same instance streams
 * (`buildHudInstances`, main entry) as the `./three` adapter.
 */
export {
  createWebGL2HudAdapter,
  type WebGL2HudAdapter,
  type WebGL2HudAdapterOptions,
} from "./render/webgl/createWebGL2HudAdapter.js";
export { HudInstancePass, type HudPassTarget } from "./render/webgl/HudInstancePass.js";
