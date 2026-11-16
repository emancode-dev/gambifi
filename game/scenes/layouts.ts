// World layouts. Silent Village keeps a winding road of houses; every other world has its own way
// of getting from quest to quest: boats between islands, ice lakes, jungle walkways, lava bridges,
// cave tunnels, a hedge maze, and vine bridges between garden islands.

import { Grid, T } from "@/game/engine/grid";
import { rng } from "@/game/render/world-art";
import { BUILDINGS, buildingSize, type BuildingId, type DecorId, SKINS } from "@/game/render/tiles";
import type { Biome } from "@/content/worlds";
import { QUESTS_PER_WORLD } from "@/content/catalogue";

export enum Tt {
  Ground = 0,
  Path = 1,
  Water = 2,
  Wall = 3,
  Bridge = 4,
  Lava = 5,
  Ice = 6,
}

export type Weather = "none" | "snow" | "leaves" | "petals" | "embers" | "fireflies" | "rain" | "dust";

export interface LayoutNode {
  /** The walkable tile in front of the door. */
  door: [number, number];
  building: BuildingId;
  island: boolean;
}

export interface Placed {
  id: DecorId;
  x: number;
  y: number;
  flip: boolean;
}

export interface Layout {
  cols: number;
  rows: number;
  ground: Uint8Array;
  nodes: LayoutNode[];
  shop: [number, number];
  start: [number, number];
  sign: [number, number];
  decor: Placed[];
  torches: [number, number][];
  weather: Weather;
  dark: boolean;
  /** A raft is provided in this world (travel by water is the point). */
  freeBoat: boolean;
  /** One line telling the player how this world is travelled. */
  travel: string;
  /** Extra solid tiles (decor footprints, building footprints). */
  blocked: Uint8Array;
}

