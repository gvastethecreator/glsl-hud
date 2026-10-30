import { DirtyFlag } from "../core/DirtyFlags.js";
import type { HudNode } from "../core/HudNode.js";

export type HudEasing = (t: number) => number;

export const HudEasings = Object.freeze({
  linear: (t: number) => t,
  inCubic: (t: number) => t * t * t,
  outCubic: (t: number) => 1 - (1 - t) ** 3,
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outExpo: (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)),
  outBack: (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
});

export type HudTweenOptions = Readonly<{
  from: number;
  to: number;
  /** Seconds. Zero applies `to` on the next step. */
  duration: number;
  delay?: number;
  ease?: HudEasing;
  /** Starting a tween with a key cancels the running tween with the same key. */
  key?: string;
  onUpdate: (value: number) => void;
  onComplete?: () => void;
}>;

export type HudSpringOptions = Readonly<{
  value: number;
  target?: number;
  /** Spring constant (1/s²). */
  stiffness?: number;
  /** Damping coefficient (1/s). Critical damping is 2·√stiffness. */
  damping?: number;
  precision?: number;
  onUpdate: (value: number) => void;
}>;

export type HudNodeTweenProps = Readonly<{
  x?: number;
  y?: number;
  opacity?: number;
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
}>;

export type HudNodeTweenOptions = Readonly<{
  duration: number;
  delay?: number;
  ease?: HudEasing;
  onComplete?: () => void;
}>;

export interface HudAnimation {
  readonly done: boolean;
  cancel(): void;
}

interface Steppable extends HudAnimation {
  /** Returns true once finished. */
  step(dt: number, reducedMotion: boolean): boolean;
}

const SPRING_RATE = 240;
const SPRING_SUBSTEP = 1 / SPRING_RATE;

class Tween implements Steppable {
  done = false;
  private elapsed: number;
  private readonly ease: HudEasing;

  constructor(
    private readonly options: HudTweenOptions,
    private readonly release: (tween: Tween) => void,
  ) {
    this.elapsed = -(options.delay ?? 0);
    this.ease = options.ease ?? HudEasings.outCubic;
  }

  step(dt: number, reducedMotion: boolean): boolean {
    if (this.done) return true;
    this.elapsed += dt;
    if (this.elapsed < 0 && !reducedMotion) return false;
    const { from, to, duration } = this.options;
    const t = reducedMotion || duration <= 0 ? 1 : Math.min(1, this.elapsed / duration);
    this.options.onUpdate(from + (to - from) * this.ease(t));
    if (t < 1) return false;
    this.done = true;
    this.release(this);
    this.options.onComplete?.();
    return true;
  }

  cancel(): void {
    if (this.done) return;
    this.done = true;
    this.release(this);
  }
}

/** Damped harmonic spring with fixed substeps, so equal delta sequences give equal values. */
export class HudSpring implements Steppable {
  value: number;
  velocity = 0;
  target: number;
  stiffness: number;
  damping: number;
  done = false;
  private readonly precision: number;
  private readonly onUpdate: (value: number) => void;
  private carry = 0;

  constructor(options: HudSpringOptions) {
    this.value = options.value;
    this.target = options.target ?? options.value;
    this.stiffness = options.stiffness ?? 420;
    this.damping = options.damping ?? 2 * Math.sqrt(this.stiffness) * 0.7;
    this.precision = options.precision ?? 1e-3;
    this.onUpdate = options.onUpdate;
  }

  get settled(): boolean {
    return this.value === this.target && this.velocity === 0;
  }

  setTarget(target: number): void {
    if (!Number.isFinite(target)) throw new RangeError("Spring target must be finite.");
    this.target = target;
  }

  /** Jumps to `value` with no motion. */
  snap(value: number): void {
    this.value = value;
    this.target = value;
    this.velocity = 0;
    this.carry = 0;
    this.onUpdate(value);
  }

  /** Adds velocity, e.g. to make a widget "kick" on a hit. */
  impulse(velocity: number): void {
    this.velocity += velocity;
  }

  step(dt: number, reducedMotion: boolean): boolean {
    if (this.done) return true;
    if (this.settled) return false;
    if (reducedMotion) {
      this.snap(this.target);
      return false;
    }
    // Count substeps in integer units so chunking a delta never changes the step count.
    this.carry += dt * SPRING_RATE;
    const substeps = Math.floor(this.carry + 1e-9);
    this.carry = Math.max(0, this.carry - substeps);
    for (let index = 0; index < substeps; index += 1) {
      const force = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
      this.velocity += force * SPRING_SUBSTEP;
      this.value += this.velocity * SPRING_SUBSTEP;
    }
    if (
      Math.abs(this.velocity) < this.precision &&
      Math.abs(this.value - this.target) < this.precision
    ) {
      this.value = this.target;
      this.velocity = 0;
      this.carry = 0;
    }
    this.onUpdate(this.value);
    return false;
  }

