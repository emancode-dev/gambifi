// Terrain painting with the pack's blob tilesets (quadrant autotiling), plus the building and
// decor atlas. Each world picks a "skin": which tiles make its ground, paths and water, and the
// colour grade that gives it its own palette.

import { blitTiles, sheet, type Grade, type SheetName } from "@/game/engine/art";
import type { Biome } from "@/content/worlds";

export type Ctx = CanvasRenderingContext2D;

/** A blob tileset block: a 3x3 shape at (bx, by), inner corners at +5,+1, outer fill at +0,+5. */
export interface Blob {
  sheet: SheetName;
  bx: number;
  by: number;
}

type Q = 0 | 1 | 2 | 3; // NW, NE, SW, SE

/**
 * Paint tile (x, y) as part of the blob whose cells satisfy `inside`. Each 8x8 quadrant is
 * chosen from the 3x3 shape (corners/edges/centre) or the inner-corner tiles.
 */
export function paintBlobTile(c: Ctx, b: Blob, g: Grade, inside: (x: number, y: number) => boolean, x: number, y: number, dx: number, dy: number) {
  const s = sheet(b.sheet, g);
  for (let q = 0 as Q; q < 4; q = (q + 1) as Q) {
    const east = q === 1 || q === 3;
    const south = q === 2 || q === 3;
    const vy = south ? 1 : -1;
    const hx = east ? 1 : -1;
    const v = inside(x, y + vy);
    const h = inside(x + hx, y);
    const d = inside(x + hx, y + vy);
    let tx: number;
    let ty: number;
    if (v && h && d) (tx = 1), (ty = 1);
    else if (v && h) {
      // inner corner tiles: (5,1) SE, (6,1) SW, (5,2) NE, (6,2) NW
      tx = east ? 5 : 6;
      ty = south ? 1 : 2;
    } else if (v) (tx = east ? 2 : 0), (ty = 1);
    else if (h) (tx = 1), (ty = south ? 2 : 0);
    else (tx = east ? 2 : 0), (ty = south ? 2 : 0);
    const sx = (b.bx + tx) * 16 + (east ? 8 : 0);
    const sy = (b.by + ty) * 16 + (south ? 8 : 0);
    c.drawImage(s, sx, sy, 8, 8, dx + (east ? 8 : 0), dy + (south ? 8 : 0), 8, 8);
  }
}

/** The plain "outside" fill tile of a blob, with occasional detail variants. */
export function paintBlobFill(c: Ctx, b: Blob, g: Grade, v: number, dx: number, dy: number) {
  const s = sheet(b.sheet, g);
  // +0,+5 is plain; +1..+4,+5 carry little tufts and pebbles
  // only the floor sheet has detail variants next to its plain fill
  const k = v % 23;
  const tx = b.sheet === "floor" && k < 4 ? 1 + k : 0;
  c.drawImage(s, (b.bx + tx) * 16, (b.by + 5) * 16, 16, 16, dx, dy, 16, 16);
}

// ---------------------------------------------------------------- skins
export interface Skin {
  name: string;
  grade: Grade;
  /** Grades per sheet where the world's main grade isn't right (e.g. lava water). */
  sheetGrade?: Partial<Record<SheetName, Grade>>;
  /** The base ground: by default the outer fill of `ground`. With `groundInner`, the inside of the blob. */
  ground: Blob;
  groundInner?: boolean;
  path: Blob | null;
  water: Blob;
  ice?: Blob;
  bg: string;
  /** Decor picks */
  trees: DecorId[];
  small: DecorId[];
  border: DecorId[];
}

export function gradeFor(skin: Skin, s: SheetName): Grade {
  return skin.sheetGrade?.[s] ?? skin.grade;
}

const FLOOR = (bx: number, by: number): Blob => ({ sheet: "floor", bx, by });
const WATER = (bx: number, by: number): Blob => ({ sheet: "water", bx, by });

