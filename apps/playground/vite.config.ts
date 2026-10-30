import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const playgroundRoot = path.dirname(fileURLToPath(import.meta.url));
const packageSrc = path.resolve(playgroundRoot, "../../packages/three-hud/src");

export default defineConfig({
  server: {
    host: "127.0.0.1",
    port: 4174,
    strictPort: true,
  },
  build: {
    rolldownOptions: {
      input: {
        main: path.join(playgroundRoot, "index.html"),
        showcase: path.join(playgroundRoot, "showcase.html"),
      },
    },
  },
  resolve: {
    alias: [
      {
        find: "@gvaste/three-hud/text/windfoil",
        replacement: path.join(packageSrc, "text/windfoil.ts"),
      },
      { find: "@gvaste/three-hud/text/sdf", replacement: path.join(packageSrc, "text/sdf.ts") },
      {
        find: "@gvaste/three-hud/text/bitmap",
        replacement: path.join(packageSrc, "text/bitmap.ts"),
      },
      { find: "@gvaste/three-hud/three", replacement: path.join(packageSrc, "three.ts") },
      { find: "@gvaste/three-hud/webgl", replacement: path.join(packageSrc, "webgl.ts") },
      { find: "@gvaste/three-hud", replacement: path.join(packageSrc, "index.ts") },
    ],
  },
});
