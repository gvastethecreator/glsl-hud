import type { HUD } from "../core/HUD.js";
import type { HudNode } from "../core/HudNode.js";
import type { InteractionState } from "../theme/theme.js";
import type { LinearBar } from "../widgets/LinearBar.js";
import {
  HudEasings,
  setTransform,
  type HudAnimation,
  type HudAnimator,
  type HudEasing,
} from "./animator.js";

export type HudTransitionPreset =
  | "fade"
  | "slide-up"
  | "slide-down"
  | "slide-left"
  | "slide-right"
  | "pop";

export type HudTransitionOptions = Readonly<{
  preset?: HudTransitionPreset;
  duration?: number;
  delay?: number;
  /** Slide distance in logical units. */
  distance?: number;
  ease?: HudEasing;
  onComplete?: () => void;
}>;

type Rest = { x: number; y: number; opacity: number; scaleX: number; scaleY: number };

/** Resting state of nodes with a transition in flight, so an interrupted one resumes from the true rest. */
const rests = new WeakMap<HudNode, Rest>();

/** Shows `node` and animates it from the preset offset to its current position. */
export function enter(
  animator: HudAnimator,
  node: HudNode,
  options: HudTransitionOptions = {},
): HudAnimation {
  node.visible = true;
  return transition(animator, node, 0, 1, options, false);
}

/** Animates `node` out, then hides it and restores its resting transform. */
export function exit(
  animator: HudAnimator,
  node: HudNode,
  options: HudTransitionOptions = {},
): HudAnimation {
  return transition(animator, node, 1, 0, options, true);
}

function transition(
  animator: HudAnimator,
  node: HudNode,
  from: number,
  to: number,
  options: HudTransitionOptions,
  hideAtEnd: boolean,
): HudAnimation {
  const rest = rests.get(node) ?? {
    x: node.position.x,
    y: node.position.y,
    opacity: node.opacity,
    scaleX: node.scaleX,
    scaleY: node.scaleY,
  };
  rests.set(node, rest);
  const preset = options.preset ?? "fade";
  const distance = options.distance ?? 24;
  const apply = (p: number): void => {
    const away = 1 - p;
    let dx = 0;
    let dy = 0;
    if (preset === "slide-up") dy = distance * away;
    if (preset === "slide-down") dy = -distance * away;
    if (preset === "slide-left") dx = distance * away;
    if (preset === "slide-right") dx = -distance * away;
    if (preset === "pop") {
      const scale = 0.82 + 0.18 * p;
      setTransform(node, "scaleX", rest.scaleX * scale);
      setTransform(node, "scaleY", rest.scaleY * scale);
      dx = (node.size.width * rest.scaleX * (1 - scale)) / 2;
      dy = (node.size.height * rest.scaleY * (1 - scale)) / 2;
    }
    node.setPosition(rest.x + dx, rest.y + dy);
    node.setOpacity(rest.opacity * Math.min(1, Math.max(0, p)));
  };
  apply(from);
  return animator.tween({
    from,
    to,
    duration: options.duration ?? 0.28,
    ...(options.delay !== undefined ? { delay: options.delay } : {}),
    ease: options.ease ?? (preset === "pop" && to === 1 ? HudEasings.outBack : HudEasings.outCubic),
    key: `${node.id}:transition`,
    onUpdate: apply,
    onComplete: () => {
      rests.delete(node);
      if (hideAtEnd) {
        node.visible = false;
        node.setPosition(rest.x, rest.y);
        node.setOpacity(rest.opacity);
        setTransform(node, "scaleX", rest.scaleX);
        setTransform(node, "scaleY", rest.scaleY);
      }
      options.onComplete?.();
    },
  });
}

export type HudValueWidget = {
  readonly id: string;
  readonly value: number;
  setValue(value: number): void;
};

/** Interpolates a bar, ring or gauge value instead of jumping. */
export function animateValue(
  animator: HudAnimator,
  widget: HudValueWidget,
  to: number,
  options: Readonly<{ duration?: number; ease?: HudEasing; delay?: number }> = {},
): HudAnimation {
  return animator.tween({
    from: widget.value,
    to,
    duration: options.duration ?? 0.35,
    ...(options.delay !== undefined ? { delay: options.delay } : {}),
    ease: options.ease ?? HudEasings.outCubic,
    key: `${widget.id}:value`,
    onUpdate: (value) => widget.setValue(value),
  });
}

