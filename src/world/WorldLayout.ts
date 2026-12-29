import type { GameApp } from '../engine/GameApp.ts';

/**
 * Expanded Acorn Crossing world (slides 7 & 8):
 * a 3x3 grid of hand-painted zones with the Home clearing in the centre,
 * Pinecone Lake upper-left, Sweetpea's Traveling Post upper-right and
 * Claud's Rubber Boot lower-left. Meadows fill the rest for gathering.
 */

export const CELL_W = 1760;
export const CELL_H = 990;
export const GRID_COLS = 3;
export const GRID_ROWS = 3;
export const WORLD_W = CELL_W * GRID_COLS;
export const WORLD_H = CELL_H * GRID_ROWS;

export type ZoneId = 'home' | 'lake' | 'boot' | 'post' | 'meadow';

export interface WorldCell {
  col: number;
  row: number;
  textureKey: string;
  flipX: boolean;
  zone: ZoneId;
}

export const WORLD_CELLS: WorldCell[] = [
  { col: 0, row: 0, textureKey: 'zone_lake', flipX: false, zone: 'lake' },
  { col: 1, row: 0, textureKey: 'zone_meadow_a', flipX: false, zone: 'meadow' },
  { col: 2, row: 0, textureKey: 'zone_post', flipX: false, zone: 'post' },
  { col: 0, row: 1, textureKey: 'zone_meadow_b', flipX: false, zone: 'meadow' },
  { col: 1, row: 1, textureKey: 'clearing_bg', flipX: false, zone: 'home' },
  { col: 2, row: 1, textureKey: 'zone_meadow_a', flipX: true, zone: 'meadow' },
  { col: 0, row: 2, textureKey: 'zone_boot', flipX: false, zone: 'boot' },
  { col: 1, row: 2, textureKey: 'zone_meadow_b', flipX: true, zone: 'meadow' },
  { col: 2, row: 2, textureKey: 'zone_meadow_a', flipX: false, zone: 'meadow' }
];

const cellOrigin = (col: number, row: number) => ({ x: col * CELL_W, y: row * CELL_H });
const HOME = cellOrigin(1, 1);
const LAKE = cellOrigin(0, 0);
const NORTH_MEADOW = cellOrigin(1, 0);
const POST = cellOrigin(2, 0);
const EAST_MEADOW = cellOrigin(2, 1);
const BOOT = cellOrigin(0, 2);

export type VillagerHouseId = 'florin' | 'poppyseed' | 'thorne';

export interface VillagerHouseDef {
  id: VillagerHouseId;
  name: string;
  mapLabel: string;
  textureKey: string;
  x: number;
  y: number;
  displayHeight: number;
  blocker: Blocker;
  doorX: number;
  doorY: number;
  chimneyOffsetX: number;
  chimneyOffsetY: number;
  knockToast: string;
}

