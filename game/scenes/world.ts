// The overworld for every world, painted with the pack's tiles in the world's own palette.
// Each world has its own way between its ten quests (see layouts.ts), plus a Toolkit Shop,
// roaming creatures, combat with a visibly held weapon, weather and (in the caves) torchlight.

import { drawChar, drawSlashFx, type Dir, type Gear, type Held, type Look } from "@/game/assets/chibi";
import { NPCS } from "@/game/assets/sprites";
import { facingFrom, Grid, T, Walker } from "@/game/engine/grid";
import type { Intensity } from "@/game/engine/types";
import { makeCanvas, sheet, type Grade } from "@/game/engine/art";
import { bubble, rect, sign, text, type Ctx } from "@/game/render/draw";
import { drawArrow, drawPadlock, drawSignpost, rng, type HouseState } from "@/game/render/world-art";
import { buildingSize, drawBuilding, drawDecor, gradeFor, paintBlobFill, paintBlobTile, SKINS, type Skin } from "@/game/render/tiles";
import { drawBoat, drawGem, drawMob, drawProjectile, FLYING, type MobKind, type ProjKind } from "@/game/render/actors";
import { buildLayout, gridsFor, Tt, type Layout } from "@/game/scenes/layouts";
import type { EnemyKind, WorldDef } from "@/content/worlds";
import { MAX_HALF_HEARTS, type Stats, type Weapon } from "@/content/shop";
import { sfx } from "@/game/engine/audio";
import { RemoteCrowd } from "@/game/scenes/remotes";
import { drawChest, drawFlag, drawHorse, drawKart } from "@/game/render/pack-art";

/** A little gold star by a finished level gate. */
function sparkleStar(c: Ctx, x: number, y: number, t: number, still: boolean) {
  const s = still ? 1 : 1 + (Math.floor(t * 3) % 2);
  c.fillStyle = "#fcc838";
  c.fillRect(x - s, y, s * 2 + 1, 1);
  c.fillRect(x, y - s, 1, s * 2 + 1);
}


export type { HouseState };

export interface WorldHouse {
  levelId: string;
  number: number;
  name: string;
  roof: string;
  wall: string;
  state: HouseState;
  host: string;
  /** Racing arenas and adventure chapters are entered through a gate, not a house. */
  gate?: { kind: "race" | "trail" | "battle"; show: GatePreview; mob?: MobKind };
}

export type GatePreview = "car" | "boat" | "horse" | "flag" | "rally" | "zombie" | "chest" | "knight" | "dragon" | "soul";

export type Near = { type: "house"; i: number } | { type: "shop" } | { type: "npc"; text: string } | null;

interface Enemy {
  kind: EnemyKind;
  x: number;
  y: number;
  hp: number;
  pts: [number, number][];
  s0: number;
  s1: number;
  s: number;
  dir: number;
  home: [number, number];
  goal: [number, number];
  face: Dir;
  cd: number;
  hurt: number;
  dead: boolean;
  deadAt: number;
  stolen: number;
  flee: number;
  phase: number;
}
interface Proj {
  kind: ProjKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  dmg: number;
  hostile: boolean;
}
interface Gem {
  id: string | null;
  x: number;
  y: number;
  taken: boolean;
}
interface Folk {
  look: Look;
  x: number;
  y: number;
  goal: [number, number];
  face: Dir;
  walkT: number;
  say: string;
}
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  k: number;
}

const HP: Record<EnemyKind, number> = { lizard: 2, fox: 2, thief: 3, dragon: 4, shark: 3, pirate: 5, bat: 1, spider: 2, flam: 3, snake: 2, slime: 2, spirit: 2 };
const DMG: Record<EnemyKind, number> = { lizard: 2, fox: 2, thief: 1, dragon: 2, shark: 3, pirate: 3, bat: 1, spider: 2, flam: 2, snake: 2, slime: 1, spirit: 2 };
const PATROL: EnemyKind[] = ["lizard", "snake", "slime"];
const CHASE: EnemyKind[] = ["fox", "thief", "spider", "bat", "spirit"];
const SHOOT: EnemyKind[] = ["dragon", "flam"];
const SEA: EnemyKind[] = ["shark", "pirate"];

export class WorldScene {
  world: WorldDef;
  houses: WorldHouse[];
  look: Look;
  gear: Gear = { boots: 0, armor: 0 };
  weapon: Weapon = "sword";
  still: boolean;
  stats: Stats;
  L: Layout;
  skin: Skin;
  land: Grid;
  sea: Grid;
  enemies: Enemy[] = [];
  projs: Proj[] = [];
  gems: Gem[] = [];
  folk: Folk[] = [];
  routes: [number, number][][] = [];
  popups: { x: number; y: number; at: number; text: string; col: string }[] = [];
  particles: Particle[] = [];
  // a friend playing in the same world
  crowd = new RemoteCrowd();
  myId = "me";
  myName = "";
  viewW = 320;
  viewH = 200;
  px: number;
  py: number;
  vx = 0;
  vy = 0;
  dir: Dir = "up";
  walkT = 0;
  moving = false;
  boating = false;
  onIce = false;
  hearts: number;
  invuln = 0;
  knock = { x: 0, y: 0 };
  attackCd = 0;
  slashT = -9;
  shotT = -9;
  fainted = false;
  camX = 0;
  camY = 0;
  near: Near = null;
  walker = new Walker();
  t = 0;
  private intensity: Intensity;
  private collected: Set<string>;
  private groundCanvas: HTMLCanvasElement | null = null;
  private dark: HTMLCanvasElement | null = null;
  cb: {
    onNear: (n: Near) => void;
    onGem: (id: string | null) => void;
    onHearts: (h: number) => void;
    onFaint: () => void;
    onSteal: (n: number) => void;
    onToast: (s: string) => void;
  };

  constructor(o: {
    world: WorldDef;
    houses: WorldHouse[];
    look: Look;
    still: boolean;
    intensity: Intensity;
    collected: string[];
    stats: Stats;
    hearts: number;
    startHouse?: number;
    cb: WorldScene["cb"];
  }) {
    this.world = o.world;
    this.houses = o.houses;
    this.look = o.look;
    this.still = o.still;
    this.stats = o.stats;
    this.hearts = o.hearts > 0 ? o.hearts : MAX_HALF_HEARTS;
    this.intensity = o.intensity;
    this.collected = new Set(o.collected);
    this.cb = o.cb;
    this.skin = SKINS[this.world.biome];
    this.L = buildLayout(this.world.biome);
    const grids = gridsFor(this.L);
    this.land = grids.land;
    this.sea = grids.sea;
    this.px = this.L.start[0] * T + 8;
    this.py = this.L.start[1] * T + 10;
    this.buildRoutes();
    this.buildFolk();
    this.spawn();
    if (o.startHouse != null && this.L.nodes[o.startHouse]) {
      const [dx, dy] = this.L.nodes[o.startHouse].door;
      this.px = dx * T + 8;
      this.py = (dy + 1) * T + 6;
      this.dir = "down";
    }
  }

  /** A camera-only fly-over (the landing page's showreel): the hero isn't drawn. */
  showcase = false;

