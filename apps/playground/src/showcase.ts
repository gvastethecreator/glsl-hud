import {
  Crosshair,
  Glow,
  HUD,
  HudEasings,
  HudNode,
  Icon,
  Label,
  Line,
  LinearBar,
  RadialMenu,
  Rect,
  Ring,
  RoundedRect,
  Scanlines,
  Slot,
  animateBar,
  animateValue,
  bindInteraction,
  connectHudPointerEvents,
  createSciFiTheme,
  enter,
  exit,
  rasterCanvasGlyphAtlas,
  themeColor,
  type HudIconName,
  type HudRendererAdapter,
  type OverlayRendererLike,
} from "@gvaste/three-hud";
import { createHudOverlayAdapter } from "@gvaste/three-hud/three";
import { createWebGL2HudAdapter } from "@gvaste/three-hud/webgl";
import * as THREE from "three";

// ---------------------------------------------------------------- setup

// DirtyFlag is a const enum; consumers with verbatimModuleSyntax use the bit values.
const STYLE_DIRTY = 1 << 2;
const QUEUE_DIRTY = 1 << 7;

const host = document.querySelector<HTMLDivElement>("#app");
if (!host) throw new Error("Showcase host is missing.");
const reduceMotion =
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const rand = mulberry32(7);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio, 2));
renderer.domElement.tabIndex = 0;
host.append(renderer.domElement);

let glowOn = true;
let scanOn = true;
const theme = createSciFiTheme();
const color = (key: string): number => themeColor(theme, key);
const ACCENT = color("accent");
const INFO = color("info");
const WARN = color("warning");
const TEXT = color("text");
const MUTED = color("muted");
const PANEL = color("panel");
const EDGE = color("edge");
const TRACK = color("track");

// Two backends over one context, switched with B or ?backend=webgl2: Three's overlay adapter and the raw WebGL2 one.
type Backend = "three" | "webgl2";
let backend: Backend =
  new URLSearchParams(location.search).get("backend") === "webgl2" ? "webgl2" : "three";
const textAtlas = rasterCanvasGlyphAtlas({ weight: 600 });
const threeOverlay = createHudOverlayAdapter({
  renderer: renderer as unknown as OverlayRendererLike,
  textAtlas,
});
const webglOverlay = createWebGL2HudAdapter({
  gl: renderer.getContext() as WebGL2RenderingContext,
  textAtlas,
});
const overlay: HudRendererAdapter = {
  id: "showcase-backend-switch",
  initialize() {},
  resize() {},
  render(layers, frame) {
    if (backend === "three") {
      threeOverlay.render(layers, frame);
      return;
    }
    webglOverlay.render(layers, frame);
    // Raw GL behind Three's back: its state cache must forget what it thinks is bound.
    renderer.resetState();
  },
  dispose() {
    threeOverlay.dispose();
    webglOverlay.dispose();
  },
};
const hud = new HUD({ referenceSize: { width: 1920, height: 1080 }, rendererAdapter: overlay });
hud.animator.reducedMotion = reduceMotion;
const layer = hud.createLayer({ id: "cockpit", scaleMode: "native" });
const anim = hud.animator;

// ---------------------------------------------------------------- 3D scene

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04060a);
scene.fog = new THREE.FogExp2(0x04060a, 0.0045);
const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 900);
scene.add(new THREE.AmbientLight(0x6c7a8c, 0.6));
const sun = new THREE.DirectionalLight(0xffd9a8, 3.2);
sun.position.set(-220, 140, 160);
scene.add(sun);

const planet = new THREE.Mesh(
  new THREE.SphereGeometry(90, 64, 48),
  new THREE.MeshStandardMaterial({ color: 0x9a6a48, roughness: 0.92, metalness: 0, fog: false }),
);
planet.position.set(150, -60, -420);
scene.add(planet);
const atmosphere = new THREE.Mesh(
  new THREE.SphereGeometry(96, 64, 48),
  new THREE.MeshBasicMaterial({
    color: 0xffa860,
    transparent: true,
    opacity: 0.12,
    side: THREE.BackSide,
    fog: false,
  }),
);
atmosphere.position.copy(planet.position);
scene.add(atmosphere);
const planetRing = new THREE.Mesh(
  new THREE.RingGeometry(120, 170, 96),
  new THREE.MeshBasicMaterial({
    color: 0xd8b08a,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    fog: false,
  }),
);
planetRing.position.copy(planet.position);
planetRing.rotation.set(1.25, 0.2, 0.3);
scene.add(planetRing);

const STAR_COUNT = 2400;
const starPositions = new Float32Array(STAR_COUNT * 3);
for (let index = 0; index < STAR_COUNT; index += 1) {
  starPositions[index * 3] = (rand() - 0.5) * 600;
  starPositions[index * 3 + 1] = (rand() - 0.5) * 400;
  starPositions[index * 3 + 2] = -rand() * 600;
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
const stars = new THREE.Points(
  starGeometry,
  new THREE.PointsMaterial({ color: 0xdfe8ff, size: 0.8, sizeAttenuation: true, fog: false }),
);
scene.add(stars);

type Target = { mesh: THREE.Mesh; spin: THREE.Vector3; dying: number; drone: boolean };
const targets: Target[] = [];
const rockMaterial = new THREE.MeshStandardMaterial({
  color: 0x6d6a66,
  roughness: 1,
  flatShading: true,
});
for (let index = 0; index < 14; index += 1) {
  const drone = index % 4 === 0;
  const geometry = drone
    ? new THREE.OctahedronGeometry(2.2, 0)
    : new THREE.IcosahedronGeometry(1.5 + rand() * 2.6, 0);
  const material = drone
    ? new THREE.MeshStandardMaterial({
        color: 0x30363d,
        emissive: 0xff3b2f,
        emissiveIntensity: 0.6,
        flatShading: true,
      })
    : rockMaterial.clone();
  const mesh = new THREE.Mesh(geometry, material);
  placeTarget(mesh, -40 - rand() * 220);
  scene.add(mesh);
  targets.push({
    mesh,
    spin: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(1.4),
    dying: 0,
    drone,
  });
}

function placeTarget(mesh: THREE.Mesh, z: number): void {
  mesh.position.set((rand() - 0.5) * 90, (rand() - 0.5) * 50, z);
  mesh.scale.setScalar(1);
  mesh.visible = true;
}

const boltMaterial = new THREE.LineBasicMaterial({ color: 0xffc26b, transparent: true });
const boltGeometry = new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(),
  new THREE.Vector3(0, 0, -1),
]);
const bolt = new THREE.Line(boltGeometry, boltMaterial);
bolt.visible = false;
scene.add(bolt);

