// World 7's hunting engine: an open forest maze, animals that wander and run from hunters, computer rival
// hunters that find their way to the nearest animal, a round timer and a scoreboard. Hunting is gentle:
// a tapped-out animal drops a trophy and scampers off, then comes back later somewhere else.
// No drawing and no runtime imports, so it can be play-tested headlessly with Node.

import type { HuntDef } from "@/content/hunts";

export const TILE = 16;
export type Dir = "down" | "up" | "left" | "right";
export type HuntIntensity = "gentle" | "standard" | "challenge";

export interface Animal {
  x: number;
  y: number;
  hp: number;
  faceRight: boolean;
  moving: boolean;
  step: number;
  fleeing: boolean;
  hurt: number;
  /** Away (scampered off) until this time; 0 while out in the grounds. */
  away: number;
  wx: number;
  wy: number;
  wanderAt: number;
}

export interface Hunter {
  name: string;
  x: number;
  y: number;
  dir: Dir;
  score: number;
  moving: boolean;
  walkT: number;
  slashAt: number;
  cd: number;
  target: number;
  flow: Int16Array | null;
  flowAt: number;
}

export interface Friend {
  id: string;
  name: string;
  look: unknown;
  x: number;
  y: number;
  tx: number;
  ty: number;
  dir: Dir;
  moving: boolean;
  walkT: number;
  score: number;
  seen: number;
}

export interface Popup {
  x: number;
  y: number;
  t0: number;
  text: string;
}

export type HuntEvent = { type: "swing" } | { type: "tap" } | { type: "catch"; mine: boolean; who: string } | { type: "end" } | { type: "toast"; text: string };

const RIVAL_NAMES = ["Fern", "Moss", "Bramble", "Willow", "Hazel", "Rowan"];
const VEC: Record<Dir, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
const facing = (dx: number, dy: number, prev: Dir): Dir =>
  Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01 ? prev : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";

export class HuntSim {
  readonly def: HuntDef;
  readonly cols: number;
  readonly rows: number;
  readonly tiles: string[];
  private readonly random: () => number;
  private readonly floor: [number, number][] = [];
  px = 0;
  py = 0;
  dir: Dir = "up";
  moving = false;
  walkT = 0;
  slashT = -10;
  private attackCd = 0;
  score = 0;
  t = 0;
  timeLeft: number;
  phase: "ready" | "play" | "done" = "ready";
  animals: Animal[] = [];
  rivals: Hunter[] = [];
  remotes = new Map<string, Friend>();
  popups: Popup[] = [];
  bubbles = new Map<string, { text: string; until: number }>();
  events: HuntEvent[] = [];
  private speedMul: number;