export const VILLAGER_HOUSES: Record<VillagerHouseId, VillagerHouseDef> = {
  florin: {
    id: 'florin',
    name: "Florin's Family Cottage",
    mapLabel: "Florin's",
    textureKey: 'house_florin',
    x: LAKE.x + 1290,
    y: LAKE.y + 700,
    displayHeight: 285,
    blocker: { kind: 'ellipse', cx: LAKE.x + 1290, cy: LAKE.y + 625, rx: 145, ry: 72 },
    doorX: LAKE.x + 1260,
    doorY: LAKE.y + 716,
    chimneyOffsetX: 98,
    chimneyOffsetY: -265,
    knockToast: "Florin's Lakeside Cottage — smells like pinewood smoke, river herbs & fresh berries! Home of Florin, Chrysanthemum & Cliff."
  },
  poppyseed: {
    id: 'poppyseed',
    name: "Chestnut & Poppyseed's Cottage",
    mapLabel: 'Poppyseed & Chestnut',
    textureKey: 'house_poppyseed',
    x: NORTH_MEADOW.x + 880,
    y: NORTH_MEADOW.y + 490,
    displayHeight: 288,
    blocker: { kind: 'ellipse', cx: NORTH_MEADOW.x + 880, cy: NORTH_MEADOW.y + 415, rx: 142, ry: 72 },
    doorX: NORTH_MEADOW.x + 880,
    doorY: NORTH_MEADOW.y + 508,
    chimneyOffsetX: -94,
    chimneyOffsetY: -262,
    knockToast: "Chestnut & Poppyseed's Flower Cottage — wildflower petals line the windowsill and adventure maps cover the table!"
  },
  thorne: {
    id: 'thorne',
    name: "Mistress Thorne's Cottage",
    mapLabel: "Thorne's",
    textureKey: 'house_thorne',
    x: EAST_MEADOW.x + 880,
    y: EAST_MEADOW.y + 495,
    displayHeight: 300,
    blocker: { kind: 'ellipse', cx: EAST_MEADOW.x + 880, cy: EAST_MEADOW.y + 418, rx: 145, ry: 72 },
    doorX: EAST_MEADOW.x + 838,
    doorY: EAST_MEADOW.y + 512,
    chimneyOffsetX: 102,
    chimneyOffsetY: -286,
    knockToast: "Mistress Thorne's Tailor & Kitchen Cottage — crimson velvet bolts hang beside Twig's simmering berry stew kettle!"
  }
};

export interface Landmark {
  id: Exclude<ZoneId, 'meadow'>;
  name: string;
  mapLabel: string;
  mapIcon: string;
  x: number;
  y: number;
  /** Discovery happens once the fog is lifted at (x, y). */
  discoverToast: string;
}

export const LANDMARKS: Landmark[] = [
  { id: 'home', name: 'Home Clearing', mapLabel: 'Home', mapIcon: 'map_home', x: HOME.x + 880, y: HOME.y + 560, discoverToast: '' },
  { id: 'lake', name: 'Pinecone Lake', mapLabel: 'Pinecone Lake', mapIcon: 'map_lake', x: LAKE.x + 720, y: LAKE.y + 430, discoverToast: 'Discovered Pinecone Lake! Giant pinecones bob among the lily pads.' },
  { id: 'post', name: "Sweetpea's Traveling Post", mapLabel: "Sweetpea's Traveling Post", mapIcon: 'map_wagon', x: POST.x + 985, y: POST.y + 520, discoverToast: "Discovered an empty clearing with wagon ruts… a signpost reads \"Sweetpea's Traveling Post\"." },
  { id: 'boot', name: "Claud's Rubber Boot", mapLabel: "Claud's Rubber Boot", mapIcon: 'map_boot', x: BOOT.x + 940, y: BOOT.y + 330, discoverToast: "Discovered Claud's Rubber Boot! A thimble chimney puffs woodsmoke." }
];

export type Blocker =
  | { kind: 'rect'; x: number; y: number; w: number; h: number }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number };

/** Solid scenery the acorn cannot walk through (ignored while flying). */
export const BLOCKERS: Blocker[] = [
  // Giant oak solid trunk in the upper-right of the home clearing (leaves the trunk base approachable)
  { kind: 'rect', x: HOME.x + 1230, y: HOME.y + 0, w: 460, h: 262 },
  // Pinecone Lake water
  { kind: 'ellipse', cx: LAKE.x + 720, cy: LAKE.y + 430, rx: 470, ry: 215 },
  // Claud's rubber boot
  { kind: 'ellipse', cx: BOOT.x + 950, cy: BOOT.y + 440, rx: 300, ry: 120 },
  // Sweetpea's stacked crates
  { kind: 'ellipse', cx: POST.x + 1050, cy: POST.y + 250, rx: 140, ry: 70 }
];

export const WALK_MARGIN = { left: 170, right: 170, top: 230, bottom: 110 };
export const FLY_MARGIN = { left: 110, right: 110, top: 170, bottom: 80 };

