// Race engine for racing-arena quests: track, racers, rivals, obstacles, boost pads and gems.
// Drawing lives in game/render/race-art.ts.
// No React and no runtime imports, so it can be play-tested headlessly with Node.

import type { RaceDef, Spot, Vehicle, Zone } from "@/content/races";

export const ARENA_W = 1000;
export const ARENA_H = 620;

export type RaceIntensity = "gentle" | "standard" | "challenge";
/** Rival top speeds as a share of yours: slowest and fastest. */
const RIVAL_PACE: Record<RaceIntensity, [number, number]> = { gentle: [0.7, 0.82], standard: [0.8, 0.93], challenge: [0.88, 1] };
const RIVAL_COLORS = ["#3c7cf0", "#40b860", "#a050d8", "#f09030", "#38b8b0"];
const HIT = 17; // racer + obstacle radius
const PAD = 18; // racer + boost pad radius
const GRAB = 20; // racer + gem radius

export interface TrackPoint {
  x: number;
  y: number;
  nx: number;
  ny: number;
}

export interface Placed {
  x: number;
  y: number;
  idx: number;
  /** Offset across the track in arena pixels. */
  off: number;
  angle: number;
  taken?: boolean;
}

export interface Racer {
  name: string;
  color: string;
  player: boolean;
  x: number;
  y: number;
  angle: number;
  speed: number;
  vx: number;
  vy: number;
  idx: number;
  progress: number;
  lane: number;
  pace: number;
  /** How often this rival notices an obstacle in time (0 to 1). */
  care: number;
  vehicle: Vehicle;
  boost: number;
  stun: number;
  done: boolean;
  finishTime: number;
  stride: number;
  trail: { x: number; y: number; age: number }[];
}

export type RaceEvent = { type: "gem" } | { type: "bump" } | { type: "boost" } | { type: "zone"; vehicle: Vehicle } | { type: "finish" };

/**
 * Screen-direction controls, like walking on the world map: hold a direction (arrow keys, WASD or the
 * thumbstick) and your ride turns to head that way and speeds up.
 */
export interface Controls {
  /** Where you want to go on screen (-1..1 each); zero when nothing is held. */
  mx: number;
  my: number;
  /** Slow down (Space or the Slow button). */
  brake: boolean;
  /** Easy drive: keep going on your own when nothing is held. */
  auto: boolean;
}

// ---------------------------------------------------------------- track helpers
export function buildTrack(ctrl: [number, number][]): TrackPoint[] {
  const pts: { x: number; y: number }[] = [];
  const m = ctrl.length;
  for (let i = 0; i < m; i++) {
    const p0 = ctrl[(i - 1 + m) % m];
    const p1 = ctrl[i];
    const p2 = ctrl[(i + 1) % m];
    const p3 = ctrl[(i + 2) % m];
    const steps = Math.max(8, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 6));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      pts.push({ x: f(p0[0], p1[0], p2[0], p3[0]), y: f(p0[1], p1[1], p2[1], p3[1]) });
    }
  }
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: p.x, y: p.y, nx: -(b.y - a.y) / len, ny: (b.x - a.x) / len };
  });
}

/** Direction of travel at a track point (the normal turned back a quarter). */
const heading = (p: TrackPoint) => Math.atan2(-p.nx, p.ny);