  constructor(def: HuntDef, intensity: HuntIntensity, random: () => number = Math.random) {
    this.def = def;
    this.random = random;
    this.tiles = def.map;
    this.rows = def.map.length;
    this.cols = def.map[0].length;
    this.speedMul = intensity === "gentle" ? 0.85 : intensity === "challenge" ? 1.1 : 1;
    this.timeLeft = def.seconds + (intensity === "gentle" ? 20 : 0);
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < this.cols; x++) {
        const c = def.map[y][x];
        if (c === "#") continue;
        this.floor.push([x, y]);
        if (c === "P") (this.px = x * TILE + 8), (this.py = y * TILE + 14);
      }
    for (let i = 0; i < def.count; i++) this.animals.push(this.spawnAnimal());
    for (let i = 0; i < def.rivals; i++) {
      const [x, y] = this.farSpot(40);
      this.rivals.push({ name: RIVAL_NAMES[i % RIVAL_NAMES.length], x, y, dir: "down", score: 0, moving: false, walkT: 0, slashAt: -10, cd: 0, target: -1, flow: null, flowAt: 0 });
    }
  }

  // ---------------------------------------------------------------- the map
  solid(tx: number, ty: number) {
    return tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows || this.tiles[ty][tx] === "#";
  }
  private blocked(x: number, y: number) {
    const tx0 = Math.floor((x - 5) / TILE);
    const tx1 = Math.floor((x + 4.99) / TILE);
    const ty0 = Math.floor((y - 6) / TILE);
    const ty1 = Math.floor((y - 0.01) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (this.solid(tx, ty)) return true;
    return false;
  }
  private slide(o: { x: number; y: number }, dx: number, dy: number) {
    const x0 = o.x;
    const y0 = o.y;
    if (dx && !this.blocked(o.x + dx, o.y)) o.x += dx;
    if (dy && !this.blocked(o.x, o.y + dy)) o.y += dy;
    return Math.hypot(o.x - x0, o.y - y0);
  }
  private tileOf(x: number, y: number) {
    return [Math.floor(x / TILE), Math.floor((y - 3) / TILE)] as const;
  }

  /** A random open spot at least `away` pixels from you. */
  private farSpot(away: number): [number, number] {
    for (let k = 0; k < 60; k++) {
      const [tx, ty] = this.floor[Math.floor(this.random() * this.floor.length)];
      const x = tx * TILE + 8;
      const y = ty * TILE + 14;
      if (Math.hypot(x - this.px, y - this.py) > away) return [x, y];
    }
    const [tx, ty] = this.floor[0];
    return [tx * TILE + 8, ty * TILE + 14];
  }

  private spawnAnimal(): Animal {
    const [x, y] = this.farSpot(120);
    return { x, y, hp: this.def.hp, faceRight: this.random() < 0.5, moving: false, step: 0, fleeing: false, hurt: 0, away: 0, wx: 0, wy: 0, wanderAt: 0 };
  }

  // ---------------------------------------------------------------- friends (for the live room)
  setRemote(r: { id: string; name: string; look: unknown; x: number; y: number; dir: Dir }) {
    const cur = this.remotes.get(r.id);
    if (!cur) this.remotes.set(r.id, { ...r, tx: r.x, ty: r.y, moving: false, walkT: 0, score: 0, seen: this.t });
    else Object.assign(cur, { name: r.name, look: r.look, tx: r.x, ty: r.y, dir: r.dir, seen: this.t });
  }
  removeRemote(id: string) {
    this.remotes.delete(id);
  }
  say(id: string, text: string) {
    this.bubbles.set(id, { text, until: this.t + 5 });
  }
  setScore(id: string, n: number) {
    const r = this.remotes.get(id);
    if (r) r.score = n;
  }

  standings(myName = "You") {
    const list = [
      { name: myName, score: this.score, me: true, friend: false },
      ...this.rivals.map((r) => ({ name: r.name, score: r.score, me: false, friend: false })),
      ...[...this.remotes.values()].map((r) => ({ name: r.name, score: r.score, me: false, friend: true })),
    ];
    return list.sort((a, b) => b.score - a.score || Number(b.me) - Number(a.me));
  }

  /** You win the round by matching or beating every computer hunter (friends are just for bragging). */
  won() {
    return this.rivals.every((r) => this.score >= r.score) && this.score > 0;
  }

  start() {
    this.phase = "play";
  }

  // ---------------------------------------------------------------- catching
  private tapAnimal(a: Animal, mine: boolean, who: string) {
    a.hp--;
    a.hurt = 0.3;
    if (a.hp > 0) return false;
    a.away = this.t + 6 + this.random() * 4;
    this.popups.push({ x: a.x, y: a.y - 16, t0: this.t, text: mine ? "+1 🏆" : `${who} +1` });
    this.events.push({ type: "catch", mine, who });
    return true;
  }

  private swing() {
    this.slashT = this.t;
    this.attackCd = 0.3;
    this.events.push({ type: "swing" });
    const [fx, fy] = VEC[this.dir];
    for (const a of this.animals) {
      if (a.away) continue;
      const dx = a.x - this.px;
      const dy = a.y - 4 - (this.py - 4);
      if (Math.hypot(dx, dy) < 24 && dx * fx + dy * fy > -6) {
        this.events.push({ type: "tap" });
        if (this.tapAnimal(a, true, "You")) this.score++;
      }
    }
  }

  // ---------------------------------------------------------------- animals
  private updateAnimal(a: Animal, dt: number) {
    if (a.away) {
      if (this.t > a.away) Object.assign(a, this.spawnAnimal());
      return;
    }
    a.hurt = Math.max(0, a.hurt - dt);
    // run from whoever is closest: you, a rival, or a friend
    let nx = this.px;
    let ny = this.py;
    let nd = Math.hypot(a.x - nx, a.y - ny);
    for (const r of [...this.rivals, ...this.remotes.values()]) {
      const d = Math.hypot(a.x - r.x, a.y - r.y);
      if (d < nd) (nd = d), (nx = r.x), (ny = r.y);
    }
    let mx = 0;
    let my = 0;
    let sp = 0;
    if (nd < this.def.flee) {
      a.fleeing = true;
      [mx, my, sp] = [(a.x - nx) / (nd || 1), (a.y - ny) / (nd || 1), this.def.speed];
    } else {
      a.fleeing = false;
      if (this.t > a.wanderAt) {
        a.wanderAt = this.t + 1.2 + this.random() * 2;
        const k = this.random();
        if (k < 0.3) [a.wx, a.wy] = [0, 0];
        else {
          const ang = this.random() * Math.PI * 2;
          [a.wx, a.wy] = [Math.cos(ang), Math.sin(ang)];
        }
      }
      [mx, my, sp] = [a.wx, a.wy, this.def.speed * 0.3];
    }
    let went = this.slide(a, mx * sp * dt, my * sp * dt);
    // cornered: try sideways so it slips round the corner
    if (sp && went < 0.05 * sp * dt) {
      const side = this.random() < 0.5 ? 1 : -1;
      went = this.slide(a, -my * side * sp * dt, mx * side * sp * dt);
      a.wanderAt = 0;
    }
    a.moving = went > 0.05;
    if (a.moving) {
      a.step += went;
      if (Math.abs(mx) > 0.1) a.faceRight = mx > 0;
    }
  }

  // ---------------------------------------------------------------- rival hunters
  /** Steps from every tile to a target tile, so rivals can find their way through the maze. */
  private flowTo(tx: number, ty: number) {
    const f = new Int16Array(this.cols * this.rows).fill(-1);
    if (this.solid(tx, ty)) return f;
    const q = [ty * this.cols + tx];
    f[q[0]] = 0;
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      const x = c % this.cols;
      const y = (c - x) / this.cols;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (this.solid(nx, ny)) continue;
        const n = ny * this.cols + nx;
        if (f[n] < 0) (f[n] = f[c] + 1), q.push(n);
      }
    }
    return f;
  }

  private updateRival(r: Hunter, dt: number) {
    r.cd = Math.max(0, r.cd - dt);
    // pick the nearest animal that's out in the grounds
    if (r.target < 0 || this.animals[r.target].away || this.t > r.flowAt + 3) {
      let best = -1;
      let bd = Infinity;
      this.animals.forEach((a, i) => {
        if (a.away) return;
        const d = Math.hypot(a.x - r.x, a.y - r.y);
        if (d < bd) (bd = d), (best = i);
      });
      r.target = best;
      r.flowAt = this.t;
      r.flow = null;
    }
    const a = r.target >= 0 ? this.animals[r.target] : null;
    if (!a) return (r.moving = false);
    if (!r.flow || this.t > r.flowAt + 0.5) {
      const [tx, ty] = this.tileOf(a.x, a.y);
      r.flow = this.flowTo(tx, ty);
      r.flowAt = this.t;
    }
    const dx = a.x - r.x;
    const dy = a.y - r.y;
    const d = Math.hypot(dx, dy);
    let mx = 0;
    let my = 0;
    if (d < 20) [mx, my] = [dx / (d || 1), dy / (d || 1)];
    else {
      const [tx, ty] = this.tileOf(r.x, r.y);
      let best = r.flow[ty * this.cols + tx];
      for (const [nx, ny] of [[tx + 1, ty], [tx - 1, ty], [tx, ty + 1], [tx, ty - 1]]) {
        if (this.solid(nx, ny)) continue;
        const v = r.flow[ny * this.cols + nx];
        if (v >= 0 && (best < 0 || v < best)) {
          best = v;
          const cx = nx * TILE + 8 - r.x;
          const cy = ny * TILE + 14 - r.y;
          const l = Math.hypot(cx, cy) || 1;
          [mx, my] = [cx / l, cy / l];
        }
      }
      if (!mx && !my) [mx, my] = [dx / (d || 1), dy / (d || 1)];
    }
    const went = this.slide(r, mx * this.def.rivalSpeed * this.speedMul * dt, my * this.def.rivalSpeed * this.speedMul * dt);
    r.moving = went > 0.05;
    if (r.moving) r.walkT += dt;
    r.dir = facing(mx, my, r.dir);
    if (d < 18 && r.cd <= 0) {
      r.cd = 0.7;
      r.slashAt = this.t;
      r.dir = facing(dx, dy, r.dir);
      if (this.random() < this.def.rivalAim && this.tapAnimal(a, false, r.name)) r.score++;
    }
  }

  // ---------------------------------------------------------------- one step
  step(dt: number, input: { mx: number; my: number; attack: boolean }) {
    this.t += dt;
    if (this.popups.length) this.popups = this.popups.filter((p) => this.t - p.t0 < 1);
    // friends glide to where they said they were
    for (const r of this.remotes.values()) {
      const dx = r.tx - r.x;
      const dy = r.ty - r.y;
      const d = Math.hypot(dx, dy);
      r.moving = d > 0.5;
      if (d > 60) (r.x = r.tx), (r.y = r.ty);
      else if (r.moving) (r.x += dx * Math.min(1, dt * 10)), (r.y += dy * Math.min(1, dt * 10)), (r.walkT += dt);
    }
    if (this.phase !== "play") return;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
    const me = { x: this.px, y: this.py };
    const went = this.slide(me, input.mx * 72 * dt, input.my * 72 * dt);
    this.px = me.x;
    this.py = me.y;
    this.moving = went > 0.05;
    if (this.moving) this.walkT += dt;
    this.dir = facing(input.mx, input.my, this.dir);
    if (input.attack && this.attackCd <= 0) this.swing();
    for (const a of this.animals) this.updateAnimal(a, dt);
    for (const r of this.rivals) this.updateRival(r, dt);
    if (this.timeLeft <= 0) {
      this.phase = "done";
      this.events.push({ type: "end" });
    }
  }
}