class B {
  g: Uint8Array;
  blocked: Uint8Array;
  decor: Placed[] = [];
  torches: [number, number][] = [];
  r: () => number;
  constructor(public cols: number, public rows: number, fill: Tt, seed: number) {
    this.g = new Uint8Array(cols * rows).fill(fill);
    this.blocked = new Uint8Array(cols * rows);
    this.r = rng(seed);
  }
  in(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }
  get(x: number, y: number): Tt {
    return this.in(x, y) ? this.g[y * this.cols + x] : Tt.Wall;
  }
  set(x: number, y: number, t: Tt) {
    if (this.in(x, y)) this.g[y * this.cols + x] = t;
  }
  block(x: number, y: number) {
    if (this.in(x, y)) this.blocked[y * this.cols + x] = 1;
  }
  isBlocked(x: number, y: number) {
    return !this.in(x, y) || this.blocked[y * this.cols + x] === 1;
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, t: Tt, jitter = 0.18, only?: (old: Tt) => boolean) {
    for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
      for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
        const a = Math.atan2(y - cy, x - cx);
        const wob = 1 + jitter * (Math.sin(a * 3 + cx) * 0.6 + Math.sin(a * 5 + cy) * 0.4);
        const d = ((x - cx) / (rx * wob)) ** 2 + ((y - cy) / (ry * wob)) ** 2;
        if (d <= 1 && (!only || only(this.get(x, y)))) this.set(x, y, t);
      }
  }
  /** A 2-wide road along an axis-aligned polyline. Crossing water or lava makes a bridge. */
  road(pts: [number, number][], t: Tt = Tt.Path, width = 2) {
    for (let k = 1; k < pts.length; k++) {
      const [ax, ay] = pts[k - 1];
      const [bx, by] = pts[k];
      for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++)
        for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++)
          for (let oy = 0; oy < width; oy++)
            for (let ox = 0; ox < width; ox++) {
              const old = this.get(x + ox, y + oy);
              this.set(x + ox, y + oy, old === Tt.Water || old === Tt.Lava || (t === Tt.Bridge && old !== Tt.Path) ? Tt.Bridge : old === Tt.Ice ? Tt.Ice : t);
            }
    }
  }
  /** Reserve a building's footprint above its door tile. */
  building(id: BuildingId, door: [number, number]) {
    const [tw, th] = buildingSize(id);
    const left = door[0] * T + 8 - (tw * T) / 2;
    const x0 = Math.floor(left / T);
    const x1 = Math.ceil((left + tw * T) / T) - 1;
    for (let y = door[1] - Math.ceil(th); y <= door[1] - 1; y++)
      for (let x = x0; x <= x1; x++) {
        this.block(x, y);
        if (this.get(x, y) === Tt.Water || this.get(x, y) === Tt.Wall) this.set(x, y, Tt.Ground);
      }
    if (this.get(door[0], door[1]) !== Tt.Path && this.get(door[0], door[1]) !== Tt.Bridge) this.set(door[0], door[1], Tt.Ground);
  }
  free(x: number, y: number, m: number, ok: (t: Tt) => boolean = (t) => t === Tt.Ground) {
    for (let j = y - m; j <= y + m; j++)
      for (let i = x - m; i <= x + m; i++) {
        if (i < 1 || j < 1 || i >= this.cols - 1 || j >= this.rows - 1) return false;
        if (!ok(this.get(i, j)) || this.isBlocked(i, j)) return false;
      }
    return true;
  }
  occ = new Set<number>();
  place(id: DecorId, x: number, y: number, solid = true) {
    this.decor.push({ id, x, y, flip: this.r() < 0.5 });
    this.occ.add(y * this.cols + x);
    if (solid) this.block(x, y);
  }
  scatter(ids: DecorId[], count: number, margin: number, ok?: (t: Tt) => boolean, solid = true, clearAbove = 1) {
    if (!ids.length) return;
    const tries = count * 10;
    for (let n = 0; n < tries && count > 0; n++) {
      const x = 1 + Math.floor(this.r() * (this.cols - 2));
      const y = 2 + Math.floor(this.r() * (this.rows - 3));
      if (!this.free(x, y, margin, ok) || !this.free(x, y - clearAbove, Math.min(1, margin), ok)) continue;
      if (this.occ.has(y * this.cols + x) || this.occ.has((y + 1) * this.cols + x) || this.occ.has((y - 1) * this.cols + x)) continue;
      this.place(ids[Math.floor(this.r() * ids.length)], x, y, solid);
      count--;
    }
  }
  border(ids: DecorId[]) {
    if (!ids.length) {
      for (let x = 0; x < this.cols; x++) this.block(x, 0), this.block(x, this.rows - 1);
      for (let y = 0; y < this.rows; y++) this.block(0, y), this.block(this.cols - 1, y);
      return;
    }
    for (let x = 0; x < this.cols; x += 2) this.place(ids[x % ids.length], x, this.rows - 1), this.place(ids[(x + 1) % ids.length], x, 1);
    for (let y = 1; y < this.rows; y += 2) this.place(ids[y % ids.length], 0, y), this.place(ids[(y + 1) % ids.length], this.cols - 1, y);
    for (let x = 0; x < this.cols; x++) this.block(x, 0), this.block(x, this.rows - 1), this.block(x, 1);
    for (let y = 0; y < this.rows; y++) this.block(0, y), this.block(this.cols - 1, y);
  }
}

function finish(b: B, o: Omit<Layout, "cols" | "rows" | "ground" | "decor" | "torches" | "blocked">): Layout {
  return { ...o, cols: b.cols, rows: b.rows, ground: b.g, decor: b.decor, torches: b.torches, blocked: b.blocked };
}

const zig = (i: number, rows: number, left: number, right: number, gap: number, base = 14): [number, number] => [i % 2 === 0 ? left : right, rows - base - i * gap];

