import { describe, expect, it } from "vitest";
import { HUD } from "../core/HUD.js";
import { HudNode } from "../core/HudNode.js";
import { LinearBar } from "../widgets/LinearBar.js";
import { HudAnimator, HudEasings } from "./animator.js";
import { animateBar, enter, exit } from "./effects.js";

describe("HudAnimator", () => {
  it("is driven only by injected deltas and replaces keyed tweens", () => {
    const animator = new HudAnimator();
    const seen: number[] = [];
    let completions = 0;
    animator.tween({
      from: 0,
      to: 10,
      duration: 1,
      ease: HudEasings.linear,
      key: "a",
      onUpdate: (v) => seen.push(v),
    });
    animator.step(0.5);
    animator.tween({
      from: 5,
      to: 0,
      duration: 0.5,
      ease: HudEasings.linear,
      key: "a",
      onUpdate: (v) => seen.push(v),
      onComplete: () => (completions += 1),
    });
    animator.step(0.25);
    animator.step(0.25);
    animator.step(0.25);
    expect(seen).toEqual([5, 2.5, 0]);
    expect(completions).toBe(1);
    expect(animator.size).toBe(0);
  });

  it("settles springs identically however the same time is chunked", () => {
    const run = (deltas: number[]): number => {
      const animator = new HudAnimator();
      let value = 0;
      const spring = animator.spring({ value: 0, onUpdate: (v) => (value = v) });
      spring.setTarget(1);
      for (const dt of deltas) animator.step(dt);
      return value;
    };
    expect(run([0.25, 0.25])).toBe(run([0.5]));
    expect(run([2])).toBe(1);
  });

  it("steps through HUD.update and snaps under reduced motion", async () => {
    const hud = new HUD({ referenceSize: { width: 100, height: 100 } });
    await hud.initialize();
    const node = new HudNode({ width: 10, height: 10, fill: 0xffffff });
    hud.animator.to(node, { x: 40, opacity: 0.5 }, { duration: 1 });
    hud.update(0.5);
    expect(node.position.x).toBeGreaterThan(0);
    expect(node.position.x).toBeLessThan(40);
    hud.animator.reducedMotion = true;
    hud.update(0);
    expect(node.position.x).toBe(40);
    expect(node.opacity).toBe(0.5);
  });

  it("exit hides and restores the rest transform; enter shows it again", () => {
    const animator = new HudAnimator();
    const node = new HudNode({ width: 20, height: 20, fill: 0xffffff });
    node.setPosition(30, 40);
    exit(animator, node, { preset: "pop", duration: 0.2 });
    animator.step(0.1);
    expect(node.scaleX).toBeLessThan(1);
    animator.step(0.1);
    expect(node.visible).toBe(false);
    expect([node.position.x, node.position.y, node.scaleX, node.opacity]).toEqual([30, 40, 1, 1]);
    enter(animator, node, { preset: "slide-up", duration: 0.2 });
    expect(node.visible).toBe(true);
    expect(node.position.y).toBeGreaterThan(40);
    animator.step(0.2);
    expect(node.position.y).toBe(40);
  });

  it("drops a bar fast while the delayed chip trails", () => {
    const animator = new HudAnimator();
    const bar = new LinearBar({ value: 100, delayedValue: 100 });
    animateBar(animator, bar, 40, { duration: 0.1, trailDelay: 0.3 });
    animator.step(0.1);
    animator.step(0.1);
    expect(bar.value).toBe(40);
    expect(bar.delayedValue).toBe(100);
    for (let frame = 0; frame < 20; frame += 1) animator.step(0.05);
    expect(bar.delayedValue).toBe(40);
  });
});
