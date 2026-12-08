import { expect, test } from "@playwright/test";

type Box = { x: number; y: number; w: number; h: number; v: boolean };

test("input lab receives canvas pointer events", async ({ page }) => {
  await page.goto("/#field");
  await expect(page.locator("#status")).toContainText("slot 1");
  const hotbar = await page.evaluate(
    () =>
      (
        globalThis as { __PLAYGROUND__?: { boxes: () => Record<string, Box> } }
      ).__PLAYGROUND__?.boxes().hotbar,
  );
  if (!hotbar) throw new Error("Playground diagnostics are missing.");
  // The hotbar has six equal slots; click the middle of the second one.
  const canvas = page.locator("canvas");
  await canvas.click({
    position: { x: hotbar.x + (hotbar.w * 1.5) / 6, y: hotbar.y + hotbar.h / 2 },
  });
  await expect(page.locator("#status")).toContainText("slot 2");
  expect(await page.evaluate(() => document.pointerLockElement === null)).toBe(true);
  await canvas.press("b");
  const inventoryVisible = () =>
    page.evaluate(() => {
      const app = (
        globalThis as { __PLAYGROUND__?: { boxes: () => Record<string, { v: boolean }> } }
      ).__PLAYGROUND__;
      return app?.boxes()["inventory"]?.v;
    });
  await expect.poll(inventoryVisible).toBe(true);
  await canvas.press("b");
  await expect.poll(inventoryVisible).toBe(false);
});
