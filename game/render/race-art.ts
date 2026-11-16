// Racing arenas drawn like the Silent Village: grass and dirt roads from the pack's tiles, lakes with shores,
// trees and flowers, villagers cheering by the track, and riders on karts, boats and the pack's horse.
// The race itself runs in game/scenes/race.ts in arena units; here everything is drawn at half scale.

import type { Look } from "@/game/assets/chibi";
import { NPCS } from "@/game/assets/sprites";
import { drawChar } from "@/game/assets/chibi";
import { drawGem } from "@/game/render/actors";
import { drawDecor, SKINS, type DecorId, type Skin } from "@/game/render/tiles";
import { text } from "@/game/render/draw";
import { dirOf, drawFlag, drawRider, paintTerrain, type Ground } from "@/game/render/pack-art";
import { ARENA_H, ARENA_W, type RaceSim } from "@/game/scenes/race";

type Ctx = CanvasRenderingContext2D;
/** Arena units to screen pixels. */
export const RACE_SCALE = 0.5;
const S = RACE_SCALE;
/**
 * World 4 is the snowy Frost Peaks, so its races are snowy too: snow ground, grey snow-path tracks,
 * and open (icy blue) water for the boats instead of the frozen ice of the world map.
 */
export const RACE_SKIN: Skin = { ...SKINS.crystal, water: { sheet: "water", bx: 0, by: 6 } };
const SKIN = RACE_SKIN;

export interface RaceArt {
  ground: HTMLCanvasElement;
  cols: number;
  rows: number;
  /** Ground type per tile (snow, track, water), for laying the track into the race park. */
  kinds: Ground[];
  decor: { id: DecorId; x: number; y: number; flip: boolean }[];
  fans: { look: Look; x: number; y: number; dir: "down" | "up" | "left" | "right"; phase: number }[];
  rivals: Look[];
}

function rng(seed: number) {
  let h = seed | 0;
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Distance (arena units) from a point to the track, and the nearest sample. */
function near(sim: RaceSim, x: number, y: number) {
  let bd = Infinity;
  let bi = 0;
  for (let i = 0; i < sim.n; i += 2) {
    const p = sim.track[i];
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bd) (bd = d), (bi = i);
  }
  return { d: Math.sqrt(bd), i: bi };
}

export function buildRaceArt(sim: RaceSim): RaceArt {
  const cols = Math.ceil((ARENA_W * S) / 16);
  const rows = Math.ceil((ARENA_H * S) / 16);
  const half = sim.half;
  const allWater = sim.def.zones.every((z) => z.vehicle === "boat");
  const rand = rng(sim.def.levelId.length * 977 + sim.n);
  const kinds: Ground[] = [];
  const dists: number[] = [];
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const ax = (x * 16 + 8) / S;
      const ay = (y * 16 + 8) / S;
      const { d, i } = near(sim, ax, ay);
      dists.push(d);
      const v = sim.zoneAt(i).vehicle;
      let k: Ground = 0;
      if (allWater) k = d > half + 90 && (x * 7 + y * 13) % 5 < 2 ? 0 : 2;
      else if (v === "boat") k = d < half + 34 ? 2 : 0;
      else k = d < half * 0.95 ? 1 : 0;
      kinds.push(k);
    }
  const ground = paintTerrain(cols, rows, (x, y) => kinds[y * cols + x], SKIN);

  // trees, flowers and rocks on the grass, clear of the track
  const decor: RaceArt["decor"] = [];
  const trees: DecorId[] = ["tSnowPine", "tSnowPine2", "tSnowRound", "tSnowPine"];
  const small: DecorId[] = ["snowball", "frostGrass", "crystal", "rockTeal", "frostGrass"];
  for (let y = 1; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const k = kinds[y * cols + x];
      const d = dists[y * cols + x];
      if (k !== 0 || d < half + 40) continue;
      const r = rand();
      // a light scattering, never crowded: trees keep their distance from each other
      const px = x * 16 + 8;
      const py = y * 16 + 14;
      const roomy = !decor.some((d) => Math.abs(d.x - px) < 44 && Math.abs(d.y - py) < 40);
      if (r < 0.05 && roomy) decor.push({ id: trees[Math.floor(rand() * trees.length)], x: px, y: py, flip: rand() < 0.5 });
      else if (r < 0.09 && roomy) decor.push({ id: small[Math.floor(rand() * small.length)], x: px, y: py, flip: false });
    }

  // villagers cheering along the outside of the track
  const looks = Object.values(NPCS);
  const fans: RaceArt["fans"] = [];
  for (let i = 0; i < sim.n; i += 40) {
    const p = sim.track[i];
    for (const side of [-1, 1]) {
      const ax = p.x + p.nx * (half + 26) * side;
      const ay = p.y + p.ny * (half + 26) * side;
      const tx = Math.floor((ax * S) / 16);
      const ty = Math.floor((ay * S) / 16);
      if (tx < 0 || ty < 0 || tx >= cols || ty >= rows || kinds[ty * cols + tx] !== 0) continue;
      if (near(sim, ax, ay).d < half + 18 || rand() < 0.55) continue;
      fans.push({ look: looks[Math.floor(rand() * looks.length)], x: ax * S, y: ay * S, dir: dirOf(Math.atan2(-p.ny * side, -p.nx * side)), phase: rand() * 6 });
    }
  }
  const rivals = sim.racers.slice(1).map((_, i) => looks[(i * 5 + 2) % looks.length]);
  return { ground, cols, rows, kinds, decor, fans, rivals };
}

const OBSTACLE: Record<string, DecorId> = { car: "crystal", rally: "barrel", boat: "rockTeal", horse: "snowball" };

