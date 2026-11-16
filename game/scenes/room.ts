// A house's story room. Walk around, look at things, pick up items, use them on machines, solve
// little puzzles and talk to people, one story step at a time. Props change as the story moves on.
// Some steps happen in the room itself: a friendly sword fight, chasing a thief, or lighting up a dark room.

import { drawChar, drawSlashFx, type Dir, type Gear, type Held, type Look } from "@/game/assets/chibi";
import { NPCS } from "@/game/assets/sprites";
import { facingFrom, Grid, T, Walker } from "@/game/engine/grid";
import { INTENSITY_RANK, type Intensity, type Item, type Prop, type RoomDef, type RoomFoe, type Runner, type Step } from "@/game/engine/types";
import { makeCanvas } from "@/game/engine/art";
import { drawCritter, drawDummy, drawMob, FLYING } from "@/game/render/actors";
import { sfx } from "@/game/engine/audio";
import { glow, rect, type Ctx } from "@/game/render/draw";
import { drawProp, isWallProp, propFoot, propHeight, propWidth } from "@/game/render/props";
import { MARGIN_X, MARGIN_Y, paintInterior } from "@/game/render/interior";
import type { ScenarioSave } from "@/lib/state";

export type Target =
  | { type: "exit"; x: number; y: number; label: string }
  | { type: "prop"; id: string; x: number; y: number; label: string; active: boolean }
  | { type: "npc"; key: string; x: number; y: number; label: string; active: boolean };

/** What happens when you act on something. */
export type Outcome =
  | { kind: "lines"; lines: string[]; speaker?: string; complete?: boolean }
  | { kind: "puzzle"; step: Extract<Step, { kind: "puzzle" }> }
  | { kind: "choice"; step: Extract<Step, { kind: "choice" }> }
  | { kind: "talk"; step: Extract<Step, { kind: "talk" }> }
  | { kind: "need"; text: string }
  | { kind: "nothing"; text: string };

/** Things the room tells the house screen about (fights and chases happen in real time). */
export type RoomEvent =
  | { type: "cleared" }
  | { type: "breather" }
  | { type: "hit" }
  | { type: "tag"; n: number; need: number }
  | { type: "caught" };

interface FoeState {
  kind: RoomFoe;
  x: number;
  y: number;
  home: [number, number];
  hp: number;
  max: number;
  hurt: number; // seconds of hit flash left
  kx: number;
  ky: number;
  cd: number;
  face: Dir;
  dead: boolean;
  deadAt: number;
  /** Half hearts per bump, speed and size (bosses are 2). */
  dmg?: number;
  speed?: number;
  scale?: number;
}

interface RunnerState {
  kind: Runner;
  x: number;
  y: number;
  dx: number;
  dy: number;
  face: Dir;
  tags: number;
  need: number;
  stun: number;
  rethink: number;
  moving: boolean;
  caught: boolean;
}

const FOE: Record<RoomFoe, { hp: number; speed: number }> = {
  dummy: { hp: 3, speed: 0 },
  slime: { hp: 2, speed: 22 },
  thief: { hp: 3, speed: 28 },
  bat: { hp: 1, speed: 32 },
  spider: { hp: 2, speed: 26 },
  lizard: { hp: 2, speed: 24 },
  snake: { hp: 2, speed: 22 },
  // the War Era's stadium fighters
  skeleton: { hp: 3, speed: 26 },
  zombie: { hp: 3, speed: 20 },
  knight: { hp: 4, speed: 28 },
  gladiator: { hp: 4, speed: 32 },
  flam: { hp: 3, speed: 30 },
  dragon: { hp: 8, speed: 24 },
};

/** Another player in the same room (the Chamber, or a friend in a house). Positions arrive over the network. */
export interface Remote {
  id: string;
  name: string;
  look: Look;
  x: number;
  y: number;
  tx: number;
  ty: number;
  dir: Dir;
  walkT: number;
  moving: boolean;
  seen: number;
  /** When they last swung their sword (the Training Arena). */
  slashAt?: number;
}

/** A name tag or speech bubble to show over someone, in room pixels. */
export interface Label {
  id: string;
  x: number;
  y: number;
  name: string;
  bubble: string | null;
  me: boolean;
}

/** What the leader shares with a friend following them through a house. */
export interface RoomSnapshot {
  step: number;
  items: string[];
  props: Record<string, string>;
  foes: { k: RoomFoe; x: number; y: number; hp: number; max: number; dead: boolean; hurt: number; face: Dir; s?: number }[];
  runner: { k: Runner; x: number; y: number; tags: number; need: number; stun: number; face: Dir; dx: number; moving: boolean; caught: boolean } | null;
}

/** Prop states that give off light (and light up a dark room). */
const LIT = new Set(["on", "lit", "playing", "glowing", "ringing", "baking"]);

interface Spot {
  target: Target;
  approach: [number, number][];
  box: { x: number; y: number; w: number; h: number };
  z: number;
}

const FLAVOR = [
  "Nothing you need here right now.",
  "Hmm, not this. Keep looking around!",
  "Interesting, but not what the story needs yet.",
  "Just ordinary things here.",
];

export class RoomScene {
  def: RoomDef;
  look: Look;
  gear: Gear;
  still: boolean;
  grid: Grid;
  steps: Step[];
  stepIndex = 0;
  items: string[] = [];
  props = new Map<string, string>();
  px: number;
  py: number;
  dir: Dir = "up";
  walkT = 0;
  moving = false;
  camX = 0;
  camY = 0;
  target: Target | null = null;
  doneAt: number | null = null;
  walker = new Walker();
  exitX: number;
  private t = 0;
  private flash: { x: number; y: number; until: number } | null = null;
  private bg: HTMLCanvasElement | null = null;
  private darkCv: HTMLCanvasElement | null = null;
  onTarget: (t: Target | null) => void;
  onEvent: (e: RoomEvent) => void = () => undefined;

