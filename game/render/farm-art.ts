// Drawing for World 10's farm (game/scenes/farm.ts), all in the village's style: the pack's grass, dirt
// farm roads and a pond, weeds and rubble on the old farm, signposts on empty plots, the pack's buildings,
// fences, chickens, cows and pigs, the market stall with its seller, and a flower garden.

import { drawChar, drawSlashFx, type Gear, type Look } from "@/game/assets/chibi";
import { NPCS } from "@/game/assets/sprites";
import { icon } from "@/game/engine/art";
import { iconUrl } from "@/game/render/icons";
import { sign } from "@/game/render/draw";
import { drawFence, drawSignpost } from "@/game/render/world-art";
import { drawBuilding, drawDecor, SKINS, type DecorId } from "@/game/render/tiles";
import { drawSideAnimal, paintTerrain, shadow } from "@/game/render/pack-art";
import { FARM_COLS, FARM_ROWS, MARKET, PLOTS, POND, TILE, WEEDS, type FarmSim } from "@/game/scenes/farm";

type Ctx = CanvasRenderingContext2D;
const SKIN = SKINS.meadow;
const SELLER = Object.values(NPCS)[3];
const TREES: [number, number, DecorId][] = [
  [2, 2, "tRound"], [16, 2, "tLush"], [26, 2, "tRound"], [42, 4, "tLush"], [1, 15, "tRound"], [42, 14, "tRound"],
  [1, 26, "tLush"], [14, 30, "tRound"], [30, 30, "tLush"], [42, 25, "tRound"], [19, 11, "tLush"], [27, 16, "tRound"],
];

/** The farm's ground, painted once: grass, dirt farm roads and the pond. */
export function paintFarm(): HTMLCanvasElement {
  const road = (x: number, y: number) =>
    ((x === 21 || x === 22) && y >= 3) || ((y === 14 || y === 15) && x >= 3 && x <= 40) || ((y === 29 || y === 30) && x >= 21 && x <= 40);
  const [px, py, pw, ph] = POND;
  const pond = (x: number, y: number) => x >= px && x < px + pw && y >= py && y < py + ph;
  return paintTerrain(FARM_COLS, FARM_ROWS, (x, y) => (pond(x, y) ? 2 : road(x, y) ? 1 : 0), SKIN);
}

const GOOD_ICON = { egg: "egg", milk: "milk", meat: "meat" } as const;