export const SKINS: Record<Biome, Skin> = {
  meadow: {
    name: "Silent Village", grade: { hue: -4, sat: 1.06, light: 1.02, tint: [255, 220, 170, 0.05] },
    ground: FLOOR(0, 7), path: FLOOR(0, 7), water: WATER(0, 6), bg: "#a8b848",
    trees: ["tRound", "tLush", "tBush", "bigGreen"], small: ["flowerY", "flowerR", "flowerW", "rockS", "fern"], border: ["tRound", "tLush"],
  },
  town: {
    name: "Market Town", grade: { hue: 6, sat: 1.1, light: 1.03 },
    ground: FLOOR(0, 7), path: FLOOR(0, 7), water: WATER(0, 6), bg: "#a8b848",
    trees: ["tRound", "tBush"], small: ["flowerY", "barrel", "crate", "pot", "flowerR"], border: ["tRound", "tLush"],
  },
  castle: {
    name: "Castle Grounds", grade: { hue: 10, sat: 0.88, light: 0.98, tint: [170, 180, 230, 0.07] },
    ground: FLOOR(11, 7), path: FLOOR(11, 7), water: WATER(0, 6), bg: "#6a9a3a",
    trees: ["tPine", "bigPine"], small: ["bush2", "rockS", "statue"], border: ["tPine", "bigPine"],
  },
  crystal: {
    name: "Frost Peaks", grade: { hue: 0, sat: 0.95, light: 1.02, tint: [200, 225, 255, 0.08] },
    ground: FLOOR(0, 14), groundInner: true, path: FLOOR(0, 14), water: WATER(13, 0), ice: WATER(13, 0), bg: "#f4f4fa",
    trees: ["tSnowPine", "tSnowPine2", "bigSnow", "tSnowRound"], small: ["snowball", "frostGrass", "crystal", "rockTeal"], border: ["tSnowPine", "tSnowPine2"],
  },
  coast: {
    name: "Sunny Isles", grade: { hue: -2, sat: 1.08, light: 1.03 },
    ground: WATER(0, 0), path: null, water: WATER(0, 0), bg: "#f5c88a",
    trees: ["tRound", "tLush"], small: ["rockS", "flowerW", "flowerY"], border: [],
  },
  maze: {
    name: "Hedge Maze", grade: { hue: -10, sat: 1.12, light: 1.0 },
    ground: FLOOR(0, 7), path: FLOOR(0, 7), water: WATER(0, 6), bg: "#a8b848",
    trees: ["tRound"], small: ["flowerY", "flowerR", "flowerW"], border: ["tRound"],
  },
  forest: {
    name: "Jungle Canopy", grade: { hue: -14, sat: 1.05, light: 0.92 },
    sheetGrade: { water: { hue: -175, sat: 0.7, light: 0.85 } },
    ground: FLOOR(11, 7), path: FLOOR(11, 7), water: WATER(13, 6), bg: "#3a5a2a",
    trees: ["bigGreen", "bigGreen2", "tTall", "tTall2", "bamboo"], small: ["fern", "fern2", "lily", "flowerR"], border: ["bigGreen", "bigGreen2"],
  },
  canyon: {
    name: "Echo Caves", grade: { hue: 8, sat: 0.8, light: 0.86 },
    sheetGrade: { water: { hue: -90, sat: 0.6, light: 0.6 } },
    ground: FLOOR(11, 14), path: FLOOR(11, 14), water: WATER(13, 6), bg: "#2a2028",
    trees: ["rockBig", "rockBigG"], small: ["crystal", "crystalB", "rockS", "ore"], border: [],
  },
  volcano: {
    name: "Ember Mountain", grade: { hue: 0, sat: 0.45, light: 0.72, tint: [80, 40, 40, 0.12] },
    sheetGrade: { water: { hue: 0, sat: 0.35, light: 0.62, lava: true }, nature: { hue: 0, sat: 0.6, light: 0.78, tint: [90, 40, 30, 0.1] } },
    ground: FLOOR(11, 14), path: FLOOR(11, 14), water: WATER(13, 6), bg: "#3a3236",
    trees: ["tDead", "bigDead", "rockBigG"], small: ["rockOrange", "ore", "rockS"], border: ["bigDead", "tDead"],
  },
  garden: {
    name: "Blossom Isles", grade: { hue: -6, sat: 1.15, light: 1.05, tint: [255, 200, 220, 0.04] },
    ground: FLOOR(0, 7), path: FLOOR(0, 7), water: WATER(0, 6), bg: "#a8b848",
    trees: ["tPink", "bigPink", "tallPink", "tallOrange"], small: ["flowerY", "flowerR", "flowerW", "fern2"], border: ["tPink", "bigPink"],
  },
};

// ---------------------------------------------------------------- decor & buildings atlas
/** [sheet, tx, ty, tw, th, footprint w (tiles), footprint h (tiles)] in 16px tile units. */
type Atlas = [SheetName, number, number, number, number, number, number];