// ---------------------------------------------------------------- HUD helpers

type GlassPanel = { root: HudNode; glow: Glow; bg: RoundedRect; accent: Line };

function glassPanel(id: string, width: number, height: number, tint = ACCENT): GlassPanel {
  const root = layer.add(new HudNode({ id, width, height }));
  const glow = root.add(
    new Glow({ id: `${id}-glow`, spread: 18, radius: 6, fill: tint, opacity: 0.16 }),
  );
  const bg = root.add(
    new RoundedRect({ id: `${id}-bg`, width, height, radius: 4, fill: PANEL, opacity: 0.8 }),
  );
  glow.wrap(bg);
  const accent = root.add(
    new Line({
      id: `${id}-accent`,
      x1: 0,
      y1: 1,
      x2: width * 0.32,
      y2: 1,
      strokeWidth: 2,
      fill: tint,
    }),
  );
  const bracket = 10;
  const corners: Array<[number, number, number, number]> = [
    [width, 0, -1, 1],
    [0, height, 1, -1],
    [width, height, -1, -1],
  ];
  for (const [index, [x, y, sx, sy]] of corners.entries()) {
    root.add(
      new Line({
        id: `${id}-c${index}h`,
        x1: x,
        y1: y,
        x2: x + sx * bracket,
        y2: y,
        strokeWidth: 1.5,
        fill: EDGE,
      }),
    );
    root.add(
      new Line({
        id: `${id}-c${index}v`,
        x1: x,
        y1: y,
        x2: x,
        y2: y + sy * bracket,
        strokeWidth: 1.5,
        fill: EDGE,
      }),
    );
  }
  return { root, glow, bg, accent };
}

function text(
  parent: HudNode,
  id: string,
  value: string,
  size: number,
  fill: number,
  x = 0,
  y = 0,
): Label {
  const label = parent.add(
    new Label({ id, text: value, fontSize: size, fontId: "ui", color: fill }),
  );
  label.setPosition(x, y);
  return label;
}

function bar(
  parent: HudNode,
  id: string,
  fill: number,
  x: number,
  y: number,
  segments = 1,
): LinearBar {
  const node = parent.add(
    new LinearBar({ id, width: 230, height: 10, value: 100, segments, gap: 3, label: "" }),
  );
  node.setFills({ track: TRACK, value: fill, delayed: color("delayed") });
  node.setPosition(x, y);
  return node;
}

// ---------------------------------------------------------------- HUD: mission block (top-left)

const mission = glassPanel("mission", 300, 96);
text(mission.root, "mission-title", "VANGUARD-7", 20, TEXT, 16, 14);
text(mission.root, "mission-sub", "SECTOR 04  PATROL", 11, MUTED, 16, 42);
const scoreLabel = text(mission.root, "mission-score", "SCORE 000000", 15, ACCENT, 16, 64);
const score = {
  id: "score",
  value: 0,
  setValue(v: number) {
    this.value = v;
    scoreLabel.setText(`SCORE ${String(Math.round(v)).padStart(6, "0")}`);
  },
};

// ---------------------------------------------------------------- HUD: vitals (bottom-left)

const vitals = glassPanel("vitals", 340, 138, INFO);
const vitalRows: Array<{ icon: HudIconName; name: string; tint: number; segments: number }> = [
  { icon: "heart", name: "HULL", tint: color("health"), segments: 1 },
  { icon: "shield", name: "SHIELD", tint: INFO, segments: 8 },
  { icon: "bolt", name: "ENERGY", tint: ACCENT, segments: 1 },
];
const vitalBars: LinearBar[] = [];
const vitalIcons: Icon[] = [];
const vitalValues: Label[] = [];
for (const [index, row] of vitalRows.entries()) {
  const y = 16 + index * 40;
  const icon = vitals.root.add(
    new Icon({ id: `vital-icon-${index}`, icon: row.icon, size: 22, color: row.tint }),
  );
  icon.setPosition(16, y + 4);
  vitalIcons.push(icon);
  text(vitals.root, `vital-name-${index}`, row.name, 10, MUTED, 50, y);
  const vital = bar(vitals.root, `vital-bar-${index}`, row.tint, 50, y + 16, row.segments);
  // Segment gaps reveal the delayed chip, so segmented bars keep it track-colored.
  if (row.segments > 1) vital.setFills({ delayed: TRACK });
  vitalBars.push(vital);
  vitalValues.push(text(vitals.root, `vital-value-${index}`, "100", 14, TEXT, 292, y + 10));
}
const [hullBar, shieldBar, energyBar] = vitalBars as [LinearBar, LinearBar, LinearBar];

// ---------------------------------------------------------------- HUD: weapon (bottom-right)

const weapon = glassPanel("weapon", 300, 138);
const weaponIcon = weapon.root.add(
  new Icon({ id: "weapon-icon", icon: "ammo", size: 22, color: ACCENT }),
);
weaponIcon.setPosition(16, 16);
const weaponName = text(weapon.root, "weapon-name", "PULSE RIFLE", 13, TEXT, 48, 20);
const ammoLabel = text(weapon.root, "weapon-ammo", "24", 44, ACCENT, 16, 56);
const reserveLabel = text(weapon.root, "weapon-reserve", "/ 120", 15, MUTED, 106, 82);
const modeLabel = text(weapon.root, "weapon-mode", "AUTO", 10, MUTED, 16, 112);
const reloadTrack = weapon.root.add(
  new Ring({ id: "reload-track", outerRadius: 34, innerRadius: 29, fill: TRACK }),
);
reloadTrack.setPosition(214, 40);
const reloadRing = weapon.root.add(
  new Ring({
    id: "reload-ring",
    outerRadius: 34,
    innerRadius: 29,
    fill: ACCENT,
    value: 1,
    max: 1,
    startAngle: Math.PI / 2,
  }),
);
reloadRing.setPosition(214, 40);
const reloadLabel = text(weapon.root, "reload-label", "RDY", 12, TEXT, 0, 0);

