import { DirtyFlag } from "../core/DirtyFlags.js";
import { HudNode, type HudNodeOptions } from "../core/HudNode.js";
import { Line } from "../primitives/Line.js";
import { Ring } from "../primitives/Ring.js";

type IconPath = Readonly<{
  /** Polylines as flat x,y lists on a 16×16 grid. */
  lines?: readonly (readonly number[])[];
  /** Circles as [cx, cy, r, filled?]. */
  circles?: readonly (readonly [number, number, number, number?])[];
}>;

const ICONS = {
  heart: {
    lines: [
      [
        8, 13.5, 2.5, 8, 2, 5.5, 3.5, 3.2, 5.8, 3, 8, 5.2, 10.2, 3, 12.5, 3.2, 14, 5.5, 13.5, 8, 8,
        13.5,
      ],
    ],
  },
  medkit: {
    lines: [
      [2.5, 4.5, 13.5, 4.5, 13.5, 13, 2.5, 13, 2.5, 4.5],
      [6, 4.5, 6, 2.8, 10, 2.8, 10, 4.5],
      [8, 6.5, 8, 11],
      [5.75, 8.75, 10.25, 8.75],
    ],
  },
  bolt: { lines: [[9.5, 1.8, 4, 9, 7.8, 9, 6.5, 14.2, 12, 6.8, 8.2, 6.8, 9.5, 1.8]] },
  ammo: {
    lines: [4, 8, 12].flatMap((x) => [
      [x - 1.4, 14, x - 1.4, 6.5, x, 3.5, x + 1.4, 6.5, x + 1.4, 14, x - 1.4, 14],
      [x - 1.4, 11, x + 1.4, 11],
    ]),
  },
  shield: {
    lines: [
      [8, 1.8, 13.5, 3.8, 13.2, 8.5, 8, 14.2, 2.8, 8.5, 2.5, 3.8, 8, 1.8],
      [8, 4.5, 8, 11.5],
    ],
  },
  warning: {
    lines: [
      [8, 2, 14.5, 13.5, 1.5, 13.5, 8, 2],
      [8, 6, 8, 9.6],
    ],
    circles: [[8, 11.6, 0.9, 1]],
  },
  radar: {
    lines: [[8, 8, 12.5, 4]],
    circles: [
      [8, 8, 6],
      [8, 8, 2.8],
    ],
  },
  key: {
    lines: [
      [8, 8, 14, 8],
      [12, 8, 12, 11],
      [14, 8, 14, 10.5],
    ],
    circles: [[5, 8, 3]],
  },
  grenade: {
    lines: [
      [6.5, 5, 6.5, 3.2, 9.5, 3.2, 9.5, 5],
      [9.5, 3.2, 12.5, 1.8],
    ],
    circles: [[8, 9.5, 4.5]],
  },
  map: {
    lines: [
      [2, 4, 6, 2.2, 10, 4, 14, 2.2, 14, 12, 10, 13.8, 6, 12, 2, 13.8, 2, 4],
      [6, 2.2, 6, 12],
      [10, 4, 10, 13.8],
    ],
  },
  target: {
    lines: [
      [8, 1, 8, 5],
      [8, 11, 8, 15],
      [1, 8, 5, 8],
      [11, 8, 15, 8],
    ],
    circles: [
      [8, 8, 5.5],
      [8, 8, 0.9, 1],
    ],
  },
  chevron: { lines: [[4, 6, 8, 10, 12, 6]] },
} satisfies Record<string, IconPath>;

export type HudIconName = keyof typeof ICONS;
export const HUD_ICON_NAMES = Object.freeze(Object.keys(ICONS) as HudIconName[]);

export type IconOptions = HudNodeOptions &
  Readonly<{
    icon: HudIconName;
    size?: number;
    color?: number;
    /** Stroke in 16-grid units. */
    stroke?: number;
  }>;

/** First-party vector icon drawn with line and ring primitives; crisp at any scale. */
export class Icon extends HudNode {
  readonly icon: HudIconName;
  color: number;
  private readonly parts: HudNode[] = [];

  constructor(options: IconOptions) {
    const size = options.size ?? 24;
    super({ ...options, width: size, height: size, fill: 0x000000 });
    this.icon = options.icon;
    this.color = options.color ?? 0xffffff;
    const unit = size / 16;
    const stroke = (options.stroke ?? 1.5) * unit;
    const path: IconPath = ICONS[options.icon];
    for (const points of path.lines ?? []) {
      for (let index = 0; index + 3 < points.length; index += 2) {
        const [x1, y1, x2, y2] = points.slice(index, index + 4).map((value) => value * unit) as [
          number,
          number,
          number,
          number,
        ];
        // Square caps so polyline joints close.
        const length = Math.hypot(x2 - x1, y2 - y1) || 1;
        const ex = ((x2 - x1) / length) * (stroke / 2);
        const ey = ((y2 - y1) / length) * (stroke / 2);
        this.parts.push(
          this.add(
            new Line({
              id: `${this.id}-l${this.parts.length}`,
              x1: x1 - ex,
              y1: y1 - ey,
              x2: x2 + ex,
              y2: y2 + ey,
              strokeWidth: stroke,
              fill: this.color,
            }),
          ),
        );
      }
    }
    for (const [cx, cy, r, filled] of path.circles ?? []) {
      const outer = r * unit + (filled ? 0 : stroke / 2);
      const ring = new Ring({
        id: `${this.id}-c${this.parts.length}`,
        outerRadius: outer,
        innerRadius: filled ? 0 : Math.max(0, outer - stroke),
        fill: this.color,
      });
      ring.setPosition(cx * unit - outer, cy * unit - outer);
      this.parts.push(this.add(ring));
    }
  }

  setColor(color: number): void {
    if (color === this.color) return;
    this.color = color;
    for (const part of this.parts) {
      part.fill = color;
      part.markDirty(DirtyFlag.Style | DirtyFlag.Queue);
    }
  }
}