// ---------------------------------------------------------------- road worlds
function roadWorld(biome: Biome, buildings: BuildingId[], extras: (b: B, nodes: LayoutNode[]) => void, weather: Weather, travel: string): Layout {
  const skin = SKINS[biome];
  const cols = 64;
  const gap = 12;
  const rows = 14 + (buildings.length - 1) * gap + 14;
  const b = new B(cols, rows, Tt.Ground, biome.length * 97 + 13);
  const start: [number, number] = [32, rows - 5];
  const shop: [number, number] = [45, rows - 7];
  const nodes: LayoutNode[] = buildings.map((building, i) => ({ door: zig(i, rows, 15, 48, gap), building, island: false }));
  // plaza and shop spur
  for (let x = 22; x <= 50; x++) b.set(x, rows - 6, Tt.Path), b.set(x, rows - 5, Tt.Path);
  b.road([shop, [shop[0], rows - 6]]);
  extras(b, nodes);
  let prev: [number, number] = start;
  nodes.forEach((n, i) => {
    const D = n.door;
    const mid = D[1] + 3;
    if (i === 0) b.road([[start[0], start[1] - 1], [start[0], mid], [D[0], mid], [D[0], D[1]]]);
    else {
      const side = prev[0] + (prev[0] < 32 ? 7 : -7);
      b.road([[prev[0], prev[1]], [prev[0], prev[1] + 1], [side, prev[1] + 1], [side, mid], [D[0], mid], [D[0], D[1]]]);
    }
    prev = D;
  });
  nodes.forEach((n) => b.building(n.building, n.door));
  b.building("shop", shop);
  const sign: [number, number] = [27, rows - 8];
  b.block(sign[0], sign[1]);
  b.border(skin.border);
  b.scatter(skin.trees, Math.round((150 * rows) / 118), 1);
  b.scatter(skin.small, Math.round((120 * rows) / 118), 0, undefined, false, 0);
  return finish(b, { nodes, shop, start, sign, weather, dark: false, freeBoat: false, travel });
}

// ---------------------------------------------------------------- islands (boat travel)
function islandWorld(biome: Biome, buildings: BuildingId[], bridges: boolean, weather: Weather, travel: string): Layout {
  const skin = SKINS[biome];
  const cols = 64;
  const rows = 120;
  const b = new B(cols, rows, Tt.Water, biome.length * 131 + 7);
  const start: [number, number] = [32, rows - 6];
  const shop: [number, number] = [42, rows - 8];
  b.ellipse(32, rows - 10, 15, 7, Tt.Ground, 0.12);
  const nodes: LayoutNode[] = [];
  const centres: [number, number][] = [];
  for (let i = 0; i < buildings.length; i++) {
    const cx = i % 2 === 0 ? 17 + Math.floor(b.r() * 4) : 45 - Math.floor(b.r() * 4);
    const cy = rows - 26 - i * 9.6;
    centres.push([cx, Math.round(cy)]);
    b.ellipse(cx, cy, 6.5 + b.r() * 1.5, 4.6, Tt.Ground, 0.2);
    nodes.push({ door: [cx, Math.round(cy) + 2], building: buildings[i], island: true });
  }
  // a couple of tiny islets for flavour
  for (let k = 0; k < 6; k++) b.ellipse(6 + b.r() * 52, 14 + b.r() * (rows - 40), 2 + b.r() * 1.5, 1.6, Tt.Ground, 0.3, (t) => t === Tt.Water);
  if (bridges) {
    let prev: [number, number] = [32, rows - 12];
    centres.forEach(([cx, cy]) => {
      b.road([prev, [prev[0], cy + 3], [cx, cy + 3]], Tt.Bridge);
      prev = [cx, cy + 3];
    });
    // keep the island paths dry, bridges only over water
    for (let i = 0; i < b.g.length; i++) if (b.g[i] === Tt.Bridge) {
      const x = i % cols;
      const y = Math.floor(i / cols);
      const wet = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => b.get(x + dx, y + dy) === Tt.Water);
      if (!wet && b.get(x, y) === Tt.Bridge) {
        const around = [[1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => b.get(x + dx, y + dy) === Tt.Water);
        if (!around) b.g[i] = Tt.Path;
      }
    }
  } else {
    // little wooden docks on each island's shore facing the previous island
    centres.forEach(([cx, cy], i) => {
      const prevX = i === 0 ? 32 : centres[i - 1][0];
      const dir = prevX > cx ? 1 : -1;
      let x = cx;
      while (b.get(x, cy + 2) === Tt.Ground && Math.abs(x - cx) < 12) x += dir;
      b.set(x, cy + 2, Tt.Bridge);
      b.set(x, cy + 3, Tt.Bridge);
      b.set(x + dir, cy + 2, Tt.Bridge);
      b.set(x + dir, cy + 3, Tt.Bridge);
    });
    for (let x = 30; x <= 34; x++) b.set(x, rows - 18, Tt.Bridge), b.set(x, rows - 17, Tt.Bridge);
    for (let y = rows - 17; y <= rows - 10; y++) b.set(32, y, Tt.Bridge), b.set(33, y, Tt.Bridge);
  }
  b.road([[shop[0], shop[1]], [shop[0], rows - 6], [start[0], rows - 6]]);
  nodes.forEach((n) => b.building(n.building, n.door));
  b.building("shop", shop);
  const sign: [number, number] = [25, rows - 8];
  b.block(sign[0], sign[1]);
  for (let x = 0; x < cols; x++) b.block(x, 0), b.block(x, rows - 1);
  for (let y = 0; y < rows; y++) b.block(0, y), b.block(cols - 1, y);
  b.scatter(skin.trees, 70, 1);
  b.scatter(skin.small, 60, 0, undefined, false, 0);
  if (biome === "garden") b.scatter(["lily"], 40, 0, (t) => t === Tt.Water, false, 0);
  return finish(b, { nodes, shop, start, sign, weather, dark: false, freeBoat: !bridges, travel });
}