export function pointInBlocker(x: number, y: number, b: Blocker): boolean {
  if (b.kind === 'rect') return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  const dx = (x - b.cx) / b.rx;
  const dy = (y - b.cy) / b.ry;
  return dx * dx + dy * dy <= 1;
}

export function isWalkable(x: number, y: number, flying: boolean, extraBlockers?: readonly Blocker[]): boolean {
  const m = flying ? FLY_MARGIN : WALK_MARGIN;
  if (x < m.left || x > WORLD_W - m.right || y < m.top || y > WORLD_H - m.bottom) return false;
  if (flying) return true;
  for (const b of BLOCKERS) if (pointInBlocker(x, y, b)) return false;
  if (extraBlockers) {
    for (const b of extraBlockers) if (pointInBlocker(x, y, b)) return false;
  }
  return true;
}

/** Fixed points of interest used by the scene for [E] interactions. */
export const POINTS = {
  playerStart: { x: HOME.x + 780, y: HOME.y + 585 },
  sparrowStart: { x: HOME.x + 885, y: HOME.y + 580 },
  claudClearingVisit: { x: HOME.x + 1085, y: HOME.y + 560 },
  oakTreeBase: { x: HOME.x + 1445, y: HOME.y + 276 },
  mailboxSpot: { x: HOME.x + 655, y: HOME.y + 605 },
  claud: { x: BOOT.x + 1235, y: BOOT.y + 610 },
  bootDoor: { x: BOOT.x + 1110, y: BOOT.y + 560 },
  lakeShore: { x: LAKE.x + 905, y: LAKE.y + 735 },
  postSign: { x: POST.x + 755, y: POST.y + 660 },
  wagon: { x: POST.x + 985, y: POST.y + 560 },
  sweetpea: { x: POST.x + 1215, y: POST.y + 640 }
};