// ---------------------------------------------------------------- HUD: radar (top-right)

const RADAR_R = 96;
const radar = layer.add(new HudNode({ id: "radar", width: RADAR_R * 2, height: RADAR_R * 2 }));
const radarGlow = radar.add(
  new Glow({ id: "radar-glow", spread: 22, radius: RADAR_R, fill: INFO, opacity: 0.14 }),
);
radarGlow.setSize(RADAR_R * 2 + 44, RADAR_R * 2 + 44);
radarGlow.setPosition(-22, -22);
const radarDisc = radar.add(
  new Ring({ id: "radar-disc", outerRadius: RADAR_R, innerRadius: 0, fill: PANEL, opacity: 0.82 }),
);
radarDisc.setPosition(0, 0);
for (const [index, fraction] of [1, 0.66, 0.33].entries()) {
  const r = RADAR_R * fraction;
  const ring = radar.add(
    new Ring({
      id: `radar-ring-${index}`,
      outerRadius: r,
      innerRadius: r - (index === 0 ? 2 : 1),
      fill: index === 0 ? INFO : EDGE,
    }),
  );
  ring.setPosition(RADAR_R - r, RADAR_R - r);
}
radar.add(
  new Line({
    id: "radar-h",
    x1: 8,
    y1: RADAR_R,
    x2: RADAR_R * 2 - 8,
    y2: RADAR_R,
    strokeWidth: 1,
    fill: EDGE,
  }),
);
radar.add(
  new Line({
    id: "radar-v",
    x1: RADAR_R,
    y1: 8,
    x2: RADAR_R,
    y2: RADAR_R * 2 - 8,
    strokeWidth: 1,
    fill: EDGE,
  }),
);
const sweepTrail = radar.add(
  new Ring({
    id: "radar-trail",
    outerRadius: RADAR_R - 2,
    innerRadius: 0,
    sweep: 0.7,
    fill: INFO,
    opacity: 0.16,
  }),
);
sweepTrail.setPosition(2, 2);
const sweepLine = radar.add(
  new Line({
    id: "radar-sweep",
    x1: RADAR_R,
    y1: RADAR_R,
    x2: RADAR_R,
    y2: 4,
    strokeWidth: 2,
    fill: INFO,
  }),
);
const BLIPS = 14;
const blips: Ring[] = [];
for (let index = 0; index < BLIPS; index += 1) {
  blips.push(
    radar.add(new Ring({ id: `blip-${index}`, outerRadius: 4, innerRadius: 0, fill: WARN })),
  );
}
const ship = radar.add(new Icon({ id: "radar-ship", icon: "chevron", size: 18, color: ACCENT }));
ship.rotation = Math.PI;
ship.setPosition(RADAR_R + 9, RADAR_R + 7);
const radarCaption = layer.add(
  new Label({ id: "radar-caption", text: "RADAR  400M", fontSize: 11, fontId: "ui", color: MUTED }),
);

// ---------------------------------------------------------------- HUD: reticle and flight readouts

const crosshair = layer.add(
  new Crosshair({ id: "reticle", dot: true, length: 12, gap: 7, thickness: 2 }),
);
crosshair.setColor(ACCENT);
const hitMarker = layer.add(new HudNode({ id: "hit-marker", width: 44, height: 44 }));
for (const [index, [x1, y1, x2, y2]] of [
  [4, 4, 14, 14],
  [40, 4, 30, 14],
  [4, 40, 14, 30],
  [40, 40, 30, 30],
].entries()) {
  hitMarker.add(
    new Line({
      id: `hit-${index}`,
      x1: x1 ?? 0,
      y1: y1 ?? 0,
      x2: x2 ?? 0,
      y2: y2 ?? 0,
      strokeWidth: 2.5,
      fill: TEXT,
    }),
  );
}
hitMarker.setOpacity(0);
const throttle = layer.add(
  new LinearBar({
    id: "throttle",
    width: 8,
    height: 150,
    value: 40,
    orientation: "vertical",
    label: "",
  }),
);
throttle.setFills({ track: TRACK, value: ACCENT, delayed: TRACK });
const throttleCaption = layer.add(
  new Label({ id: "throttle-caption", text: "THR", fontSize: 10, fontId: "ui", color: MUTED }),
);
const speedLabel = layer.add(
  new Label({ id: "speed", text: "SPD 000", fontSize: 13, fontId: "ui", color: TEXT }),
);
const rangeLabel = layer.add(
  new Label({ id: "range", text: "TGT ---", fontSize: 13, fontId: "ui", color: TEXT }),
);

// ---------------------------------------------------------------- HUD: hotbar (bottom-center)

type Item = { key: string; name: string; icon: HudIconName; count: number };
const items: Item[] = [
  { key: "medkit", name: "MEDKIT", icon: "medkit", count: 2 },
  { key: "grenade", name: "EMP CHARGE", icon: "grenade", count: 3 },
  { key: "shield", name: "SHIELD CELL", icon: "shield", count: 1 },
  { key: "key", name: "ACCESS KEY", icon: "key", count: 1 },
  { key: "map", name: "STAR MAP", icon: "map", count: 0 },
];
const SLOT = 64;
const hotbar = layer.add(
  new HudNode({ id: "hotbar", width: items.length * (SLOT + 10) - 10, height: SLOT + 18 }),
);
const hotSlots: Slot[] = [];
const hotIcons: Icon[] = [];
let activeSlot = 0;
for (const [index, item] of items.entries()) {
  const slot = hotbar.add(
    new Slot({
      id: `hot-${index}`,
      key: item.key,
      size: SLOT,
      fill: EDGE,
      theme,
      quantity: item.count,
    }),
  );
  slot.setPosition(index * (SLOT + 10), 0);
  slot.quantity.setFontId("ui");
  slot.quantity.setFontSize(12);
  slot.quantity.color = TEXT;
  slot.quantity.setPosition(SLOT - 18, SLOT - 18);
  const icon = slot.add(
    new Icon({ id: `hot-icon-${index}`, icon: item.icon, size: 30, color: TEXT }),
  );
  icon.setPosition((SLOT - 30) / 2, (SLOT - 30) / 2 - 3);
  hotIcons.push(icon);
  const key = hotbar.add(
    new Label({
      id: `hot-key-${index}`,
      text: String(index + 1),
      fontSize: 10,
      fontId: "ui",
      color: MUTED,
    }),
  );
  key.setPosition(index * (SLOT + 10) + SLOT / 2 - key.size.width / 2, SLOT + 6);
  hotSlots.push(slot);
  bindInteraction(hud, slot, {
    onChange: (state) => {
      slot.setInteraction({ hovered: state.hovered, pressed: state.pressed });
      paintSlot(index);
    },
  });
  // Clicks usually land on the icon; the slot sees them as target or bubble.
  hud.pointer.addListener(slot, (event) => {
    if (event.type === "click" && event.phase !== "capture") useItem(index);
  });
}