// ---------------------------------------------------------------- frost peaks (ice lakes)
function snowWorld(buildings: BuildingId[]): Layout {
  const L = roadWorld("crystal", buildings, (b, nodes) => {
    // a frozen lake on every stretch between two houses: the road crosses the ice
    nodes.forEach((n, i) => {
      if (i === 0) return;
      const cy = n.door[1] + 5;
      b.ellipse(32, cy, 9 + b.r() * 3, 3.4, Tt.Ice, 0.25);
    });
    b.ellipse(10, b.rows - 22, 5, 3, Tt.Ice, 0.3);
  }, "snow", "Slide across the frozen lakes between the igloos. Ice is slippery!");
  return L;
}

// ---------------------------------------------------------------- jungle canopy (walkways)
function jungleWorld(buildings: BuildingId[]): Layout {
  const skin = SKINS.forest;
  const cols = 64;
  const rows = 120;
  const b = new B(cols, rows, Tt.Water, 777);
  const start: [number, number] = [32, rows - 6];
  const shop: [number, number] = [43, rows - 8];
  b.ellipse(32, rows - 9, 16, 6.5, Tt.Ground, 0.15);
  const nodes: LayoutNode[] = [];
  let prev: [number, number] = [32, rows - 13];
  for (let i = 0; i < buildings.length; i++) {
    const cx = i % 2 === 0 ? 14 + Math.floor(b.r() * 5) : 48 - Math.floor(b.r() * 5);
    const cy = Math.round(rows - 25 - i * 9.4);
    b.ellipse(cx, cy, 5.5, 4, Tt.Ground, 0.22);
    // walkway: out from the last platform, zig across the swamp, onto this platform
    const midY = Math.round((prev[1] + cy) / 2);
    b.road([prev, [prev[0], midY], [cx, midY], [cx, cy + 2]], Tt.Bridge);
    nodes.push({ door: [cx, cy + 2], building: buildings[i], island: false });
    prev = [cx, cy + 2];
  }
  // mangrove clumps in the swamp (no walkway reaches them)
  for (let k = 0; k < 18; k++) {
    const x = 4 + b.r() * 56;
    const y = 8 + b.r() * (rows - 24);
    if (b.free(Math.round(x), Math.round(y), 3, (t) => t === Tt.Water)) b.ellipse(x, y, 2.2, 1.6, Tt.Ground, 0.3);
  }
  // walkways stay planks; the plank tiles that rest on land become paths
  for (let i = 0; i < b.g.length; i++) {
    if (b.g[i] !== Tt.Bridge) continue;
    const x = i % cols;
    const y = Math.floor(i / cols);
    const land = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].every(([dx, dy]) => b.get(x + dx, y + dy) !== Tt.Water);
    if (land) b.g[i] = Tt.Path;
  }
  b.road([[shop[0], shop[1]], [shop[0], rows - 6], [start[0], rows - 6]]);
  nodes.forEach((n) => b.building(n.building, n.door));
  b.building("shop", shop);
  const sign: [number, number] = [24, rows - 8];
  b.block(sign[0], sign[1]);
  for (let x = 0; x < cols; x++) b.block(x, 0), b.block(x, rows - 1);
  for (let y = 0; y < rows; y++) b.block(0, y), b.block(cols - 1, y);
  b.scatter(skin.trees, 140, 1);
  b.scatter(skin.small, 110, 0, undefined, false, 0);
  b.scatter(["lily"], 60, 0, (t) => t === Tt.Water, false, 0);
  return finish(b, { nodes, shop, start, sign, weather: "fireflies", dark: false, freeBoat: false, travel: "Cross the swamp on the wooden walkways from treehouse to treehouse." });
}