  // fights and chases
  /** Your hearts in a fight (half hearts): more in the War Era's stadiums, and armour adds more. */
  maxHp = 6;
  hp = 6;
  invuln = 0;
  slashT = -9;
  attackCd = 0;
  swordLevel: number;
  gentle: boolean;
  foes: FoeState[] = [];
  runner: RunnerState | null = null;
  private activeFor = -1;
  private reported = false;

  // other players in the room, and what everyone last said
  remotes = new Map<string, Remote>();
  bubbles = new Map<string, { text: string; until: number }>();
  myId = "me";
  myName = "";
  /** Following a friend: the story, opponents and thief come from their room, not this one. */
  follower = false;
  viewW = 320;
  viewH = 200;

  constructor(opts: { def: RoomDef; look: Look; gear: Gear; still: boolean; intensity: Intensity; save?: ScenarioSave; swordLevel?: number; onTarget: (t: Target | null) => void }) {
    const def = opts.def;
    this.def = def;
    this.look = opts.look;
    this.gear = opts.gear;
    this.still = opts.still;
    this.onTarget = opts.onTarget;
    this.swordLevel = opts.swordLevel ?? 1;
    this.gentle = opts.intensity === "gentle";
    this.equip(opts.gear, this.swordLevel);
    const rank = INTENSITY_RANK[opts.intensity];
    this.steps = def.steps.filter((s) => !s.minIntensity || INTENSITY_RANK[s.minIntensity] <= rank);
    for (const p of def.props) if (p.state) this.props.set(p.id, p.state);
    if (opts.save) {
      this.stepIndex = Math.min(opts.save.step, this.steps.length);
      this.items = [...opts.save.items];
      for (const [k, v] of Object.entries(opts.save.props)) this.props.set(k, v);
    }
    this.exitX = Math.floor(def.cols / 2);
    const g = (this.grid = new Grid(def.cols, def.rows));
    g.fill(0, 0, def.cols, 2);
    g.fill(0, 0, 1, def.rows);
    g.fill(def.cols - 1, 0, 1, def.rows);
    g.fill(0, def.rows - 1, def.cols, 1);
    g.set(this.exitX, def.rows - 1, false);
    for (const p of def.props) {
      if (isWallProp(p.kind) || p.ty <= 1) continue;
      const [w, h] = propFoot(p.kind);
      g.fill(p.tx, p.ty, w, h);
    }
    for (const n of def.npcs) g.set(n.tx, n.ty);
    this.px = this.exitX * T + 8;
    this.py = (def.rows - 1) * T + 10;
  }

  // ---------------------------------------------------------------- story state
  get current(): Step | null {
    return this.steps[this.stepIndex] ?? null;
  }
  get finished() {
    return this.stepIndex >= this.steps.length;
  }
  item(id: string): Item | undefined {
    return this.def.items.find((i) => i.id === id);
  }
  prop(id: string): Prop | undefined {
    return this.def.props.find((p) => p.id === id);
  }
  propState(id: string) {
    return this.props.get(id) ?? "";
  }
  get bag(): Item[] {
    return this.items.map((id) => this.item(id)).filter((x): x is Item => !!x);
  }
  save(): ScenarioSave {
    return { step: this.stepIndex, items: [...this.items], props: Object.fromEntries(this.props), done: this.steps.slice(0, this.stepIndex).map((s) => s.id) };
  }

  /** Finish the current step: hand out items, change props, use up items. Returns its story lines. */
  complete(): string[] {
    const s = this.current;
    if (!s) return [];
    if (s.kind === "find") this.give(s.gives);
    if (s.kind === "use") {
      if (!s.keep) this.items = this.items.filter((i) => i !== s.item);
      if (s.sets) this.props.set(s.on, s.sets);
      if (s.gives) this.give(s.gives);
    }
    if (s.kind === "combine") {
      this.items = this.items.filter((i) => i !== s.a && i !== s.b);
      this.give(s.makes);
    }
    if (s.kind === "talk") {
      if (s.wants) this.items = this.items.filter((i) => i !== s.wants);
      if (s.gives) this.give(s.gives);
    }
    if ((s.kind === "puzzle" || s.kind === "choice") && s.sets && s.kind === "puzzle") this.props.set(s.at, s.sets);
    if (s.kind === "choice" && s.sets && s.at) this.props.set(s.at, s.sets);
    if ((s.kind === "puzzle" || s.kind === "choice" || s.kind === "fight" || s.kind === "chase") && s.gives) this.give(s.gives);
    if (s.kind === "fight" || s.kind === "chase") {
      this.foes = [];
      this.runner = null;
      this.hp = this.maxHp;
    }
    const at = s.kind === "find" || s.kind === "puzzle" ? s.at : s.kind === "use" ? s.on : s.kind === "choice" ? s.at : undefined;
    const p = at ? this.prop(at) : undefined;
    if (p) {
      const [w] = propFoot(p.kind);
      this.flash = { x: p.tx * T + (w * T) / 2, y: p.ty * T, until: this.t + 1.2 };
    }
    this.stepIndex++;
    if (this.finished) this.doneAt = this.t;
    this.refreshTarget(true);
    return s.done;
  }

  private give(id: string) {
    if (!this.items.includes(id)) this.items.push(id);
  }

