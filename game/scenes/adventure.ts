// The World 5 adventure engine: a tile map you walk through with a sword, sleepy zombies, jungle hogs,
// shield knights and a dragon, food and hunger, a chest, a locked gate and the cage holding your soul.
// No drawing and no runtime imports, so it can be play-tested headlessly with Node.

import type { Chapter, Goal } from "@/content/adventure";

export const TILE = 16;
export type Dir = "down" | "up" | "left" | "right";
export type AdvIntensity = "gentle" | "standard" | "challenge";
export type FoodKind = "fruit" | "nuts" | "meat" | "biscuit";

export const FOOD: Record<FoodKind, { name: string; icon: "apple" | "nut" | "meat" | "cookie"; value: number; heal: number }> = {
  fruit: { name: "Jungle fruit", icon: "apple", value: 30, heal: 0 },
  nuts: { name: "Wild nuts", icon: "nut", value: 22, heal: 0 },
  meat: { name: "Hearty meat", icon: "meat", value: 50, heal: 2 },
  biscuit: { name: "Castle biscuit", icon: "cookie", value: 30, heal: 1 },
};
export const BAG_SIZE = 6;

// '~' (river) is handled on its own: water for boats, a wall on foot
const SOLID = new Set(["#", "W", "B", "C", "S", "c", "G", "*", "~"]);
const WALKABLE_GROUND = new Set([".", "_", "r", ",", "d"]);
const MARKS = "1234";
/** Per intensity: gentle, standard, challenge. */
const BY: Record<AdvIntensity, number> = { gentle: 0, standard: 1, challenge: 2 };
const HP = { zombie: [2, 3, 3], knight: [3, 4, 5], dragon: [7, 10, 13], hog: [1, 1, 1] };
const HURT = { zombie: [1, 1, 2], knight: [2, 2, 3], fire: [2, 3, 4], dragon: [2, 2, 3] };
/** Seconds for a full tummy to empty. */
const HUNGER_SECONDS = [200, 150, 110];
const CRYSTAL_HP = 3;

export interface Foe {
  kind: "zombie" | "knight" | "hog";
  x: number;
  y: number;
  hx: number;
  hy: number;
  hp: number;
  max: number;
  face: Dir;
  state: "walk" | "wind" | "lunge" | "tired" | "flee";
  timer: number;
  kx: number;
  ky: number;
  lx: number;
  ly: number;
  hurt: number;
  dead: boolean;
  deadAt: number;
  wx: number;
  wy: number;
  wanderAt: number;
  respawnAt: number;
  moving: boolean;
  step: number;
  /** The boss knight: drawn twice as big, much tougher. */
  boss?: boolean;
}

export interface Dragon {
  x: number;
  y: number;
  hp: number;
  max: number;
  state: "fly" | "aim" | "breathe" | "rest" | "calm" | "gone";
  timer: number;
  tx: number;
  ty: number;
  aim: number;
  face: Dir;
  hurt: number;
  /** How high it flies above its shadow. */
  hover: number;
}

export interface Drop {
  x: number;
  y: number;
  kind: FoodKind | "heart";
  taken: boolean;
}

export interface Puff {
  x: number;
  y: number;
  t0: number;
  color: string;
}

export type AdvEvent =
  | { type: "toast"; text: string }
  | { type: "swing" }
  | { type: "hit" }
  | { type: "clang" }
  | { type: "hurt" }
  | { type: "eat" }
  | { type: "pickup" }
  | { type: "open" }
  | { type: "goal"; text: string }
  | { type: "faint" }
  | { type: "stolen" }
  | { type: "freed" }
  | { type: "complete" };

export interface AdvInput {
  mx: number;
  my: number;
  attack: boolean;
  action: boolean;
}

export interface AdvOptions {
  intensity: AdvIntensity;
  maxHearts: number;
  /** Boots: 1 = normal speed. */
  speed: number;
  armor: number;
  sword: number;
}

const key = (x: number, y: number) => `${x},${y}`;
const centre = (t: number) => t * TILE + TILE / 2;

function facing(dx: number, dy: number, prev: Dir): Dir {
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return prev;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
}
const VEC: Record<Dir, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };

export class AdventureSim {
  readonly ch: Chapter;
  readonly cols: number;
  readonly rows: number;
  readonly tiles: string[][];
  /** What the floor looks like under each tile (for drawing). */
  readonly ground: string[][];
  readonly opts: AdvOptions;
  private readonly lvl: number;
  private readonly random: () => number;

  // you
  px = 0;
  py = 0;
  dir: Dir = "down";
  moving = false;
  walkT = 0;
  hearts: number;
  hunger: number;
  invuln = 0;
  kx = 0;
  ky = 0;
  bag: FoodKind[] = [];
  /** Keys in your pocket: each chest gives one, each gate uses one. */
  keys: number;
  get hasKey() {
    return this.keys > 0;
  }
  /** On the river in a boat. */
  boating = false;
  /** 0 = full colour, 1 = black and white. */
  grey: number;
  slashT = -10;
  private attackCd = 0;
  private starveT = 0;
  private warned = { hungry: false, starving: false };