export const DECOR = {
  tRound: ["nature", 0, 0, 2, 2, 1, 1],
  tPine: ["nature", 2, 0, 2, 2, 1, 1],
  tDead: ["nature", 4, 0, 2, 2, 1, 1],
  tLush: ["nature", 6, 0, 2, 2, 1, 1],
  tSnowPine: ["nature", 8, 0, 2, 2, 1, 1],
  tSnowPine2: ["nature", 10, 0, 2, 2, 1, 1],
  tSnowRound: ["nature", 12, 0, 2, 2, 1, 1],
  tPink: ["nature", 14, 0, 2, 2, 1, 1],
  tBush: ["nature", 16, 0, 2, 2, 1, 1],
  bigPine: ["nature", 0, 2, 4, 3, 2, 1],
  bigGreen: ["nature", 4, 2, 4, 3, 2, 1],
  bigSnow: ["nature", 8, 2, 4, 3, 2, 1],
  bigPink: ["nature", 12, 2, 4, 3, 2, 1],
  bigGreen2: ["nature", 16, 2, 4, 3, 2, 1],
  bigDead: ["nature", 0, 5, 4, 3, 2, 1],
  rockBig: ["nature", 12, 5, 4, 3, 3, 1],
  rockBigG: ["nature", 16, 5, 4, 3, 3, 1],
  tTall: ["nature", 3, 18, 3, 3, 1, 1],
  tTall2: ["nature", 6, 8, 2, 2, 1, 1],
  tallPink: ["nature", 0, 18, 3, 3, 1, 1],
  tallOrange: ["nature", 9, 18, 3, 3, 1, 1],
  bamboo: ["nature", 11, 8, 1, 3, 1, 1],
  bush: ["nature", 0, 10, 1, 1, 1, 1],
  bush2: ["nature", 1, 10, 1, 1, 1, 1],
  fern: ["nature", 3, 10, 1, 1, 1, 1],
  fern2: ["nature", 5, 10, 1, 1, 1, 1],
  flowerY: ["nature", 0, 11, 1, 1, 0, 0],
  flowerR: ["nature", 3, 11, 1, 1, 0, 0],
  flowerW: ["nature", 6, 11, 1, 1, 0, 0],
  lily: ["nature", 2, 11, 1, 1, 0, 0],
  rockS: ["nature", 4, 13, 1, 1, 1, 1],
  rockSnow: ["nature", 2, 12, 2, 2, 2, 1],
  crystal: ["nature", 1, 14, 1, 1, 1, 1],
  crystalB: ["nature", 2, 14, 1, 1, 1, 1],
  ore: ["nature", 4, 14, 1, 1, 1, 1],
  frostGrass: ["nature", 8, 13, 1, 1, 0, 0],
  rockOrange: ["nature", 5, 13, 1, 1, 1, 1],
  snowball: ["nature", 5, 12, 1, 1, 1, 1],
  rockTeal: ["nature", 6, 12, 1, 1, 1, 1],
  barrel: ["camp", 4, 5, 1, 1, 1, 1],
  crate: ["camp", 5, 5, 1, 1, 1, 1],
  pot: ["camp", 5, 3, 1, 1, 1, 1],
  lantern: ["camp", 6, 3, 1, 1, 1, 1],
  statue: ["house", 0, 15, 1, 2, 1, 1],
  campfire: ["camp", 8, 3, 2, 2, 2, 1],
  well: ["camp", 10, 3, 2, 2, 2, 1],
  lamp: ["camp", 6, 5, 1, 2, 1, 1],
  torii: ["house", 0, 5, 3, 2, 0, 0],
  stall: ["house", 19, 0, 4, 3, 4, 2],
} satisfies Record<string, Atlas>;
export type DecorId = keyof typeof DECOR;

export function drawDecor(c: Ctx, skin: Skin, id: DecorId, footX: number, footY: number, flip = false) {
  const [s, tx, ty, tw, th] = DECOR[id];
  const img = sheet(s, gradeFor(skin, s));
  // anchor: bottom centre of the sprite sits a little below the foot point
  blitTiles(c, img, tx, ty, tw, th, footX - (tw * 16) / 2, footY - th * 16 + 3, flip);
}

/** Buildings: [sheet, tx, ty, tw, th]. The door is bottom-centre. */
export const BUILDINGS = {
  cottageA: ["house", 0, 0, 4, 3],
  cottageB: ["house", 4, 0, 4, 3],
  cottageC: ["house", 8, 0, 4, 3],
  pagoda: ["house", 12, 0, 4, 3],
  shop: ["house", 16, 0, 3, 3],
  inn: ["house", 19, 0, 4, 3],
  roundStone: ["house", 23, 0, 3, 3],
  timber: ["house", 26, 0, 3, 3],
  manor: ["house", 29, 0, 4, 4],
  dome: ["house", 29, 4, 3, 4],
  iglooA: ["house", 0, 11, 3, 3],
  iglooB: ["house", 3.5, 11, 2.5, 3],
  iglooC: ["house", 6, 11, 3, 3],
  caveDoor: ["house", 0, 8, 3, 2],
  strawHut: ["house", 3, 8, 3, 2],
  treehouse: ["house", 16, 6, 3, 5],
  lodge: ["house", 25, 7, 4, 5],
  tallLodge: ["house", 25, 14, 4, 5],
  tentA: ["camp", 4, 0, 3, 3],
  tentB: ["camp", 7, 0, 3, 3],
} satisfies Record<string, [SheetName, number, number, number, number]>;
export type BuildingId = keyof typeof BUILDINGS;

export function buildingSize(id: BuildingId): [number, number] {
  const b = BUILDINGS[id];
  return [b[3], b[4]];
}

/** Draw a building with its door at (doorX, doorY) in screen pixels (door tile's bottom centre). */
export function drawBuilding(c: Ctx, skin: Skin, id: BuildingId, doorX: number, doorY: number) {
  const [s, tx, ty, tw, th] = BUILDINGS[id];
  const img = sheet(s, gradeFor(skin, s));
  const w = tw * 16;
  const h = th * 16;
  c.save();
  c.globalAlpha = 0.25;
  c.fillStyle = "#10141c";
  c.beginPath();
  c.ellipse(Math.round(doorX), Math.round(doorY) - 2, w / 2 - 2, 4, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
  blitTiles(c, img, tx, ty, tw, th, doorX - w / 2, doorY - h);
}