  /** Act on a prop or person, optionally with an item chosen from the bag. */
  interact(target: Target, using?: string | null): Outcome {
    const s = this.current;
    if (target.type === "exit") return { kind: "nothing", text: "" };
    if (target.type === "npc") {
      const npc = this.def.npcs.find((n) => n.key === target.key);
      if (s?.kind === "talk" && s.npc === target.key) {
        if (s.wants && !this.items.includes(s.wants)) return { kind: "lines", lines: [...s.lines.slice(0, 1), `(${NPCS[s.npc]?.name.split(" ")[0] ?? "They"} would love ${this.item(s.wants)?.name ?? "something"}.)`], speaker: s.npc };
        return { kind: "talk", step: s };
      }
      if (s?.kind === "choice" && s.npc === target.key) return { kind: "choice", step: s };
      return { kind: "lines", lines: npc?.lines.length ? [npc.lines[(this.stepIndex + this.items.length) % npc.lines.length]] : ["Hello!"], speaker: target.key };
    }
    const p = this.prop(target.id)!;
    if (s) {
      if (s.kind === "find" && s.at === p.id) return { kind: "lines", lines: s.done, complete: true };
      if (s.kind === "use" && s.on === p.id) {
        if (using && using !== s.item) return { kind: "need", text: `That doesn't fit here. Try something else from your bag.` };
        if (!this.items.includes(s.item)) return { kind: "need", text: `You need ${this.item(s.item)?.name ?? "something"} for this.` };
        return { kind: "lines", lines: s.done, complete: true };
      }
      if (s.kind === "puzzle" && s.at === p.id) return { kind: "puzzle", step: s };
      if (s.kind === "choice" && s.at === p.id) return { kind: "choice", step: s };
    }
    if (using) return { kind: "need", text: `Nothing happens when you use ${this.item(using)?.name ?? "that"} on the ${p.name}.` };
    return { kind: "nothing", text: p.flavor ?? FLAVOR[(p.tx + p.ty) % FLAVOR.length] };
  }

  /** Try to combine two items from the bag. */
  combine(a: string, b: string): Outcome {
    const s = this.current;
    if (s?.kind === "combine" && ((s.a === a && s.b === b) || (s.a === b && s.b === a))) return { kind: "lines", lines: s.done, complete: true };
    return { kind: "need", text: "Those two don't go together." };
  }

  // ---------------------------------------------------------------- targets
  private ring(x: number, y: number, w: number, h: number): [number, number][] {
    const out: [number, number][] = [];
    for (let i = x; i < x + w; i++) out.push([i, y - 1], [i, y + h]);
    for (let j = y; j < y + h; j++) out.push([x - 1, j], [x + w, j]);
    return out.filter(([a, b]) => !this.grid.isSolid(a, b));
  }

  /** Is this prop or person what the current step is about? */
  isActive(kind: "prop" | "npc", id: string) {
    const s = this.current;
    if (!s) return false;
    if (kind === "npc") return (s.kind === "talk" && s.npc === id) || (s.kind === "choice" && s.npc === id);
    return (s.kind === "find" && s.at === id) || (s.kind === "use" && s.on === id) || (s.kind === "puzzle" && s.at === id) || (s.kind === "choice" && s.at === id);
  }

  labelFor(p: Prop): string {
    const s = this.current;
    if (s && this.isActive("prop", p.id)) {
      if (s.kind === "find") return `Search the ${p.name}`;
      if (s.kind === "use") return this.items.includes(s.item) ? `Use ${this.item(s.item)?.name} on the ${p.name}` : `Look at the ${p.name}`;
      if (s.kind === "puzzle") return `Work on the ${p.name}`;
      if (s.kind === "choice") return `Use the ${p.name}`;
    }
    return `Look at the ${p.name}`;
  }

  spots(): Spot[] {
    const def = this.def;
    const out: Spot[] = [];
    for (const p of def.props) {
      const [w, h] = propFoot(p.kind);
      const wall = isWallProp(p.kind) || p.ty <= 1;
      const x = p.tx * T;
      const bottom = wall ? 2 * T : (p.ty + Math.max(1, h)) * T;
      const sh = propHeight(p.kind);
      const sw = Math.max(propWidth(p.kind), w * T);
      const approach: [number, number][] = wall
        ? Array.from({ length: Math.max(1, w) }, (_, i) => [p.tx + i, 2] as [number, number]).filter(([a, b]) => !this.grid.isSolid(a, b))
        : this.ring(p.tx, p.ty, w, Math.max(1, h));
      out.push({
        target: { type: "prop", id: p.id, x: x + (w * T) / 2, y: bottom - sh / 2, label: this.labelFor(p), active: this.isActive("prop", p.id) },
        approach,
        box: { x: x + (w * T - sw) / 2, y: bottom - sh, w: sw, h: sh },
        z: wall ? 0 : bottom,
      });
    }
    for (const n of def.npcs)
      out.push({
        target: { type: "npc", key: n.key, x: n.tx * T + 8, y: n.ty * T, label: `Talk to ${NPCS[n.key]?.name.split(" ")[0] ?? "them"}`, active: this.isActive("npc", n.key) },
        approach: this.ring(n.tx, n.ty, 1, 1),
        box: { x: n.tx * T - 2, y: n.ty * T - 14, w: 20, h: 28 },
        z: (n.ty + 1) * T,
      });
    out.push({
      target: { type: "exit", x: this.exitX * T + 8, y: (def.rows - 1) * T + 8, label: "Leave" },
      approach: [[this.exitX, def.rows - 1]],
      box: { x: this.exitX * T, y: (def.rows - 1) * T, w: 16, h: 16 },
      z: def.rows * T,
    });
    return out;
  }

  private computeTarget(): Target | null {
    const tx = Math.floor(this.px / T);
    const ty = Math.floor((this.py - 2) / T);
    const fx = tx + (this.dir === "right" ? 1 : this.dir === "left" ? -1 : 0);
    const fy = ty + (this.dir === "down" ? 1 : this.dir === "up" ? -1 : 0);
    let best: { t: Target; score: number } | null = null;
    for (const s of this.spots()) {
      if (!s.approach.some(([a, b]) => a === tx && b === ty)) continue;
      const facing = s.target.type === "exit" ? 0 : Math.hypot(s.target.x - (fx * T + 8), s.target.y - (fy * T + 8)) - (("active" in s.target && s.target.active) ? 8 : 0);
      if (!best || facing < best.score) best = { t: s.target, score: facing };
    }
    return best?.t ?? null;
  }

  refreshTarget(force = false) {
    const tg = this.computeTarget();
    const key = (x: Target | null) => (x ? `${x.type}:${x.x}:${x.y}:${x.label}` : "");
    if (force || key(tg) !== key(this.target)) {
      this.target = tg;
      this.onTarget(tg);
    }
  }

