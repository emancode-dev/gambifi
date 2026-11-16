// Drawing for World 7's hunting grounds (game/scenes/hunt.ts): the village's grass and flowers, a forest
// of pack trees for the maze walls, the pack's animals, rival hunters with swords, friends, and trophies.

import { drawChar, drawSlashFx, type Dir, type Look } from "@/game/assets/chibi";
import { NPCS } from "@/game/assets/sprites";
import { sheet, type SheetName } from "@/game/engine/art";
import { text } from "@/game/render/draw";
import { drawDecor, SKINS, type DecorId } from "@/game/render/tiles";
import { deepWall, drawBoar, paintBushWall, paintTerrain, shadow } from "@/game/render/pack-art";
import { TILE, type HuntSim } from "@/game/scenes/hunt";
import type { AnimalKind } from "@/content/hunts";

type Ctx = CanvasRenderingContext2D;
const SKIN = SKINS.meadow;
const TREES: DecorId[] = ["tRound", "tLush", "tRound"];
const FLOWERS: DecorId[] = ["flowerY", "flowerR", "fern"];
const SHEET: Record<Exclude<AnimalKind, "boar">, SheetName> = { chicken: "chicken", fox: "fox", wolf: "wolf", lion: "lion" };

function hash(x: number, y: number) {
  let h = Math.imul(x * 374761393 + y * 668265263, 1274126177);
  h ^= h >>> 13;
  return ((h >>> 0) % 1000) / 1000;
}

/**
 * The grounds, painted once, in the same style as the world maps (the Hedge Maze): the village's grass,
 * clipped hedge walls, a few flowers in the open, and the odd tree growing out of the thickest hedges.
 */
export function paintHuntMap(sim: HuntSim): HTMLCanvasElement {
  const wall = (x: number, y: number) => sim.solid(x, y);
  const open = (x: number, y: number) => !wall(x, y);
  // dirt trails down the middle of every path, like the village's roads
  const trail = (x: number, y: number) =>
    open(x, y) && ((x % 4 === 2 && (open(x, y - 1) || open(x, y + 1))) || (y % 4 === 2 && (open(x - 1, y) || open(x + 1, y))));
  const cv = paintTerrain(sim.cols, sim.rows, (x, y) => (trail(x, y) ? 1 : 0), SKIN);
  const c = cv.getContext("2d")!;
  for (let y = 0; y < sim.rows; y++)
    for (let x = 0; x < sim.cols; x++)
      if (wall(x, y)) paintBushWall(c, SKIN, x, y, x * TILE, y * TILE);
      else if (!trail(x, y) && hash(x, y) < 0.02) drawDecor(c, SKIN, FLOWERS[Math.floor(hash(y, x) * FLOWERS.length)], x * TILE + 8, y * TILE + 14);
  // just a few trees, only where the hedges are thick
  for (let y = 0; y < sim.rows; y++)
    for (let x = 0; x < sim.cols; x++) if (deepWall(x, y, wall) && hash(x * 3, y * 7) < 0.12) drawDecor(c, SKIN, TREES[Math.floor(hash(x, y) * TREES.length)], x * TILE + 8, y * TILE + 14, hash(y, x) < 0.5);
  return cv;
}

/** A pack animal from a 2-frame side-view sheet (they all face right in the pack). */
export function drawAnimal(c: Ctx, kind: AnimalKind, x: number, y: number, faceRight: boolean, frame: number, alpha = 1) {
  if (kind === "boar") return drawBoar(c, x, y, faceRight, frame, alpha);
  const s = sheet(SHEET[kind]);
  const fw = Math.floor(s.width / 2);
  shadow(c, x, y, Math.max(5, fw / 2.5), 2);
  c.save();
  c.globalAlpha = alpha;
  c.translate(Math.round(x), Math.round(y) - s.height + 1);
  if (!faceRight) c.scale(-1, 1);
  c.drawImage(s, (frame % 2) * fw, 0, fw, s.height, -Math.floor(fw / 2), 0, fw, s.height);
  c.restore();
}

const RIVAL_LOOKS = Object.values(NPCS);