export function drawFarm(c: Ctx, sim: FarmSim, ground: HTMLCanvasElement, W: number, H: number, t: number, look: Look, gear: Gear, sword: number, still: boolean) {
  const MW = FARM_COLS * TILE;
  const MH = FARM_ROWS * TILE;
  const cx = Math.round(MW <= W ? (MW - W) / 2 : Math.max(0, Math.min(MW - W, sim.px - W / 2)));
  const cy = Math.round(MH <= H ? (MH - H) / 2 : Math.max(0, Math.min(MH - H, sim.py - 8 - H / 2)));
  c.fillStyle = SKIN.bg;
  c.fillRect(0, 0, W, H);
  c.drawImage(ground, -cx, -cy);
  const X = (tx: number) => tx * TILE + 8 - cx;
  const Y = (ty: number) => ty * TILE + 14 - cy;

  type D = { y: number; draw: () => void };
  const list: D[] = [];
  for (const [tx, ty, id] of TREES) list.push({ y: ty * TILE + 14, draw: () => drawDecor(c, SKIN, id, X(tx), Y(ty)) });

  // weeds and rubble on the old farm (gone once you clear them)
  WEEDS.forEach(([tx, ty], i) => {
    if (sim.save.weeds.includes(i)) return;
    const id: DecorId = i % 3 === 0 ? "rockS" : i % 3 === 1 ? "fern" : "bush2";
    list.push({ y: ty * TILE + 14, draw: () => drawDecor(c, SKIN, id, X(tx), Y(ty)) });
  });

  for (const p of PLOTS) {
    const [ax, ay, aw, ah] = p.area;
    const built = sim.built(p.id);
    if (p.animal) {
      // fences: whole when built, a few broken bits before
      for (let x = ax; x < ax + aw; x++)
        for (const fy of [ay + 2, ay + ah]) {
          if (!built && (x + fy) % 3 !== 0) continue;
          list.push({ y: fy * TILE + 14, draw: () => drawFence(c, x * TILE - cx, fy * TILE - cy) });
        }
    }
    if (built && p.building) {
      const [dx, dy] = p.door;
      list.push({ y: dy * TILE, draw: () => drawBuilding(c, SKIN, p.building!, dx * TILE + 8 - cx, dy * TILE - cy) });
    }
    if (built && p.id === "garden") {
      // a little flower garden with a well
      const flowers: DecorId[] = ["flowerY", "flowerR", "flowerW"];
      for (let y = ay; y < ay + ah; y += 1)
        for (let x = ax; x < ax + aw; x += 1) if ((x + y) % 2 === 0) list.push({ y: y * TILE + 14, draw: () => drawDecor(c, SKIN, flowers[(x * 3 + y) % 3], X(x), Y(y)) });
      list.push({ y: (ay + 1) * TILE + 14, draw: () => drawDecor(c, SKIN, "well", X(ax + 2), Y(ay + 1)) });
    }
    if (!built) {
      // an empty plot: a crate or two and a signpost saying what it'll be
      const [sx, sy] = p.sign;
      list.push({ y: (ay + 3) * TILE + 14, draw: () => drawDecor(c, SKIN, "crate", X(ax + 2), Y(ay + 3)) });
      list.push({ y: (sy - 1) * TILE + 14, draw: () => drawSignpost(c, X(sx), Y(sy - 1), `${p.name.toUpperCase()}${p.cost ? ` ${p.cost}c` : ""}`) });
    }
  }

  // the market stall and its seller
  {
    const [mx, my] = MARKET.stall;
    list.push({ y: my * TILE + 14, draw: () => drawDecor(c, SKIN, "stall", X(mx), Y(my)) });
    list.push({ y: my * TILE + 15, draw: () => drawChar(c, SELLER, X(mx), Y(my) + 1, "down", 0) });
  }

  // animals
  for (const a of sim.animals) {
    const kind = sim.plot(a.plot).animal!;
    const frame = still || !a.moving ? 0 : Math.floor(a.step / 4) % 2;
    list.push({ y: a.y, draw: () => drawSideAnimal(c, kind, a.x - cx, a.y - cy, a.faceRight, frame) });
  }
  // eggs, milk and meat waiting to be picked up
  for (const it of sim.items) {
    const img = icon(iconUrl(GOOD_ICON[it.good]));
    list.push({
      y: it.y,
      draw: () => {
        shadow(c, it.x - cx, it.y - cy, 4, 1.5);
        const bob = still ? 0 : Math.round(Math.sin(t * 3 + it.x) * 1);
        if (img) c.drawImage(img, Math.round(it.x - cx) - 6, Math.round(it.y - cy) - 13 + bob, 12, 12);
      },
    });
  }
  // you
  const frame = sim.moving && !still ? [1, 0, 2, 0][Math.floor(sim.walkT * 8) % 4] : 0;
  list.push({
    y: sim.py,
    draw: () => {
      const k = (sim.t - sim.slashT) / 0.22;
      drawChar(c, look, sim.px - cx, sim.py - cy, sim.dir, frame, 1, gear, { kind: "sword", level: sword, swing: k >= 0 && k < 1 ? k : null });
      if (k >= 0 && k < 1) drawSlashFx(c, sim.px - cx + (sim.dir === "right" ? 8 : sim.dir === "left" ? -8 : 0), sim.py - cy + (sim.dir === "down" ? 6 : sim.dir === "up" ? -10 : -2), sim.dir, k);
    },
  });
  list.sort((a, b) => a.y - b.y);
  for (const d of list) d.draw();

  // labels over the market and over what you can do here
  sign(c, "MARKET", X(MARKET.stall[0]), Y(MARKET.stall[1]) - 52, "#fcc838");
  const n = sim.nearby();
  if (n?.kind === "build") sign(c, `BUILD ${n.plot.name.toUpperCase()} (E)`, sim.px - cx, sim.py - cy - 34, "#fcf0c8");
  else if (n?.kind === "market") sign(c, sim.carried() ? "SELL (E)" : "MARKET", sim.px - cx, sim.py - cy - 34, "#fcf0c8");
}