  /** How the player gets around this world (shown in the HUD label). */
  get travel() {
    return this.L.travel;
  }
  get freeBoat() {
    return this.L.freeBoat;
  }

  // ------------------------------------------------------------ terrain
  g(x: number, y: number): Tt {
    if (x < 0 || y < 0 || x >= this.L.cols || y >= this.L.rows) return Tt.Wall;
    return this.L.ground[y * this.L.cols + x];
  }
  isWater(tx: number, ty: number) {
    return this.g(tx, ty) === Tt.Water;
  }
  doorOf(i: number): [number, number] {
    return this.L.nodes[i]?.door ?? this.L.start;
  }
  private get grid() {
    return this.stats.boat > 0 || this.L.freeBoat ? this.sea : this.land;
  }

  private buildRoutes() {
    const grid = this.L.freeBoat ? this.sea : this.land;
    let prev: [number, number] = this.L.start;
    for (const n of this.L.nodes) {
      const p = grid.path(prev[0], prev[1], [n.door]) ?? [
        [prev[0] * T + 8, prev[1] * T + 12],
        [n.door[0] * T + 8, n.door[1] * T + 12],
      ];
      this.routes.push(p.length > 1 ? p : [[prev[0] * T + 8, prev[1] * T + 12], [n.door[0] * T + 8, n.door[1] * T + 12]]);
      prev = n.door;
    }
  }

  private buildFolk() {
    if (this.world.biome !== "town") return;
    const says = ["Hello!", "Busy day!", "Try the shop!", "Mind the thieves!", "Lovely weather!", "Market's open!"];
    for (let i = 0; i < 12; i++) {
      const route = this.routes[i % this.routes.length];
      const [x, y] = route[Math.floor(route.length / 2)];
      const h = (i * 2654435761) >>> 0;
      this.folk.push({
        look: { skin: h % 6, hair: (h >>> 3) % 6, hairColor: (h >>> 6) % 10, eyes: (h >>> 9) % 6, outfitStyle: (h >>> 12) % 5, outfit: (h >>> 15) % 8, accessory: (h >>> 18) % 4, cape: 0 },
        x,
        y,
        goal: [x, y],
        face: "down",
        walkT: 0,
        say: says[i % says.length],
      });
    }
  }

  private spawn() {
    const w = this.world;
    this.enemies = [];
    this.gems = this.gems.filter((g) => g.id !== null && !g.taken);
    const per = this.intensity === "gentle" ? 1 : this.intensity === "standard" ? 2 : 3;
    const landKinds = w.enemies.filter((k) => !SEA.includes(k));
    const seaKinds = w.enemies.filter((k) => SEA.includes(k));
    this.routes.forEach((pts, k) => {
      const len = polyLen(pts);
      if (!this.gems.some((g) => g.id?.startsWith(`${w.pathwayId}:g${k}-`))) {
        [0.3, 0.55, 0.8].forEach((f, i) => {
          const id = `${w.pathwayId}:g${k}-${i}`;
          if (this.collected.has(id)) return;
          const [x, y] = pointAt(pts, len * f);
          this.gems.push({ id, x, y, taken: false });
        });
      }
      if (landKinds.length) {
        for (let e = 0; e < per + (k > 4 ? 1 : 0); e++) {
          const kind = landKinds[(k + e) % landKinds.length];
          const s0 = len * (0.2 + 0.25 * e);
          const s = Math.min(len * 0.95, s0 + len * 0.1);
          const [x, y] = pointAt(pts, s);
          if (this.land.isSolid(Math.floor(x / T), Math.floor((y - 2) / T)) && !FLYING[kind]) continue;
          this.enemies.push(this.makeEnemy(kind, x, y, pts, s0, Math.min(len * 0.95, s0 + len * 0.4), s));
        }
      }
      if (seaKinds.length) {
        // creatures in the water near this stretch
        for (let tries = 0; tries < 30; tries++) {
          const [x, y] = pointAt(pts, len * (0.2 + Math.random() * 0.6));
          const ox = x + (Math.random() - 0.5) * 120;
          const oy = y + (Math.random() - 0.5) * 60;
          if (!this.isWater(Math.floor(ox / T), Math.floor(oy / T))) continue;
          const kind = seaKinds[(k + tries) % seaKinds.length];
          if (kind === "pirate" && (k % 3 !== 1 || this.intensity === "gentle")) continue;
          const e = this.makeEnemy(kind, ox, oy, [], 0, 0, 0);
          e.home = [ox, oy];
          this.enemies.push(e);
          break;
        }
      }
    });
  }

  private makeEnemy(kind: EnemyKind, x: number, y: number, pts: [number, number][], s0: number, s1: number, s: number): Enemy {
    return { kind, x, y, hp: HP[kind], pts, s0, s1, s, dir: 1, home: [x, y], goal: [x, y], face: "down", cd: 1 + Math.random() * 2, hurt: 0, dead: false, deadAt: 0, stolen: 0, flee: 0, phase: Math.random() * 6 };
  }

  // ------------------------------------------------------------ interaction
  houseAt(tx: number, ty: number) {
    return this.L.nodes.findIndex((n) => {
      const [bw, bh] = buildingSize(n.building);
      const [dx, dy] = n.door;
      return tx >= dx - Math.ceil(bw / 2) && tx <= dx + Math.ceil(bw / 2) && ty >= dy - Math.ceil(bh) && ty <= dy;
    });
  }