export function drawRaceWorld(c: Ctx, sim: RaceSim, art: RaceArt, W: number, H: number, t: number, still: boolean, me: Look) {
  const MW = art.cols * 16;
  const MH = art.rows * 16;
  const px = sim.me.x * S;
  const py = sim.me.y * S;
  const cx = Math.round(MW <= W ? (MW - W) / 2 : Math.max(0, Math.min(MW - W, px - W / 2)));
  const cy = Math.round(MH <= H ? (MH - H) / 2 : Math.max(0, Math.min(MH - H, py - H / 2)));
  c.fillStyle = SKIN.bg;
  c.fillRect(0, 0, W, H);
  c.drawImage(art.ground, -cx, -cy);
  const sx = (x: number) => Math.round(x * S - cx);
  const sy = (y: number) => Math.round(y * S - cy);
  const half = sim.half;
  const rally = new Set(sim.def.zones.map((z) => z.vehicle)).size > 1;

  // lines across the track: gold start, white where the ride changes
  const across = (i: number, col: string) => {
    const p = sim.track[i];
    const steps = Math.ceil(half * S);
    c.fillStyle = col;
    for (let k = -steps; k <= steps; k++) c.fillRect(sx(p.x + (p.nx * k) / S) - 1, sy(p.y + (p.ny * k) / S) - 1, 3, 3);
  };
  across(0, "#fcc838");
  if (rally) for (let i = 1; i < sim.n; i++) if (sim.zoneAt(i).vehicle !== sim.zoneAt(i - 1).vehicle) across(i, "#58b8f0");
  // flags at the start line
  {
    const p = sim.track[0];
    for (const side of [-1, 1]) drawFlag(c, sx(p.x + p.nx * (half + 10) * side), sy(p.y + p.ny * (half + 10) * side), side < 0 ? "red" : "yellow", t, still);
  }

  // boost pads: a calm blue pad with one arrow
  for (const b of sim.boosts) {
    const x = sx(b.x);
    const y = sy(b.y);
    c.fillStyle = "#1a1620";
    c.fillRect(x - 7, y - 5, 14, 10);
    c.fillStyle = "#58d8f0";
    c.fillRect(x - 6, y - 4, 12, 8);
    // one white arrow pointing the way to go
    c.save();
    c.translate(x, y);
    c.rotate(b.angle);
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.moveTo(4, 0);
    c.lineTo(-3, -3);
    c.lineTo(-3, 3);
    c.closePath();
    c.fill();
    c.restore();
  }

  type D = { y: number; draw: () => void };
  const list: D[] = [];
  for (const d of art.decor) {
    if (d.x - cx < -40 || d.x - cx > W + 40 || d.y - cy < -10 || d.y - cy > H + 40) continue;
    list.push({ y: d.y, draw: () => drawDecor(c, SKIN, d.id, d.x - cx, d.y - cy, d.flip) });
  }
  const cheering = sim.phase === "race" || sim.phase === "done";
  for (const f of art.fans) {
    if (f.x - cx < -20 || f.x - cx > W + 20 || f.y - cy < -10 || f.y - cy > H + 30) continue;
    const hop = cheering && !still ? Math.max(0, Math.round(Math.sin(t * 8 + f.phase) * 2)) : 0;
    list.push({ y: f.y, draw: () => drawChar(c, f.look, f.x - cx, f.y - cy - hop, f.dir, 0) });
  }
  for (const o of sim.obstacles) {
    const v = sim.zoneAt(o.idx).vehicle;
    const id = v === "car" ? (rally ? OBSTACLE.rally : OBSTACLE.car) : OBSTACLE[v];
    list.push({ y: o.y * S + 4, draw: () => drawDecor(c, SKIN, id, sx(o.x), sy(o.y) + 4) });
  }
  sim.gems.forEach((g, i) => !g.taken && list.push({ y: g.y * S, draw: () => drawGem(c, sx(g.x), sy(g.y) + 4, `race${i}`, t, still) }));
  sim.racers.forEach((r, i) => {
    list.push({
      y: r.y * S,
      draw: () => {
        for (const w of r.trail) {
          c.globalAlpha = 0.6 * (1 - w.age / 0.9);
          c.fillStyle = "#ffffff";
          c.fillRect(sx(w.x), sy(w.y), 2, 1);
        }
        c.globalAlpha = 1;
        const look = r.player ? me : art.rivals[(i - 1) % art.rivals.length];
        const frame = still ? 0 : Math.floor(r.stride / 3) % 2;
        drawRider(c, r.vehicle, look, sx(r.x), sy(r.y), dirOf(r.angle), frame, t, still, r.color);
        if (r.boost > 0) {
          c.fillStyle = "#58d8f0";
          const back = r.angle + Math.PI;
          for (let k = 1; k <= 3; k++) c.fillRect(sx(r.x + Math.cos(back) * k * 12) - 1, sy(r.y + Math.sin(back) * k * 12) - 1, 2, 2);
        }
      },
    });
  });
  list.sort((a, b) => a.y - b.y);
  for (const d of list) d.draw();

  // name tags on top
  sim.racers.forEach((r) => {
    const x = sx(r.x);
    const y = sy(r.y) - 30;
    if (r.player) {
      c.fillStyle = "#1a1620";
      c.fillRect(x - 10, y - 6, 20, 9);
      c.fillStyle = "#fcc838";
      c.fillRect(x - 9, y - 5, 18, 7);
      text(c, "YOU", x, y + 1, "#1a1620", 7);
    } else text(c, r.name, x, y + 1, "#ffffff", 7);
  });
}
