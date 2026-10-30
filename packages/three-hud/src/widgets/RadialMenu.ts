import { DirtyFlag } from "../core/DirtyFlags.js";
import { HudNode, type HudNodeOptions } from "../core/HudNode.js";
import { Ring } from "../primitives/Ring.js";
import { DEFAULT_THEME, resolveWidgetStyle, type HudTheme } from "../theme/theme.js";
import { Icon, type HudIconName } from "./Icon.js";
import { Label } from "./Label.js";

export type RadialMenuItem = Readonly<{
  key: string;
  label?: string;
  icon?: HudIconName;
  disabled?: boolean;
}>;

export type RadialMenuOptions = HudNodeOptions &
  Readonly<{
    items: readonly RadialMenuItem[];
    radius?: number;
    innerRadius?: number;
    /** Angular gap between segments, in radians. */
    gap?: number;
    theme?: HudTheme;
    fontId?: string;
  }>;

/**
 * Direction-picked wheel. The first item sits at 12 o'clock and items run clockwise.
 * Feed `indexAt` the pointer's logical position, then `setHighlight` the result.
 */
export class RadialMenu extends HudNode {
  readonly items: readonly RadialMenuItem[];
  readonly radius: number;
  readonly innerRadius: number;
  readonly segments: Ring[] = [];
  readonly icons: (Icon | null)[] = [];
  readonly caption: Label;
  highlighted = -1;
  theme: HudTheme;
  private readonly step: number;

  constructor(options: RadialMenuOptions) {
    const radius = options.radius ?? 150;
    super({ ...options, width: radius * 2, height: radius * 2, fill: 0x000000 });
    if (options.items.length < 2) throw new RangeError("RadialMenu needs at least two items.");
    this.items = options.items;
    this.radius = radius;
    this.innerRadius = options.innerRadius ?? radius * 0.42;
    this.theme = options.theme ?? DEFAULT_THEME;
    this.step = (Math.PI * 2) / this.items.length;
    const gap = options.gap ?? 0.05;
    const mid = (this.radius + this.innerRadius) / 2;
    const iconSize = Math.min(34, (this.radius - this.innerRadius) * 0.5);
    for (const [index, item] of this.items.entries()) {
      const center = this.centerAngle(index);
      // Ring angles are counter-clockwise from +x with y up.
      const segment = this.add(
        new Ring({
          id: `${this.id}-seg-${index}`,
          outerRadius: this.radius,
          innerRadius: this.innerRadius,
          startAngle: center - (this.step - gap) / 2,
          sweep: this.step - gap,
        }),
      );
      this.segments.push(segment);
      const icon = item.icon
        ? this.add(new Icon({ id: `${this.id}-icon-${index}`, icon: item.icon, size: iconSize }))
        : null;
      icon?.setPosition(
        this.radius + Math.cos(center) * mid - iconSize / 2,
        this.radius - Math.sin(center) * mid - iconSize / 2,
      );
      this.icons.push(icon);
    }
    this.caption = this.add(
      new Label({
        id: `${this.id}-caption`,
        text: "",
        fontSize: 14,
        fontId: options.fontId ?? "ui",
      }),
    );
    this.applyStyle();
  }

  /** Item index under a logical (layer-space) point, or -1 inside the dead zone. */
  indexAt(logicalX: number, logicalY: number): number {
    const center = this.localToWorld(this.radius, this.radius);
    const edge = this.localToWorld(this.radius * 2, this.radius);
    const scale = Math.max(1e-6, Math.hypot(edge.x - center.x, edge.y - center.y) / this.radius);
    const dx = (logicalX - center.x) / scale;
    const dy = (logicalY - center.y) / scale;
    if (Math.hypot(dx, dy) < this.innerRadius * 0.6) return -1;
    const angle = Math.atan2(-dy, dx);
    const count = this.items.length;
    const index = Math.round((Math.PI / 2 - angle) / this.step);
    return ((index % count) + count) % count;
  }

  setHighlight(index: number): void {
    const next =
      index >= 0 && index < this.items.length && !this.items[index]?.disabled ? index : -1;
    if (next === this.highlighted) return;
    this.highlighted = next;
    this.applyStyle();
  }

  setTheme(theme: HudTheme): void {
    this.theme = theme;
    this.applyStyle();
  }

  private centerAngle(index: number): number {
    return Math.PI / 2 - index * this.step;
  }

  private applyStyle(): void {
    for (const [index, segment] of this.segments.entries()) {
      const item = this.items[index];
      const style = resolveWidgetStyle(this.theme, "RadialMenu", {
        hovered: index === this.highlighted,
        disabled: item?.disabled === true,
      });
      const fill = numberStyle(style["fill"], 0x1a2433);
      if (segment.fill !== fill) {
        segment.fill = fill;
        segment.markDirty(DirtyFlag.Style | DirtyFlag.Queue);
      }
      this.icons[index]?.setColor(numberStyle(style["icon"], 0xe8f6ff));
    }
    const label = this.items[this.highlighted]?.label ?? "";
    this.caption.color = numberStyle(
      resolveWidgetStyle(this.theme, "RadialMenu", { hovered: true })["icon"],
      0xe8f6ff,
    );
    this.caption.setText(label);
    this.caption.setPosition(
      this.radius - this.caption.size.width / 2,
      this.radius - this.caption.size.height / 2,
    );
  }
}

function numberStyle(value: unknown, fallback: number): number {
  return typeof value === "number" ? value : fallback;
}