  /** Walk to a target (from the Objects list or a tap) and act when there. */
  walkTo(t: Target, act: (t: Target) => void) {
    const spot = this.spots().find((s) => s.target.type === t.type && (t.type !== "prop" || (s.target.type === "prop" && s.target.id === t.id)) && (t.type !== "npc" || (s.target.type === "npc" && s.target.key === t.key)));
    if (!spot) return;
    const ptx = Math.floor(this.px / T);
    const pty = Math.floor((this.py - 2) / T);
    const path = this.grid.path(ptx, pty, spot.approach);
    if (!path) return act(spot.target);
    this.walker.set(path, () => {
      this.dir = facingFrom(spot.target.x - this.px, spot.target.y - this.py, this.dir);
      act(spot.target);
    });
  }

  /** Click/tap at internal canvas coords: walk to whatever was clicked and act on it. */
  clickAt(ix: number, iy: number, act: (t: Target) => void) {
    const wx = ix + this.camX;
    const wy = iy + this.camY;
    const hits = this.spots()
      .filter((s) => wx >= s.box.x && wx < s.box.x + s.box.w && wy >= s.box.y && wy < s.box.y + s.box.h)
      .sort((a, b) => b.z - a.z);
    const hit = hits[0];
    if (hit) return this.walkTo(hit.target, act);
    const ptx = Math.floor(this.px / T);
    const pty = Math.floor((this.py - 2) / T);
    const path = this.grid.path(ptx, pty, [[Math.floor(wx / T), Math.floor(wy / T)]]);
    if (path) this.walker.set(path, null);
  }

  /** Someone moved (from the network): glide towards where they are now. */
  setRemote(r: { id: string; name: string; look: Look; x: number; y: number; dir: Dir }) {
    const cur = this.remotes.get(r.id);
    if (!cur) this.remotes.set(r.id, { ...r, tx: r.x, ty: r.y, walkT: 0, moving: false, seen: this.t });
    else Object.assign(cur, { name: r.name, look: r.look, tx: r.x, ty: r.y, dir: r.dir, seen: this.t });
  }
  /** Put on gear (e.g. from a weapon chest): a better sword hits harder, armour adds hearts and softens hits. */
  equip(gear: Gear, swordLevel: number) {
    const before = this.maxHp;
    this.gear = gear;
    this.swordLevel = swordLevel;
    this.maxHp = (this.def.stadium?.heroHp ?? 6) + 2 * (gear.armor ?? 0);
    this.hp = Math.min(this.maxHp, this.hp + Math.max(0, this.maxHp - before));
  }

  /** Another player swung their sword (shown with the same slash as yours). */
  remoteSwing(id: string) {
    const r = this.remotes.get(id);
    if (r) r.slashAt = this.t;
  }

  /** Start the current fight again from the top (the arena's training dummies stand back up). */
  resetFight() {
    this.activeFor = -1;
  }

  /** A gentle shove, e.g. when a friend's sword taps you in the arena. */
  nudge(dx: number, dy: number) {
    const np = this.grid.move(this.px, this.py, dx, dy);
    this.px = np.x;
    this.py = np.y;
  }

  /** A backdrop only (page scenery): your own hero isn't drawn. */
  hideMe = false;

  /** Extra drawing between the floor and the people (the arena's stands and ring). */
  underlay?: (c: Ctx, camX: number, camY: number, t: number) => void;

  removeRemote(id: string) {
    this.remotes.delete(id);
  }
  say(id: string, text: string) {
    this.bubbles.set(id, { text, until: this.t + Math.min(9, 4 + text.length / 12) });
  }

  /** Name tags and bubbles for the overlay. */
  labels(): Label[] {
    const out: Label[] = [];
    const b = (id: string) => {
      const x = this.bubbles.get(id);
      return x && x.until > this.t ? x.text : null;
    };
    if (this.myName) out.push({ id: this.myId, x: this.px, y: this.py - 26, name: this.myName, bubble: b(this.myId), me: true });
    for (const r of this.remotes.values()) out.push({ id: r.id, x: r.x, y: r.y - 26, name: r.name, bubble: b(r.id), me: false });
    return out;
  }

  /** Which other player is under a tap (internal canvas coords)? */
  remoteAt(ix: number, iy: number): string | null {
    const wx = ix + this.camX;
    const wy = iy + this.camY;
    for (const r of this.remotes.values()) if (Math.abs(wx - r.x) < 10 && wy > r.y - 26 && wy < r.y + 4) return r.id;
    return null;
  }

