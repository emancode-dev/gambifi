// World 10, The Garden of Self: an abandoned little farm to bring back to life. Clear the weeds, fix the
// chicken coop, build a cow barn and a pig pen, collect eggs, milk and meat, sell them at the market stall,
// and finally build your own house and garden. Five stages, one per level of the world.
// No drawing and no runtime imports, so it can be play-tested headlessly with Node.

export const TILE = 16;
export const FARM_COLS = 44;
export const FARM_ROWS = 32;
export type Dir = "down" | "up" | "left" | "right";
export type Good = "egg" | "milk" | "meat";
export type PlotId = "coop" | "barn" | "pen" | "house" | "garden";

export interface FarmSaveData {
  coins: number;
  earned: number;
  built: string[];
  weeds: number[];
  carry: Record<string, number>;
  collected: Record<string, number>;
}

export const PRICE: Record<Good, number> = { egg: 2, milk: 3, meat: 5 };
export const GOOD_NAME: Record<Good, string> = { egg: "eggs", milk: "milk", meat: "meat" };
export const CARRY_MAX = 20;
export const WEEDS_NEEDED = 12;

export interface Plot {
  id: PlotId;
  name: string;
  cost: number;
  /** Fenced area (tiles), where its animals wander. */
  area: [number, number, number, number];
  /** Where the building's door is (tiles), and which pack building. */
  door: [number, number];
  building: "strawHut" | "timber" | "tentA" | "cottageA" | null;
  /** Where you stand to build it (tiles). */
  sign: [number, number];
  animal: "chicken" | "cow" | "pig" | null;
  count: number;
  good: Good | null;
  /** Seconds between goods, per animal. */
  every: number;
}

export const PLOTS: Plot[] = [
  { id: "coop", name: "chicken coop", cost: 0, area: [4, 4, 10, 8], door: [8, 6], building: "strawHut", sign: [9, 13], animal: "chicken", count: 3, good: "egg", every: 10 },
  { id: "barn", name: "cow barn", cost: 15, area: [28, 3, 12, 9], door: [33, 6], building: "timber", sign: [33, 13], animal: "cow", count: 2, good: "milk", every: 16 },
  { id: "pen", name: "pig pen", cost: 30, area: [4, 17, 10, 8], door: [8, 20], building: "tentA", sign: [9, 16], animal: "pig", count: 2, good: "meat", every: 22 },
  { id: "house", name: "your house", cost: 50, area: [30, 17, 6, 4], door: [33, 21], building: "cottageA", sign: [33, 23], animal: null, count: 0, good: null, every: 0 },
  { id: "garden", name: "your garden", cost: 25, area: [37, 18, 5, 6], door: [39, 24], building: null, sign: [39, 25], animal: null, count: 0, good: null, every: 0 },
];

/** The market stall (tiles): stand in front of it to sell. */
export const MARKET = { stall: [36, 28] as [number, number], spot: [36, 30] as [number, number] };
export const POND = [15, 20, 5, 4] as const;

/** Weeds and rubble across the old farm (tiles). */
export const WEEDS: [number, number][] = [
  [6, 13], [12, 13], [15, 9], [18, 6], [25, 6], [26, 10], [16, 16], [24, 18], [27, 22], [18, 26],
  [12, 27], [6, 28], [26, 26], [30, 25], [14, 12], [24, 12],
];

export interface Stage {
  title: string;
  goal: (s: FarmSaveData) => string;
  done: (s: FarmSaveData) => boolean;
}