// ---------------------------------------------------------------- echo caves (tunnels + torches)
function caveWorld(buildings: BuildingId[]): Layout {
  const skin = SKINS.canyon;
  const cols = 64;
  const rows = 120;
  const b = new B(cols, rows, Tt.Wall, 4242);
  const start: [number, number] = [32, rows - 6];
  const shop: [number, number] = [42, rows - 8];
  b.ellipse(32, rows - 9, 15, 6, Tt.Ground, 0.15);
  const nodes: LayoutNode[] = [];
  let prev: [number, number] = [32, rows - 14];
  for (let i = 0; i < buildings.length; i++) {
    const cx = i % 2 === 0 ? 16 + Math.floor(b.r() * 5) : 47 - Math.floor(b.r() * 5);
    const cy = Math.round(rows - 26 - i * 9.4);
    b.ellipse(cx, cy, 7, 4.5, Tt.Ground, 0.25);
    // a winding 3-wide tunnel from the previous cavern
    const midY = Math.round((prev[1] + cy) / 2) + (b.r() < 0.5 ? -1 : 1);
    const wig = Math.round((b.r() - 0.5) * 8);
    b.road([prev, [prev[0], midY], [Math.round((prev[0] + cx) / 2) + wig, midY], [Math.round((prev[0] + cx) / 2) + wig, midY - 2], [cx, midY - 2], [cx, cy + 2]], Tt.Path, 3);
    nodes.push({ door: [cx, cy + 2], building: buildings[i], island: false });
    b.torches.push([cx - 3, cy + 2], [cx + 3, cy + 2]);
    prev = [cx, cy + 2];
  }
  // an underground river crossing the middle, with a bridge where the tunnels meet it
  for (let x = 2; x < cols - 2; x++) {
    const y = Math.round(rows / 2 + Math.sin(x / 5) * 2);
    for (let k = 0; k < 3; k++) {
      const old = b.get(x, y + k);
      if (old === Tt.Ground) b.set(x, y + k, Tt.Water);
      if (old === Tt.Path) b.set(x, y + k, Tt.Bridge);
    }
  }
  b.road([[shop[0], shop[1]], [shop[0], rows - 6], [start[0], rows - 6]]);
  nodes.forEach((n) => b.building(n.building, n.door));
  b.building("shop", shop);
  b.torches.push([shop[0] - 3, shop[1]], [28, rows - 6], [36, rows - 6]);
  const sign: [number, number] = [24, rows - 8];
  b.block(sign[0], sign[1]);
  b.scatter(skin.small, 90, 0, undefined, true, 0);
  b.scatter(["rockBig", "rockBigG"], 16, 1);
  return finish(b, { nodes, shop, start, sign, weather: "dust", dark: true, freeBoat: false, travel: "Follow the torches through the winding cave tunnels." });
}