  update(dt: number, move: { x: number; y: number }) {
    this.t += dt;
    for (const r of this.remotes.values()) {
      const dx = r.tx - r.x;
      const dy = r.ty - r.y;
      const d = Math.hypot(dx, dy);
      if (d > 80) (r.x = r.tx), (r.y = r.ty);
      else if (d > 0.5) {
        const step = Math.min(d, Math.max(60, d * 6) * dt);
        r.x += (dx / d) * step;
        r.y += (dy / d) * step;
      }
      r.moving = d > 1;
      r.walkT = r.moving ? r.walkT + dt : 0;
    }
    const manual = Math.abs(move.x) > 0.1 || Math.abs(move.y) > 0.1;
    if (manual) this.walker.cancel();
    const steer = manual ? move : this.walker.steer(this.px, this.py) ?? { x: 0, y: 0 };
    const np = this.grid.move(this.px, this.py, steer.x * 72 * dt, steer.y * 72 * dt);
    this.moving = Math.hypot(np.x - this.px, np.y - this.py) > 0.05;
    this.px = np.x;
    this.py = np.y;
    this.dir = facingFrom(steer.x, steer.y, this.dir);
    this.walkT = this.moving ? this.walkT + dt : 0;
    this.invuln = Math.max(0, this.invuln - dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.updateActivity(dt);
    this.refreshTarget();
  }

  // ---------------------------------------------------------------- fights and chases
  /** Is the story waiting on a fight right now? (The action button swings the sword.) */
  get fighting() {
    return this.current?.kind === "fight";
  }
  get chasing() {
    return this.current?.kind === "chase";
  }

  private spawnFoes() {
    const s = this.current;
    if (s?.kind !== "fight") return;
    const list = this.gentle && s.foes.length > 2 ? s.foes.slice(0, s.foes.length - 1) : s.foes;
    this.foes = list.map((f) => {
      const x = f.tx * T + 8;
      const y = f.ty * T + 12;
      const st = FOE[f.kind];
      const hp = f.hp ?? st.hp;
      return { kind: f.kind, x, y, home: [x, y] as [number, number], hp, max: hp, hurt: 0, kx: 0, ky: 0, cd: 0.8, face: "down" as Dir, dead: false, deadAt: 0, dmg: f.dmg, speed: f.speed, scale: f.boss ? 2 : 1 };
    });
  }

  private spawnRunner() {
    const s = this.current;
    if (s?.kind !== "chase") return;
    this.runner = { kind: s.runner, x: s.from[0] * T + 8, y: s.from[1] * T + 12, dx: 0, dy: 0, face: "down", tags: 0, need: s.tags, stun: 0.6, rethink: 0, moving: false, caught: false };
  }

  private updateActivity(dt: number) {
    if (this.follower) {
      for (const f of this.foes) f.hurt = Math.max(0, f.hurt - dt);
      return;
    }
    const s = this.current;
    if ((s?.kind === "fight" || s?.kind === "chase") && this.activeFor !== this.stepIndex) {
      this.activeFor = this.stepIndex;
      this.reported = false;
      this.hp = this.maxHp;
      if (s.kind === "fight") this.spawnFoes();
      else this.spawnRunner();
    }
    if (s?.kind === "fight") this.updateFoes(dt);
    if (s?.kind === "chase") this.updateRunner(dt);
  }

  private updateFoes(dt: number) {
    const slow = this.gentle ? 0.7 : 1;
    for (const f of this.foes) {
      if (f.dead) continue;
      f.hurt = Math.max(0, f.hurt - dt);
      f.cd = Math.max(0, f.cd - dt);
      // knockback
      if (Math.abs(f.kx) + Math.abs(f.ky) > 1) {
        const np = this.grid.move(f.x, f.y, f.kx * dt, f.ky * dt);
        f.x = np.x;
        f.y = np.y;
        f.kx *= Math.pow(0.02, dt);
        f.ky *= Math.pow(0.02, dt);
      }
      // bosses charge every few seconds (a short, fast rush), then slow down again
      const boss = (f.scale ?? 1) > 1;
      const rush = boss && !this.gentle && (this.t + f.home[0] * 0.01) % 4 < 0.7 ? 2.6 : 1;
      const sp = (f.speed ?? FOE[f.kind].speed) * slow * rush;
      if (!sp) continue;
      const tgt = this.nearestPlayer(f.x, f.y);
      const dx = tgt.x - f.x;
      const dy = tgt.y - f.y;
      const d = Math.hypot(dx, dy) || 1;
      const hd = Math.hypot(f.home[0] - f.x, f.home[1] - f.y) || 1;
      // slimes hop, the rest walk; everyone pauses for a moment after bumping into you
      const hop = f.kind === "slime" ? Math.max(0, Math.sin(this.t * 5 + f.home[0])) : 1;
      const go = f.cd > 0 ? 0 : sp * hop;
      const tx = d < 140 ? dx / d : (f.home[0] - f.x) / hd;
      const ty = d < 140 ? dy / d : (f.home[1] - f.y) / hd;
      const wob = f.kind === "bat" && !this.still ? Math.sin(this.t * 7 + f.home[1]) * 0.6 : 0;
      const np = this.grid.move(f.x, f.y, (tx + wob) * go * dt, (ty - wob) * go * dt);
      f.face = Math.abs(tx) > Math.abs(ty) ? (tx > 0 ? "right" : "left") : ty > 0 ? "down" : "up";
      f.x = np.x;
      f.y = np.y;
      // a bump costs half a heart (only the host's own hero; a visiting friend never gets hurt)
      if (tgt.me && d < 11 * (f.scale ?? 1) && this.invuln <= 0 && f.cd <= 0) {
        // knight armour takes the edge off every hit
        this.hp -= Math.max(1, (f.dmg ?? 1) - ((this.gear.armor ?? 0) >= 2 ? 1 : 0));
        this.invuln = 1.1;
        f.cd = 1.2;
        const push = this.grid.move(this.px, this.py, (-dx / d) * 10, (-dy / d) * 10);
        this.px = push.x;
        this.py = push.y;
        sfx.hurt();
        this.onEvent({ type: "hit" });
        if (this.hp <= 0) {
          // no losing: catch your breath and the fight starts again
          this.hp = this.maxHp;
          this.invuln = 2;
          this.spawnFoes();
          this.onEvent({ type: "breather" });
          return;
        }
      }
    }
    if (!this.reported && this.foes.length && this.foes.every((f) => f.dead) && this.t - Math.max(...this.foes.map((f) => f.deadAt)) > 0.5) {
      this.reported = true;
      this.onEvent({ type: "cleared" });
    }
  }

  /** Swing the sword (fights only). Returns whether a swing happened. */
  attack(): boolean {
    if (!this.fighting || this.attackCd > 0) return false;
    this.slashT = this.t;
    this.attackCd = 0.3;
    sfx.swing();
    if (!this.follower) this.attackFrom(this.px, this.py, this.dir);
    return true;
  }

  /** Where the closest hero is (you, or a friend in the room). */
  nearestPlayer(x: number, y: number): { x: number; y: number; me: boolean } {
    let best = { x: this.px, y: this.py, me: true };
    let bd = Math.hypot(this.px - x, this.py - y);
    for (const r of this.remotes.values()) {
      const d = Math.hypot(r.x - x, r.y - y);
      if (d < bd) (bd = d), (best = { x: r.x, y: r.y, me: false });
    }
    return best;
  }

  /** A sword swing from a position (yours, or a friend's arriving over the network). */
  attackFrom(ox: number, oy: number, dir: Dir) {
    if (!this.fighting) return;
    const fx = dir === "right" ? 1 : dir === "left" ? -1 : 0;
    const fy = dir === "down" ? 1 : dir === "up" ? -1 : 0;
    for (const f of this.foes) {
      if (f.dead) continue;
      const dx = f.x - ox;
      const dy = f.y - oy;
      const d = Math.hypot(dx, dy);
      if (d < 26 + ((f.scale ?? 1) - 1) * 10 && dx * fx + dy * fy > -6) {
        // a better sword hits harder
        f.hp -= Math.max(1, this.swordLevel);
        f.hurt = 0.35;
        f.cd = Math.max(f.cd, 0.5);
        // dummies are on posts: they wobble but stay put; everyone else gets a gentle shove
        const push = f.kind === "dummy" ? 0 : 100;
        f.kx = (dx / (d || 1)) * push;
        f.ky = (dy / (d || 1)) * push;
        sfx.hit();
        if (f.hp <= 0) {
          f.dead = true;
          f.deadAt = this.t;
        }
      }
    }
  }

  private updateRunner(dt: number) {
    const r = this.runner;
    if (!r || r.caught) return;
    r.stun = Math.max(0, r.stun - dt);
    r.rethink -= dt;
    const who = this.nearestPlayer(r.x, r.y);
    const dx = r.x - who.x;
    const dy = r.y - who.y;
    const d = Math.hypot(dx, dy);
    // touch it to catch it
    if (d < 13 && r.stun <= 0) {
      r.tags++;
      r.stun = 1.1;
      sfx.hit();
      if (r.tags >= r.need) {
        r.caught = true;
        this.onEvent({ type: "caught" });
      } else this.onEvent({ type: "tag", n: r.tags, need: r.need });
      return;
    }
    if (r.stun > 0) {
      r.moving = false;
      return;
    }
    if (r.rethink <= 0) {
      r.rethink = 0.3;
      // pick the open direction that best keeps away from you (with a little wobble so it isn't perfect)
      let best = { s: -Infinity, x: 0, y: 0 };
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const ux = Math.cos(a);
        const uy = Math.sin(a);
        const probe = this.grid.move(r.x, r.y, ux * 18, uy * 18);
        if (Math.hypot(probe.x - r.x, probe.y - r.y) < 6) continue;
        const away = Math.hypot(probe.x - who.x, probe.y - who.y);
        const keep = ux * r.dx + uy * r.dy;
        const sc = away + keep * 6 + Math.random() * 10;
        if (sc > best.s) best = { s: sc, x: ux, y: uy };
      }
      r.dx = best.x;
      r.dy = best.y;
    }
    const base = (this.gentle ? 50 : 60) - r.tags * 8;
    const relaxed = d > 110 ? 0.45 : 1;
    const sp = Math.max(30, base) * relaxed;
    const np = this.grid.move(r.x, r.y, r.dx * sp * dt, r.dy * sp * dt);
    r.moving = Math.hypot(np.x - r.x, np.y - r.y) > 0.05;
    if (!r.moving) r.rethink = 0;
    r.face = Math.abs(r.dx) > Math.abs(r.dy) ? (r.dx > 0 ? "right" : "left") : r.dy > 0 ? "down" : "up";
    r.x = np.x;
    r.y = np.y;
  }