function paintSlot(index: number): void {
  const slot = hotSlots[index];
  const item = items[index];
  const icon = hotIcons[index];
  if (!slot || !item || !icon) return;
  const empty = item.count <= 0;
  slot.setDisabled(empty);
  slot.setSelected(index === activeSlot && !empty);
  slot.fill = empty ? TRACK : index === activeSlot ? ACCENT : slot.hovered ? 0xc8d0d8 : EDGE;
  slot.markDirty(STYLE_DIRTY | QUEUE_DIRTY);
  icon.setColor(empty ? color("disabledText") : index === activeSlot ? ACCENT : TEXT);
  slot.quantity.setText(empty ? "" : String(item.count));
  slot.quantity.color = empty ? MUTED : TEXT;
}

// ---------------------------------------------------------------- HUD: notifications (right)

type Toast = { root: HudNode; age: number; leaving: boolean };
const toasts: Toast[] = [];
const TOAST_W = 280;
const TOAST_H = 42;
let toastSeq = 0;

function notify(message: string, icon: HudIconName, tint = ACCENT): void {
  const id = `toast-${toastSeq++}`;
  const root = layer.add(new HudNode({ id, width: TOAST_W, height: TOAST_H }));
  root.add(
    new RoundedRect({
      id: `${id}-bg`,
      width: TOAST_W,
      height: TOAST_H,
      radius: 3,
      fill: PANEL,
      opacity: 0.86,
    }),
  );
  root.add(new Rect({ id: `${id}-stripe`, width: 3, height: TOAST_H, fill: tint }));
  const mark = root.add(new Icon({ id: `${id}-icon`, icon, size: 20, color: tint }));
  mark.setPosition(14, (TOAST_H - 20) / 2);
  text(root, `${id}-text`, message, 13, TEXT, 46, (TOAST_H - 13) / 2);
  toasts.unshift({ root, age: 0, leaving: false });
  while (toasts.length > 4) dismiss(toasts[toasts.length - 1]);
  stackToasts(true);
  enter(anim, root, { preset: "slide-left", distance: 60, duration: 0.32 });
}

function dismiss(toast: Toast | undefined): void {
  if (!toast || toast.leaving) return;
  toast.leaving = true;
  toasts.splice(toasts.indexOf(toast), 1);
  exit(anim, toast.root, {
    preset: "slide-right",
    distance: 80,
    duration: 0.25,
    onComplete: () => toast.root.dispose(),
  });
  stackToasts(false);
}

function stackToasts(skipNewest: boolean): void {
  const { x, y } = toastOrigin();
  for (const [index, toast] of toasts.entries()) {
    const targetY = y + index * (TOAST_H + 8);
    if (index === 0 && skipNewest) {
      toast.root.setPosition(x, targetY);
      continue;
    }
    anim.to(toast.root, { y: targetY }, { duration: 0.25 });
  }
}

// ---------------------------------------------------------------- HUD: cargo (Tab) and weapon wheel (Q)

// zIndex is per node, not inherited: modal containers stack by insertion order instead.
const cargo = glassPanel("cargo", 420, 250);
text(cargo.root, "cargo-title", "CARGO HOLD", 16, TEXT, 18, 16);
const cargoHint = text(cargo.root, "cargo-hint", "HOVER AN ITEM", 11, MUTED, 18, 220);
const cargoItems: Array<{ icon: HudIconName; name: string; warn?: boolean; disabled?: boolean }> = [
  { icon: "medkit", name: "MEDKIT  RESTORES 35 HULL" },
  { icon: "grenade", name: "EMP CHARGE  STUNS DRONES" },
  { icon: "shield", name: "SHIELD CELL  +50 SHIELD" },
  { icon: "key", name: "ACCESS KEY  GATE 7" },
  { icon: "radar", name: "SCANNER  RANGE +200M" },
  { icon: "warning", name: "UNSTABLE CORE  HANDLE WITH CARE", warn: true },
  { icon: "target", name: "TARGETING CHIP" },
  { icon: "map", name: "STAR MAP  LOCKED", disabled: true },
  { icon: "bolt", name: "POWER CELL" },
  { icon: "ammo", name: "PULSE AMMO  x120" },
];
for (const [index, entry] of cargoItems.entries()) {
  const cell = 66;
  const slot = cargo.root.add(
    new Slot({
      id: `cargo-${index}`,
      key: entry.icon,
      size: cell,
      fill: EDGE,
      theme,
      disabled: entry.disabled === true,
    }),
  );
  slot.setPosition(18 + (index % 5) * (cell + 10), 50 + Math.floor(index / 5) * (cell + 10));
  slot.setInteraction(entry.warn ? { variant: "warning" } : {});
  const tint = entry.disabled ? color("disabledText") : entry.warn ? WARN : TEXT;
  const icon = slot.add(
    new Icon({ id: `cargo-icon-${index}`, icon: entry.icon, size: 32, color: tint }),
  );
  icon.setPosition((cell - 32) / 2, (cell - 32) / 2);
  bindInteraction(hud, slot, {
    hoverScale: entry.disabled ? 1 : 1.08,
    onChange: (state) => {
      slot.setInteraction({ hovered: state.hovered, pressed: state.pressed });
      slot.fill = state.hovered && !entry.disabled ? ACCENT : entry.warn ? WARN : EDGE;
      if (state.hovered) cargoHint.setText(entry.name);
    },
  });
}
cargo.root.visible = false;

