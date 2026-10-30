import { expect, test, type Page } from "@playwright/test";

type Showcase = {
  hud: { ready: boolean; toasts: number };
  bars: () => { hull: number; shield: number };
  visible: () => { wheel: boolean; cargo: boolean };
  wheelHighlight: () => number;
  backend: { name: "three" | "webgl2"; drawCalls: number | null };
  parity: () => { differing: number; maxDelta: number };
};

function snapshot(page: Page) {
  return page.evaluate(() => {
    const showcase = (globalThis as { __SHOWCASE__?: Showcase }).__SHOWCASE__;
    if (!showcase) throw new Error("Showcase diagnostics are missing.");
    return {
      toasts: showcase.hud.toasts,
      ...showcase.bars(),
      ...showcase.visible(),
      highlight: showcase.wheelHighlight(),
    };
  });
}

test("cockpit showcase answers keyboard and mouse with animated HUD state", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/showcase.html");
  await page.waitForFunction(
    () => (globalThis as { __SHOWCASE__?: Showcase }).__SHOWCASE__?.hud.ready === true,
  );
  await expect.poll(async () => (await snapshot(page)).toasts).toBeGreaterThan(0);

  await page.keyboard.press("KeyH");
  await page.keyboard.press("KeyH");
  await expect.poll(async () => (await snapshot(page)).shield).toBeLessThan(90);

  // Hold Q for the weapon wheel and aim at the 4 o'clock segment (third item).
  await page.mouse.move(720, 450);
  await page.keyboard.down("KeyQ");
  await page.mouse.move(900, 550, { steps: 4 });
  await expect.poll(async () => (await snapshot(page)).wheel).toBe(true);
  expect((await snapshot(page)).highlight).toBe(2);
  await page.keyboard.up("KeyQ");
  await expect.poll(async () => (await snapshot(page)).wheel).toBe(false);

  await page.keyboard.press("Tab");
  await expect.poll(async () => (await snapshot(page)).cargo).toBe(true);
  await page.keyboard.press("Tab");
  await expect.poll(async () => (await snapshot(page)).cargo).toBe(false);
  expect(errors).toEqual([]);
});

test("cockpit showcase draws the same frame with the Three and raw WebGL2 backends", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/showcase.html?backend=webgl2");
  await page.waitForFunction(
    () => (globalThis as { __SHOWCASE__?: Showcase }).__SHOWCASE__?.hud.ready === true,
  );
  const backend = () =>
    page.evaluate(() => (globalThis as { __SHOWCASE__?: Showcase }).__SHOWCASE__?.backend);
  await expect.poll(async () => (await backend())?.drawCalls ?? 0).toBeGreaterThan(0);
  await page.keyboard.press("KeyB");
  expect((await backend())?.name).toBe("three");

  // One frame, both backends, no update between: only sRGB rounding may differ (one step a channel).
  const parity = await page.evaluate(() =>
    (globalThis as { __SHOWCASE__?: Showcase }).__SHOWCASE__?.parity(),
  );
  expect(parity?.maxDelta).toBeLessThanOrEqual(2);
  expect(parity?.differing).toBe(0);
  expect(errors).toEqual([]);
});