  // the world
  t = 0;
  phase: "ready" | "steal" | "play" | "fainted" | "freeing" | "done" = "ready";
  stealT = 0;
  freeT = 0;
  foes: Foe[] = [];
  dragon: Dragon | null = null;
  drops: Drop[] = [];
  puffs: Puff[] = [];
  /** Bushes waiting to regrow: tile key -> time. */
  bushes = new Map<string, number>();
  crystals = new Map<string, number>();
  openedChests = new Set<string>();
  gatesOpened = 0;
  get chestOpen() {
    return this.openedChests.size > 0;
  }
  get gateOpen() {
    return this.gatesOpened > 0;
  }
  /** Places on the map ('1' to '4'), where you've been, and where the companion stood ('M'). */
  marks = new Map<string, { x: number; y: number }>();
  reached = new Set<string>();
  mate: { x: number; y: number } | null = null;
  /** Goals already done in an earlier visit (long quests carry on from the last level you finished). */
  private forced = new Set<number>();
  freed = false;
  exitReached = false;
  eaten = 0;
  defeated = { zombie: 0, knight: 0 };
  starved = false;
  checkpoint: { x: number; y: number };
  private restedAt = new Set<string>();
  /** Middle of the soul's cage (arena pixels). */
  readonly cage = { x: 0, y: 0 };
  private arena = { x0: 0, y0: 0, x1: 0, y1: 0 };
  private flow: Int16Array;
  private flowFrom = -1;
  private toastAt: Record<string, number> = {};
  private goalsDone: boolean[];
  events: AdvEvent[] = [];

