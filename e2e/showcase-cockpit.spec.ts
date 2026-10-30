import { expect, test, type Page } from "@playwright/test";

type Showcase = {
  hud: { ready: boolean; toasts: number };
  bars: () => { hull: number; shield: number };
  visible: () => { wheel: boolean; cargo: boolean };
  wheelHighlight: () => number;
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