const has = (s: FarmSaveData, p: PlotId) => s.built.includes(p);
export const STAGES: Stage[] = [
  {
    title: "Clear the Old Farm",
    goal: (s) => (s.weeds.length < WEEDS_NEEDED ? `Clear the weeds with your sword (${s.weeds.length}/${WEEDS_NEEDED})` : !has(s, "coop") ? "Fix up the chicken coop (go to its sign, press E)" : `Collect eggs from the coop (${Math.min(3, s.collected.egg ?? 0)}/3)`),
    done: (s) => s.weeds.length >= WEEDS_NEEDED && has(s, "coop") && (s.collected.egg ?? 0) >= 3,
  },
  {
    title: "Market Day",
    goal: (s) => (s.coins < 15 ? `Sell your eggs at the market stall (${s.coins}/15 coins)` : "Build a cow barn (15 coins)"),
    done: (s) => has(s, "barn"),
  },
  {
    title: "Fresh Milk",
    goal: (s) => ((s.collected.milk ?? 0) < 3 ? `Collect milk from the cows (${s.collected.milk ?? 0}/3)` : `Build a pig pen (30 coins, you have ${s.coins})`),
    done: (s) => (s.collected.milk ?? 0) >= 3 && has(s, "pen"),
  },
  {
    title: "Busy Farmer",
    goal: (s) => `Earn 100 coins at the market (${Math.min(100, s.earned)}/100)`,
    done: (s) => s.earned >= 100,
  },
  {
    title: "Home Sweet Home",
    goal: (s) => (!has(s, "house") ? `Build your house (50 coins, you have ${s.coins})` : !has(s, "garden") ? `Plant your garden (25 coins, you have ${s.coins})` : "All done!"),
    done: (s) => has(s, "house") && has(s, "garden"),
  },
];

export interface Animal {
  plot: PlotId;
  x: number;
  y: number;
  faceRight: boolean;
  moving: boolean;
  step: number;
  wx: number;
  wy: number;
  wanderAt: number;
  nextGood: number;
}

export interface Item {
  x: number;
  y: number;
  good: Good;
  from: number;
}

export type FarmEvent = { type: "toast"; text: string } | { type: "swing" } | { type: "clear" } | { type: "pickup" } | { type: "built"; plot: PlotId } | { type: "sold"; coins: number } | { type: "stage"; n: number } | { type: "save" };

const VEC: Record<Dir, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
const centre = (t: number) => t * TILE + 8;

export class FarmSim {
  save: FarmSaveData;
  px = centre(21);
  py = 30 * TILE + 10;
  dir: Dir = "up";
  moving = false;
  walkT = 0;
  slashT = -10;
  t = 0;
  animals: Animal[] = [];
  items: Item[] = [];
  /** Stages already finished (so each is celebrated once). */
  stage: number;
  events: FarmEvent[] = [];
  private attackCd = 0;
  private toastAt: Record<string, number> = {};
  private readonly random: () => number;

  constructor(save: FarmSaveData | undefined, stagesDone: number, random: () => number = Math.random) {
    this.random = random;
    this.save = save ? { ...save, carry: { ...save.carry }, collected: { ...save.collected }, built: [...save.built], weeds: [...save.weeds] } : { coins: 0, earned: 0, built: [], weeds: [], carry: {}, collected: {} };
    this.stage = stagesDone;
    for (const p of PLOTS) if (this.save.built.includes(p.id)) this.spawnAnimals(p);
  }

  private spawnAnimals(p: Plot) {
    const [ax, ay, aw, ah] = p.area;
    for (let i = 0; i < p.count; i++)
      this.animals.push({ plot: p.id, x: centre(ax + 1 + Math.floor(this.random() * (aw - 2))), y: (ay + 3 + Math.floor(this.random() * (ah - 4))) * TILE + 12, faceRight: this.random() < 0.5, moving: false, step: 0, wx: 0, wy: 0, wanderAt: 0, nextGood: this.t + p.every * (0.4 + this.random() * 0.6) });
  }

  plot(id: PlotId) {
    return PLOTS.find((p) => p.id === id)!;
  }
  built(id: PlotId) {
    return this.save.built.includes(id);
  }
  carried() {
    return Object.values(this.save.carry).reduce((n, k) => n + k, 0);
  }
  currentStage(): Stage | null {
    return STAGES[this.stage] ?? null;
  }

  private toast(id: string, text: string, every = 3) {
    if (this.t - (this.toastAt[id] ?? -99) < every) return;
    this.toastAt[id] = this.t;
    this.events.push({ type: "toast", text });
  }