// ---------------------------------------------------------------- ember mountain (lava rivers)
function volcanoWorld(buildings: BuildingId[]): Layout {
  return roadWorld("volcano", buildings, (b, nodes) => {
    nodes.forEach((n, i) => {
      if (i === 0) return;
      const base = n.door[1] + 6;
      for (let x = 1; x < b.cols - 1; x++) {
        const y = Math.round(base + Math.sin(x / 4 + i) * 1.4);
        for (let k = 0; k < 2; k++) b.set(x, y + k, Tt.Lava);
      }
    });
    b.ellipse(54, b.rows - 22, 5, 3.5, Tt.Lava, 0.3);
  }, "embers", "Cross the lava rivers on the stone bridges. Don't step in the glow!");
}

// ---------------------------------------------------------------- hedge maze
function mazeWorld(buildings: BuildingId[]): Layout {
  const skin = SKINS.maze;
  const cw = 21;
  const ch = 38;
  const cols = cw * 3 + 1;
  const rows = ch * 3 + 6;
  const b = new B(cols, rows, Tt.Wall, 9090);
  // carve a perfect maze of 2x2 corridors (depth-first)
  const seen = new Uint8Array(cw * ch);
  const stack: [number, number][] = [[Math.floor(cw / 2), ch - 1]];
  seen[(ch - 1) * cw + Math.floor(cw / 2)] = 1;
  const open = (cx: number, cy: number) => {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) b.set(cx * 3 + 1 + i, cy * 3 + 1 + j, Tt.Path);
  };
  open(stack[0][0], stack[0][1]);
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => {
      const nx = cx + dx;
      const ny = cy + dy;
      return nx >= 0 && ny >= 0 && nx < cw && ny < ch && !seen[ny * cw + nx];
    });
    if (!opts.length) {
      stack.pop();
      continue;
    }
    const [dx, dy] = opts[Math.floor(b.r() * opts.length)];
    const nx = cx + dx;
    const ny = cy + dy;
    seen[ny * cw + nx] = 1;
    // knock down the wall between
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) b.set(cx * 3 + 1 + i + dx * 2 + (dx < 0 ? 0 : 0), cy * 3 + 1 + j + dy * 2, Tt.Path);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) b.set(cx * 3 + 1 + i + dx, cy * 3 + 1 + j + dy, Tt.Path);
    open(nx, ny);
    stack.push([nx, ny]);
  }
  // extra loops so there's more than one way through
  for (let k = 0; k < 70; k++) {
    const x = 2 + Math.floor(b.r() * (cols - 4));
    const y = 2 + Math.floor(b.r() * (ch * 3 - 4));
    if (b.get(x, y) === Tt.Wall && ((b.get(x - 1, y) === Tt.Path && b.get(x + 1, y) === Tt.Path) || (b.get(x, y - 1) === Tt.Path && b.get(x, y + 1) === Tt.Path))) b.set(x, y, Tt.Path);
  }
  // start meadow at the bottom
  for (let y = ch * 3 - 1; y < rows; y++) for (let x = 1; x < cols - 1; x++) b.set(x, y, Tt.Ground);
  const start: [number, number] = [32, rows - 3];
  const shop: [number, number] = [46, rows - 2];
  const nodes: LayoutNode[] = [];
  buildings.forEach((building, i) => {
    const cx = i % 2 === 0 ? 14 + (i % 4) * 2 : 50 - (i % 4) * 2;
    const cy = ch * 3 - 10 - i * 10;
    // a garden clearing for each house
    for (let y = cy - 4; y <= cy + 2; y++) for (let x = cx - 4; x <= cx + 4; x++) b.set(x, y, Tt.Ground);
    for (let x = cx - 1; x <= cx + 1; x++) b.set(x, cy + 3, Tt.Path);
    nodes.push({ door: [cx, cy + 1], building, island: false });
  });
  nodes.forEach((n) => b.building(n.building, n.door));
  b.building("shop", shop);
  const sign: [number, number] = [26, rows - 3];
  b.block(sign[0], sign[1]);
  for (let x = 0; x < cols; x++) b.block(x, 0), b.block(x, rows - 1);
  for (let y = 0; y < rows; y++) b.block(0, y), b.block(cols - 1, y);
  b.scatter(skin.small, 60, 0, (t) => t === Tt.Ground, false, 0);
  return finish(b, { nodes, shop, start, sign, weather: "leaves", dark: false, freeBoat: false, travel: "Find your way through the hedge maze. Tap a house to let your feet find the path." });
}