const weapons = [
  { key: "pulse", label: "PULSE RIFLE", icon: "ammo" },
  { key: "rail", label: "RAIL LANCE", icon: "bolt" },
  { key: "scatter", label: "SCATTER", icon: "target" },
  { key: "missile", label: "MISSILES", icon: "grenade" },
  { key: "emp", label: "EMP (OFFLINE)", icon: "warning", disabled: true },
  { key: "scan", label: "SCANNER", icon: "radar" },
] as const;
const wheelDim = layer.add(
  new Rect({ id: "wheel-dim", width: 10, height: 10, fill: 0x000000, opacity: 0.45 }),
);
wheelDim.visible = false;
const wheelGlow = layer.add(
  new Glow({ id: "wheel-glow", spread: 36, radius: 170, fill: ACCENT, opacity: 0.2 }),
);
wheelGlow.visible = false;
const wheel = layer.add(
  new RadialMenu({
    id: "wheel",
    radius: 170,
    innerRadius: 74,
    theme,
    items: weapons.map((entry) => ({
      key: entry.key,
      label: entry.label,
      icon: entry.icon,
      ...("disabled" in entry ? { disabled: entry.disabled } : {}),
    })),
  }),
);
wheel.visible = false;

// ---------------------------------------------------------------- HUD: banners, damage flash, scanlines, hint

const warning = layer.add(new HudNode({ id: "warning", width: 420, height: 36 }));
const warningGlow = warning.add(
  new Glow({ id: "warning-glow", spread: 16, radius: 4, fill: WARN, opacity: 0.4 }),
);
const warningBg = warning.add(
  new RoundedRect({
    id: "warning-bg",
    width: 420,
    height: 36,
    radius: 3,
    fill: 0x2a0b0d,
    opacity: 0.9,
  }),
);
warningGlow.wrap(warningBg);
const warningIcon = warning.add(
  new Icon({ id: "warning-icon", icon: "warning", size: 20, color: WARN }),
);
warningIcon.setPosition(14, 8);
text(warning, "warning-text", "HULL INTEGRITY CRITICAL", 14, WARN, 46, 11);
warning.visible = false;

const flash = layer.add(
  new Glow({ id: "damage-flash", inset: true, spread: 260, fill: WARN, opacity: 0 }),
);
flash.zIndex = 5;
const scan = layer.add(
  new Scanlines({ id: "scanlines", fill: 0x000000, spacing: 3, intensity: 0.14 }),
);
scan.zIndex = 6;
const hint = layer.add(
  new Label({
    id: "hint",
    text: hintText(),
    fontSize: 10,
    fontId: "ui",
    color: MUTED,
  }),
);

function hintText(): string {
  return `WASD STEER  SHIFT BOOST  SPACE/CLICK FIRE  R RELOAD  HOLD Q WEAPONS  TAB CARGO  1-5 ITEMS  H HIT  G GLOW  L SCAN  B BACKEND ${backend === "three" ? "THREE " : "WEBGL2"}`;
}

function setBackend(next: Backend): void {
  backend = next;
  hint.setText(hintText());
  const { width, height } = layer.referenceSize;
  hint.setPosition(Math.round(width / 2 - hint.size.width / 2), height - 22);
}

// ---------------------------------------------------------------- layout

function layout(width: number, height: number): void {
  const pad = 28;
  mission.root.setPosition(pad, pad);
  vitals.root.setPosition(pad, height - pad - 138 - 20);
  weapon.root.setPosition(width - pad - 300, height - pad - 138 - 20);
  radar.setPosition(width - pad - RADAR_R * 2, pad);
  radarCaption.setPosition(
    width - pad - RADAR_R - radarCaption.size.width / 2,
    pad + RADAR_R * 2 + 10,
  );
  const cx = width / 2;
  const cy = height / 2;
  crosshair.setPosition(cx - crosshair.size.width / 2, cy - crosshair.size.height / 2);
  hitMarker.setPosition(cx - 22, cy - 22);
  throttle.setPosition(cx - 260, cy - 75);
  throttleCaption.setPosition(cx - 260 - throttleCaption.size.width / 2 + 4, cy + 84);
  speedLabel.setPosition(cx - 236, cy - 6);
  rangeLabel.setPosition(cx + 170, cy - 6);
  hotbar.setPosition(
    Math.round(cx - hotbar.size.width / 2),
    height - pad - hotbar.size.height - 14,
  );
  cargo.root.setPosition(Math.round(cx - 210), Math.round(cy - 125));
  wheel.setPosition(cx - wheel.radius, cy - wheel.radius);
  wheelGlow.setSize(wheel.radius * 2 + 72, wheel.radius * 2 + 72);
  wheelGlow.setPosition(cx - wheel.radius - 36, cy - wheel.radius - 36);
  wheelDim.setSize(width, height);
  warning.setPosition(Math.round(cx - 210), pad + 6);
  flash.setSize(width, height);
  scan.setSize(width, height);
  hint.setPosition(Math.round(cx - hint.size.width / 2), height - 22);
  reloadLabel.setPosition(
    214 + 34 - reloadLabel.size.width / 2,
    40 + 34 - reloadLabel.size.height / 2,
  );
  stackToasts(false);
}

function toastOrigin(): { x: number; y: number } {
  const width = layer.referenceSize.width;
  return { x: width - 28 - TOAST_W, y: 28 + RADAR_R * 2 + 40 };
}

function resize(): void {
  const width = Math.max(1, host?.clientWidth ?? 1);
  const height = Math.max(1, host?.clientHeight ?? 1);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  layer.setReferenceSize(width, height);
  hud.resize();
  layout(width, height);
}

// ---------------------------------------------------------------- game state