/** Nearest track sample, searching only near the last one so crossings (figure eights) never confuse it. */
function nearest(track: TrackPoint[], x: number, y: number, hint: number) {
  const n = track.length;
  let best = hint;
  let bd = Infinity;
  for (let k = -30; k <= 30; k++) {
    const i = (((hint + k) % n) + n) % n;
    const d = (track[i].x - x) ** 2 + (track[i].y - y) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return { idx: best, dist: Math.sqrt(bd) };
}

/** Steps along the lap from a to b (0 to n-1). */
const ahead = (a: number, b: number, n: number) => (((b - a) % n) + n) % n;

// ---------------------------------------------------------------- simulation
export class RaceSim {
  readonly def: RaceDef;
  readonly track: TrackPoint[];
  readonly n: number;
  readonly half: number;
  readonly laps: number;
  readonly racers: Racer[];
  readonly obstacles: Placed[];
  readonly boosts: Placed[];
  readonly gems: Placed[];
  /** Zone index for every track sample. */
  private readonly zoneOf: number[];
  phase: "ready" | "count" | "race" | "done" = "ready";
  count = 3;
  time = 0;
  gemsTaken = 0;
  /** Things that happened this step, for sounds and messages. Drained by the UI. */
  events: RaceEvent[] = [];

  constructor(def: RaceDef, intensity: RaceIntensity, names: string[], random: () => number = Math.random) {
    this.def = def;
    this.track = buildTrack(def.track);
    this.n = this.track.length;
    this.half = def.width / 2;
    this.laps = def.laps ?? (intensity === "gentle" ? 2 : 3);
    const zones = [...def.zones].sort((a, b) => a.from - b.from);
    this.zoneOf = this.track.map((_, i) => {
      let z = 0;
      zones.forEach((zone, k) => i / this.n >= zone.from && (z = k));
      return def.zones.indexOf(zones[z]);
    });
    const place = (s: Spot): Placed => {
      const idx = Math.round(s.at * this.n) % this.n;
      const p = this.track[idx];
      const off = s.lane * this.half * 0.85;
      return { x: p.x + p.nx * off, y: p.y + p.ny * off, idx, off, angle: heading(p) };
    };
    this.obstacles = def.obstacles.map(place);
    this.boosts = def.boosts.map(place);
    this.gems = def.gems.map(place);

    // rivals: evenly spread paces, shuffled, a little faster on harder arenas
    const [lo, hi] = RIVAL_PACE[intensity];
    const paces = Array.from({ length: def.rivals }, (_, i) => Math.min(1.06, (lo + ((hi - lo) * i) / Math.max(1, def.rivals - 1)) * def.pace)).sort(() => random() - 0.5);
    const pool = names.length ? names : ["Ash", "Nova", "Sky", "Iri", "Opal"];
    const slots = def.rivals + 1;
    const me = Math.min(def.grid, slots - 1);
    let rival = 0;
    this.racers = Array.from({ length: slots }, (_, slot) => {
      const row = Math.floor(slot / 2);
      const idx = this.n - 10 - row * 16;
      const p = this.track[idx];
      const off = (slot % 2 ? 0.22 : -0.22) * def.width;
      const player = slot === me;
      const k = player ? -1 : rival++;
      return {
        name: player ? "You" : pool[(k * 3 + 1) % pool.length],
        color: player ? "#f04848" : RIVAL_COLORS[k % RIVAL_COLORS.length],
        player,
        x: p.x + p.nx * off,
        y: p.y + p.ny * off,
        angle: heading(p),
        speed: 0,
        vx: 0,
        vy: 0,
        idx,
        progress: idx - this.n,
        lane: (random() - 0.5) * this.half * 0.8,
        pace: player ? 1 : paces[k],
        care: player ? 1 : 0.75 + random() * 0.2,
        vehicle: def.zones[this.zoneOf[idx]].vehicle,
        boost: 0,
        stun: 0,
        done: false,
        finishTime: 0,
        stride: slot,
        trail: [],
      };
    });
    // the player is always racers[0]
    this.racers.sort((a, b) => Number(b.player) - Number(a.player));
  }

  get me() {
    return this.racers[0];
  }

  zoneAt(idx: number): Zone {
    return this.def.zones[this.zoneOf[idx]];
  }

  start() {
    this.phase = "count";
    this.count = 3;
  }

  lap() {
    return Math.min(this.laps, Math.max(1, Math.floor(this.me.progress / this.n) + 1));
  }

  /** Your place right now (or where you finished). */
  place() {
    const me = this.me;
    const others = this.racers.slice(1);
    if (me.done) return others.filter((r) => r.done && r.finishTime <= me.finishTime).length + 1;
    return others.filter((r) => r.done || r.progress > me.progress).length + 1;
  }

  standings() {
    return [...this.racers].sort((a, b) => (a.done && b.done ? a.finishTime - b.finishTime : a.done ? -1 : b.done ? 1 : b.progress - a.progress));
  }

  private move(r: Racer, gas: boolean, brake: boolean, steer: number, dt: number) {
    const n = this.n;
    const near = nearest(this.track, r.x, r.y, r.idx);
    const zone = this.zoneAt(near.idx);
    if (zone.vehicle !== r.vehicle) {
      r.vehicle = zone.vehicle;
      r.trail = [];
      if (r.player) this.events.push({ type: "zone", vehicle: zone.vehicle });
    }
    const off = near.dist > this.half;
    r.boost = Math.max(0, r.boost - dt);
    r.stun = Math.max(0, r.stun - dt);
    const cap = zone.speed * r.pace * (off ? 0.42 : 1) * (r.boost > 0 ? 1.4 : 1);
    if (brake) r.speed -= 420 * dt;
    else if (gas && r.speed < cap) r.speed = Math.min(cap, r.speed + 240 * dt);
    else if (!gas) r.speed -= 120 * dt;
    // off the track (or out of a boost) ease back down to the limit instead of stopping dead
    if (r.speed > cap) r.speed = Math.max(cap, r.speed - 380 * dt);
    r.speed = Math.max(0, r.speed);
    // you can still turn while stopped, so nobody gets stuck against the edge
    const turn = 2.8 * Math.min(1, 0.3 + r.speed / zone.speed);
    r.angle += steer * turn * dt;
    const k = zone.grip >= 1 ? 1 : 1 - Math.pow(1 - zone.grip, dt * 60);
    r.vx += (Math.cos(r.angle) * r.speed - r.vx) * k;
    r.vy += (Math.sin(r.angle) * r.speed - r.vy) * k;
    r.x = Math.max(12, Math.min(ARENA_W - 12, r.x + r.vx * dt));
    r.y = Math.max(12, Math.min(ARENA_H - 12, r.y + r.vy * dt));
    r.stride += (r.speed * dt) / 7;

    // obstacles slow you down for a moment, then you carry on
    for (const o of this.obstacles) {
      const d = Math.hypot(r.x - o.x, r.y - o.y);
      if (d < HIT) {
        const ux = d ? (r.x - o.x) / d : 1;
        const uy = d ? (r.y - o.y) / d : 0;
        r.x = o.x + ux * HIT;
        r.y = o.y + uy * HIT;
        if (r.stun <= 0) {
          r.speed *= 0.35;
          r.vx *= 0.35;
          r.vy *= 0.35;
          r.boost = 0;
          r.stun = 0.6;
          if (r.player) this.events.push({ type: "bump" });
        }
      }
    }
    for (const b of this.boosts)
      if (r.boost <= 0.6 && Math.hypot(r.x - b.x, r.y - b.y) < PAD) {
        r.boost = 1.3;
        r.speed = Math.max(r.speed, zone.speed * r.pace * 1.3);
        if (r.player) this.events.push({ type: "boost" });
      }
    if (r.player)
      for (const g of this.gems)
        if (!g.taken && Math.hypot(r.x - g.x, r.y - g.y) < GRAB) {
          g.taken = true;
          this.gemsTaken++;
          this.events.push({ type: "gem" });
        }

    const after = nearest(this.track, r.x, r.y, near.idx);
    let d = after.idx - r.idx;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    r.idx = after.idx;
    r.progress += d;
    if (r.vehicle === "boat" && r.speed > 40) r.trail.push({ x: r.x - Math.cos(r.angle) * 14, y: r.y - Math.sin(r.angle) * 14, age: 0 });
    for (const t of r.trail) t.age += dt;
    while (r.trail.length && r.trail[0].age > 0.9) r.trail.shift();
  }

  private drive(r: Racer, dt: number) {
    const n = this.n;
    const me = this.me;
    const look = 12 + Math.round(r.speed / 22);
    // swerve around an obstacle coming up in this rival's lane (most of the time)
    let lane = r.lane;
    const lapNo = Math.floor(r.progress / n);
    this.obstacles.forEach((o, oi) => {
      const gap = ahead(r.idx, o.idx, n);
      if (gap > 0 && gap < look + 28 && Math.abs(o.off - r.lane) < 26) {
        const notices = ((oi * 7 + lapNo * 3 + Math.round(r.care * 100)) % 100) / 100 < r.care;
        if (notices) lane = o.off + (o.off >= 0 ? -32 : 32);
      }
    });
    lane = Math.max(-this.half * 0.8, Math.min(this.half * 0.8, lane));
    const t = this.track[(r.idx + look) % n];
    const want = Math.atan2(t.y + t.ny * lane - r.y, t.x + t.nx * lane - r.x);
    let diff = want - r.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const steer = Math.max(-1, Math.min(1, diff * 4));
    // gentle rubber-banding keeps the race close and friendly
    const gap = r.progress - me.progress;
    const saved = r.pace;
    if (!me.done) r.pace = saved * (gap > n * 0.25 ? 0.9 : gap < -n * 0.5 ? 1.06 : 1);
    this.move(r, true, false, steer, dt);
    r.pace = saved;
  }

  private bump() {
    const rs = this.racers;
    for (let i = 0; i < rs.length; i++)
      for (let j = i + 1; j < rs.length; j++) {
        const a = rs[i];
        const b = rs[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < 20) {
          const push = (20 - d) / 2;
          a.x -= (dx / d) * push;
          a.y -= (dy / d) * push;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
          a.speed *= 0.98;
          b.speed *= 0.98;
        }
      }
  }

  /** Advance the race. Returns the count-down number that just started (3, 2, 1, 0 for GO), if any. */
  step(dt: number, c: Controls): number | null {
    if (this.phase === "count") {
      const before = Math.ceil(this.count);
      this.count -= dt;
      const after = Math.max(0, Math.ceil(this.count));
      if (this.count <= 0) this.phase = "race";
      return after !== before ? after : null;
    }
    if (this.phase !== "race" && this.phase !== "done") return null;
    this.time += dt;
    const me = this.me;
    if (!me.done) {
      const held = Math.hypot(c.mx, c.my) > 0.2;
      let steer = 0;
      if (held) {
        // turn towards the direction held, gently when it's nearly lined up
        let diff = Math.atan2(c.my, c.mx) - me.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        steer = Math.max(-1, Math.min(1, diff * 3));
      }
      this.move(me, !c.brake && (held || c.auto), c.brake, steer, dt);
    } else this.move(me, false, true, 0, dt);
    for (const r of this.racers) if (!r.player) this.drive(r, dt);
    this.bump();
    for (const r of this.racers)
      if (!r.done && r.progress >= this.laps * this.n) {
        r.done = true;
        r.finishTime = this.time;
        if (r.player) {
          this.phase = "done";
          this.events.push({ type: "finish" });
        }
      }
    return null;
  }
}