  snapshot(): RoomSnapshot {
    const r = this.runner;
    return {
      step: this.stepIndex,
      items: [...this.items],
      props: Object.fromEntries(this.props),
      foes: this.foes.map((f) => ({ k: f.kind, x: Math.round(f.x), y: Math.round(f.y), hp: f.hp, max: f.max, dead: f.dead, hurt: f.hurt, face: f.face, s: f.scale })),
      runner: r ? { k: r.kind, x: Math.round(r.x), y: Math.round(r.y), tags: r.tags, need: r.need, stun: r.stun, face: r.face, dx: r.dx, moving: r.moving, caught: r.caught } : null,
    };
  }

  applySnapshot(s: RoomSnapshot) {
    const stepChanged = s.step !== this.stepIndex;
    this.stepIndex = Math.min(s.step, this.steps.length);
    this.items = [...s.items];
    this.props = new Map(Object.entries(s.props));
    this.activeFor = this.stepIndex;
    this.foes = s.foes.map((f, i) => {
      const old = this.foes[i];
      return { kind: f.k, x: f.x, y: f.y, home: [f.x, f.y] as [number, number], hp: f.hp, max: f.max, hurt: Math.max(f.hurt, old?.hp !== undefined && old.hp > f.hp ? 0.35 : 0), kx: 0, ky: 0, cd: 0, face: f.face, dead: f.dead, deadAt: f.dead ? (old?.dead ? old.deadAt : this.t) : 0, scale: f.s };
    });
    const r = s.runner;
    this.runner = r ? { kind: r.k, x: r.x, y: r.y, dx: r.dx, dy: 0, face: r.face, tags: r.tags, need: r.need, stun: r.stun, rethink: 0, moving: r.moving, caught: r.caught } : null;
    if (this.finished && this.doneAt === null) this.doneAt = this.t;
    if (stepChanged) this.refreshTarget(true);
  }

  /** What the hero is holding: the sword only comes out for fights. */
  private held(t: number): Held | null {
    if (!this.fighting) return null;
    const k = (t - this.slashT) / 0.22;
    return { kind: "sword", level: this.swordLevel, swing: k >= 0 && k < 1 ? k : null };
  }


