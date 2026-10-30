import { DirtyFlag } from "../core/DirtyFlags.js";
import { HudNode, type HudNodeOptions } from "../core/HudNode.js";

export type GlowOptions = HudNodeOptions &
  Readonly<{
    /** Falloff distance in logical units. */
    spread?: number;
    /** Corner radius of the lit core. */
    radius?: number;
    /** Lights the inner edge (vignette / damage flash) instead of an outer halo. */
    inset?: boolean;
  }>;

/** Soft additive halo. WebGL overlay only; the CPU raster harness skips effects. */
export class Glow extends HudNode {
  readonly primitive = "glow" as const;
  spread: number;
  radius: number;
  inset: boolean;

  constructor(options: GlowOptions = {}) {
    super({ ...options, pointerEvents: options.pointerEvents ?? "none" });
    this.spread = options.spread ?? 12;
    this.radius = options.radius ?? 0;
    this.inset = options.inset === true;
  }

  /** Sizes and places the glow around `target`, which must share this node's parent. */
  wrap(target: HudNode): void {
    const scaledW = target.size.width * target.scaleX;
    const scaledH = target.size.height * target.scaleY;
    this.setSize(scaledW + this.spread * 2, scaledH + this.spread * 2);
    this.setPosition(target.position.x - this.spread, target.position.y - this.spread);
  }

  setSpread(spread: number): void {
    if (!Number.isFinite(spread) || spread <= 0) throw new RangeError("spread must be positive.");
    this.spread = spread;
    this.markDirty(DirtyFlag.Style | DirtyFlag.Queue);
  }
}

export type ScanlinesOptions = HudNodeOptions &
  Readonly<{
    /** Line period in CSS pixels. */
    spacing?: number;
    /** Darkening of each line, 0..1. */
    intensity?: number;
  }>;

/** Device-pixel scanline overlay. Drive `phase` from the animator for a rolling effect. */
export class Scanlines extends HudNode {
  readonly primitive = "scanlines" as const;
  spacing: number;
  intensity: number;
  phase = 0;

  constructor(options: ScanlinesOptions = {}) {
    super({ ...options, pointerEvents: options.pointerEvents ?? "none" });
    this.spacing = options.spacing ?? 3;
    this.intensity = options.intensity ?? 0.18;
  }

  setPhase(phase: number): void {
    if (!Number.isFinite(phase)) throw new RangeError("phase must be finite.");
    if (phase === this.phase) return;
    this.phase = phase;
    this.markDirty(DirtyFlag.Style | DirtyFlag.Queue);
  }
}