/** Mulberry32 — deterministic so forage layout is stable between sessions. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SpawnSpec {
  itemType?: 'berry' | 'seed' | 'leaf' | 'stick' | 'grass' | 'stone' | 'pinecone' | 'mushroom' | 'pine_needle';
  scenery?: 'forest_fern';
  x: number;
  y: number;
  flipX: boolean;
  scale: number;
}

/** Generates extra gathering spots in every zone except the hand-placed home clearing. */
export function generateZoneSpawns(seed: number = 20261126): SpawnSpec[] {
  const rnd = seededRandom(seed);
  const out: SpawnSpec[] = [];
  const avoid: { x: number; y: number; r: number }[] = [
    ...Object.values(POINTS).map((p) => ({ ...p, r: 190 })),
    ...Object.values(VILLAGER_HOUSES).map((h) => ({ x: h.x, y: h.y - 40, r: 270 })),
    // Keep wagon ruts & bottle-cap path clear of random bushes/grass
    { x: POST.x + 985, y: POST.y + 520, r: 275 },
    { x: BOOT.x + 1140, y: BOOT.y + 580, r: 245 }
  ];

  const isCleanSpot = (x: number, y: number): boolean => {
    if (!isWalkable(x, y, false)) return false;
    if (!isWalkable(x + 65, y, false) || !isWalkable(x - 65, y, false) || !isWalkable(x, y - 55, false)) return false;
    // Extra lake-shore buffer so items never spawn in the water or on mossy rocks
    const ldx = (x - (LAKE.x + 700)) / 595;
    const ldy = (y - (LAKE.y + 430)) / 290;
    if (ldx * ldx + ldy * ldy <= 1) return false;
    // Keep off the left mossy root of clearing_bg
    if (x >= HOME.x - 40 && x <= HOME.x + 250 && y >= HOME.y + 420 && y <= HOME.y + 990) return false;
    return true;
  };

  const tryPlace = (cell: WorldCell, make: (x: number, y: number) => SpawnSpec): void => {
    const o = cellOrigin(cell.col, cell.row);
    for (let attempt = 0; attempt < 45; attempt++) {
      const x = o.x + 160 + rnd() * (CELL_W - 320);
      const y = o.y + 220 + rnd() * (CELL_H - 330);
      if (!isCleanSpot(x, y)) continue;
      if (avoid.some((a) => Math.hypot(a.x - x, a.y - y) < a.r)) continue;
      out.push(make(x, y));
      avoid.push({ x, y, r: 112 });
      return;
    }
  };

  const meadowCycle: SpawnSpec['itemType'][] = [
    'berry', 'seed', 'leaf', 'stick', 'grass', 'grass', 'stone', 'mushroom', 'stick', 'leaf', 'grass'
  ];
  const pineCycle: SpawnSpec['itemType'][] = [
    'pinecone', 'pine_needle', 'stick', 'stone', 'mushroom', 'grass', 'leaf', 'pinecone', 'pine_needle'
  ];

  for (const cell of WORLD_CELLS) {
    if (cell.zone === 'home') continue;
    const isPine = cell.textureKey === 'zone_lake' || cell.textureKey === 'zone_meadow_b';
    const cycle = isPine ? pineCycle : meadowCycle;
    const forageCount = cell.zone === 'meadow' ? 16 : 9;
    const sceneryCount = cell.zone === 'meadow' ? 3 : 2;
    for (let i = 0; i < forageCount; i++) {
      const itemType = cycle[Math.floor(rnd() * cycle.length)];
      tryPlace(cell, (x, y) => ({ itemType, x, y, flipX: rnd() < 0.5, scale: 0.92 + rnd() * 0.16 }));
    }
    for (let i = 0; i < sceneryCount; i++) {
      tryPlace(cell, (x, y) => ({ scenery: 'forest_fern', x, y, flipX: rnd() < 0.5, scale: 0.9 + rnd() * 0.2 }));
    }
  }

  // Natural ferns & fallen oak leaves along interior zone seams to bridge transitions
  const seamXs = [CELL_W, CELL_W * 2];
  const seamYs = [CELL_H, CELL_H * 2];
  for (const sx of seamXs) {
    for (let y = 260; y < WORLD_H - 180; y += 210) {
      const x = sx + (rnd() - 0.5) * 90;
      const py = y + (rnd() - 0.5) * 70;
      if (!isCleanSpot(x, py)) continue;
      if (avoid.some((a) => Math.hypot(a.x - x, a.y - py) < 90)) continue;
      out.push(rnd() < 0.55
        ? { scenery: 'forest_fern', x, y: py, flipX: rnd() < 0.5, scale: 0.85 + rnd() * 0.25 }
        : { itemType: 'leaf', x, y: py, flipX: rnd() < 0.5, scale: 0.95 });
      avoid.push({ x, y: py, r: 90 });
    }
  }
  for (const sy of seamYs) {
    for (let x = 260; x < WORLD_W - 260; x += 240) {
      const px = x + (rnd() - 0.5) * 80;
      const y = sy + (rnd() - 0.5) * 80;
      if (!isCleanSpot(px, y)) continue;
      if (avoid.some((a) => Math.hypot(a.x - px, a.y - y) < 90)) continue;
      out.push(rnd() < 0.55
        ? { scenery: 'forest_fern', x: px, y, flipX: rnd() < 0.5, scale: 0.85 + rnd() * 0.25 }
        : { itemType: 'leaf', x: px, y, flipX: rnd() < 0.5, scale: 0.95 });
      avoid.push({ x: px, y, r: 90 });
    }
  }

  return out;
}

/**
 * Renders the zone backgrounds. Each zone painting is pre-baked into an
 * offscreen canvas with feathered interior edges so neighbouring paintings
 * blend together like overlapping watercolour washes.
 */
export class WorldBackground {
  private baked: Map<WorldCell, HTMLCanvasElement> = new Map();
  private readonly overlap = 135;
  private readonly groundColor = '#c59852';

  private readonly app: GameApp;

  constructor(app: GameApp) {
    this.app = app;
  }

