// Shared pack-style art for the racing arenas, the World 5 adventure and the level gates on the world map:
// village ground painted with the pack's blob tiles, the pack's horse and wild boar, a little kart drawn in
// the pack's style (the pack has no car), flags, the treasure chest, and riders.

import { drawChar, type Dir, type Look } from "@/game/assets/chibi";
import { makeCanvas, sheet, type SheetName } from "@/game/engine/art";
import { drawBoat } from "@/game/render/actors";
import { gradeFor, paintBlobFill, paintBlobTile, type Skin } from "@/game/render/tiles";

type Ctx = CanvasRenderingContext2D;
export type Ground = 0 | 1 | 2; // grass, path, water

function hash(x: number, y: number) {
  let h = Math.imul(x * 374761393 + y * 668265263, 1274126177);
  h ^= h >>> 13;
  return (h >>> 0) % 1000;
}

/** Village ground: grass with dirt paths and water, autotiled exactly like the world maps. */
export function paintTerrain(cols: number, rows: number, kind: (x: number, y: number) => Ground, skin: Skin): HTMLCanvasElement {
  const cv = makeCanvas(cols * 16, rows * 16);
  const c = cv.getContext("2d")!;
  const k = (x: number, y: number) => kind(Math.max(0, Math.min(cols - 1, x)), Math.max(0, Math.min(rows - 1, y)));
  const gGround = gradeFor(skin, skin.ground.sheet);
  const gWater = gradeFor(skin, skin.water.sheet);
  const pathy = (x: number, y: number) => k(x, y) === 1;
  const notPath = (x: number, y: number) => k(x, y) !== 1;
  const wet = (x: number, y: number) => k(x, y) === 2;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const t = k(x, y);
      const X = x * 16;
      const Y = y * 16;
      // snow worlds keep their ground inside the blob and their paths outside (like the world maps)
      if (skin.groundInner) {
        if (t === 1) paintBlobFill(c, skin.ground, gGround, hash(x, y), X, Y);
        else paintBlobTile(c, skin.ground, gGround, notPath, x, y, X, Y);
      } else paintBlobFill(c, skin.ground, gGround, hash(x, y), X, Y);
      if (t === 1 && !skin.groundInner && skin.path) paintBlobTile(c, skin.path, gradeFor(skin, skin.path.sheet), pathy, x, y, X, Y);
      else if (t === 2) paintBlobTile(c, skin.water, gWater, wet, x, y, X, Y);
    }
  return cv;
}

/**
 * A clipped hedge wall tile, exactly like the world maps' Hedge Maze: leafy top, a darker face where it
 * meets the path, and the odd pink flower.
 */
export function paintHedge(c: Ctx, skin: Skin, x: number, y: number, X: number, Y: number, wall: (x: number, y: number) => boolean) {
  const s = sheet("floor", skin.grade);
  const v = hash(x, y);
  c.drawImage(s, 11 * 16, 12 * 16, 16, 16, X, Y, 16, 16);
  c.fillStyle = "rgba(20,70,30,0.35)";
  c.fillRect(X, Y, 16, 16);
  if (!wall(x, y + 1)) {
    c.fillStyle = "#2c5a26";
    c.fillRect(X, Y + 10, 16, 6);
    c.fillStyle = "#4a8a3a";
    for (let i = 0; i < 16; i += 3) c.fillRect(X + i + (v % 2), Y + 11 + ((i + v) % 3), 1, 1);
    c.fillStyle = "#16301a";
    c.fillRect(X, Y + 15, 16, 1);
  }
  if (!wall(x, y - 1)) {
    c.fillStyle = "#8ad06a";
    c.fillRect(X, Y, 16, 1);
  }
  if ((x * 31 + y * 17) % 23 === 0) {
    c.fillStyle = "#f27fb4";
    c.fillRect(X + 6, Y + 4, 2, 2);
  }
}

