# Code map: threejs-hud-blueprint

Generated: 2026-12-08T02:53:33Z | Commit: `949354b81fb4` | Schema: 2
Generation: `769f03316834c53e5a2d404e064e1f059e7711c4c36e92d371c22fc3b8e700db`
Scope: . | Inventory: working-tree
Nodes: 261 | Edges: 1295 | Flows: 0

## Coverage

- Analysis: **partial**; 245 analyzed of 251 included files.
- Configuration files: 6; omitted untracked files: 0.
- Unresolved references and analysis limits: 335.
- Static references and call paths do not prove runtime execution or test coverage.

## Modules

- `apps/playground/package.json` | module | Playground | callers: none | callees: none | tests: 0 | entry: none
- `apps/playground/src/labs/capability.ts` | module | Playground | callers: none | callees: external:javascript:three | tests: 0 | entry: none
- `apps/playground/src/labs/review.ts` | module | Playground | callers: apps/playground/src/main.ts, apps/playground/src/main.ts | callees: apps/playground/src/studio.ts | tests: 0 | entry: none
- `apps/playground/src/main.ts` | module | Playground | callers: none | callees: apps/playground/src/labs/review.ts, apps/playground/src/labs/review.ts, apps/playground/src/maze.ts, apps/playground/src/maze.ts | tests: 0 | entry: none
- `apps/playground/src/maze.ts` | module | Playground | callers: apps/playground/src/main.ts, apps/playground/src/main.ts | callees: external:javascript:three | tests: 0 | entry: none
- `apps/playground/src/showcase.ts` | module | Playground | callers: none | callees: external:javascript:three | tests: 0 | entry: none
- `apps/playground/src/studio.ts` | module | Playground | callers: apps/playground/src/labs/review.ts, apps/playground/src/main.ts, apps/playground/src/main.ts | callees: none | tests: 0 | entry: none
- `apps/playground/tsconfig.json` | module | Playground | callers: none | callees: none | tests: 0 | entry: none
- `apps/playground/vite.config.ts` | module | Playground | callers: none | callees: external:javascript:node:path, external:javascript:node:url, external:javascript:node:url, external:javascript:vite | tests: 0 | entry: none
- `e2e/context-loss.spec.ts` | module | E2E | callers: none | callees: external:javascript:@playwright/test, external:javascript:@playwright/test | tests: 0 | entry: none
- `e2e/hud-improve.spec.ts` | module | E2E | callers: none | callees: external:javascript:@playwright/test, external:javascript:@playwright/test | tests: 0 | entry: none
- `e2e/input.spec.ts` | module | E2E | callers: none | callees: external:javascript:@playwright/test, external:javascript:@playwright/test | tests: 0 | entry: none
- `e2e/inventory.spec.ts` | module | E2E | callers: none | callees: external:javascript:@playwright/test, external:javascript:@playwright/test | tests: 0 | entry: none
- `e2e/labs.spec.ts` | module | E2E | callers: none | callees: external:javascript:@playwright/test, external:javascript:@playwright/test | tests: 0 | entry: none
- `e2e/overlay-state.spec.ts` | module | E2E | callers: none | callees: external:javascript:@playwright/test, external:javascript:@playwright/test | tests: 0 | entry: none
- `e2e/showcase-cockpit.spec.ts` | module | E2E | callers: none | callees: external:javascript:@playwright/test, external:javascript:@playwright/test | tests: 0 | entry: none
- `e2e/showcase.spec.ts` | module | E2E | callers: none | callees: external:javascript:@playwright/test, external:javascript:@playwright/test | tests: 0 | entry: none
- `e2e/smoke.spec.ts` | module | E2E | callers: none | callees: external:javascript:@playwright/test, external:javascript:@playwright/test | tests: 0 | entry: none
- `external:javascript:@playwright/test` | external | External | callers: e2e/context-loss.spec.ts, e2e/context-loss.spec.ts, e2e/hud-improve.spec.ts, e2e/hud-improve.spec.ts | callees: none | tests: 0 | entry: none
- `external:javascript:node:child_process` | external | External | callers: scripts/archive-release.mjs, scripts/archive-release.mjs, scripts/bundle-verify.mjs, scripts/bundle-verify.mjs | callees: none | tests: 1 | entry: none
- Showing 20 of 261 nodes. Query `impact --module <path>` or open the HTML hierarchy for the rest.

## Edges