  private bake(cell: WorldCell): HTMLCanvasElement | null {
    const cached = this.baked.get(cell);
    if (cached) return cached;
    const tex = this.app.getTexture(cell.textureKey);
    if (!tex || !tex.complete || tex.width === 0) return null;

    const c = document.createElement('canvas');
    c.width = tex.width;
    c.height = tex.height;
    const g = c.getContext('2d')!;
    g.save();
    if (cell.flipX) {
      g.translate(c.width, 0);
      g.scale(-1, 1);
    }
    g.drawImage(tex, 0, 0);
    g.restore();

    // Smoothly feather only the edges that touch another zone
    const drawW = CELL_W + this.overlapLeft(cell) + this.overlapRight(cell);
    const drawH = CELL_H + this.overlapTop(cell) + this.overlapBottom(cell);
    const fx = (2 * this.overlap * c.width) / drawW;
    const fy = (2 * this.overlap * c.height) / drawH;
    g.globalCompositeOperation = 'destination-in';
    const hg = g.createLinearGradient(0, 0, c.width, 0);
    const lx = Math.min(0.45, fx / c.width);
    hg.addColorStop(0, this.overlapLeft(cell) ? 'rgba(0,0,0,0)' : '#000');
    if (this.overlapLeft(cell)) hg.addColorStop(lx * 0.45, 'rgba(0,0,0,0.45)');
    hg.addColorStop(lx, '#000');
    hg.addColorStop(1 - lx, '#000');
    if (this.overlapRight(cell)) hg.addColorStop(1 - lx * 0.45, 'rgba(0,0,0,0.45)');
    hg.addColorStop(1, this.overlapRight(cell) ? 'rgba(0,0,0,0)' : '#000');
    g.fillStyle = hg;
    g.fillRect(0, 0, c.width, c.height);

    const vg = g.createLinearGradient(0, 0, 0, c.height);
    const ly = Math.min(0.45, fy / c.height);
    vg.addColorStop(0, this.overlapTop(cell) ? 'rgba(0,0,0,0)' : '#000');
    if (this.overlapTop(cell)) vg.addColorStop(ly * 0.45, 'rgba(0,0,0,0.45)');
    vg.addColorStop(ly, '#000');
    vg.addColorStop(1 - ly, '#000');
    if (this.overlapBottom(cell)) vg.addColorStop(1 - ly * 0.45, 'rgba(0,0,0,0.45)');
    vg.addColorStop(1, this.overlapBottom(cell) ? 'rgba(0,0,0,0)' : '#000');
    g.fillStyle = vg;
    g.fillRect(0, 0, c.width, c.height);

    this.baked.set(cell, c);
    return c;
  }

  private overlapLeft(c: WorldCell): number { return c.col > 0 ? this.overlap : 0; }
  private overlapRight(c: WorldCell): number { return c.col < GRID_COLS - 1 ? this.overlap : 0; }
  private overlapTop(c: WorldCell): number { return c.row > 0 ? this.overlap : 0; }
  private overlapBottom(c: WorldCell): number { return c.row < GRID_ROWS - 1 ? this.overlap : 0; }

  /** Draw in world space (camera transform already applied). */
  public render(ctx: CanvasRenderingContext2D, viewX0: number, viewY0: number, viewX1: number, viewY1: number): void {
    ctx.fillStyle = this.groundColor;
    ctx.fillRect(Math.max(0, viewX0), Math.max(0, viewY0), Math.min(WORLD_W, viewX1) - Math.max(0, viewX0), Math.min(WORLD_H, viewY1) - Math.max(0, viewY0));

    for (const cell of WORLD_CELLS) {
      const x = cell.col * CELL_W - this.overlapLeft(cell);
      const y = cell.row * CELL_H - this.overlapTop(cell);
      const w = CELL_W + this.overlapLeft(cell) + this.overlapRight(cell);
      const h = CELL_H + this.overlapTop(cell) + this.overlapBottom(cell);
      if (x > viewX1 || y > viewY1 || x + w < viewX0 || y + h < viewY0) continue;
      const baked = this.bake(cell);
      if (baked) ctx.drawImage(baked, x, y, w, h);
    }
  }
}