const state = {
  hull: 100,
  shield: 100,
  energy: 100,
  ammo: 24,
  reserve: 120,
  reloading: false,
  speed: 0,
  throttle: 0.4,
  score: 0,
  weapon: 0,
  wheelOpen: false,
  cargoOpen: false,
  nextHit: 6,
  shake: 0,
};
const held = new Set<string>();
const mouse = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
const look = { yaw: 0, pitch: 0 };
const spread = anim.spring({
  value: 0,
  stiffness: 600,
  damping: 26,
  onUpdate: (v) => crosshair.setSpread(v),
});
const ammoShown = {
  id: "ammo-readout",
  value: state.ammo,
  setValue(v: number) {
    this.value = v;
    ammoLabel.setText(String(Math.round(v)).padStart(2, "0"));
  },
};

function damage(amount: number): void {
  const toShield = Math.round(Math.min(state.shield, amount));
  state.shield -= toShield;
  state.hull = Math.max(0, state.hull - (amount - toShield));
  animateBar(anim, shieldBar, state.shield);
  animateBar(anim, hullBar, state.hull);
  flash.setOpacity(toShield < amount ? 0.95 : 0.55);
  anim.to(flash, { opacity: 0 }, { duration: 0.7, ease: HudEasings.outCubic });
  state.shake = Math.min(1, state.shake + 0.6);
  if (toShield >= amount) notify(`SHIELD HIT  -${amount}`, "shield", INFO);
  else notify(`HULL BREACH  -${amount - toShield}`, "warning", WARN);
}

function fire(): void {
  if (state.wheelOpen || state.cargoOpen || state.reloading) return;
  if (state.ammo <= 0) {
    notify("MAGAZINE EMPTY  RELOADING", "ammo", WARN);
    reload();
    return;
  }
  state.ammo -= 1;
  animateValue(anim, ammoShown, state.ammo, { duration: 0.12 });
  spread.impulse(140);
  spread.setTarget(0);
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(
    targets.filter((t) => t.dying === 0).map((t) => t.mesh),
    false,
  );
  const end = hits[0]?.point ?? raycaster.ray.at(300, new THREE.Vector3());
  const start = camera.localToWorld(new THREE.Vector3(0.6, -0.5, -1));
  boltGeometry.setFromPoints([start, end]);
  bolt.visible = true;
  boltMaterial.opacity = 1;
  const hit = targets.find((t) => t.mesh === hits[0]?.object);
  if (!hit) return;
  hit.dying = 0.001;
  hitMarker.setOpacity(1);
  anim.to(hitMarker, { opacity: 0 }, { duration: 0.35, delay: 0.08 });
  state.score += hit.drone ? 250 : 100;
  animateValue(anim, score, state.score, { duration: 0.6 });
  notify(hit.drone ? "DRONE DOWN  +250" : "ASTEROID CLEARED  +100", "target");
}

function reload(): void {
  if (state.reloading || state.reserve <= 0 || state.ammo >= 24) return;
  state.reloading = true;
  reloadLabel.setText("...");
  reloadRing.fill = MUTED;
  anim.tween({
    from: 0,
    to: 1,
    duration: 1.2,
    ease: HudEasings.linear,
    onUpdate: (v) => {
      reloadRing.value = v;
      reloadRing.markDirty(QUEUE_DIRTY);
    },
    onComplete: () => {
      const take = Math.min(24 - state.ammo, state.reserve);
      state.reserve -= take;
      state.ammo += take;
      state.reloading = false;
      reloadRing.fill = ACCENT;
      reloadLabel.setText("RDY");
      reserveLabel.setText(`/ ${state.reserve}`);
      animateValue(anim, ammoShown, state.ammo, { duration: 0.4 });
    },
  });
}

function useItem(index: number): void {
  const item = items[index];
  if (!item || item.count <= 0) return;
  const previous = activeSlot;
  activeSlot = index;
  item.count -= 1;
  if (item.key === "medkit") {
    state.hull = Math.min(100, state.hull + 35);
    animateBar(anim, hullBar, state.hull);
  }
  if (item.key === "shield") {
    state.shield = Math.min(100, state.shield + 50);
    animateBar(anim, shieldBar, state.shield);
  }
  if (item.key === "grenade") {
    for (const target of targets) {
      if (target.drone && target.dying === 0 && target.mesh.position.z > -120) target.dying = 0.001;
    }
  }
  notify(`${item.name} USED`, item.icon, item.key === "shield" ? INFO : ACCENT);
  paintSlot(previous);
  paintSlot(index);
}

function setWheel(open: boolean): void {
  if (open === state.wheelOpen) return;
  state.wheelOpen = open;
  syncReadouts();
  if (open) {
    wheel.setHighlight(state.weapon);
    for (const node of [wheel, wheelGlow, wheelDim])
      enter(anim, node, { preset: node === wheel ? "pop" : "fade", duration: 0.2 });
    return;
  }
  const chosen = wheel.highlighted;
  for (const node of [wheel, wheelGlow, wheelDim])
    exit(anim, node, { preset: node === wheel ? "pop" : "fade", duration: 0.16 });
  const pick = weapons[chosen];
  if (chosen >= 0 && chosen !== state.weapon && pick) {
    state.weapon = chosen;
    weaponName.setText(pick.label);
    modeLabel.setText(chosen === 1 ? "CHARGE" : chosen === 2 ? "SPREAD" : "AUTO");
    notify(`WEAPON  ${pick.label}`, pick.icon);
    weapon.glow.setOpacity(0.6);
    anim.to(weapon.glow, { opacity: 0.16 }, { duration: 0.6 });
  }
}

function setCargo(open: boolean): void {
  if (open === state.cargoOpen) return;
  state.cargoOpen = open;
  syncReadouts();
  if (open) enter(anim, cargo.root, { preset: "pop", duration: 0.24 });
  else exit(anim, cargo.root, { preset: "pop", duration: 0.18 });
}

// Text batches draw above all shapes, so flight readouts hide under modal panels.
function syncReadouts(): void {
  const clear = !state.wheelOpen && !state.cargoOpen;
  for (const node of [speedLabel, rangeLabel, throttleCaption]) node.visible = clear;
}

function setGlow(on: boolean): void {
  glowOn = on;
  for (const glow of [mission.glow, vitals.glow, weapon.glow, cargo.glow, radarGlow, warningGlow])
    glow.visible = on;
}