- `apps/playground/src/labs/capability.ts` -> `external:javascript:three` | imports
- `apps/playground/src/labs/review.ts` -> `apps/playground/src/studio.ts` | imports (type only)
- `apps/playground/src/main.ts` -> `apps/playground/src/labs/review.ts` | calls
- `apps/playground/src/main.ts` -> `apps/playground/src/labs/review.ts` | imports
- `apps/playground/src/main.ts` -> `apps/playground/src/maze.ts` | calls
- `apps/playground/src/main.ts` -> `apps/playground/src/maze.ts` | imports
- `apps/playground/src/main.ts` -> `apps/playground/src/studio.ts` | calls
- `apps/playground/src/main.ts` -> `apps/playground/src/studio.ts` | imports
- `apps/playground/src/main.ts` -> `external:javascript:three` | imports
- `apps/playground/src/maze.ts` -> `external:javascript:three` | imports
- `apps/playground/src/showcase.ts` -> `external:javascript:three` | imports
- `apps/playground/vite.config.ts` -> `external:javascript:node:path` | imports
- `apps/playground/vite.config.ts` -> `external:javascript:node:url` | calls
- `apps/playground/vite.config.ts` -> `external:javascript:node:url` | imports
- `apps/playground/vite.config.ts` -> `external:javascript:vite` | calls
- `apps/playground/vite.config.ts` -> `external:javascript:vite` | imports
- `e2e/context-loss.spec.ts` -> `external:javascript:@playwright/test` | calls
- `e2e/context-loss.spec.ts` -> `external:javascript:@playwright/test` | imports
- `e2e/hud-improve.spec.ts` -> `external:javascript:@playwright/test` | calls
- `e2e/hud-improve.spec.ts` -> `external:javascript:@playwright/test` | imports
- `e2e/input.spec.ts` -> `external:javascript:@playwright/test` | calls
- `e2e/input.spec.ts` -> `external:javascript:@playwright/test` | imports
- `e2e/inventory.spec.ts` -> `external:javascript:@playwright/test` | calls
- `e2e/inventory.spec.ts` -> `external:javascript:@playwright/test` | imports
- `e2e/labs.spec.ts` -> `external:javascript:@playwright/test` | calls
- `e2e/labs.spec.ts` -> `external:javascript:@playwright/test` | imports
- `e2e/overlay-state.spec.ts` -> `external:javascript:@playwright/test` | calls
- `e2e/overlay-state.spec.ts` -> `external:javascript:@playwright/test` | imports
- `e2e/showcase-cockpit.spec.ts` -> `external:javascript:@playwright/test` | calls
- `e2e/showcase-cockpit.spec.ts` -> `external:javascript:@playwright/test` | imports
- `e2e/showcase.spec.ts` -> `external:javascript:@playwright/test` | calls
- `e2e/showcase.spec.ts` -> `external:javascript:@playwright/test` | imports
- `e2e/smoke.spec.ts` -> `external:javascript:@playwright/test` | calls
- `e2e/smoke.spec.ts` -> `external:javascript:@playwright/test` | imports
- `packages/hud/src/animation/animator.test.ts` -> `external:javascript:vitest` | calls
- `packages/hud/src/animation/animator.test.ts` -> `external:javascript:vitest` | imports
- `packages/hud/src/animation/animator.test.ts` -> `packages/hud/src/animation/animator.ts` | imports
- `packages/hud/src/animation/animator.test.ts` -> `packages/hud/src/animation/effects.ts` | calls
- `packages/hud/src/animation/animator.test.ts` -> `packages/hud/src/animation/effects.ts` | imports
- `packages/hud/src/animation/animator.test.ts` -> `packages/hud/src/core/HUD.ts` | imports
- `packages/hud/src/animation/animator.test.ts` -> `packages/hud/src/core/HudNode.ts` | imports
- `packages/hud/src/animation/animator.test.ts` -> `packages/hud/src/widgets/LinearBar.ts` | imports
- `packages/hud/src/animation/animator.ts` -> `packages/hud/src/core/DirtyFlags.ts` | imports
- `packages/hud/src/animation/animator.ts` -> `packages/hud/src/core/HudNode.ts` | imports (type only)
- `packages/hud/src/animation/effects.ts` -> `packages/hud/src/animation/animator.ts` | calls
- `packages/hud/src/animation/effects.ts` -> `packages/hud/src/animation/animator.ts` | imports
- `packages/hud/src/animation/effects.ts` -> `packages/hud/src/core/HUD.ts` | imports (type only)
- `packages/hud/src/animation/effects.ts` -> `packages/hud/src/core/HudNode.ts` | imports (type only)
- `packages/hud/src/animation/effects.ts` -> `packages/hud/src/theme/theme.ts` | imports (type only)
- `packages/hud/src/animation/effects.ts` -> `packages/hud/src/widgets/LinearBar.ts` | imports (type only)
- Showing 50 of 1295 edges; JSON contains every edge and its evidence.

## Unknown

- `apps/playground/src/labs/capability.ts:1`: conditional-package-exports-not-resolved (@gvaste/hud)
- `apps/playground/src/labs/review.ts:1`: conditional-package-exports-not-resolved (@gvaste/hud)
- `apps/playground/src/main.ts:3`: conditional-package-exports-not-resolved (@gvaste/hud)
- `apps/playground/src/main.ts:23`: conditional-package-exports-not-resolved (@gvaste/hud/text/windfoil)
- `apps/playground/src/main.ts:24`: conditional-package-exports-not-resolved (@gvaste/hud/three)
- `apps/playground/src/showcase.ts:1`: conditional-package-exports-not-resolved (@gvaste/hud)
- `apps/playground/src/showcase.ts:30`: conditional-package-exports-not-resolved (@gvaste/hud/three)
- `apps/playground/src/showcase.ts:31`: conditional-package-exports-not-resolved (@gvaste/hud/webgl)
- `apps/playground/vite.config.ts:5`: object-member-call-not-resolved (path)
- `apps/playground/vite.config.ts:6`: object-member-call-not-resolved (path)
- `apps/playground/vite.config.ts:26`: object-member-call-not-resolved (path)
- `apps/playground/vite.config.ts:27`: object-member-call-not-resolved (path)

## Flows

- no source-backed call path from a recognized trigger

## Architecture changes

- Nodes: +0 / -0; edges: +0 / -1.
- Boundary changes: 0; new cycles: 0.

## Read next

- Use `status` before relying on this generation.
- Use `impact --changed` for possible impact and related test evidence.
- Use `diff --before <model> --after <model>` for architecture changes.