  constructor(ch: Chapter, opts: AdvOptions, random: () => number = Math.random) {
    this.ch = ch;
    this.opts = opts;
    this.lvl = BY[opts.intensity];
    this.random = random;
    this.rows = ch.map.length;
    this.cols = Math.max(...ch.map.map((r) => r.length));
    this.tiles = ch.map.map((r) => [...r.padEnd(this.cols, ch.setting === "jungle" ? "#" : "W")]);
    this.ground = this.tiles.map((r) => r.map(() => (ch.setting === "jungle" ? "." : "_")));
    this.hearts = opts.maxHearts;
    this.hunger = ch.stealColour ? 55 : 80;
    this.keys = ch.startKey ? 1 : 0;
    this.grey = ch.stealColour || ch.fullColour ? 0 : 1;
    this.flow = new Int16Array(this.cols * this.rows);

    let ax0 = Infinity;
    let ay0 = Infinity;
    let ax1 = 0;
    let ay1 = 0;
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < this.cols; x++) {
        const c = this.tiles[y][x];
        const under = this.groundNear(x, y);
        this.ground[y][x] = WALKABLE_GROUND.has(c) ? c : under;
        const cx = centre(x);
        const cy = centre(y) + 6;
        if (!SOLID.has(c)) (ax0 = Math.min(ax0, cx)), (ay0 = Math.min(ay0, cy)), (ax1 = Math.max(ax1, cx)), (ay1 = Math.max(ay1, cy));
        if ("PZKbDnhXM1234".includes(c)) this.tiles[y][x] = under;
        if (c === "P") (this.px = cx), (this.py = cy);
        else if (MARKS.includes(c)) this.marks.set(c, { x: cx, y: cy });
        else if (c === "M") this.mate = { x: cx, y: cy };
        else if (c === "X") this.foes.push({ ...this.makeFoe("knight", cx, cy), boss: true, hp: HP.knight[this.lvl] * 4, max: HP.knight[this.lvl] * 4 });
        else if (c === "Z" || c === "K" || c === "b") this.foes.push(this.makeFoe(c === "Z" ? "zombie" : c === "K" ? "knight" : "hog", cx, cy));
        else if (c === "D") this.dragon = { x: cx, y: cy, hp: HP.dragon[this.lvl], max: HP.dragon[this.lvl], state: "fly", timer: 2, tx: cx, ty: cy, aim: Math.PI / 2, face: "down", hurt: 0, hover: 22 };
        else if (c === "n") this.drops.push({ x: cx, y: cy, kind: ch.setting === "jungle" ? "nuts" : "biscuit", taken: false });
        else if (c === "h") this.drops.push({ x: cx, y: cy, kind: "heart", taken: false });
        else if (c === "c") this.crystals.set(key(x, y), CRYSTAL_HP);
        else if (c === "S") (this.cage.x += cx / 4), (this.cage.y += cy / 4);
      }
    this.arena = { x0: ax0, y0: ay0, x1: ax1, y1: ay1 };
    this.checkpoint = { x: this.px, y: this.py };
    this.goalsDone = ch.goals.map(() => false);
  }

  /** The floor next to a tile, so a spawn or an object stands on the right ground. */
  private groundNear(x: number, y: number) {
    for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0], [1, 1], [-1, -1]]) {
      const c = this.ch.map[y + dy]?.[x + dx];
      if (c && WALKABLE_GROUND.has(c) && c !== "d") return c;
    }
    // snowy pines stand in snow
    if (this.ch.map[y]?.[x] === "*") return ",";
    return this.ch.setting === "jungle" ? "." : "_";
  }

  private makeFoe(kind: Foe["kind"], x: number, y: number): Foe {
    const hp = HP[kind][this.lvl];
    return { kind, x, y, hx: x, hy: y, hp, max: hp, face: "down", state: "walk", timer: 0, kx: 0, ky: 0, lx: 0, ly: 0, hurt: 0, dead: false, deadAt: 0, wx: 0, wy: 0, wanderAt: 0, respawnAt: 0, moving: false, step: 0 };
  }

  // ---------------------------------------------------------------- the map
  solid(tx: number, ty: number) {
    if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) return true;
    return SOLID.has(this.tiles[ty][tx]);
  }

  /**
   * What stops you: in a boat only the river and docks are open; on foot the river is a wall, except
   * that from a dock you can push off onto the water.
   */
  private solidForYou(tx: number, ty: number) {
    if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) return true;
    const c = this.tiles[ty][tx];
    if (this.boating) return c !== "~" && c !== "d";
    if (c === "~") {
      const [mx, my] = this.tileOf(this.px, this.py);
      return this.tiles[my]?.[mx] !== "d";
    }
    return SOLID.has(c);
  }

  /** Does a body at (x, y) (feet) overlap a solid tile? */
  private blocked(x: number, y: number, hw = 5, top = 6, you = false) {
    const tx0 = Math.floor((x - hw) / TILE);
    const tx1 = Math.floor((x + hw - 0.01) / TILE);
    const ty0 = Math.floor((y - top) / TILE);
    const ty1 = Math.floor((y - 0.01) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (you ? this.solidForYou(tx, ty) : this.solid(tx, ty)) return true;
    return false;
  }

  /** Move with wall sliding. Returns how far it really went. */
  private slide(o: { x: number; y: number }, dx: number, dy: number, you = false) {
    const x0 = o.x;
    const y0 = o.y;
    if (dx && !this.blocked(o.x + dx, o.y, 5, 6, you)) o.x += dx;
    if (dy && !this.blocked(o.x, o.y + dy, 5, 6, you)) o.y += dy;
    return Math.hypot(o.x - x0, o.y - y0);
  }

  private tileOf(x: number, y: number) {
    return [Math.floor(x / TILE), Math.floor((y - 3) / TILE)] as const;
  }

  /** Steps from every tile to you, for chasers finding their way through the maze. */
  private updateFlow(force = false) {
    const [tx, ty] = this.tileOf(this.px, this.py);
    const from = ty * this.cols + tx;
    if (!force && from === this.flowFrom) return;
    this.flowFrom = from;
    this.flow.fill(-1);
    if (this.solid(tx, ty)) return;
    this.flow[from] = 0;
    const q = [from];
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      const x = c % this.cols;
      const y = (c - x) / this.cols;
      const d = this.flow[c];
      if (d > 24) continue;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (this.solid(nx, ny)) continue;
        const n = ny * this.cols + nx;
        if (this.flow[n] < 0) (this.flow[n] = d + 1), q.push(n);
      }
    }
  }

  private flowAt(x: number, y: number) {
    const [tx, ty] = this.tileOf(x, y);
    return tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows ? -1 : this.flow[ty * this.cols + tx];
  }

  /** Which way to walk to get closer to you (through the maze). */
  private towardsYou(f: { x: number; y: number }): [number, number] {
    const d = Math.hypot(this.px - f.x, this.py - f.y);
    const here = this.flowAt(f.x, f.y);
    if (here <= 1 || d < 18) return d ? [(this.px - f.x) / d, (this.py - f.y) / d] : [0, 0];
    const [tx, ty] = this.tileOf(f.x, f.y);
    let best: [number, number] | null = null;
    let bd = here;
    for (const [nx, ny] of [[tx + 1, ty], [tx - 1, ty], [tx, ty + 1], [tx, ty - 1]]) {
      if (this.solid(nx, ny)) continue;
      const v = this.flow[ny * this.cols + nx];
      if (v >= 0 && v < bd) (bd = v), (best = [centre(nx), centre(ny) + 6]);
    }
    if (!best) return [0, 0];
    const bx = best[0] - f.x;
    const by = best[1] - f.y;
    const l = Math.hypot(bx, by) || 1;
    return [bx / l, by / l];
  }

  // ---------------------------------------------------------------- goals
  goalDone(g: Goal): boolean {
    if (this.forced.has(this.ch.goals.indexOf(g))) return true;
    switch (g.kind) {
      case "eat":
        return this.eaten > 0;
      case "defeat":
        return this.defeated[g.foe] >= (g.count ?? this.foes.filter((f) => f.kind === g.foe && !f.boss).length);
      case "chest":
        return this.openedChests.size >= (g.count ?? 1);
      case "gate":
        return this.gatesOpened >= (g.count ?? 1);
      case "reach":
        return this.reached.has(g.mark);
      case "boss":
        return this.foes.some((f) => f.boss && f.dead);
      case "dragon":
        return !!this.dragon && (this.dragon.state === "calm" || this.dragon.state === "gone");
      case "crystals":
        return this.crystals.size > 0 && [...this.crystals.values()].every((h) => h <= 0);
      case "free":
        return this.freed;
      case "exit":
        return this.exitReached;
    }
  }

  /**
   * Carry on a long quest after `done` levels: those goals count as done, the world looks the way you left
   * it (gates open, the bosses gone), and you start from the place marked with that level's number.
   */
  resumeAfter(done: number) {
    const ms = this.ch.milestones;
    if (!ms || done <= 0) return;
    const upTo = ms[Math.min(done, ms.length) - 1].goal;
    const near = (a: { x: number; y: number }) => Math.hypot(a.x - this.px, a.y - this.py);
    for (let i = 0; i <= upTo; i++) {
      this.forced.add(i);
      const g = this.ch.goals[i];
      if (g.kind === "gate") for (let k = 0; k < (g.count ?? 1); k++) this.openNearestGate();
      if (g.kind === "chest") for (const c of this.chestTiles().sort((a, b) => near(a) - near(b)).slice(0, g.count ?? 1)) this.openedChests.add(c.k);
      if (g.kind === "defeat") for (const f of this.foes.filter((f) => f.kind === g.foe && !f.boss).sort((a, b) => near(a) - near(b)).slice(0, g.count ?? 99)) f.dead = true;
      if (g.kind === "boss") for (const f of this.foes) if (f.boss) f.dead = true;
      if (g.kind === "dragon" && this.dragon) this.dragon.state = "gone";
      if (g.kind === "reach") this.reached.add(g.mark);
      this.goalsDone[i] = true;
    }
    this.keys = 0;
    const at = this.marks.get(String(Math.min(done, 4)));
    if (at) {
      this.px = at.x;
      this.py = at.y;
      this.checkpoint = { ...at };
    }
  }

  private chestTiles() {
    const out: { x: number; y: number; k: string }[] = [];
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) if (this.tiles[y][x] === "C") out.push({ x: centre(x), y: centre(y), k: key(x, y) });
    return out;
  }

  /** Open the closest locked gate (all of its tiles). */
  private openNearestGate() {
    let best: [number, number] | null = null;
    let bd = Infinity;
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < this.cols; x++)
        if (this.tiles[y][x] === "G") {
          const d = Math.hypot(centre(x) - this.px, centre(y) - this.py);
          if (d < bd) (bd = d), (best = [x, y]);
        }
    if (best) this.openGateAt(best[0], best[1]);
  }

  private openGateAt(x0: number, y0: number) {
    const q: [number, number][] = [[x0, y0]];
    while (q.length) {
      const [x, y] = q.pop()!;
      if (this.tiles[y]?.[x] !== "G") continue;
      this.tiles[y][x] = this.ground[y][x];
      q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    this.gatesOpened++;
    this.updateFlow(true);
  }

  /** Everything except finding the way out. */
  private readyToLeave() {
    return this.ch.goals.every((g) => g.kind === "exit" || this.goalDone(g));
  }

  get goal(): Goal | null {
    return this.ch.goals.find((g) => !this.goalDone(g)) ?? null;
  }

  goalIndex() {
    const g = this.goal;
    return g ? this.ch.goals.indexOf(g) : this.ch.goals.length;
  }

  crystalsLeft() {
    return [...this.crystals.values()].filter((h) => h > 0).length;
  }

  // ---------------------------------------------------------------- messages
  private toast(id: string, text: string, every = 4) {
    if (this.t - (this.toastAt[id] ?? -99) < every) return;
    this.toastAt[id] = this.t;
    this.events.push({ type: "toast", text });
  }

  // ---------------------------------------------------------------- story moments
  /** Chapter 1: a shadow swoops in and takes your colours. */
  beginSteal() {
    this.phase = "steal";
    this.stealT = 0;
  }

  begin() {
    this.phase = "play";
    this.updateFlow(true);
  }

  // ---------------------------------------------------------------- you
  private hurtYou(halves: number, fromX: number, fromY: number) {
    if (this.invuln > 0 || this.phase !== "play") return;
    const armor = this.opts.armor >= 2 ? 1 : 0;
    this.hearts = Math.max(0, this.hearts - Math.max(1, halves - armor));
    this.invuln = 1.1;
    const d = Math.hypot(this.px - fromX, this.py - fromY) || 1;
    this.kx = ((this.px - fromX) / d) * 150;
    this.ky = ((this.py - fromY) / d) * 150;
    this.events.push({ type: "hurt" });
    if (this.hearts <= 0) {
      this.phase = "fainted";
      this.events.push({ type: "faint" });
    }
  }

  /** Wake up at the last campfire: full hearts, a little food, and everything you did still done. */
  revive() {
    this.hearts = this.opts.maxHearts;
    this.hunger = Math.max(this.hunger, 60);
    this.px = this.checkpoint.x;
    this.py = this.checkpoint.y;
    this.kx = this.ky = 0;
    this.invuln = 2;
    for (const f of this.foes) if (!f.dead) Object.assign(f, { x: f.hx, y: f.hy, state: "walk", timer: 0, kx: 0, ky: 0 });
    if (this.dragon && this.dragon.state !== "calm" && this.dragon.state !== "gone") Object.assign(this.dragon, { state: "fly", timer: 3 });
    this.phase = "play";
    this.updateFlow(true);
  }

  eat(): boolean {
    if (!this.bag.length) {
      this.toast("empty", "Your bag is empty. Hit a berry bush, pick up nuts, or hunt a hog.", 3);
      return false;
    }
    if (this.hunger >= 95) {
      this.toast("full", "You're full! Save it for later.", 3);
      return false;
    }
    // the food that fills you up best without wasting much
    const need = 100 - this.hunger;
    let best = 0;
    this.bag.forEach((k, i) => {
      if (Math.abs(FOOD[k].value - need) < Math.abs(FOOD[this.bag[best]].value - need)) best = i;
    });
    const [k] = this.bag.splice(best, 1);
    this.hunger = Math.min(100, this.hunger + FOOD[k].value);
    this.hearts = Math.min(this.opts.maxHearts, this.hearts + FOOD[k].heal);
    this.eaten++;
    this.warned.hungry = this.warned.starving = false;
    this.events.push({ type: "eat" });
    this.toast("ate", `Yum! ${FOOD[k].name}.`, 0.5);
    return true;
  }

  /** The thing you'd act on right now, if any. */
  private nearby(): { kind: "chest" | "gate" | "cage"; x: number; y: number; tx: number; ty: number } | null {
    let best: { kind: "chest" | "gate" | "cage"; x: number; y: number; tx: number; ty: number } | null = null;
    let bd = 26;
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < this.cols; x++) {
        const c = this.tiles[y][x];
        const kind = c === "C" && !this.openedChests.has(key(x, y)) ? "chest" : c === "G" ? "gate" : c === "S" && !this.freed ? "cage" : null;
        if (!kind) continue;
        const d = Math.hypot(centre(x) - this.px, centre(y) + 4 - this.py);
        if (d < bd) (bd = d), (best = { kind, x: centre(x), y: centre(y), tx: x, ty: y });
      }
    return best;
  }

  /** What the action button does right now. */
  actionLabel(): string | null {
    if (this.phase !== "play") return null;
    const n = this.nearby();
    if (n?.kind === "chest") return "Open";
    if (n?.kind === "gate") return "Unlock";
    if (n?.kind === "cage") return "Free";
    return this.bag.length ? "Eat" : null;
  }

  private act() {
    const n = this.nearby();
    if (n?.kind === "chest") {
      this.openedChests.add(key(n.tx, n.ty));
      this.keys++;
      this.events.push({ type: "open" });
      this.toast("chest", this.ch.milestones ? "You found a key! 🗝️ It opens a locked gate." : "You found the castle key! 🗝️", 0);
      this.puff(n.x, n.y, "#fcc838");
      return;
    }
    if (n?.kind === "gate") {
      if (!this.hasKey) return this.toast("locked", this.ch.milestones ? "Locked tight. Find a key in a chest." : "Locked tight. It needs the castle key.");
      this.keys--;
      this.openGateAt(n.tx, n.ty);
      this.events.push({ type: "open" });
      this.toast("gate", "The key turns, and the gate creaks open!", 0);
      return;
    }
    if (n?.kind === "cage") {
      if (this.crystalsLeft() > 0) return this.toast("cage", `The chain crystals still hold the cage. ${this.crystalsLeft()} left to break.`);
      this.phase = "freeing";
      this.freeT = 0;
      this.events.push({ type: "open" });
      return;
    }
    this.eat();
  }

  private puff(x: number, y: number, color: string) {
    this.puffs.push({ x, y, t0: this.t, color });
  }

  /** Swing the sword: everything in front of you within reach gets a tap. */
  private swing() {
    this.slashT = this.t;
    this.attackCd = 0.32;
    this.events.push({ type: "swing" });
    const [fx, fy] = VEC[this.dir];
    const ox = this.px;
    const oy = this.py - 4;
    const inFront = (x: number, y: number, reach: number) => {
      const dx = x - ox;
      const dy = y - oy;
      return Math.hypot(dx, dy) < reach && dx * fx + dy * fy > -6;
    };
    const dmg = Math.max(1, this.opts.sword);
    let hit = false;

    for (const f of this.foes) {
      if (f.dead || !inFront(f.x, f.y - (f.boss ? 10 : 4), f.boss ? 34 : 24)) continue;
      const d = Math.hypot(f.x - this.px, f.y - this.py) || 1;
      const ux = (f.x - this.px) / d;
      const uy = (f.y - this.py) / d;
      if (f.kind === "knight" && f.state !== "tired") {
        // the shield faces you: only a tired knight can be tapped
        const [kfx, kfy] = VEC[f.face];
        if (-(kfx * ux + kfy * uy) > 0.3) {
          f.kx = ux * 60;
          f.ky = uy * 60;
          this.events.push({ type: "clang" });
          this.toast("shield", "Clang! The shield is up. Wait for the knight to lunge, then strike while it's tired.", 5);
          continue;
        }
      }
      hit = true;
      f.hp -= dmg;
      f.hurt = 0.3;
      f.kx = ux * 120;
      f.ky = uy * 120;
      if (f.hp > 0) continue;
      f.dead = true;
      f.deadAt = this.t;
      if (f.kind === "zombie") {
        this.defeated.zombie++;
        this.puff(f.x, f.y - 6, "#7cc858");
        this.toast("zombie", "The zombie flops over and crumbles into leaves.", 8);
      } else if (f.kind === "knight") {
        if (!f.boss) this.defeated.knight++;
        this.puff(f.x, f.y - 6, "#c8c8d8");
        if (f.boss) this.toast("boss", "The Warden drops the keys and kneels. You did it!", 0);
        else this.toast("knight", "The knight bows and steps aside.", 6);
      } else {
        f.respawnAt = this.t + 40;
        this.drops.push({ x: f.x, y: f.y, kind: "meat", taken: false });
        this.puff(f.x, f.y - 4, "#c89060");
        this.toast("hog", "The hog squeals and scampers off, leaving some food behind!", 10);
      }
    }

    const dr = this.dragon;
    if (dr && (dr.state === "fly" || dr.state === "aim" || dr.state === "breathe" || dr.state === "rest") && inFront(dr.x, dr.y - 6, 34)) {
      if (dr.state === "rest") {
        hit = true;
        dr.hp -= dmg;
        dr.hurt = 0.35;
        if (dr.hp <= 0) {
          dr.state = "calm";
          dr.timer = 2.5;
          this.toast("calm", "The dragon lets out a long, slow breath. It's calm now.", 0);
        }
      } else this.toast("high", "The dragon is up high. Wait until it lands to rest.", 4);
    }

    for (const [k, h] of this.crystals) {
      if (h <= 0) continue;
      const [x, y] = k.split(",").map(Number);
      if (!inFront(centre(x), centre(y) + 4, 26)) continue;
      hit = true;
      const left = h - 1;
      this.crystals.set(k, left);
      if (left <= 0) {
        this.tiles[y][x] = this.ground[y][x];
        this.puff(centre(x), centre(y), "#c890e8");
        this.updateFlow(true);
        const n = this.crystalsLeft();
        this.toast("crystal", n ? `Crack! ${n} chain crystal${n > 1 ? "s" : ""} left.` : "The last crystal shatters! The cage is open.", 0);
      }
    }

    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < this.cols; x++) {
        if (this.tiles[y][x] !== "B" || this.bushes.has(key(x, y)) || !inFront(centre(x), centre(y) + 4, 24)) continue;
        hit = true;
        this.bushes.set(key(x, y), this.t + 25);
        // the fruit lands on your side of the bush
        const d = Math.hypot(this.px - centre(x), this.py - centre(y)) || 1;
        this.drops.push({ x: centre(x) + ((this.px - centre(x)) / d) * 12, y: centre(y) + 6 + ((this.py - centre(y)) / d) * 10, kind: "fruit", taken: false });
        this.toast("bush", "Some fruit drops from the bush!", 12);
      }
    if (hit) this.events.push({ type: "hit" });
  }

  // ---------------------------------------------------------------- creatures
  private updateFoe(f: Foe, dt: number) {
    if (f.dead) {
      if (f.kind === "hog" && this.t > f.respawnAt && Math.hypot(this.px - f.hx, this.py - f.hy) > 90) Object.assign(f, this.makeFoe("hog", f.hx, f.hy));
      return;
    }
    f.hurt = Math.max(0, f.hurt - dt);
    const decay = Math.pow(0.002, dt);
    this.slide(f, f.kx * dt, f.ky * dt);
    f.kx *= decay;
    f.ky *= decay;
    const dx = this.px - f.x;
    const dy = this.py - f.y;
    const d = Math.hypot(dx, dy);
    let mx = 0;
    let my = 0;
    let speed = 0;

    const wander = (sp: number) => {
      if (this.t > f.wanderAt) {
        f.wanderAt = this.t + 1.5 + this.random() * 2;
        const home = Math.hypot(f.hx - f.x, f.hy - f.y);
        if (home > 40) [f.wx, f.wy] = [(f.hx - f.x) / home, (f.hy - f.y) / home];
        else if (this.random() < 0.35) [f.wx, f.wy] = [0, 0];
        else {
          const a = this.random() * Math.PI * 2;
          [f.wx, f.wy] = [Math.cos(a), Math.sin(a)];
        }
      }
      [mx, my, speed] = [f.wx, f.wy, sp];
    };

    if (f.kind === "zombie") {
      const flow = this.flowAt(f.x, f.y);
      if (d < 120 && flow >= 0 && flow < 12) {
        [mx, my] = this.towardsYou(f);
        speed = [24, 30, 36][this.lvl];
      } else wander(14);
      if (d < 11) this.hurtYou(HURT.zombie[this.lvl], f.x, f.y);
    } else if (f.kind === "hog") {
      if (d < 70) {
        f.state = "flee";
        [mx, my, speed] = [-dx / (d || 1), -dy / (d || 1), 60];
      } else {
        f.state = "walk";
        wander(18);
      }
    } else {
      // knights: walk up, wind up, lunge, then catch their breath
      f.timer -= dt;
      const flow = this.flowAt(f.x, f.y);
      if (f.state === "walk") {
        if (d < 150 && flow >= 0 && flow < 14) {
          [mx, my] = this.towardsYou(f);
          speed = [34, 40, 46][this.lvl];
          f.face = facing(dx, dy, f.face);
          if (d < (f.boss ? 56 : 40) && flow <= 4) {
            f.state = "wind";
            f.timer = [0.75, 0.55, 0.42][this.lvl];
            [f.lx, f.ly] = [dx / (d || 1), dy / (d || 1)];
          }
        } else wander(12);
        if (d < (f.boss ? 18 : 11)) this.hurtYou(HURT.knight[this.lvl] + (f.boss ? 1 : 0), f.x, f.y);
      } else if (f.state === "wind") {
        f.face = facing(f.lx, f.ly, f.face);
        if (f.timer <= 0) (f.state = "lunge"), (f.timer = 0.32);
      } else if (f.state === "lunge") {
        [mx, my, speed] = [f.lx, f.ly, 165];
        if (d < (f.boss ? 22 : 14)) this.hurtYou(HURT.knight[this.lvl] + (f.boss ? 1 : 0), f.x, f.y);
        if (f.timer <= 0) (f.state = "tired"), (f.timer = [1.8, 1.35, 1.05][this.lvl]);
      } else if (f.state === "tired" && f.timer <= 0) f.state = "walk";
    }

    const went = this.slide(f, mx * speed * dt, my * speed * dt);
    f.moving = went > 0.05;
    if (f.moving) {
      f.step += went;
      if (f.kind !== "knight" || f.state === "walk") f.face = facing(mx, my, f.face);
    } else if (f.kind !== "knight" && speed > 0 && this.t > f.wanderAt - 1) f.wanderAt = 0;
  }

  private updateDragon(dr: Dragon, dt: number) {
    dr.hurt = Math.max(0, dr.hurt - dt);
    dr.timer -= dt;
    const A = this.arena;
    const toward = (x: number, y: number, sp: number) => {
      const dx = x - dr.x;
      const dy = y - dr.y;
      const d = Math.hypot(dx, dy);
      if (d > 2) (dr.x += (dx / d) * Math.min(d, sp * dt)), (dr.y += (dy / d) * Math.min(d, sp * dt));
      if (d > 2) dr.face = facing(dx, dy, dr.face);
    };
    const settle = (h: number) => (dr.hover += (h - dr.hover) * Math.min(1, dt * 3));
    const dx = this.px - dr.x;
    const dy = this.py - dr.y;
    if (dr.state === "fly") {
      settle(24);
      if (Math.hypot(dr.tx - dr.x, dr.ty - dr.y) < 6) {
        dr.tx = A.x0 + 30 + this.random() * (A.x1 - A.x0 - 60);
        dr.ty = A.y0 + 20 + this.random() * (A.y1 - A.y0) * 0.55;
      }
      toward(dr.tx, dr.ty, 58);
      if (Math.hypot(dx, dy) < 16) this.hurtYou(HURT.dragon[this.lvl], dr.x, dr.y);
      if (dr.timer <= 0) {
        dr.state = "aim";
        dr.timer = [1.25, 0.95, 0.75][this.lvl];
        dr.aim = Math.atan2(dy, dx);
        dr.face = facing(dx, dy, dr.face);
      }
    } else if (dr.state === "aim") {
      settle(20);
      if (dr.timer <= 0) (dr.state = "breathe"), (dr.timer = 1.1);
    } else if (dr.state === "breathe") {
      const d = Math.hypot(dx, dy);
      let diff = Math.atan2(dy, dx) - dr.aim;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (d < 130 && d > 4 && Math.abs(diff) < 0.42) this.hurtYou(HURT.fire[this.lvl], dr.x, dr.y);
      if (dr.timer <= 0) {
        dr.state = "rest";
        dr.timer = [3.4, 2.6, 2.0][this.lvl];
        this.toast("rest", "The dragon lands to rest. Now's your moment!", 12);
      }
    } else if (dr.state === "rest") {
      settle(4);
      if (dr.timer <= 0) (dr.state = "fly"), (dr.timer = 2.4 + this.random() * 1.2);
    } else if (dr.state === "calm") {
      settle(30);
      dr.y -= 60 * dt;
      if (dr.timer <= 0) dr.state = "gone";
    }
  }

  // ---------------------------------------------------------------- one step
  step(dt: number, input: AdvInput) {
    this.t += dt;
    if (this.puffs.length) this.puffs = this.puffs.filter((q) => this.t - q.t0 <= 0.6);
    if (this.phase === "steal") {
      this.stealT += dt;
      // World 5's shadow takes your colours; the long quests' scenes take (or lose) the companion instead
      if (this.ch.stealColour && this.stealT > 1.4) this.grey = Math.min(1, (this.stealT - 1.4) / 1.4);
      if (this.stealT > 3.4) {
        if (this.ch.stealColour) this.grey = 1;
        this.phase = "ready";
        this.events.push({ type: "stolen" });
      }
      return;
    }
    if (this.phase === "freeing") {
      this.freeT += dt;
      if (this.freeT > 1.6 && this.grey > 0) this.grey = Math.max(0, 1 - (this.freeT - 1.6) / 2.4);
      if (this.freeT > 4.4) {
        this.grey = 0;
        this.freed = true;
        this.phase = "play";
        this.events.push({ type: "freed" });
        this.checkGoals();
      }
      return;
    }
    if (this.phase !== "play") return;

    // hunger: a full tummy slowly empties; an empty one slowly costs hearts
    this.hunger = Math.max(0, this.hunger - (100 / HUNGER_SECONDS[this.lvl]) * dt);
    if (this.hunger < 25 && !this.warned.hungry) {
      this.warned.hungry = true;
      this.events.push({ type: "toast", text: "Your tummy is rumbling. Time to eat something!" });
    }
    if (this.hunger <= 0) {
      this.starved = true;
      if (!this.warned.starving) {
        this.warned.starving = true;
        this.events.push({ type: "toast", text: "You're starving! Eat something soon, or you'll lose hearts." });
      }
      this.starveT += dt;
      if (this.starveT >= 6) {
        this.starveT = 0;
        this.invuln = 0;
        this.hurtYou(1, this.px, this.py);
        this.toast("starve", "So hungry... Find food: berry bushes, nuts or a hog.", 5);
      }
    } else this.starveT = 0;

    // moving
    this.invuln = Math.max(0, this.invuln - dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
    const decay = Math.pow(0.001, dt);
    const me = { x: this.px, y: this.py };
    this.slide(me, this.kx * dt, this.ky * dt, true);
    this.kx *= decay;
    this.ky *= decay;
    // a boat glides a little quicker than walking
    const speed = 72 * this.opts.speed * (this.boating ? 1.25 : 1);
    const went = this.slide(me, input.mx * speed * dt, input.my * speed * dt, true);
    this.px = me.x;
    this.py = me.y;
    {
      // on the water you're in a boat; step back onto a dock and you're walking again
      const [bx, by] = this.tileOf(this.px, this.py);
      const was = this.boating;
      this.boating = this.tiles[by]?.[bx] === "~";
      if (this.boating && !was) this.toast("boat", "You push off in a little boat. Follow the river!", 20);
      if (!this.boating && was) this.toast("land", "Back on dry land.", 20);
    }
    for (const [m, at] of this.marks) if (!this.reached.has(m) && Math.hypot(at.x - this.px, at.y - this.py) < 28) this.reached.add(m);
    this.moving = went > 0.05;
    if (this.moving) this.walkT += dt;
    this.dir = facing(input.mx, input.my, this.dir);
    if (input.attack && this.attackCd <= 0) this.swing();
    if (input.action) this.act();
    this.updateFlow();

    // what you're standing on
    const [tx, ty] = this.tileOf(this.px, this.py);
    const here = this.tiles[ty]?.[tx];
    if (here === "F" && !this.restedAt.has(key(tx, ty))) {
      this.restedAt.add(key(tx, ty));
      this.checkpoint = { x: this.px, y: this.py };
      this.hearts = this.opts.maxHearts;
      this.toast("fire", "A warm campfire. Hearts restored! If you need a rest, you'll wake up here.", 0);
    }
    if (here === "E") {
      if (this.readyToLeave()) this.exitReached = true;
      else this.toast("notyet", `Not yet: ${this.goal?.text ?? ""}.`, 4);
    }

    // picking things up
    for (const d of this.drops) {
      if (d.taken || Math.hypot(d.x - this.px, d.y - this.py) > 11) continue;
      if (d.kind === "heart") {
        if (this.hearts >= this.opts.maxHearts) continue;
        d.taken = true;
        this.hearts = Math.min(this.opts.maxHearts, this.hearts + 4);
        this.events.push({ type: "pickup" });
        this.toast("heart", "A heart flower! You feel stronger.", 0);
      } else if (this.bag.length < BAG_SIZE) {
        d.taken = true;
        this.bag.push(d.kind);
        this.events.push({ type: "pickup" });
        this.toast("pick", `Picked up ${FOOD[d.kind].name.toLowerCase()}. Press E to eat.`, 6);
      } else this.toast("bagfull", "Your bag is full. Eat something to make room.", 6);
    }
    this.drops = this.drops.filter((d) => !d.taken);
    for (const [k, at] of this.bushes) if (this.t > at) this.bushes.delete(k);

    for (const f of this.foes) this.updateFoe(f, dt);
    if (this.dragon && this.dragon.state !== "gone") this.updateDragon(this.dragon, dt);
    this.checkGoals();
  }

  private checkGoals() {
    if (this.phase !== "play") return;
    this.ch.goals.forEach((g, i) => {
      if (this.goalsDone[i] || !this.goalDone(g)) return;
      this.goalsDone[i] = true;
      const next = this.goal;
      this.events.push({ type: "goal", text: next ? next.text : "" });
    });
    if (this.goalsDone.every(Boolean)) {
      this.phase = "done";
      this.events.push({ type: "complete" });
    }
  }
}