  // ---------------------------------------------------------------- drawing
  draw(c: Ctx, W: number, H: number, t: number) {
    this.t = t;
    this.viewW = W;
    this.viewH = H;
    const def = this.def;
    const RW = def.cols * T;
    const RH = def.rows * T;
    // follow the hero; when the screen is bigger than the room, centre it (the surroundings fill the rest)
    this.camX = Math.round(RW <= W ? (RW - W) / 2 : Math.max(0, Math.min(RW - W, this.px - W / 2)));
    this.camY = Math.round(RH <= H ? (RH - H) / 2 : Math.max(0, Math.min(RH - H, this.py - 8 - H / 2)));
    const cx = this.camX;
    const cy = this.camY;

    rect(c, 0, 0, W, H, "#2a1810");
    if (!this.bg) this.bg = paintInterior(def, this.exitX);
    c.drawImage(this.bg, -cx - MARGIN_X, -cy - MARGIN_Y);
    this.underlay?.(c, cx, cy, t);

    type D = { y: number; draw: () => void };
    const list: D[] = [];
    const lights: { x: number; y: number; r: number }[] = [];
    for (const p of def.props) {
      const [w, h] = propFoot(p.kind);
      const wall = isWallProp(p.kind) || p.ty <= 1;
      const x = p.tx * T;
      const bottom = wall ? 2 * T - 2 : (p.ty + Math.max(1, h)) * T;
      const state = this.propState(p.id);
      const active = this.isActive("prop", p.id);
      list.push({
        y: wall ? -1 : bottom,
        draw: () => {
          drawProp(c, p.kind, state, x - cx, bottom - cy, t, this.still);
          if (active) this.drawMarker(c, x + (w * T) / 2 - cx, bottom - propHeight(p.kind) - 6 - cy, t);
        },
      });
      if (LIT.has(state)) lights.push({ x: x + (w * T) / 2, y: bottom - propHeight(p.kind) / 2, r: 46 });
    }
    for (const n of def.npcs) {
      const nx = n.tx * T + 8;
      const ny = n.ty * T + 13;
      const face: Dir = Math.hypot(nx - this.px, ny - this.py) < 40 ? facingFrom(this.px - nx, this.py - ny, "down") : "down";
      const active = this.isActive("npc", n.key);
      const look = NPCS[n.key] ?? def.hostLook;
      if (!look) continue;
      list.push({
        y: ny,
        draw: () => {
          drawChar(c, look, nx - cx, ny - cy, face, 0);
          if (active) this.drawMarker(c, nx - cx, ny - 26 - cy, t);
        },
      });
    }
    const frame = this.moving && !this.still ? [1, 0, 2, 0][Math.floor(this.walkT * 8) % 4] : 0;
    if (!this.hideMe)
    list.push({
      y: this.py,
      draw: () => {
        const x = this.px - cx;
        const y = this.py - cy;
        const blink = this.invuln > 0 && !this.still && Math.floor(t * 12) % 2 === 0;
        drawChar(c, this.look, x, y, this.dir, frame, blink ? 0.5 : 1, this.gear, this.held(t));
        const k = (t - this.slashT) / 0.22;
        if (this.fighting && k >= 0 && k < 1) drawSlashFx(c, x + (this.dir === "right" ? 8 : this.dir === "left" ? -8 : 0), y + (this.dir === "down" ? 6 : this.dir === "up" ? -10 : -2), this.dir, k);
      },
    });
    for (const f of this.foes) {
      const fade = f.dead ? 1 - (t - f.deadAt) / 0.45 : 1;
      if (fade <= 0) continue;
      list.push({
        y: f.y,
        draw: () => {
          c.save();
          c.globalAlpha = Math.max(0, fade);
          const s = f.scale ?? 1;
          if (f.kind === "dummy") drawDummy(c, f.x - cx, f.y - cy, f.hurt, this.still);
          else if (s > 1) {
            // a boss: the same sprite, twice the size
            c.translate(Math.round(f.x - cx), Math.round(f.y - cy));
            c.scale(s, s);
            drawMob(c, f.kind, 0, 0, f.face, t, f.hurt > 0 && Math.floor(t * 20) % 2 === 0, this.still, { hue: 0, sat: 1, light: 1 });
          } else drawMob(c, f.kind, f.x - cx, f.y - cy, f.face, t, f.hurt > 0 && Math.floor(t * 20) % 2 === 0, this.still, { hue: 0, sat: 1, light: 1 });
          c.restore();
          if (!f.dead) this.drawPips(c, f.x - cx, f.y - cy - 24 * s - (FLYING[f.kind as keyof typeof FLYING] ?? 0) * s, f.hp, f.max, s > 1 ? "#f08030" : "#58d854");
          else if (!this.still) this.drawPoof(c, f.x - cx, f.y - cy - 8, t - f.deadAt);
        },
      });
    }
    const r = this.runner;
    if (r && !r.caught) {
      list.push({
        y: r.y,
        draw: () => {
          const x = r.x - cx;
          const y = r.y - cy;
          if (r.kind === "beast") drawMob(c, "beast", x, y, r.face, r.moving ? t : 0, false, this.still, { hue: 0, sat: 1, light: 1 });
          else drawCritter(c, r.kind, x, y, r.dx < 0, t, r.moving, this.still, r.kind === "parrot" ? 6 : 0);
          this.drawPips(c, x, y - 26, r.need - r.tags, r.need, "#fcc838");
          if (r.stun > 0) {
            rect(c, Math.round(x) + 6, Math.round(y) - 32, 5, 9, "#1a1620");
            rect(c, Math.round(x) + 7, Math.round(y) - 31, 3, 5, "#fcc838");
            rect(c, Math.round(x) + 7, Math.round(y) - 25, 3, 1, "#fcc838");
          }
        },
      });
    }
    for (const o of this.remotes.values()) {
      const f = o.moving && !this.still ? [1, 0, 2, 0][Math.floor(o.walkT * 8) % 4] : 0;
      // in a fight (the Training Arena) everyone has their sword out, and you see them swing
      const k = o.slashAt !== undefined ? (t - o.slashAt) / 0.22 : -1;
      const held: Held | null = this.fighting ? { kind: "sword", level: 1, swing: k >= 0 && k < 1 ? k : null } : null;
      list.push({
        y: o.y,
        draw: () => {
          drawChar(c, o.look, o.x - cx, o.y - cy, o.dir, f, 1, undefined, held);
          if (held?.swing != null) drawSlashFx(c, o.x - cx + (o.dir === "right" ? 8 : o.dir === "left" ? -8 : 0), o.y - cy + (o.dir === "down" ? 6 : o.dir === "up" ? -10 : -2), o.dir, held.swing);
        },
      });
    }
    list.sort((a, b) => a.y - b.y);
    for (const d of list) d.draw();

    if (def.dark && !this.finished) this.drawDark(c, W, H, t);

    if (this.flash && t < this.flash.until) glow(c, this.flash.x - cx, this.flash.y - cy, 36, "255,230,120", 0.7 * ((this.flash.until - t) / 1.2));
    // cozy light + vignette
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const l of lights) glow(c, l.x - cx, l.y - cy, l.r, "255,210,120", this.still ? 0.18 : 0.16 + Math.sin(t * 3 + l.x) * 0.03);
    c.restore();
    const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.8);
    v.addColorStop(0, "rgba(40,15,0,0)");
    v.addColorStop(1, "rgba(30,10,0,0.3)");
    c.fillStyle = v;
    c.fillRect(0, 0, W, H);

    if (this.doneAt !== null && !this.still) {
      const e = t - this.doneAt;
      if (e < 2.4) {
        const cols = ["#fc4c9c", "#3cd8fc", "#58d854", "#fcc838", "#ffffff"];
        const ox = this.px - cx;
        const oy = this.py - 30 - cy;
        for (let i = 0; i < 44; i++) {
          const a = (i / 44) * Math.PI * 2;
          const sp = 40 + (i % 5) * 14;
          rect(c, ox + Math.cos(a) * sp * e, oy + Math.sin(a) * sp * e * 0.7 + 40 * e * e, 3, 3, cols[i % cols.length]);
        }
      }
    }
  }

  /** Little health pips over an opponent (or tags left on a runner). */
  private drawPips(c: Ctx, x: number, y: number, n: number, max: number, col: string) {
    if (max > 10) {
      // big health (bosses): a bar instead of a long row of pips
      const W = 40;
      const X = Math.round(x - W / 2);
      rect(c, X - 1, Math.round(y), W + 2, 5, "#1a1620");
      rect(c, X, Math.round(y) + 1, W, 3, "#4a4458");
      rect(c, X, Math.round(y) + 1, Math.round((W * Math.max(0, n)) / max), 3, col);
      return;
    }
    const w = max * 4 + 1;
    const X = Math.round(x - w / 2);
    const Y = Math.round(y);
    rect(c, X, Y, w, 5, "#1a1620");
    for (let i = 0; i < max; i++) rect(c, X + 1 + i * 4, Y + 1, 3, 3, i < n ? col : "#4a4458");
  }

  private drawPoof(c: Ctx, x: number, y: number, e: number) {
    if (e > 0.45) return;
    const r = 4 + e * 26;
    c.save();
    c.globalAlpha = 1 - e / 0.45;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      rect(c, Math.round(x + Math.cos(a) * r) - 1, Math.round(y + Math.sin(a) * r * 0.7) - 1, 3, 3, "#ffffff");
    }
    c.restore();
  }

  /** A dark room: only your light, the lamps you've lit, and the doorway show. */
  private drawDark(c: Ctx, W: number, H: number, t: number) {
    if (!this.darkCv || this.darkCv.width !== W || this.darkCv.height !== H) this.darkCv = makeCanvas(W, H);
    const d = this.darkCv.getContext("2d")!;
    d.globalCompositeOperation = "source-over";
    d.clearRect(0, 0, W, H);
    d.fillStyle = "rgba(8,6,16,0.9)";
    d.fillRect(0, 0, W, H);
    d.globalCompositeOperation = "destination-out";
    const hole = (x: number, y: number, r: number) => {
      const gr = d.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, "rgba(0,0,0,1)");
      gr.addColorStop(0.6, "rgba(0,0,0,0.8)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      d.fillStyle = gr;
      d.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const flick = this.still ? 0 : Math.sin(t * 9) * 2;
    const torch = this.def.dark && this.items.includes(this.def.dark.torch);
    hole(this.px - this.camX, this.py - 8 - this.camY, (torch ? 74 : 30) + flick);
    // the way out always shows
    hole(this.exitX * T + 8 - this.camX, (this.def.rows - 1) * T + 4 - this.camY, 34);
    for (const p of this.def.props) {
      if (!LIT.has(this.propState(p.id))) continue;
      const [w, h] = propFoot(p.kind);
      const wall = isWallProp(p.kind) || p.ty <= 1;
      const bottom = wall ? 2 * T : (p.ty + Math.max(1, h)) * T;
      hole(p.tx * T + (w * T) / 2 - this.camX, bottom - 10 - this.camY, 70 + flick);
    }
    c.drawImage(this.darkCv, 0, 0);
    c.save();
    c.globalCompositeOperation = "soft-light";
    c.fillStyle = "rgba(255,150,60,0.16)";
    c.fillRect(0, 0, W, H);
    c.restore();
  }

  /** A bouncing sparkle over whatever the story is waiting for. */
  private drawMarker(c: Ctx, x: number, y: number, t: number) {
    const b = this.still ? 0 : Math.round(Math.sin(t * 5) * 2);
    const X = Math.round(x);
    const Y = Math.round(y) + b;
    rect(c, X - 3, Y - 6, 7, 7, "#1a1620");
    rect(c, X - 2, Y - 5, 5, 5, "#fcc838");
    rect(c, X - 1, Y - 4, 2, 2, "#fff6c0");
    rect(c, X, Y + 1, 1, 3, "#1a1620");
  }
}