  // ---------------------------------------------------------------- the land
  /** Built buildings, the pond and the market stall are solid; everything else is open farmland. */
  solid(x: number, y: number) {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor((y - 3) / TILE);
    if (tx < 1 || ty < 2 || tx >= FARM_COLS - 1 || ty >= FARM_ROWS - 1) return true;
    const [px0, py0, pw, ph] = POND;
    if (tx >= px0 && tx < px0 + pw && ty >= py0 && ty < py0 + ph) return true;
    const [mx, my] = MARKET.stall;
    if (tx >= mx - 2 && tx <= mx + 1 && ty >= my - 1 && ty <= my) return true;
    for (const p of PLOTS) {
      if (!p.building || !this.built(p.id)) continue;
      const [dx, dy] = p.door;
      const w = p.building === "cottageA" ? 4 : 3;
      const h = p.building === "strawHut" ? 2 : 3;
      if (tx >= dx - Math.floor(w / 2) && tx < dx - Math.floor(w / 2) + w && ty >= dy - h && ty < dy) return true;
    }
    return false;
  }

  /** What's right in front of you to act on. */
  nearby(): { kind: "build"; plot: Plot } | { kind: "market" } | null {
    const close = (tx: number, ty: number) => Math.hypot(centre(tx) - this.px, ty * TILE + 10 - this.py) < 26;
    if (close(...MARKET.spot)) return { kind: "market" };
    for (const p of PLOTS) if (!this.built(p.id) && close(...p.sign)) return { kind: "build", plot: p };
    return null;
  }

  actionLabel() {
    const n = this.nearby();
    if (n?.kind === "market") return this.carried() ? "Sell" : "Market";
    if (n?.kind === "build") return "Build";
    return null;
  }