export function drawHunt(c: Ctx, sim: HuntSim, map: HTMLCanvasElement, W: number, H: number, t: number, me: Look, myName: string, sword: number, still: boolean) {
  const MW = sim.cols * TILE;
  const MH = sim.rows * TILE;
  const cx = Math.round(MW <= W ? (MW - W) / 2 : Math.max(0, Math.min(MW - W, sim.px - W / 2)));
  const cy = Math.round(MH <= H ? (MH - H) / 2 : Math.max(0, Math.min(MH - H, sim.py - 8 - H / 2)));
  c.fillStyle = "#3a6a2a";
  c.fillRect(0, 0, W, H);
  c.drawImage(map, -cx, -cy);
  const vis = (x: number, y: number) => x - cx > -30 && x - cx < W + 30 && y - cy > -10 && y - cy < H + 40;

  type D = { y: number; draw: () => void };
  const list: D[] = [];
  for (const a of sim.animals) {
    if (a.away || !vis(a.x, a.y)) continue;
    const frame = still || !a.moving ? 0 : Math.floor(a.step / 5) % 2;
    list.push({
      y: a.y,
      draw: () => {
        drawAnimal(c, sim.def.animal, a.x - cx, a.y - cy, a.faceRight, frame, a.hurt > 0 && Math.floor(t * 20) % 2 === 0 ? 0.5 : 1);
        if (sim.def.hp > 1 && a.hp < sim.def.hp) {
          // taps so far
          for (let i = 0; i < sim.def.hp; i++) {
            c.fillStyle = "#1a1620";
            c.fillRect(Math.round(a.x - cx) - sim.def.hp * 2 + i * 4, Math.round(a.y - cy) - 22, 4, 4);
            c.fillStyle = i < a.hp ? "#58d854" : "#4a4458";
            c.fillRect(Math.round(a.x - cx) - sim.def.hp * 2 + i * 4 + 1, Math.round(a.y - cy) - 21, 2, 2);
          }
        }
        if (a.fleeing && !still) {
          c.fillStyle = "#88c8f8";
          c.fillRect(Math.round(a.x - cx) - 1, Math.round(a.y - cy) - 20 - (Math.floor(t * 6) % 2), 2, 3);
        }
      },
    });
  }
  const sw = (at: number, x: number, y: number, dir: Dir) => {
    const k = (sim.t - at) / 0.22;
    if (k >= 0 && k < 1) drawSlashFx(c, x + (dir === "right" ? 8 : dir === "left" ? -8 : 0), y + (dir === "down" ? 6 : dir === "up" ? -10 : -2), dir, k);
    return k >= 0 && k < 1 ? k : null;
  };
  sim.rivals.forEach((r, i) => {
    if (!vis(r.x, r.y)) return;
    const look = RIVAL_LOOKS[(i * 5 + 3) % RIVAL_LOOKS.length];
    const frame = r.moving && !still ? [1, 0, 2, 0][Math.floor(r.walkT * 8) % 4] : 0;
    list.push({
      y: r.y,
      draw: () => {
        const k = (sim.t - r.slashAt) / 0.22;
        drawChar(c, look, r.x - cx, r.y - cy, r.dir, frame, 1, undefined, { kind: "sword", level: 1, swing: k >= 0 && k < 1 ? k : null });
        sw(r.slashAt, r.x - cx, r.y - cy, r.dir);
        text(c, `${r.name} ${r.score}`, r.x - cx, r.y - cy - 28, "#ffffff", 7);
      },
    });
  });
  for (const f of sim.remotes.values()) {
    if (!vis(f.x, f.y)) continue;
    const frame = f.moving && !still ? [1, 0, 2, 0][Math.floor(f.walkT * 8) % 4] : 0;
    list.push({
      y: f.y,
      draw: () => {
        drawChar(c, f.look as Look, f.x - cx, f.y - cy, f.dir, frame, 1, undefined, { kind: "sword", level: 1, swing: null });
        text(c, `${f.name} ${f.score}`, f.x - cx, f.y - cy - 28, "#fcc838", 7);
      },
    });
  }
  const frame = sim.moving && !still ? [1, 0, 2, 0][Math.floor(sim.walkT * 8) % 4] : 0;
  list.push({
    y: sim.py,
    draw: () => {
      const k = (sim.t - sim.slashT) / 0.22;
      drawChar(c, me, sim.px - cx, sim.py - cy, sim.dir, frame, 1, undefined, { kind: "sword", level: sword, swing: k >= 0 && k < 1 ? k : null });
      sw(sim.slashT, sim.px - cx, sim.py - cy, sim.dir);
      text(c, myName, sim.px - cx, sim.py - cy - 28, "#fcc838", 7);
    },
  });
  list.sort((a, b) => a.y - b.y);
  for (const d of list) d.draw();

  for (const p of sim.popups) {
    const k = sim.t - p.t0;
    c.globalAlpha = Math.max(0, 1 - k);
    text(c, p.text, p.x - cx, p.y - cy - k * 16, p.text.startsWith("+1") ? "#fcc838" : "#ffffff", 7);
    c.globalAlpha = 1;
  }
}