// ---------------------------------------------------------------- public
export function buildLayout(biome: Biome): Layout {
  // one house per quest
  const q = (list: BuildingId[]) => list.slice(0, QUESTS_PER_WORLD);
  switch (biome) {
    case "meadow":
      return roadWorld("meadow", q(["cottageA", "cottageB", "timber", "cottageC", "roundStone", "pagoda", "cottageA", "timber", "cottageB", "manor"]), (b, nodes) => {
        b.ellipse(55, nodes[2].door[1] - 3, 5, 3.5, Tt.Water, 0.25);
        b.ellipse(9, nodes[3].door[1] - 4, 4, 3, Tt.Water, 0.25);
      }, "leaves", "Follow the winding village road from house to house.");
    case "town":
      return roadWorld("town", q(["inn", "pagoda", "cottageC", "manor", "timber", "inn", "cottageA", "pagoda", "roundStone", "manor"]), (b, nodes) => {
        nodes.forEach((n, i) => {
          const sx = n.door[0] + (i % 2 === 0 ? 8 : -8);
          for (let x = sx - 2; x <= sx + 2; x++) b.set(x, n.door[1] + 3, Tt.Path);
        });
      }, "none", "Wander the busy market streets between the shops.");
    case "castle":
      return roadWorld("castle", q(["manor", "tallLodge", "roundStone", "dome", "manor", "lodge", "roundStone", "tallLodge", "dome", "manor"]), (b, nodes) => {
        b.ellipse(32, nodes[4].door[1] - 2, 6, 3, Tt.Water, 0.15);
      }, "rain", "Walk the castle grounds from tower to tower.");
    case "crystal":
      return snowWorld(q(["iglooA", "iglooB", "timber", "iglooC", "iglooA", "lodge", "iglooB", "iglooC", "tallLodge", "iglooA"]));
    case "coast":
      return islandWorld("coast", q(["strawHut", "cottageA", "timber", "strawHut", "cottageC", "roundStone", "strawHut", "dome", "cottageB", "manor"]), false, "none", "Every house is on its own island. Sail your raft from island to island.");
    case "maze":
      return mazeWorld(q(["roundStone", "dome", "timber", "roundStone", "cottageB", "dome", "timber", "roundStone", "dome", "manor"]));
    case "forest":
      return jungleWorld(q(["treehouse", "treehouse", "strawHut", "treehouse", "treehouse", "lodge", "treehouse", "strawHut", "treehouse", "tallLodge"]));
    case "canyon":
      return caveWorld(q(["tentA", "caveDoor", "tentB", "strawHut", "caveDoor", "tentA", "caveDoor", "tentB", "strawHut", "caveDoor"]));
    case "volcano":
      return volcanoWorld(q(["roundStone", "tentB", "dome", "roundStone", "tentA", "manor", "dome", "roundStone", "tentB", "tallLodge"]));
    case "garden":
      return islandWorld("garden", q(["cottageA", "dome", "cottageB", "pagoda", "cottageC", "roundStone", "dome", "cottageA", "timber", "manor"]), true, "petals", "Cross the flower bridges between the floating garden islands.");
  }
}

/** Solid grids: on foot, and in a boat (water is fine, walls and lava are not). */
export function gridsFor(L: Layout): { land: Grid; sea: Grid } {
  const land = new Grid(L.cols, L.rows);
  const sea = new Grid(L.cols, L.rows);
  for (let y = 0; y < L.rows; y++)
    for (let x = 0; x < L.cols; x++) {
      const t = L.ground[y * L.cols + x];
      const blocked = L.blocked[y * L.cols + x] === 1;
      if (blocked || t === Tt.Wall || t === Tt.Lava || t === Tt.Water) land.set(x, y);
      if (blocked || t === Tt.Wall || t === Tt.Lava) sea.set(x, y);
    }
  return { land, sea };
}

void BUILDINGS;