  private act() {
    const n = this.nearby();
    if (!n) return;
    if (n.kind === "market") {
      const coins = (Object.entries(this.save.carry) as [Good, number][]).reduce((t, [g, k]) => t + PRICE[g] * k, 0);
      if (!coins) return this.toast("market", "Bring eggs, milk or meat here to sell. Eggs 2, milk 3, meat 5 coins.", 2);
      this.save.coins += coins;
      this.save.earned += coins;
      this.save.carry = {};
      this.events.push({ type: "sold", coins }, { type: "save" });
      this.toast("sold", `Sold! +${coins} coins. The market folk say thank you!`, 0);
      return;
    }
    const p = n.plot;
    if (p.id === "coop" && this.save.weeds.length < WEEDS_NEEDED) return this.toast("weeds", `Clear the weeds first (${this.save.weeds.length}/${WEEDS_NEEDED}). Swing your sword at them.`, 2);
    if (p.id === "garden" && !this.built("house")) return this.toast("garden", "Build your house first, then plant the garden beside it.", 2);
    if (this.save.coins < p.cost) return this.toast("cost", `The ${p.name} costs ${p.cost} coins. You have ${this.save.coins}. Sell goods at the market!`, 2);
    this.save.coins -= p.cost;
    this.save.built.push(p.id);
    this.spawnAnimals(p);
    // if the new building went up right where you stand, step out to the nearest open spot
    if (this.solid(this.px, this.py))
      outer: for (let r = 8; r < 120; r += 8)
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
          const x = this.px + Math.cos(a) * r;
          const y = this.py + Math.sin(a) * r;
          if (!this.solid(x, y)) {
            this.px = x;
            this.py = y;
            break outer;
          }
        }
    this.events.push({ type: "built", plot: p.id }, { type: "save" });
    this.toast("built", p.id === "coop" ? "The coop is fixed! Three hens move in." : p.id === "barn" ? "A cosy barn! Two cows moo hello." : p.id === "pen" ? "A muddy pig pen! Two pigs trot in." : p.id === "house" ? "Your very own house!" : "Your garden is planted!", 0);
  }

  private swing() {
    this.slashT = this.t;
    this.attackCd = 0.3;
    this.events.push({ type: "swing" });
    const [fx, fy] = VEC[this.dir];
    WEEDS.forEach(([x, y], i) => {
      if (this.save.weeds.includes(i)) return;
      const dx = centre(x) - this.px;
      const dy = y * TILE + 10 - this.py;
      if (Math.hypot(dx, dy) < 24 && dx * fx + dy * fy > -6) {
        this.save.weeds.push(i);
        this.events.push({ type: "clear" }, { type: "save" });
        if (this.save.weeds.length === WEEDS_NEEDED) this.toast("cleared", "The farm is clear! Now fix up the chicken coop.", 0);
      }
    });
  }

  private updateAnimal(a: Animal, dt: number) {
    const p = this.plot(a.plot);
    const [ax, ay, aw, ah] = p.area;
    if (this.t > a.wanderAt) {
      a.wanderAt = this.t + 1 + this.random() * 2.5;
      if (this.random() < 0.4) [a.wx, a.wy] = [0, 0];
      else {
        const ang = this.random() * Math.PI * 2;
        [a.wx, a.wy] = [Math.cos(ang), Math.sin(ang)];
      }
    }
    const sp = p.animal === "chicken" ? 18 : 10;
    const nx = Math.max(centre(ax + 1), Math.min(centre(ax + aw - 2), a.x + a.wx * sp * dt));
    const ny = Math.max((ay + 3) * TILE + 6, Math.min((ay + ah - 1) * TILE + 10, a.y + a.wy * sp * dt));
    a.moving = Math.hypot(nx - a.x, ny - a.y) > 0.05;
    if (a.moving) {
      a.step += Math.hypot(nx - a.x, ny - a.y);
      if (Math.abs(a.wx) > 0.1) a.faceRight = a.wx > 0;
    }
    a.x = nx;
    a.y = ny;
    // every so often, a good: an egg, a pail of milk, or meat
    const index = this.animals.indexOf(a);
    if (p.good && this.t > a.nextGood && !this.items.some((it) => it.from === index)) {
      a.nextGood = this.t + p.every * (0.8 + this.random() * 0.4);
      this.items.push({ x: a.x + (a.faceRight ? -8 : 8), y: a.y + 2, good: p.good, from: index });
    }
  }

  step(dt: number, input: { mx: number; my: number; attack: boolean; action: boolean }) {
    this.t += dt;
    this.attackCd = Math.max(0, this.attackCd - dt);
    const speed = 74;
    const ox = this.px;
    const oy = this.py;
    const nx = this.px + input.mx * speed * dt;
    const ny = this.py + input.my * speed * dt;
    if (!this.solid(nx, this.py)) this.px = nx;
    if (!this.solid(this.px, ny)) this.py = ny;
    const went = Math.hypot(this.px - ox, this.py - oy);
    this.moving = went > 0.05;
    if (this.moving) this.walkT += dt;
    if (Math.abs(input.mx) > 0.01 || Math.abs(input.my) > 0.01) this.dir = Math.abs(input.mx) > Math.abs(input.my) ? (input.mx > 0 ? "right" : "left") : input.my > 0 ? "down" : "up";
    if (input.attack && this.attackCd <= 0) this.swing();
    if (input.action) this.act();
    for (const a of this.animals) this.updateAnimal(a, dt);
    // picking up goods
    this.items = this.items.filter((it) => {
      if (Math.hypot(it.x - this.px, it.y - this.py) > 12) return true;
      if (this.carried() >= CARRY_MAX) {
        this.toast("full", "Your basket is full! Sell at the market stall.", 4);
        return true;
      }
      this.save.carry[it.good] = (this.save.carry[it.good] ?? 0) + 1;
      this.save.collected[it.good] = (this.save.collected[it.good] ?? 0) + 1;
      this.events.push({ type: "pickup" }, { type: "save" });
      return false;
    });
    // stages
    while (this.stage < STAGES.length && STAGES[this.stage].done(this.save)) {
      this.stage++;
      this.events.push({ type: "stage", n: this.stage });
    }
  }
}
