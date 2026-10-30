import {
  ASCII_ATLAS_COLUMNS,
  ASCII_ATLAS_COUNT,
  ASCII_ATLAS_FIRST,
  ASCII_ATLAS_ROWS,
  writeSignedDistanceField,
  type GlyphAtlasImage,
} from "./asciiAtlas.js";

export type CanvasGlyphAtlasOptions = Readonly<{
  /** CSS font-family list. Fonts are rasterized on the user's machine, never bundled. */
  family?: string;
  weight?: number | string;
  /** Atlas cell size in pixels; larger cells give crisper large text. */
  cell?: number;
  /** Horizontal stretch so monospace glyphs fill the 5×7 advance; 1 keeps the font's width. */
  stretch?: number;
}>;

export const DEFAULT_ATLAS_FAMILY =
  '"Cascadia Mono", "JetBrains Mono", "SF Mono", Menlo, Consolas, "DejaVu Sans Mono", ui-monospace, monospace';

/**
 * Rasterizes a monospace system font into an SDF atlas on the 5×7 grid, for
 * `createHudOverlayAdapter({ textAtlas })`. Layout metrics stay those of the built-in face,
 * so measurement and hit testing are unchanged. Browser-only; call it after startup.
 */
export function rasterCanvasGlyphAtlas(options: CanvasGlyphAtlasOptions = {}): GlyphAtlasImage {
  const cell = Math.max(16, Math.round((options.cell ?? 48) / 8) * 8);
  const unit = cell / 8;
  const width = ASCII_ATLAS_COLUMNS * cell;
  const height = ASCII_ATLAS_ROWS * cell;
  const canvas =
    typeof OffscreenCanvas === "function"
      ? new OffscreenCanvas(width, height)
      : Object.assign(document.createElement("canvas"), { width, height });
  const ctx = canvas.getContext("2d", { willReadFrequently: true }) as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!ctx) throw new Error("2D canvas is unavailable for the glyph atlas.");
  const boxW = unit * 5;
  const boxH = unit * 7;
  const fontPx = boxH * 0.9;
  const stretch = options.stretch ?? 1.2;
  ctx.font = `${options.weight ?? 600} ${fontPx}px ${options.family ?? DEFAULT_ATLAS_FAMILY}`;
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  for (let glyph = 1; glyph < ASCII_ATLAS_COUNT; glyph += 1) {
    const x = (glyph % ASCII_ATLAS_COLUMNS) * cell + unit;
    const y = Math.floor(glyph / ASCII_ATLAS_COLUMNS) * cell + unit;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, boxW, boxH);
    ctx.clip();
    ctx.translate(x + boxW / 2, y + boxH * 0.78);
    ctx.scale(stretch, 1);
    ctx.fillText(String.fromCharCode(ASCII_ATLAS_FIRST + glyph), 0, 0);
    ctx.restore();
  }
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const data = new Uint8Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    data[index * 4] = 255;
    data[index * 4 + 1] = 255;
    data[index * 4 + 2] = 255;
    data[index * 4 + 3] = pixels[index * 4 + 3] ?? 0;
  }
  writeSignedDistanceField(data, width, height, Math.max(2, Math.round(unit)));
  return { width, height, data };
}