// ---------------------------------------------------------------- input

function onKey(event: KeyboardEvent, down: boolean): void {
  if (["Tab", "Space", "KeyQ"].includes(event.code)) event.preventDefault();
  if (down) held.add(event.code);
  else held.delete(event.code);
  if (event.code === "KeyQ") setWheel(down);
  if (!down || event.repeat) return;
  if (event.code === "Space") fire();
  if (event.code === "KeyR") reload();
  if (event.code === "Tab") setCargo(!state.cargoOpen);
  if (event.code === "KeyH") damage(14 + Math.round(rand() * 10));
  if (event.code === "KeyG") setGlow(!glowOn);
  if (event.code === "KeyB") setBackend(backend === "three" ? "webgl2" : "three");
  if (event.code === "KeyL") {
    scanOn = !scanOn;
    scan.visible = scanOn;
  }
  if (event.code === "Escape") {
    setCargo(false);
    setWheel(false);
  }
  const digit = event.code.startsWith("Digit") ? Number(event.code.slice(5)) : 0;
  if (digit >= 1 && digit <= items.length) useItem(digit - 1);
}

const onKeyDown = (event: KeyboardEvent): void => onKey(event, true);
const onKeyUp = (event: KeyboardEvent): void => onKey(event, false);
function onPointerMove(event: PointerEvent): void {
  const rect = renderer.domElement.getBoundingClientRect();
  mouse.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  if (state.wheelOpen) {
    wheel.setHighlight(wheel.indexAt(event.clientX - rect.left, event.clientY - rect.top));
  }
}
function onPointerDown(event: PointerEvent): void {
  renderer.domElement.focus();
  if (event.button === 2) {
    setWheel(true);
    return;
  }
  if (event.button !== 0) return;
  const over = hud.pointer.hovered;
  const onUi = over !== null && [hotbar, cargo.root, wheel].some((root) => isWithin(over, root));
  if (!onUi) fire();
}
function onPointerUp(event: PointerEvent): void {
  if (event.button === 2) setWheel(false);
}
function onContextMenu(event: Event): void {
  event.preventDefault();
}

const pointer = connectHudPointerEvents(hud, renderer.domElement, hud.pointer);
addEventListener("keydown", onKeyDown);
addEventListener("keyup", onKeyUp);
renderer.domElement.addEventListener("pointermove", onPointerMove);
renderer.domElement.addEventListener("pointerdown", onPointerDown);
renderer.domElement.addEventListener("pointerup", onPointerUp);
renderer.domElement.addEventListener("contextmenu", onContextMenu);

function isWithin(node: HudNode, root: HudNode): boolean {
  for (let current: HudNode | null = node; current; current = current.parent) {
    if (current === root) return true;
  }
  return false;
}

// ---------------------------------------------------------------- frame

const observer = new ResizeObserver(resize);
observer.observe(host);
await hud.initialize();
resize();
for (let index = 0; index < items.length; index += 1) paintSlot(index);
notify("SYSTEMS ONLINE", "radar", INFO);
anim.tween({
  from: 0,
  to: 0,
  duration: 0.9,
  onUpdate: () => undefined,
  onComplete: () => notify("3 CONTACTS AHEAD", "target"),
});
for (const [index, node] of [mission.root, vitals.root, weapon.root, radar, hotbar].entries()) {
  enter(anim, node, {
    preset: index < 2 ? "slide-right" : index < 4 ? "slide-left" : "slide-up",
    distance: 40,
    delay: index * 0.06,
    duration: 0.5,
  });
}

const exiting = new Set<HudNode>();
let sweep = 0;
let warningPulse = 0;
let previous = performance.now();
let frameId = 0;
const forward = new THREE.Vector3();

function frame(now: number): void {
  frameId = requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - previous) / 1000));
  previous = now;
  step(dt);
}

