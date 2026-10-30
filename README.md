# Three HUD

**Working identifier:** `three-hud`  
**Package name:** `@gvaste/three-hud` (not yet published).  
**Status:** v0.1 code exists in this workspace. Public publish is blocked. `releaseReady` is false.

Three HUD is a retained-mode HUD library for vanilla Three.js. It draws game UI inside the Three.js canvas: text, bars, gauges, inventories, hotbars, crosshairs, panels, and icons.

The package does not recreate HTML or CSS. It does not own the host frame loop. It does not require React.

v0.1 has three text paths:

- **Windfoil** — experimental analytic text on native WebGPU.
- **SDF** — smooth text for the compatibility path.
- **Bitmap** — pixel text and icon atlases at declared sizes and integer scales.

## Start here

1. Read `RESUMEN_EJECUTIVO_ES.md` for a Spanish summary.
2. Read `docs/product/PRODUCT_SPEC.md` for product scope.
3. Read `docs/api/GETTING_STARTED.md` to host a HUD overlay.
4. Read `docs/api/KNOWN_LIMITATIONS.md` for v0.1 limits and rollback.
5. Open `architecture-explorer.html` for the ticket and architecture dashboard.
6. Run the playground with the command below.

## Run the playground

```bash
pnpm install
pnpm --filter @three-hud/playground dev --host 127.0.0.1 --port 4174
```

Open `http://127.0.0.1:4174/`. Add `/?webgpu=1` for the WebGPU renderer path.

Playground keys:

- The maze walks a wireframe tour. Press `P` to pause it.
- `W` `A` `S` `D` move. `Q` `E` turn. `Shift` sprint.
- `1` through `6` hotbar slots.
- `T` invert the monochrome HUD.
- `F` switch `ui`/`pixel` font.

In VS Code, run **🚀 Dev** from the task list. Other common tasks: **📦 Build**, **✅ Test**, **⚡ Fast**.

## Shape

```mermaid
flowchart LR
    Host[Three.js host application] --> HUD[HUD lifecycle]
    HUD --> Tree[Retained node tree]
    HUD --> Viewport[Logical viewport + layers]
    Tree --> Layout[Two-pass layout]
    Layout --> Primitives[Primitives + widgets]
    Primitives --> Queue[Canonical render queue]
    Queue --> Three[Three.js overlay adapter]
    Queue --> Text[Canonical glyph runs]
    Text --> Windfoil[Windfoil / WebGPU]
    Text --> SDF[SDF adapter]
    Text --> Bitmap[Bitmap / pixel]
    HUD --> Input[Pointer mapping + hit testing]
```

The host owns the renderer, canvas, clock, game state, and loop. The HUD owns only resources that it creates or that the host transfers to it.

## Workspace

- one publishable ESM package in `packages/three-hud`
- optional text backends on subpath exports
- one vanilla playground that uses public package names
- one packed external-consumer fixture
- browser tests and visual labs
- architecture, package, compatibility, memory, and release gates

## Package exports

```text
@gvaste/three-hud
@gvaste/three-hud/text/windfoil
@gvaste/three-hud/text/sdf
@gvaste/three-hud/text/bitmap
@gvaste/three-hud/testing
```

The main entry must not import optional backend code, font parsers, workers, or browser globals at module evaluation.

## Commands

```bash
pnpm install
pnpm run validate:fast
pnpm run validate:full
pnpm run validate:release
```

Run `pnpm run validate:fast` before a normal closeout.  
Run `pnpm run validate:full` for renderer, text, or milestone work.  
If `releaseReady` is false, do not treat `pnpm run validate:release` as green.

## Toolchain

These are the current pinned latest **stable** versions. Pre-release tags are not in use.

| Tool       | Pin       | Notes                                                |
| ---------- | --------- | ---------------------------------------------------- |
| pnpm       | 11.22.0   | `packageManager` field. CI uses the same version.    |
| Node.js    | >=22.12.0 | Engine floor.                                        |
| TypeScript | 7.0.2     | Latest stable. 7.1 is still `next`.                  |
| Vite       | 8.2.1     | Rolldown-backed Vite 8.                              |
| Vitest     | 4.1.11    | Latest 4.x. Vitest 5 is RC only.                     |
| Playwright | 1.62.1    | Latest stable. 1.63 is alpha.                        |
| oxlint     | 1.79.0    | React Compiler rule split does not apply here.       |
| oxfmt      | 0.64.0    | Adds `operatorPosition`. Default style is unchanged. |
| Three.js   | 0.185.1   | Peer `>=0.185.0 <0.186.0`. r186 is not published.    |

## Font policy

This repository does not bundle third-party font binaries. The host supplies fonts, or a licensed fixture supplies them. Each redistributed font needs a provenance and license record.

## Program size

- 12 epics
- 6 evidence milestones
- 73 tickets
- 16 architecture decisions

Ticket briefs live in `planning/tickets/`. Live status belongs in GitHub when that tracker is connected.
