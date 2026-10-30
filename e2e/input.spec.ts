import { expect, test } from "@playwright/test";

type Box = { x: number; y: number; w: number; h: number; v: boolean };

test("input lab receives canvas pointer events", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#status")).toContainText("slot 1");
  const hotbar = await page.evaluate(
    () =>
      (
        globalThis as { __PLAYGROUND__?: { boxes: () => Record<string, Box> } }
      ).__PLAYGROUND__?.boxes().hotbar,
  );
  if (!hotbar) throw new Error("Playground diagnostics are missing.");
  // The hotbar has six equal slots; click the middle of the second one.
  await page.locator("canvas").click({
    position: { x: hotbar.x + (hotbar.w * 1.5) / 6, y: hotbar.y + hotbar.h / 2 },
  });
  await expect(page.locator("#status")).toContainText("slot 2");
});