  cancel(): void {
    this.done = true;
  }
}

class Ticker implements Steppable {
  done = false;
  constructor(private readonly fn: (dt: number) => void) {}
  step(dt: number): boolean {
    if (!this.done) this.fn(dt);
    return this.done;
  }
  cancel(): void {
    this.done = true;
  }
}

/**
 * Frame-driven animation clock. It owns no timer: `HUD.update(delta)` steps it with the
 * host's delta, so a fixed delta sequence always yields the same frames.
 */
export class HudAnimator {
  /** When true, tweens finish on their next step and springs snap to target. */
  reducedMotion = false;
  private readonly active: Steppable[] = [];
  private readonly keyed = new Map<string, Tween>();

  get size(): number {
    return this.active.length;
  }

  tween(options: HudTweenOptions): HudAnimation {
    if (!Number.isFinite(options.duration) || options.duration < 0)
      throw new RangeError("Tween duration must be finite and non-negative.");
    const key = options.key;
    if (key !== undefined) this.keyed.get(key)?.cancel();
    const tween = new Tween(options, (done) => {
      if (key !== undefined && this.keyed.get(key) === done) this.keyed.delete(key);
    });
    if (key !== undefined) this.keyed.set(key, tween);
    this.active.push(tween);
    return tween;
  }

  spring(options: HudSpringOptions): HudSpring {
    const spring = new HudSpring(options);
    this.active.push(spring);
    return spring;
  }

  /** Runs `fn(dt)` on every step until cancelled. */
  every(fn: (dt: number) => void): HudAnimation {
    const ticker = new Ticker(fn);
    this.active.push(ticker);
    return ticker;
  }

  /** Tweens node transform/opacity from current values. Restarting a property replaces its tween. */
  to(node: HudNode, props: HudNodeTweenProps, options: HudNodeTweenOptions): HudAnimation {
    const parts: HudAnimation[] = [];
    let remaining = 0;
    const finish = (): void => {
      remaining -= 1;
      if (remaining === 0) options.onComplete?.();
    };
    const add = (prop: keyof HudNodeTweenProps, from: number, apply: (v: number) => void): void => {
      const to = props[prop];
      if (to === undefined) return;
      remaining += 1;
      parts.push(
        this.tween({
          from,
          to,
          duration: options.duration,
          ...(options.delay !== undefined ? { delay: options.delay } : {}),
          ...(options.ease !== undefined ? { ease: options.ease } : {}),
          key: `${node.id}:${prop}`,
          onUpdate: apply,
          onComplete: finish,
        }),
      );
    };
    add("x", node.position.x, (v) => node.setPosition(v, node.position.y));
    add("y", node.position.y, (v) => node.setPosition(node.position.x, v));
    add("opacity", node.opacity, (v) => node.setOpacity(v));
    add("scaleX", node.scaleX, (v) => setTransform(node, "scaleX", v));
    add("scaleY", node.scaleY, (v) => setTransform(node, "scaleY", v));
    add("rotation", node.rotation, (v) => setTransform(node, "rotation", v));
    return {
      get done() {
        return parts.every((part) => part.done);
      },
      cancel() {
        for (const part of parts) part.cancel();
      },
    };
  }

  step(dt: number): void {
    if (!Number.isFinite(dt) || dt < 0)
      throw new RangeError("Animator delta must be finite and non-negative.");
    // Animations started during this step begin on the next one.
    const count = this.active.length;
    let write = 0;
    for (let read = 0; read < this.active.length; read += 1) {
      const item = this.active[read];
      if (!item) continue;
      const finished = read < count ? item.step(dt, this.reducedMotion) : item.done;
      if (!finished) this.active[write++] = item;
    }
    this.active.length = write;
  }

  cancelAll(): void {
    for (const item of this.active) item.cancel();
    this.active.length = 0;
    this.keyed.clear();
  }
}

export function setTransform(
  node: HudNode,
  prop: "scaleX" | "scaleY" | "rotation",
  value: number,
): void {
  if (!Number.isFinite(value)) throw new RangeError(`${prop} must be finite.`);
  if (node[prop] === value) return;
  node[prop] = value;
  node.markDirty(DirtyFlag.Transform | DirtyFlag.HitTest | DirtyFlag.Queue);
}