function step(dt: number): void {
  // Flight model: the world streams past a fixed camera.
  const steerX = (held.has("KeyD") ? 1 : 0) - (held.has("KeyA") ? 1 : 0);
  const steerY = (held.has("KeyW") ? 1 : 0) - (held.has("KeyS") ? 1 : 0);
  const boosting = held.has("ShiftLeft") && state.energy > 2;
  state.energy = Math.min(100, Math.max(0, state.energy + (boosting ? -28 : 9) * dt));
  state.throttle = Math.min(1, Math.max(0.15, state.throttle + steerY * 0.6 * dt));
  const targetSpeed = (30 + state.throttle * 90) * (boosting ? 2.2 : 1);
  state.speed += (targetSpeed - state.speed) * (1 - Math.exp(-3 * dt));
  look.yaw += (mouse.x * -0.18 - steerX * 0.25 - look.yaw) * (1 - Math.exp(-4 * dt));
  look.pitch += (mouse.y * 0.12 - look.pitch) * (1 - Math.exp(-4 * dt));
  state.shake = Math.max(0, state.shake - dt * 1.8);
  const shake = reduceMotion ? 0 : state.shake * state.shake * 0.02;
  camera.rotation.set(
    look.pitch + Math.sin(now() * 0.05) * shake,
    look.yaw + Math.sin(now() * 0.043) * shake,
    -look.yaw * 0.4,
  );
  const travel = state.speed * dt;
  const positions = starGeometry.getAttribute("position") as THREE.BufferAttribute;
  for (let index = 0; index < STAR_COUNT; index += 1) {
    let z = positions.getZ(index) + travel;
    if (z > 10) z -= 600;
    positions.setZ(index, z);
  }
  positions.needsUpdate = true;
  planet.rotation.y += dt * 0.01;
  camera.getWorldDirection(forward);
  let nearest = Infinity;
  for (const target of targets) {
    const mesh = target.mesh;
    mesh.position.z += travel * 0.55;
    mesh.rotation.x += target.spin.x * dt;
    mesh.rotation.y += target.spin.y * dt;
    if (target.dying > 0) {
      target.dying += dt;
      mesh.scale.setScalar(Math.max(0.01, 1 + target.dying * 3 - (target.dying * 4) ** 2));
      if (target.dying > 0.35) {
        target.dying = 0;
        placeTarget(mesh, -260 - rand() * 80);
      }
    }
    if (mesh.position.z > 8) placeTarget(mesh, -260 - rand() * 80);
    if (target.dying === 0 && mesh.position.z < 0) nearest = Math.min(nearest, -mesh.position.z);
  }
  if (bolt.visible) {
    boltMaterial.opacity -= dt * 9;
    if (boltMaterial.opacity <= 0) bolt.visible = false;
  }
  state.nextHit -= dt;
  if (state.nextHit <= 0) {
    state.nextHit = 5 + rand() * 4;
    damage(8 + Math.round(rand() * 12));
  }
  if (!state.reloading && state.shield < 100) {
    state.shield = Math.min(100, state.shield + 2.5 * dt);
    shieldBar.setValue(Math.max(shieldBar.value, state.shield));
  }

  renderer.render(scene, camera);
  if (hud.state !== "ready") return;

  // HUD readouts.
  energyBar.setValue(state.energy);
  throttle.setValue(state.throttle * 100);
  vitalValues[0]?.setText(String(Math.round(hullBar.value)).padStart(3, " "));
  vitalValues[1]?.setText(String(Math.round(shieldBar.value)).padStart(3, " "));
  vitalValues[2]?.setText(String(Math.round(state.energy)).padStart(3, " "));
  speedLabel.setText(`SPD ${String(Math.round(state.speed * 4)).padStart(3, "0")}`);
  rangeLabel.setText(nearest === Infinity ? "TGT ---" : `TGT ${Math.round(nearest * 10)}M`);
  const critical = state.hull < 35;
  hullBar.setFills({ value: critical ? WARN : color("health") });
  vitalIcons[0]?.setColor(critical ? WARN : color("health"));
  if (critical && !warning.visible) enter(anim, warning, { preset: "slide-down", duration: 0.3 });
  if (!critical && warning.visible && !exiting.has(warning)) {
    exiting.add(warning);
    exit(anim, warning, { duration: 0.3, onComplete: () => exiting.delete(warning) });
  }
  warningPulse += dt;
  warningGlow.setOpacity(critical ? 0.35 + 0.25 * Math.sin(warningPulse * 7) : 0);

  // Radar: rotating sweep, blips mapped from world x/z.
  sweep = (sweep + dt * 2.4) % (Math.PI * 2);
  sweepLine.setEndpoints(
    RADAR_R,
    RADAR_R,
    RADAR_R + Math.cos(sweep) * (RADAR_R - 4),
    RADAR_R - Math.sin(sweep) * (RADAR_R - 4),
  );
  sweepTrail.startAngle = sweep - 0.7;
  sweepTrail.markDirty(QUEUE_DIRTY);
  for (const [index, blip] of blips.entries()) {
    const target = targets[index];
    if (!target || target.dying > 0) {
      blip.visible = false;
      continue;
    }
    const px = target.mesh.position.x * 1.5;
    const pz = -target.mesh.position.z * 0.28;
    const dist = Math.hypot(px, pz);
    blip.visible = dist < RADAR_R - 8;
    blip.setPosition(RADAR_R + px - 4, RADAR_R - pz - 4);
    const angle = Math.atan2(pz, px);
    const behind = (sweep - angle + Math.PI * 4) % (Math.PI * 2);
    blip.opacity = Math.max(0.25, 1 - behind / 3);
    blip.fill = target.drone ? WARN : ACCENT;
  }

  // Toast lifetime and scanline roll.
  // Backwards: dismiss() splices the array.
  for (let index = toasts.length - 1; index >= 0; index -= 1) {
    const toast = toasts[index];
    if (!toast) continue;
    toast.age += dt;
    if (toast.age > 3.2) dismiss(toast);
  }
  if (!reduceMotion) scan.setPhase((scan.phase + dt * 14) % 3);

  const info = hud.update(dt);
  hud.render(info);
}

function now(): number {
  return hud.elapsedSeconds * 60;
}

frameId = requestAnimationFrame(frame);

function shutdown(): void {
  cancelAnimationFrame(frameId);
  pointer.disconnect();
  observer.disconnect();
  removeEventListener("keydown", onKeyDown);
  removeEventListener("keyup", onKeyUp);
  if (hud.state !== "disposed") hud.dispose();
  renderer.dispose();
  renderer.domElement.remove();
}
addEventListener("beforeunload", shutdown);
const hot = (import.meta as { hot?: { dispose: (cb: () => void) => void } }).hot;
hot?.dispose(shutdown);

(globalThis as { __SHOWCASE__?: unknown }).__SHOWCASE__ = {
  state,
  get hud() {
    return { ready: hud.state === "ready", animations: anim.size, toasts: toasts.length };
  },
  get backend() {
    return { name: backend, drawCalls: backend === "webgl2" ? webglOverlay.drawCalls : null };
  },
  setBackend,
  /** Draw the current frame with each backend in one task (no update between) and compare the read-back pixels. */
  parity(tolerance = 2) {
    const gl = renderer.getContext();
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    const frameInfo = { deltaSeconds: 0, elapsedSeconds: hud.elapsedSeconds, frame: 0 };
    const previous = backend;
    const read = (next: Backend): Uint8Array => {
      backend = next;
      renderer.render(scene, camera);
      hud.render(frameInfo);
      const pixels = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return pixels;
    };
    const three = read("three");
    const webgl2 = read("webgl2");
    backend = previous;
    let differing = 0;
    let maxDelta = 0;
    for (let index = 0; index < three.length; index += 4) {
      let delta = 0;
      for (let channel = 0; channel < 3; channel += 1)
        delta = Math.max(
          delta,
          Math.abs((three[index + channel] ?? 0) - (webgl2[index + channel] ?? 0)),
        );
      maxDelta = Math.max(maxDelta, delta);
      if (delta > tolerance) differing += 1;
    }
    return { width, height, differing, ratio: differing / (width * height), maxDelta };
  },
  bars: () => ({ hull: hullBar.value, shield: shieldBar.value, delayed: hullBar.delayedValue }),
  visible: () => ({ wheel: wheel.visible, cargo: cargo.root.visible, warning: warning.visible }),
  wheelHighlight: () => wheel.highlighted,
};

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