/**
 * A wall tile as a neat row of the pack's round bushes (the same bushes the village uses), so maze walls
 * read like hedgerows in the Silent Village rather than flat blocks.
 */
export function paintBushWall(c: Ctx, skin: Skin, x: number, y: number, X: number, Y: number) {
  const s = sheet("nature", gradeFor(skin, "nature"));
  const v = hash(x, y);
  // a soft shadow on the grass, then the bush itself (two bush shapes, mixed)
  c.fillStyle = "rgba(16,40,20,0.22)";
  c.fillRect(X + 1, Y + 11, 14, 4);
  c.drawImage(s, (v % 3 === 0 ? 1 : 0) * 16, 10 * 16, 16, 16, X, Y - 1, 16, 16);
}

/** Is this wall tile deep inside a block of walls (somewhere a tree can grow without hiding a path)? */
export function deepWall(x: number, y: number, wall: (x: number, y: number) => boolean) {
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!wall(x + i, y + j)) return false;
  return wall(x, y - 2);
}

/** A soft shadow under anything standing on the ground. */
export function shadow(c: Ctx, x: number, y: number, rx = 6, ry = 2) {
  c.save();
  c.globalAlpha = 0.25;
  c.fillStyle = "#10141c";
  c.beginPath();
  c.ellipse(Math.round(x), Math.round(y), rx, ry, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/** The pack's horse: side view (2 frames, facing RIGHT in the sheet) or front view (2 walking frames). */
export function drawHorse(c: Ctx, x: number, y: number, dir: Dir, frame: number) {
  shadow(c, x, y, 9, 2.5);
  if (dir === "left" || dir === "right") {
    const s = sheet("horseSide");
    const fw = Math.floor(s.width / 2);
    c.save();
    c.translate(Math.round(x), Math.round(y) - s.height + 1);
    if (dir === "left") c.scale(-1, 1);
    c.drawImage(s, (frame % 2) * fw, 0, fw, s.height, -Math.floor(fw / 2), 0, fw, s.height);
    c.restore();
  } else {
    // the pack only has a front view, so up and down both use it
    const s = sheet("horseFront");
    const fw = Math.floor(s.width / 2);
    c.drawImage(s, (frame % 2) * fw, 0, fw, s.height, Math.round(x - fw / 2), Math.round(y) - s.height + 1, fw, s.height);
  }
}

/** Any pack animal with a 2-frame side-view sheet (they all face RIGHT in the pack). */
export function drawSideAnimal(c: Ctx, name: SheetName, x: number, y: number, faceRight: boolean, frame: number, alpha = 1) {
  const s = sheet(name);
  const fw = Math.floor(s.width / 2);
  shadow(c, x, y, Math.max(5, fw / 2.5), 2);
  c.save();
  c.globalAlpha = alpha;
  c.translate(Math.round(x), Math.round(y) - s.height + 1);
  if (!faceRight) c.scale(-1, 1);
  c.drawImage(s, (frame % 2) * fw, 0, fw, s.height, -Math.floor(fw / 2), 0, fw, s.height);
  c.restore();
}

/** The pack's wild boar: 2 frames side view, facing RIGHT in the sheet. */
export function drawBoar(c: Ctx, x: number, y: number, faceRight: boolean, frame: number, alpha = 1) {
  shadow(c, x, y, 7, 2);
  const s = sheet("boar");
  const fw = Math.floor(s.width / 2);
  c.save();
  c.globalAlpha = alpha;
  c.translate(Math.round(x), Math.round(y) - s.height + 1);
  if (!faceRight) c.scale(-1, 1);
  c.drawImage(s, (frame % 2) * fw, 0, fw, s.height, -Math.floor(fw / 2), 0, fw, s.height);
  c.restore();
}

/** A pack-style kart, 4 directions, in the racer's colour. */
const kartCache = new Map<string, HTMLCanvasElement>();
function kartSprite(dir: Dir, color: string) {
  const key = `${dir}${color}`;
  let cv = kartCache.get(key);
  if (cv) return cv;
  cv = makeCanvas(22, 16);
  const c = cv.getContext("2d")!;
  const px = (x: number, y: number, w: number, h: number, col: string) => ((c.fillStyle = col), c.fillRect(x, y, w, h));
  const k = "#1a1620";
  const side = dir === "left" || dir === "right";
  if (side) {
    // body seen from the side, nose to the left (flipped for right)
    px(2, 6, 18, 6, k);
    px(3, 7, 16, 4, color);
    px(3, 7, 16, 1, "rgba(255,255,255,0.35)");
    px(1, 8, 3, 3, k);
    px(14, 4, 4, 3, k); // seat back
    px(15, 5, 2, 2, "#3c3c4c");
    for (const wx of [3, 14]) {
      px(wx, 10, 5, 5, k);
      px(wx + 1, 11, 3, 3, "#4c4c5c");
      px(wx + 2, 12, 1, 1, "#9c9cac");
    }
  } else {
    px(4, 5, 14, 8, k);
    px(5, 6, 12, 6, color);
    px(5, 6, 12, 1, "rgba(255,255,255,0.35)");
    for (const wx of [1, 17]) {
      px(wx, 5, 4, 4, k);
      px(wx, 10, 4, 4, k);
    }
    if (dir === "down") px(8, 11, 6, 2, "#fcc838");
    else px(8, 5, 6, 2, "#3c3c4c");
  }
  if (dir === "right") {
    const f = makeCanvas(22, 16);
    const fc = f.getContext("2d")!;
    fc.translate(22, 0);
    fc.scale(-1, 1);
    fc.drawImage(cv, 0, 0);
    cv = f;
  }
  kartCache.set(key, cv);
  return cv;
}

export function drawKart(c: Ctx, x: number, y: number, dir: Dir, color: string) {
  shadow(c, x, y, 9, 2.5);
  c.drawImage(kartSprite(dir, color), Math.round(x) - 11, Math.round(y) - 15);
}

export type Ride = "car" | "boat" | "horse";

/** A rider on a kart, boat or horse. The ride hides the rider's legs. */
export function drawRider(c: Ctx, ride: Ride, look: Look, x: number, y: number, dir: Dir, frame: number, t: number, still: boolean, color: string) {
  if (ride === "boat") {
    drawBoat(c, x, y + 4, 2, dir, t, still);
    drawChar(c, look, x, y - 1, dir, 0);
    return;
  }
  if (ride === "horse") {
    // rider first, then the horse in front of their legs
    drawChar(c, look, x, y - 8, dir, 0);
    drawHorse(c, x, y, dir, frame);
    return;
  }
  drawChar(c, look, x, y - 5, dir, 0);
  drawKart(c, x, y, dir, color);
}

/** The pack's animated flag on a pole. */
export function drawFlag(c: Ctx, x: number, y: number, color: "red" | "blue" | "yellow", t: number, still: boolean) {
  const s = sheet(color === "red" ? "flagRed" : color === "blue" ? "flagBlue" : "flagYellow");
  const f = still ? 0 : Math.floor(t * 6) % 4;
  c.drawImage(s, f * 16, 0, 16, 16, Math.round(x) - 8, Math.round(y) - 16, 16, 16);
}

/** The pack's treasure chest (closed / open). */
export function drawChest(c: Ctx, x: number, y: number, open: boolean) {
  shadow(c, x, y, 7, 2);
  const s = sheet("chest");
  c.drawImage(s, open ? 16 : 0, 0, 16, 16, Math.round(x) - 8, Math.round(y) - 15, 16, 16);
}

/** Map an angle to one of the four sprite directions. */
export function dirOf(angle: number): Dir {
  const a = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  if (a < Math.PI / 4 || a >= (Math.PI * 7) / 4) return "right";
  if (a < (Math.PI * 3) / 4) return "down";
  if (a < (Math.PI * 5) / 4) return "left";
  return "up";
}
