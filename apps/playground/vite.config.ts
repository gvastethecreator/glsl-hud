import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const playgroundRoot = path.dirname(fileURLToPath(import.meta.url));
const packageSrc = path.resolve(playgroundRoot, "../../packages/hud/src");
const pagesBase = process.env.PLAYGROUND_BASE;
const base =
  pagesBase && pagesBase.length > 0 ? (pagesBase.endsWith("/") ? pagesBase : `${pagesBase}/`) : "/";

export default defineConfig({
  base,
  server: {
    host: "127.0.0.1",
    port: 14111,
    strictPort: true,
  },
  preview: {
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
        find: "@gvaste/hud/text/windfoil",
        replacement: path.join(packageSrc, "text/windfoil.ts"),
      },
      { find: "@gvaste/hud/text/sdf", replacement: path.join(packageSrc, "text/sdf.ts") },
      {
        find: "@gvaste/hud/text/bitmap",
        replacement: path.join(packageSrc, "text/bitmap.ts"),
      },
      { find: "@gvaste/hud/three", replacement: path.join(packageSrc, "three.ts") },
      { find: "@gvaste/hud/webgl", replacement: path.join(packageSrc, "webgl.ts") },
      { find: "@gvaste/hud", replacement: path.join(packageSrc, "index.ts") },
    ],
  },
});
