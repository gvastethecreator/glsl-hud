import { expect, test } from "@playwright/test";

test("overlay-state webgl keeps the game scene and draws HUD quads", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#status")).toContainText("package:@gvaste/hud");
  await expect(page.locator("#status")).toContainText(/ {2}webgl {2}/);
  await expect(page.locator("#status")).toContainText("health + ammo + inventory + hotbar");
  await expect(page.locator("canvas")).toBeVisible();
  const sample = await sampleCanvas(page);
  // The overlay must not clear the maze: its wireframe shows outside every HUD box.
  expect(sample.scenePixels).toBeGreaterThan(200);
  expect(sample.hasHudPaint).toBe(true);
});

test("overlay-state webgpu lab boots the overlay path", async ({ page }) => {
  await page.goto("/?webgpu=1");
  await expect(page.locator("#status")).toContainText("package:@gvaste/hud");
  await expect(page.locator("#status")).toContainText("webgpu overlay-limited");
  await expect(page.locator("#status")).toContainText("health + ammo + inventory + hotbar");
  await expect(page.locator("canvas")).toBeVisible();
});

type Box = { x: number; y: number; w: number; h: number; v: boolean };

async function sampleCanvas(page: import("@playwright/test").Page) {
  const boxes = await page.evaluate(() =>
    Object.values(
      (
        globalThis as { __PLAYGROUND__?: { boxes: () => Record<string, Box> } }
      ).__PLAYGROUND__?.boxes() ?? {},
    ),
  );
  const png = await page.locator("canvas").screenshot();
  const dataUrl = `data:image/png;base64,${png.toString("base64")}`;
  return page.evaluate(
    async ({ url, boxes }) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const copy = document.createElement("canvas");
      copy.width = img.width;
      copy.height = img.height;
      const ctx = copy.getContext("2d");
      if (ctx === null) throw new Error("2d context missing");
      ctx.drawImage(img, 0, 0);
      const pixels = ctx.getImageData(0, 0, copy.width, copy.height).data;
      const pad = 8;
      const inHud = (x: number, y: number): boolean =>
        y < 32 ||
        (Math.abs(x - copy.width / 2) < 30 && Math.abs(y - copy.height / 2) < 30) ||
        boxes.some(
          (box) =>
            box.v &&
            x >= box.x - pad &&
            x <= box.x + box.w + pad &&
            y >= box.y - pad &&
            y <= box.y + box.h + pad,
        );
      let scenePixels = 0;
      let hudHits = 0;
      for (let y = 0; y < copy.height; y += 1) {
        for (let x = 0; x < copy.width; x += 1) {
          const i = (y * copy.width + x) * 4;
          const r = pixels[i] ?? 0;
          const g = pixels[i + 1] ?? 0;
          const b = pixels[i + 2] ?? 0;
          if (r > 200 && g > 200 && b > 200) hudHits += 1;
          if ((r > 24 || g > 24 || b > 24) && !inHud(x, y)) scenePixels += 1;
        }
      }
      return { scenePixels, hasHudPaint: hudHits > 4 };
    },
    { url: dataUrl, boxes },
  );
}