/**
 * Game-style damage readout: on a drop the fill snaps down fast and the delayed chip trails
 * after `trailDelay`; on a gain the chip leads and the fill catches up.
 */
export function animateBar(
  animator: HudAnimator,
  bar: LinearBar,
  to: number,
  options: Readonly<{ duration?: number; trailDelay?: number; trailDuration?: number }> = {},
): HudAnimation {
  const target = Math.min(bar.max, Math.max(bar.min, to));
  const duration = options.duration ?? 0.18;
  if (target < bar.value) {
    if (bar.delayedValue < bar.value) bar.setDelayedValue(bar.value);
    animator.tween({
      from: bar.delayedValue,
      to: target,
      duration: options.trailDuration ?? 0.55,
      delay: options.trailDelay ?? 0.4,
      ease: HudEasings.inOutCubic,
      key: `${bar.id}:delayed`,
      onUpdate: (value) => bar.setDelayedValue(value),
    });
  } else {
    animator.tween({
      from: bar.delayedValue,
      to: target,
      duration: 0.12,
      key: `${bar.id}:delayed`,
      onUpdate: (value) => bar.setDelayedValue(value),
    });
  }
  return animateValue(animator, bar, target, {
    duration: target < bar.value ? duration : (options.trailDuration ?? 0.55),
  });
}

export type HudInteractionOptions = Readonly<{
  hoverScale?: number;
  pressScale?: number;
  stiffness?: number;
  damping?: number;
  /** Called when hovered, pressed or disabled changes; repaint theme states here. */
  onChange?: (state: Required<Pick<InteractionState, "hovered" | "pressed" | "disabled">>) => void;
}>;

/**
 * Hover and press feedback for any node: a center-anchored scale spring plus a state
 * callback. State comes from the HUD pointer controller, so it covers descendants too.
 */
export function bindInteraction(
  hud: HUD,
  node: HudNode,
  options: HudInteractionOptions = {},
): HudAnimation {
  const hoverScale = options.hoverScale ?? 1.06;
  const pressScale = options.pressScale ?? 0.94;
  let state = { hovered: false, pressed: false, disabled: node.disabled };
  let applied = { x: 0, y: 0 };
  let written: { x: number; y: number } | null = null;
  const spring = hud.animator.spring({
    value: 1,
    ...(options.stiffness !== undefined ? { stiffness: options.stiffness } : {}),
    ...(options.damping !== undefined ? { damping: options.damping } : {}),
    onUpdate: (scale) => {
      // A host move since our last write defines a new rest position.
      if (written && (node.position.x !== written.x || node.position.y !== written.y)) {
        applied = { x: 0, y: 0 };
      }
      const offset = {
        x: (node.size.width * (1 - scale)) / 2,
        y: (node.size.height * (1 - scale)) / 2,
      };
      setTransform(node, "scaleX", scale);
      setTransform(node, "scaleY", scale);
      const x = node.position.x - applied.x + offset.x;
      const y = node.position.y - applied.y + offset.y;
      node.setPosition(x, y);
      applied = offset;
      written = { x, y };
    },
  });
  const poll = hud.animator.every(() => {
    const next = {
      hovered: contains(node, hud.pointer.hovered),
      pressed: contains(node, hud.pointer.pressed),
      disabled: node.disabled,
    };
    if (
      next.hovered === state.hovered &&
      next.pressed === state.pressed &&
      next.disabled === state.disabled
    ) {
      return;
    }
    state = next;
    spring.setTarget(next.disabled ? 1 : next.pressed ? pressScale : next.hovered ? hoverScale : 1);
    options.onChange?.(next);
  });
  return {
    get done() {
      return poll.done;
    },
    cancel() {
      poll.cancel();
      spring.cancel();
    },
  };
}

function contains(root: HudNode, node: HudNode | null): boolean {
  for (let current = node; current; current = current.parent) {
    if (current === root) return true;
  }
  return false;
}