  clickAt(ix: number, iy: number, onEnter: (i: number) => void, onShop: () => void) {
    const wx = ix + this.camX;
    const wy = iy + this.camY;
    const tx = Math.floor(wx / T);
    const ty = Math.floor(wy / T);
    const ptx = Math.floor(this.px / T);
    const pty = Math.floor((this.py - 2) / T);
    const h = this.houseAt(tx, ty);
    if (h >= 0) {
      const door = this.doorOf(h);
      const path = this.grid.path(ptx, pty, [door, [door[0], door[1] + 1]]);
      if (path) this.walker.set(path, () => ((this.dir = "up"), onEnter(h)));
      else this.cb.onToast(this.L.freeBoat ? "Sail over to that island first." : "Can't find a way there from here yet.");
      return;
    }
    const [sx, sy] = this.L.shop;
    if (tx >= sx - 2 && tx <= sx + 2 && ty >= sy - 3 && ty <= sy) {
      const path = this.grid.path(ptx, pty, [this.L.shop]);
      if (path) this.walker.set(path, () => ((this.dir = "up"), onShop()));
      return;
    }
    const goals: [number, number][] = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) goals.push([tx + i, ty + j]);
    const path = this.grid.path(ptx, pty, [[tx, ty]]) ?? this.grid.path(ptx, pty, goals);
    if (path) this.walker.set(path, null);
  }

  /** Swing, shoot or cast with the chosen weapon. */
  attack(weapon: Weapon) {
    if (this.attackCd > 0 || this.fainted) return;
    this.weapon = weapon;
    const fx = this.dir === "right" ? 1 : this.dir === "left" ? -1 : 0;
    const fy = this.dir === "down" ? 1 : this.dir === "up" ? -1 : 0;
    const ox = this.px + fx * 6;
    const oy = this.py - 8 + fy * 4;
    if (weapon === "bow" && this.stats.hasBow) {
      this.projs.push({ kind: "arrow", x: ox, y: oy, vx: fx * 240, vy: fy * 240, life: 0.9, dmg: 1, hostile: false });
      sfx.shoot();
      this.shotT = this.t;
      this.attackCd = 0.45;
    } else if (weapon === "magic" && this.stats.magic > 0) {
      const lv = this.stats.magic;
      const kind: ProjKind = lv >= 3 ? "lightning" : lv === 2 ? "fireball" : "spark";
      const sp = lv >= 3 ? 300 : lv === 2 ? 170 : 190;
      this.projs.push({ kind, x: ox, y: oy, vx: fx * sp, vy: fy * sp, life: 0.8, dmg: lv + (lv >= 2 ? 1 : 0), hostile: false });
      sfx.shoot();
      this.shotT = this.t;
      this.attackCd = lv >= 3 ? 0.4 : 0.6;
    } else {
      this.weapon = "sword";
      this.slashT = this.t;
      sfx.swing();
      this.attackCd = 0.32;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const dx = e.x - this.px;
        const dy = e.y - this.py;
        const d = Math.hypot(dx, dy);
        if (d < 24 && dx * fx + dy * fy > -6) this.damage(e, this.stats.swordDamage);
      }
    }
  }

  heal(halves: number) {
    this.hearts = Math.min(MAX_HALF_HEARTS, this.hearts + halves);
    this.cb.onHearts(this.hearts);
  }

  reset() {
    this.hearts = MAX_HALF_HEARTS;
    this.fainted = false;
    this.invuln = 1.5;
    this.px = this.L.start[0] * T + 8;
    this.py = this.L.start[1] * T + 10;
    this.vx = this.vy = 0;
    this.projs = [];
    this.walker.cancel();
    this.spawn();
    this.cb.onHearts(this.hearts);
  }

  private damage(e: Enemy, n: number) {
    e.hp -= n;
    e.hurt = 0.3;
    sfx.hit();
    const d = Math.hypot(e.x - this.px, e.y - this.py) || 1;
    if (!SEA.includes(e.kind)) {
      const nx = e.x + ((e.x - this.px) / d) * 8;
      const ny = e.y + ((e.y - this.py) / d) * 8;
      if (FLYING[e.kind] || !this.land.boxHits(nx - 4, ny - 3, 8, 4)) (e.x = nx), (e.y = ny);
    }
    if (e.hp <= 0) {
      e.dead = true;
      e.deadAt = this.t;
      const drop = 1 + e.stolen;
      for (let i = 0; i < drop; i++) this.gems.push({ id: null, x: e.x + (i - drop / 2) * 6, y: e.y, taken: false });
      this.popups.push({ x: e.x, y: e.y - 14, at: this.t, text: e.stolen ? "GEMS BACK!" : "POOF!", col: "#ffffff" });
    }
  }

  private hurtPlayer(n: number, fromX: number, fromY: number, water: boolean) {
    if (this.invuln > 0 || this.fainted) return;
    const reduce = water ? Math.max(0, this.stats.boat - 1) : this.stats.armor;
    const dmg = Math.max(1, n - reduce);
    this.hearts = Math.max(0, this.hearts - dmg);
    const dx = this.px - fromX || 1;
    const dy = this.py - fromY;
    const d = Math.hypot(dx, dy) || 1;
    this.knock = { x: (dx / d) * 240, y: (dy / d) * 240 };
    this.invuln = 1.1;
    this.walker.cancel();
    sfx.hurt();
    this.cb.onHearts(this.hearts);
    if (this.hearts <= 0) {
      this.fainted = true;
      sfx.faint();
      this.cb.onFaint();
    }
  }

  // ------------------------------------------------------------ update
  // ---------------------------------------------------------------- friends in the world
  get remotes() {
    return this.crowd.remotes;
  }
  setRemote(r: Parameters<RemoteCrowd["set"]>[0]) {
    this.crowd.set(r);
  }
  removeRemote(id: string) {
    this.crowd.remove(id);
  }
  say(id: string, text: string) {
    this.crowd.say(id, text);
  }
  labels() {
    return this.crowd.labels({ id: this.myId, name: this.myName, x: this.px, y: this.py });
  }

  update(dt: number, move: { x: number; y: number }) {
    this.t += dt;
    this.crowd.update(dt);
    this.updateParticles(dt);
    if (this.fainted) return;
    this.invuln = Math.max(0, this.invuln - dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
    const manual = Math.abs(move.x) > 0.1 || Math.abs(move.y) > 0.1;
    if (manual) this.walker.cancel();
    const steer = manual ? move : this.walker.steer(this.px, this.py) ?? { x: 0, y: 0 };
    const ptx = Math.floor(this.px / T);
    const pty = Math.floor((this.py - 2) / T);
    this.boating = this.isWater(ptx, pty);
    this.onIce = this.g(ptx, pty) === Tt.Ice;
    const speed = this.boating ? 62 * (1 + 0.2 * this.stats.boat) : 78 * this.stats.speed;
    if (this.onIce && !this.walker.waypoints.length) {
      // slippery: you keep sliding and steer slowly
      this.vx += steer.x * 160 * dt;
      this.vy += steer.y * 160 * dt;
      const sp = Math.hypot(this.vx, this.vy);
      const max = speed * 1.35;
      if (sp > max) (this.vx *= max / sp), (this.vy *= max / sp);
      this.vx *= Math.pow(0.6, dt);
      this.vy *= Math.pow(0.6, dt);
    } else {
      this.vx = steer.x * speed;
      this.vy = steer.y * speed;
    }
    const kx = this.knock.x;
    const ky = this.knock.y;
    this.knock.x *= Math.pow(0.01, dt);
    this.knock.y *= Math.pow(0.01, dt);
    const np = this.grid.move(this.px, this.py, (this.vx + kx) * dt, (this.vy + ky) * dt);
    if (this.onIce) {
      if (np.x === this.px) this.vx = 0;
      if (np.y === this.py) this.vy = 0;
    }
    this.moving = Math.hypot(np.x - this.px, np.y - this.py) > 0.05;
    this.px = np.x;
    this.py = np.y;
    this.dir = facingFrom(manual || !this.onIce ? steer.x : this.vx, manual || !this.onIce ? steer.y : this.vy, this.dir);
    this.walkT = this.moving ? this.walkT + dt : 0;

    const sp = this.intensity === "gentle" ? 0.75 : this.intensity === "standard" ? 1 : 1.25;
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.hurt = Math.max(0, e.hurt - dt);
      e.cd -= dt;
      const dxp = this.px - e.x;
      const dyp = this.py - e.y;
      const dist = Math.hypot(dxp, dyp);
      const prevX = e.x;
      const prevY = e.y;
      if (PATROL.includes(e.kind)) {
        e.s += e.dir * 24 * sp * dt;
        if (e.s > e.s1) (e.s = e.s1), (e.dir = -1);
        if (e.s < e.s0) (e.s = e.s0), (e.dir = 1);
        const [x, y] = pointAt(e.pts, e.s);
        e.x = x;
        e.y = y;
      } else if (CHASE.includes(e.kind)) {
        let tx = e.goal[0];
        let ty = e.goal[1];
        const range = e.kind === "thief" ? 64 : 80;
        if (e.flee > 0) {
          e.flee -= dt;
          tx = e.x - dxp;
          ty = e.y - dyp;
        } else if (dist < range && !this.boating) {
          tx = this.px;
          ty = this.py;
        } else if (Math.hypot(tx - e.x, ty - e.y) < 4 || e.cd < -3) {
          e.goal = [e.home[0] + (Math.random() - 0.5) * 70, e.home[1] + (Math.random() - 0.5) * 50];
          e.cd = 0;
        }
        const d = Math.hypot(tx - e.x, ty - e.y) || 1;
        const v = (e.kind === "bat" ? 60 : e.kind === "thief" ? 44 : 52) * sp * (e.flee > 0 ? 1.4 : 1);
        const mx = ((tx - e.x) / d) * v * dt;
        const my = ((ty - e.y) / d) * v * dt;
        if (FLYING[e.kind]) (e.x += mx), (e.y += my);
        else {
          const np2 = this.land.move(e.x, e.y, mx, my);
          e.x = np2.x;
          e.y = np2.y;
        }
      } else if (SHOOT.includes(e.kind)) {
        if (dist < 120 && !this.boating) {
          const d = dist || 1;
          e.x += (dxp / d) * 40 * sp * dt;
          e.y += (dyp / d) * 40 * sp * dt;
          if (e.cd <= 0) {
            this.projs.push({ kind: "enemyfire", x: e.x, y: e.y - 10, vx: (dxp / d) * 95, vy: ((dyp + 10) / d) * 95, life: 1.6, dmg: 2, hostile: true });
            e.cd = 2.6 / sp;
          }
        } else {
          e.phase += dt;
          e.x = e.home[0] + Math.cos(e.phase * 0.8) * 30;
          e.y = e.home[1] + Math.sin(e.phase * 1.3) * 16;
        }
      } else if (e.kind === "shark") {
        e.phase += dt * 0.6 * sp;
        let nx = e.home[0] + Math.cos(e.phase) * 3 * T;
        let ny = e.home[1] + Math.sin(e.phase) * 2 * T;
        if (this.boating && dist < 70) {
          const d = dist || 1;
          nx = e.x + (dxp / d) * 50 * dt;
          ny = e.y + (dyp / d) * 50 * dt;
        }
        if (this.isWater(Math.floor(nx / T), Math.floor(ny / T))) (e.x = nx), (e.y = ny);
      } else if (e.kind === "pirate") {
        e.phase += dt * 0.35 * sp;
        const nx = e.home[0] + Math.sin(e.phase) * 4 * T;
        if (this.isWater(Math.floor(nx / T), Math.floor(e.y / T))) e.x = nx;
        if (dist < 130 && e.cd <= 0 && this.boating) {
          const d = dist || 1;
          this.projs.push({ kind: "cannon", x: e.x, y: e.y - 8, vx: (dxp / d) * 110, vy: (dyp / d) * 110, life: 1.6, dmg: 3, hostile: true });
          e.cd = 2.8 / sp;
        }
      }
      e.face = facingFrom(e.x - prevX, e.y - prevY, e.face);

      // contact damage
      const water = SEA.includes(e.kind);
      if (water !== this.boating) continue;
      const reach = e.kind === "pirate" ? 18 : 11;
      if (dist < reach && this.invuln <= 0) {
        if (e.kind === "thief" && e.flee <= 0) {
          e.flee = 2.5;
          this.cb.onSteal(2);
          e.stolen += 2;
          this.popups.push({ x: this.px, y: this.py - 30, at: this.t, text: "-2 GEMS!", col: "#f04848" });
        }
        this.hurtPlayer(DMG[e.kind], e.x, e.y, water);
      }
    }

    for (const p of this.projs) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const tx = Math.floor(p.x / T);
      const ty = Math.floor((p.y + 8) / T);
      const gt = this.g(tx, ty);
      if (gt === Tt.Wall || (this.land.isSolid(tx, ty) && gt !== Tt.Water && gt !== Tt.Lava)) p.life = 0;
      if (p.hostile) {
        if (Math.hypot(p.x - this.px, p.y - (this.py - 8)) < 9) {
          this.hurtPlayer(p.dmg, p.x, p.y, p.kind === "cannon");
          p.life = 0;
        }
      } else {
        for (const e of this.enemies) {
          if (e.dead) continue;
          const ey = e.y - 7 - (FLYING[e.kind] ?? 0);
          if (Math.hypot(p.x - e.x, p.y - ey) < (e.kind === "pirate" ? 18 : 10)) {
            this.damage(e, p.dmg);
            p.life = 0;
            break;
          }
        }
      }
    }
    this.projs = this.projs.filter((p) => p.life > 0);

    for (const g of this.gems) {
      if (!g.taken && Math.abs(g.x - this.px) < 10 && Math.abs(g.y - this.py) < 12) {
        g.taken = true;
        this.popups.push({ x: g.x, y: g.y - 10, at: this.t, text: "+1", col: "#fcc838" });
        sfx.gem();
        this.cb.onGem(g.id);
      }
    }
    this.popups = this.popups.filter((p) => this.t - p.at < 0.9);

    for (const f of this.folk) {
      const d = Math.hypot(f.goal[0] - f.x, f.goal[1] - f.y);
      if (d < 3) {
        const route = this.routes[Math.floor(Math.random() * this.routes.length)];
        const [gx, gy] = pointAt(route, Math.random() * polyLen(route));
        f.goal = [f.x + Math.max(-60, Math.min(60, gx - f.x)), f.y + Math.max(-40, Math.min(40, gy - f.y))];
      }
      const nd = d || 1;
      const np3 = this.land.move(f.x, f.y, ((f.goal[0] - f.x) / nd) * 22 * dt, ((f.goal[1] - f.y) / nd) * 22 * dt);
      if (np3.x === f.x && np3.y === f.y) f.goal = [f.x, f.y];
      f.face = facingFrom(np3.x - f.x, np3.y - f.y, f.face);
      f.walkT += dt;
      f.x = np3.x;
      f.y = np3.y;
    }

    // what's nearby?
    const tx = Math.floor(this.px / T);
    const ty = Math.floor((this.py - 2) / T);
    let near: Near = null;
    this.L.nodes.forEach((n, i) => {
      const [dx, dy] = n.door;
      if ((ty === dy || ty === dy + 1) && Math.abs(tx - dx) <= 1) near = { type: "house", i };
    });
    const [sx, sy] = this.L.shop;
    if (!near && (ty === sy || ty === sy + 1) && Math.abs(tx - sx) <= 1) near = { type: "shop" };
    if (!near) {
      const f = this.folk.find((p) => Math.hypot(p.x - this.px, p.y - this.py) < 24);
      if (f) near = { type: "npc", text: f.say };
    }
    const key = (n: Near) => (n ? JSON.stringify(n) : "");
    if (key(near) !== key(this.near)) {
      this.near = near;
      this.cb.onNear(near);
    }
  }

  // ------------------------------------------------------------ weather
  private updateParticles(dt: number) {
    const w = this.L.weather;
    if (this.still || w === "none") {
      this.particles = [];
      return;
    }
    const want = w === "snow" ? 70 : w === "rain" ? 90 : w === "fireflies" ? 26 : w === "embers" ? 40 : w === "dust" ? 30 : 9;
    while (this.particles.length < want) {
      this.particles.push({ x: Math.random() * 480, y: Math.random() * 300, vx: 0, vy: 0, k: Math.random() });
    }
    for (const p of this.particles) {
      if (w === "snow") (p.vx = Math.sin(this.t + p.k * 9) * 8), (p.vy = 14 + p.k * 10);
      else if (w === "rain") (p.vx = -30), (p.vy = 220 + p.k * 40);
      else if (w === "leaves" || w === "petals") (p.vx = 14 + Math.sin(this.t * 2 + p.k * 7) * 10), (p.vy = 10 + p.k * 6);
      else if (w === "embers") (p.vx = Math.sin(this.t * 3 + p.k * 5) * 6), (p.vy = -16 - p.k * 12);
      else (p.vx = Math.sin(this.t * 0.7 + p.k * 11) * 6), (p.vy = Math.cos(this.t * 0.9 + p.k * 13) * 5);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > 300) (p.y -= 310), (p.x = Math.random() * 480);
      if (p.y < -10) (p.y += 310), (p.x = Math.random() * 480);
      if (p.x > 490) p.x -= 500;
      if (p.x < -10) p.x += 500;
    }
  }

  private drawWeather(c: Ctx, W: number, H: number, t: number) {
    const w = this.L.weather;
    if (!this.particles.length) return;
    const sx = W / 480;
    const sy = H / 300;
    for (const p of this.particles) {
      const x = Math.round(p.x * sx);
      const y = Math.round(p.y * sy);
      if (w === "snow") {
        c.fillStyle = "rgba(255,255,255,0.9)";
        const sz = p.k > 0.7 ? 2 : 1;
        c.fillRect(x, y, sz, sz);
      } else if (w === "rain") {
        c.fillStyle = "rgba(200,220,255,0.55)";
        c.fillRect(x, y, 1, 5);
      } else if (w === "leaves" || w === "petals") {
        const s = sheet(w === "petals" ? "leafPink" : "leaf");
        const f = Math.floor(t * 6 + p.k * 9) % 9;
        c.drawImage(s, f * 8, 0, 8, 7, x, y, 8, 7);
      } else if (w === "embers") {
        c.fillStyle = p.k > 0.5 ? "#ffd04a" : "#ff7a2c";
        c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 6 + p.k * 20);
        c.fillRect(x, y, p.k > 0.8 ? 2 : 1, p.k > 0.8 ? 2 : 1);
        c.globalAlpha = 1;
      } else if (w === "fireflies") {
        const a = 0.5 + 0.5 * Math.sin(t * 2.5 + p.k * 30);
        const gr = c.createRadialGradient(x, y, 0, x, y, 6);
        gr.addColorStop(0, `rgba(255,250,170,${0.55 * a})`);
        gr.addColorStop(1, "rgba(255,250,170,0)");
        c.fillStyle = gr;
        c.fillRect(x - 6, y - 6, 12, 12);
        c.fillStyle = `rgba(255,255,220,${a})`;
        c.fillRect(x, y, 1, 1);
      } else {
        c.fillStyle = "rgba(255,235,200,0.35)";
        c.fillRect(x, y, 1, 1);
      }
    }
  }

  // ------------------------------------------------------------ drawing
  draw(c: Ctx, W: number, H: number, t: number) {
    this.t = t;
    this.viewW = W;
    this.viewH = H;
    const worldW = this.L.cols * T;
    const worldH = this.L.rows * T;
    this.camX = Math.round(Math.max(0, Math.min(worldW - W, this.px - W / 2)));
    this.camY = Math.round(Math.max(0, Math.min(worldH - H, this.py - 8 - H / 2)));
    if (worldW < W) this.camX = Math.round((worldW - W) / 2);
    const cx = this.camX;
    const cy = this.camY;
    const skin = this.skin;

    rect(c, 0, 0, W, H, skin.bg);
    if (!this.groundCanvas) this.groundCanvas = this.paintGround();
    c.drawImage(this.groundCanvas, -cx, -cy);
    this.drawWaterShine(c, W, H, t);

    type D = { y: number; draw: () => void };
    const list: D[] = [];
    const vis = (x: number, y: number, m = 64) => x - cx > -m && x - cx < W + m && y - cy > -m && y - cy < H + m * 2;
    for (const d of this.L.decor) {
      const x = d.x * T + 8;
      const y = d.y * T + 14;
      if (!vis(x, y)) continue;
      list.push({ y, draw: () => drawDecor(c, skin, d.id, x - cx, y - cy, d.flip) });
    }
    // shop
    {
      const [sx, sy] = this.L.shop;
      const x = sx * T + 8;
      const y = sy * T;
      if (vis(x, y, 120)) {
        list.push({
          y,
          draw: () => {
            drawBuilding(c, skin, "shop", x - cx, y - cy);
            sign(c, "SHOP", x - cx, y - 54 - cy, "#fcc838");
          },
        });
      }
    }
    {
      const [gx, gy] = this.L.sign;
      list.push({ y: gy * T + 14, draw: () => drawSignpost(c, gx * T + 8 - cx, gy * T + 14 - cy, skin.name.toUpperCase()) });
    }
    for (const [tx, ty] of this.L.torches) {
      const x = tx * T + 8;
      const y = ty * T + 14;
      if (!vis(x, y)) continue;
      list.push({ y, draw: () => this.drawTorch(c, x - cx, y - cy, t) });
    }
    this.houses.forEach((h, i) => {
      const n = this.L.nodes[i];
      if (!n) return;
      const [dx, dy] = n.door;
      const x = dx * T + 8;
      const y = dy * T;
      const [bw, bh] = buildingSize(n.building);
      if (!vis(x, y, 140)) return;
      if (h.gate) {
        list.push({ y, draw: () => this.drawGate(c, h, x - cx, y - cy, t) });
        if (h.state === "open") drawArrow(c, x - cx, y - 52 - cy + (this.still ? 0 : Math.round(Math.sin(t * 4) * 2)));
        return;
      }
      list.push({
        y,
        draw: () => {
          drawBuilding(c, skin, n.building, x - cx, y - cy);
          // house number plaque on the roof
          const px = x - cx;
          const py = y - bh * T - cy + 4;
          rect(c, px - 6, py - 1, 13, 10, "#1a1620");
          rect(c, px - 5, py, 11, 8, h.state === "completed" ? "#fcc838" : "#f4e4c4");
          text(c, String(h.number), px + 1, py + 7, "#1a1620");
          if (h.state === "locked") drawPadlock(c, x - cx, y - 14 - cy);
          void bw;
        },
      });
      // lantern by the door: lit when the quest is done
      const lx = x + (bw * T) / 2 + 2;
      const ly = y + 10;
      list.push({ y: ly, draw: () => this.drawLantern(c, lx - cx, ly - cy, h.state, t) });
      const npc = NPCS[h.host];
      if (npc) {
        const nx = x - (bw * T) / 2 - 4;
        const ny = y + 12;
        if (!this.land.isSolid(Math.floor(nx / T), Math.floor((ny - 2) / T)) || this.L.freeBoat) {
          const face: Dir = Math.hypot(nx - this.px, ny - this.py) < 48 ? facingFrom(this.px - nx, this.py - ny, "down") : "down";
          list.push({ y: ny, draw: () => drawChar(c, npc, nx - cx, ny - cy, face, 0) });
        }
      }
    });
    for (const g of this.gems) {
      if (g.taken || !vis(g.x, g.y)) continue;
      list.push({ y: g.y, draw: () => drawGem(c, g.x - cx, g.y - cy, g.id ?? "x1", t, this.still) });
    }
    for (const f of this.folk) {
      if (!vis(f.x, f.y)) continue;
      const frame = !this.still ? [1, 0, 2, 0][Math.floor(f.walkT * 6) % 4] : 0;
      list.push({ y: f.y, draw: () => drawChar(c, f.look, f.x - cx, f.y - cy, f.face, frame) });
    }
    for (const e of this.enemies) {
      if (!vis(e.x, e.y)) continue;
      if (e.dead) {
        const k = t - e.deadAt;
        if (k < 0.5) {
          list.push({
            y: e.y,
            draw: () => {
              const s = sheet("smoke");
              const fw = 40;
              const f = Math.min(8, Math.floor(k * 18));
              c.drawImage(s, f * fw, 0, fw, 40, Math.round(e.x - cx - 20), Math.round(e.y - cy - 30), fw, 40);
            },
          });
        }
        continue;
      }
      const hurt = e.hurt > 0;
      list.push({
        y: e.y + (FLYING[e.kind] ? 2 : 0),
        draw: () => {
          const x = e.x - cx;
          const y = e.y - cy;
          drawMob(c, e.kind, x, y, e.face, t + e.phase, hurt, this.still, skin.grade);
          if (e.kind === "thief" && e.stolen) text(c, `${e.stolen}`, x, y - 24, "#fcc838", 7);
          if (e.hp < HP[e.kind]) {
            const w2 = 14;
            rect(c, x - w2 / 2, y + 3, w2, 2, "#1a1620");
            rect(c, x - w2 / 2, y + 3, (w2 * Math.max(0, e.hp)) / HP[e.kind], 2, "#f04848");
          }
        },
      });
    }
    const frame = this.moving && !this.still && !this.boating && !this.onIce ? [1, 0, 2, 0][Math.floor(this.walkT * 8) % 4] : 0;
    // the landing page's showreel flies a camera over the world with nobody in it
    if (!this.showcase)
    list.push({
      y: this.py,
      draw: () => {
        const x = this.px - cx;
        const y = this.py - cy;
        if (this.boating) drawBoat(c, x, y, this.stats.boat, this.dir, t, this.still);
        const lift = this.boating ? 5 : 0;
        drawChar(c, this.look, x, y - lift, this.dir, frame, this.invuln > 0 ? 0.55 : 1, this.gear, this.held(t));
        const k = (t - this.slashT) / 0.22;
        if (k >= 0 && k < 1) drawSlashFx(c, x + (this.dir === "right" ? 8 : this.dir === "left" ? -8 : 0), y - lift + (this.dir === "down" ? 6 : this.dir === "up" ? -10 : -2), this.dir, k);
      },
    });
    list.push(...this.crowd.entries(c, cx, cy, this.still));
    list.sort((a, b) => a.y - b.y);
    for (const d of list) d.draw();

    for (const p of this.projs) drawProjectile(c, p.kind, p.x - cx, p.y - cy, p.vx, p.vy, t);

    if (this.L.dark) this.drawDarkness(c, W, H, t);
    this.drawWeather(c, W, H, t);

    // overlays
    this.houses.forEach((h, i) => {
      const n = this.L.nodes[i];
      if (!n) return;
      const [dx, dy] = n.door;
      const [bw, bh] = buildingSize(n.building);
      const nx = dx * T + 8 - (bw * T) / 2 - 4;
      const ny = dy * T + 12;
      const npc = NPCS[h.host];
      if (npc && Math.hypot(nx - this.px, ny - this.py) < 40) bubble(c, npc.greeting, nx - cx, ny - 24 - cy);
      if (h.state === "open") drawArrow(c, dx * T + 8 - cx, dy * T - bh * T - 22 - cy + (this.still ? 0 : Math.round(Math.sin(t * 4) * 2)));
    });
    for (const f of this.folk) if (Math.hypot(f.x - this.px, f.y - this.py) < 40) bubble(c, f.say, f.x - cx, f.y - 26 - cy);
    if (this.near?.type === "house") {
      const [dx, dy] = this.doorOf(this.near.i);
      const h = this.houses[this.near.i];
      const go = h.gate ? (h.gate.kind === "race" ? "RACE!" : h.gate.kind === "battle" ? "FIGHT!" : "SET OFF") : "ENTER";
      sign(c, h.state === "locked" ? "LOCKED" : h.state === "completed" ? "PLAY AGAIN" : go, dx * T + 8 - cx, dy * T - 12 - cy - (h.gate ? 30 : 0), h.state === "locked" ? "#dcdcdc" : "#fcf0c8");
    }
    for (const p of this.popups) text(c, p.text, p.x - cx, p.y - cy - (t - p.at) * 20, p.col, 7);
    this.drawVignette(c, W, H);
  }

  /** What the hero holds right now (for drawing). */
  held(t: number): Held | null {
    if (this.boating) return null;
    const w = this.weapon;
    if (w === "bow" && this.stats.hasBow) {
      const k = (t - this.shotT) / 0.25;
      return { kind: "bow", level: 1, swing: k >= 0 && k < 1 ? k : null };
    }
    if (w === "magic" && this.stats.magic > 0) {
      const k = (t - this.shotT) / 0.25;
      return { kind: "magic", level: this.stats.magic, swing: k >= 0 && k < 1 ? k : null };
    }
    const k = (t - this.slashT) / 0.22;
    return { kind: "sword", level: this.stats.swordDamage, swing: k >= 0 && k < 1 ? k : null };
  }

  /** A level gate (racing arenas, adventure chapters): the pack's torii with flags and what waits inside. */
  private drawGate(c: Ctx, h: WorldHouse, x: number, y: number, t: number) {
    const g = h.gate!;
    const skin = this.skin;
    drawDecor(c, skin, "torii", x, y - 2);
    drawFlag(c, x - 22, y + 2, g.kind === "race" ? "red" : "blue", t, this.still);
    drawFlag(c, x + 22, y + 2, g.kind === "race" ? "yellow" : "blue", t, this.still);
    // what's inside, standing in the gateway
    const px = x;
    const py = y - 2;
    const bob = this.still ? 0 : Math.round(Math.sin(t * 3 + h.number) * 1);
    const show = g.show;
    if (g.mob) {
      // a War Era stadium: its boss waits in the gateway
      c.save();
      c.translate(px, py);
      c.scale(1.5, 1.5);
      drawMob(c, g.mob, 0, 0, "down", t, false, this.still, skin.grade);
      c.restore();
    } else if (show === "car") drawKart(c, px, py, "down", "#f04848");
    else if (show === "boat") drawBoat(c, px, py - 2, 2, "down", t, this.still);
    else if (show === "horse") drawHorse(c, px, py, "left", this.still ? 0 : Math.floor(t * 3) % 2);
    else if (show === "flag" || show === "rally") {
      drawKart(c, px - 6, py, "down", "#3c7cf0");
      if (show === "rally") drawHorse(c, px + 8, py, "left", 0);
    } else if (show === "zombie") drawMob(c, "zombie", px, py, "down", t, false, this.still, skin.grade);
    else if (show === "knight") drawMob(c, "knight", px, py, "down", t, false, this.still, skin.grade);
    else if (show === "dragon") drawMob(c, "dragon", px, py - 4, "down", t, false, this.still, skin.grade);
    else if (show === "chest") drawChest(c, px, py, h.state === "completed");
    else {
      const hue = this.still ? 280 : (t * 40) % 360;
      c.fillStyle = `hsl(${hue},90%,70%)`;
      c.beginPath();
      c.arc(px, py - 10 + bob, 5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#ffffff";
      c.fillRect(px - 1, py - 11 + bob, 2, 2);
    }
    // level number plaque on the crossbeam
    const qy = y - 34;
    rect(c, x - 6, qy - 1, 13, 10, "#1a1620");
    rect(c, x - 5, qy, 11, 8, h.state === "completed" ? "#fcc838" : "#f4e4c4");
    text(c, String(h.number), x + 1, qy + 7, "#1a1620");
    if (h.state === "locked") drawPadlock(c, x, y - 14);
    else if (h.state === "completed") sparkleStar(c, x + 14, qy + 2, t, this.still);
  }

  private drawLantern(c: Ctx, x: number, y: number, state: HouseState, t: number) {
    const lit = state === "completed";
    if (lit || state === "open") {
      const a = this.still ? 0.45 : 0.38 + Math.sin(t * 3 + x) * 0.07;
      const r = lit ? 26 : 14;
      const gr = c.createRadialGradient(x, y - 22, 0, x, y - 22, r);
      gr.addColorStop(0, lit ? `rgba(255,210,90,${a})` : `rgba(255,240,190,${a * 0.7})`);
      gr.addColorStop(1, "rgba(255,210,90,0)");
      c.fillStyle = gr;
      c.fillRect(x - r, y - 22 - r, r * 2, r * 2);
    }
    drawDecor(c, this.skin, "lamp", x, y);
    if (!lit) {
      c.fillStyle = "rgba(20,20,40,0.45)";
      c.fillRect(Math.round(x) - 1, Math.round(y) - 24, 4, 5);
    }
  }

  private drawTorch(c: Ctx, x: number, y: number, t: number) {
    rect(c, x - 1, y - 14, 3, 14, "#5a3a22");
    rect(c, x - 2, y - 16, 5, 3, "#3a2416");
    const s = sheet("fire");
    const fw = 12;
    const f = this.still ? 0 : Math.floor(t * 10 + x) % Math.max(1, Math.floor(s.width / fw));
    c.drawImage(s, f * fw, 0, fw, 12, Math.round(x - 6), Math.round(y - 27), fw, 12);
  }

  private drawDarkness(c: Ctx, W: number, H: number, t: number) {
    if (!this.dark || this.dark.width !== W || this.dark.height !== H) this.dark = makeCanvas(W, H);
    const d = this.dark.getContext("2d")!;
    d.globalCompositeOperation = "source-over";
    d.clearRect(0, 0, W, H);
    d.fillStyle = "rgba(10,6,18,0.86)";
    d.fillRect(0, 0, W, H);
    d.globalCompositeOperation = "destination-out";
    const hole = (x: number, y: number, r: number, a = 1) => {
      const gr = d.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(0,0,0,${a})`);
      gr.addColorStop(0.6, `rgba(0,0,0,${a * 0.75})`);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      d.fillStyle = gr;
      d.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const flick = this.still ? 0 : Math.sin(t * 9) * 2;
    hole(this.px - this.camX, this.py - 8 - this.camY, 78 + flick);
    for (const [tx, ty] of this.L.torches) hole(tx * T + 8 - this.camX, ty * T - 8 - this.camY, 54 + flick);
    this.houses.forEach((h, i) => {
      const n = this.L.nodes[i];
      if (n && h.state === "completed") hole(n.door[0] * T + 8 - this.camX, n.door[1] * T - 16 - this.camY, 64);
    });
    for (const p of this.projs) hole(p.x - this.camX, p.y - this.camY, 30, 0.8);
    c.drawImage(this.dark, 0, 0);
    // warm torch tint
    c.save();
    c.globalCompositeOperation = "soft-light";
    c.fillStyle = "rgba(255,150,60,0.18)";
    c.fillRect(0, 0, W, H);
    c.restore();
  }

  private vign: HTMLCanvasElement | null = null;
  private drawVignette(c: Ctx, W: number, H: number) {
    if (!this.vign || this.vign.width !== W || this.vign.height !== H) {
      this.vign = makeCanvas(W, H);
      const v = this.vign.getContext("2d")!;
      const gr = v.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
      gr.addColorStop(0, "rgba(20,10,30,0)");
      gr.addColorStop(1, "rgba(20,10,30,0.32)");
      v.fillStyle = gr;
      v.fillRect(0, 0, W, H);
    }
    c.drawImage(this.vign, 0, 0);
  }

  private drawWaterShine(c: Ctx, W: number, H: number, t: number) {
    if (this.still) return;
    const x0 = Math.max(0, Math.floor(this.camX / T));
    const y0 = Math.max(0, Math.floor(this.camY / T));
    for (let y = y0; y < Math.min(this.L.rows, y0 + Math.ceil(H / T) + 1); y++)
      for (let x = x0; x < Math.min(this.L.cols, x0 + Math.ceil(W / T) + 1); x++) {
        const g = this.g(x, y);
        if (g !== Tt.Water && g !== Tt.Lava && g !== Tt.Ice) continue;
        if ((x * 7 + y * 13) % 5 !== 0) continue;
        const sx = x * T - this.camX;
        const sy = y * T - this.camY;
        const ph = (t * (g === Tt.Lava ? 1.2 : 0.8) + x * 0.37 + y * 0.61) % 3;
        if (ph > 1) continue;
        const col = g === Tt.Lava ? "rgba(255,240,140,0.9)" : "rgba(255,255,255,0.75)";
        c.fillStyle = col;
        const len = Math.round(2 + Math.sin(ph * Math.PI) * 3);
        c.fillRect(sx + 4 + ((x * 5) % 6), sy + 5 + ((y * 3) % 6), len, 1);
      }
  }

  private paintGround(): HTMLCanvasElement {
    const L = this.L;
    const skin = this.skin;
    const cv = makeCanvas(L.cols * T, L.rows * T);
    const c = cv.getContext("2d")!;
    const r = rng(7);
    const g = (x: number, y: number) => {
      const cx2 = Math.max(0, Math.min(L.cols - 1, x));
      const cy2 = Math.max(0, Math.min(L.rows - 1, y));
      return L.ground[cy2 * L.cols + cx2] as Tt;
    };
    const gGround = gradeFor(skin, skin.ground.sheet);
    const gWater = gradeFor(skin, skin.water.sheet);
    const gLava: Grade = { ...gradeFor(skin, "water"), lava: true };
    const lavaWorld = this.world.biome === "volcano";
    const wet = (x: number, y: number) => {
      const k = g(x, y);
      return k === Tt.Water || (k === Tt.Bridge && !lavaWorld);
    };
    const hot = (x: number, y: number) => {
      const k = g(x, y);
      return k === Tt.Lava || (k === Tt.Bridge && lavaWorld);
    };
    const pathy = (x: number, y: number) => g(x, y) === Tt.Path;
    const notPath = (x: number, y: number) => g(x, y) !== Tt.Path;
    const icy = (x: number, y: number) => g(x, y) === Tt.Ice;
    const plank = sheet("water", NEUTRAL_PLANK);

    for (let y = 0; y < L.rows; y++)
      for (let x = 0; x < L.cols; x++) {
        const t = g(x, y);
        const X = x * T;
        const Y = y * T;
        const v = Math.floor(r() * 1000);
        // base ground
        if (skin.groundInner) {
          if (t === Tt.Path) paintBlobFill(c, skin.ground, gGround, v, X, Y);
          else paintBlobTile(c, skin.ground, gGround, notPath, x, y, X, Y);
        } else paintBlobFill(c, skin.ground, gGround, v, X, Y);

        if (t === Tt.Path && !skin.groundInner && skin.path) paintBlobTile(c, skin.path, gradeFor(skin, skin.path.sheet), pathy, x, y, X, Y);
        else if (t === Tt.Water || (t === Tt.Bridge && !lavaWorld)) paintBlobTile(c, skin.water, gWater, wet, x, y, X, Y);
        else if (t === Tt.Lava || (t === Tt.Bridge && lavaWorld)) {
          paintBlobTile(c, skin.water, gLava, hot, x, y, X, Y);
          if (t === Tt.Lava && hot(x - 1, y) && hot(x + 1, y) && hot(x, y - 1) && hot(x, y + 1)) {
            // molten texture: dark crust plates and bright cracks
            const k = v;
            rect(c, X + (k % 9), Y + ((k >> 3) % 9), 5, 3, "#d8541c");
            rect(c, X + ((k >> 2) % 10), Y + ((k >> 5) % 11), 4, 2, "#b83a14");
            rect(c, X + ((k >> 4) % 12), Y + ((k >> 1) % 13), 3, 1, "#fff09a");
            if (k % 3 === 0) rect(c, X + ((k >> 6) % 12), Y + ((k >> 7) % 12), 2, 2, "#ffd24a");
          }
        }
        else if (t === Tt.Ice && skin.ice) paintBlobTile(c, skin.ice, gradeFor(skin, skin.ice.sheet), icy, x, y, X, Y);
        else if (t === Tt.Wall) this.paintWall(c, x, y, X, Y, g, v);

        if (t === Tt.Bridge) {
          // planks run across the bridge: compare how far the bridge stretches each way
          const run = (dx: number, dy: number) => {
            let n = 0;
            while (n < 6 && g(x + dx * (n + 1), y + dy * (n + 1)) === Tt.Bridge) n++;
            return n;
          };
          const horiz = run(1, 0) + run(-1, 0) > run(0, 1) + run(0, -1);
          if (horiz) {
            c.save();
            c.translate(X, Y + T);
            c.rotate(-Math.PI / 2);
            c.drawImage(plank, 16, 12 * 16, 16, 16, 0, 0, 16, 16);
            c.restore();
            if (g(x, y - 1) !== Tt.Bridge) rect(c, X, Y, T, 2, "#5a3218");
            if (g(x, y + 1) !== Tt.Bridge) rect(c, X, Y + T - 2, T, 2, "#5a3218");
          } else {
            c.drawImage(plank, 16, 12 * 16, 16, 16, X, Y, 16, 16);
            if (g(x - 1, y) !== Tt.Bridge) rect(c, X, Y, 2, T, "#5a3218");
            if (g(x + 1, y) !== Tt.Bridge) rect(c, X + T - 2, Y, 2, T, "#5a3218");
          }
        }
      }
    return cv;
  }

  private paintWall(c: Ctx, x: number, y: number, X: number, Y: number, g: (x: number, y: number) => Tt, v: number) {
    const skin = this.skin;
    if (this.world.biome === "maze") {
      // a clipped hedge: leafy top, darker face where it meets the path
      const s = sheet("floor", skin.grade);
      c.drawImage(s, 11 * 16, 12 * 16, 16, 16, X, Y, 16, 16);
      rect(c, X, Y, 16, 16, "rgba(20,70,30,0.35)");
      if (g(x, y + 1) !== Tt.Wall) {
        rect(c, X, Y + 10, 16, 6, "#2c5a26");
        for (let i = 0; i < 16; i += 3) rect(c, X + i + (v % 2), Y + 11 + ((i + v) % 3), 1, 1, "#4a8a3a");
        rect(c, X, Y + 15, 16, 1, "#16301a");
      }
      if (g(x, y - 1) !== Tt.Wall) rect(c, X, Y, 16, 1, "#8ad06a");
      if ((x * 31 + y * 17) % 23 === 0) rect(c, X + 6, Y + 4, 2, 2, "#f27fb4");
      return;
    }
    // cave rock: cliff faces where the rock meets open floor, dark rock above
    const rel = sheet("relief", skin.grade);
    const col = 4 + ((x * 7 + y) % 3);
    if (g(x, y + 1) !== Tt.Wall) c.drawImage(rel, col * 16, 7 * 16, 16, 16, X, Y, 16, 16);
    else if (g(x, y + 2) !== Tt.Wall) c.drawImage(rel, col * 16, 6 * 16, 16, 16, X, Y, 16, 16);
    else {
      rect(c, X, Y, 16, 16, "#2a2028");
      if (v % 4 === 0) rect(c, X + (v % 11), Y + ((v >> 3) % 12), 3, 2, "#3a2e36");
      if (v % 7 === 0) rect(c, X + ((v >> 2) % 12), Y + ((v >> 4) % 13), 2, 1, "#4a3c40");
    }
  }
}

const NEUTRAL_PLANK: Grade = { hue: 0, sat: 1, light: 1 };

export function polyLen(pts: [number, number][]) {
  let n = 0;
  for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return n;
}
export function pointAt(pts: [number, number][], s: number): [number, number] {
  if (!pts.length) return [0, 0];
  let rem = Math.max(0, s);
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const l = Math.hypot(bx - ax, by - ay) || 1;
    if (rem <= l) return [ax + ((bx - ax) * rem) / l, ay + ((by - ay) * rem) / l];
    rem -= l;
  }
  return pts[pts.length - 1];
}
