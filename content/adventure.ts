// World 5 (The Endless Journey) is one adventure in five chapters: a shadow steals your Soul of Freedom and
// your colours with it. Cross a jungle maze full of sleepy zombies, find the castle key, get past the knights
// and the dragon, and free your soul at the top of the tower. Hunger matters the whole way: hunt for food.
// No runtime imports here, so the adventure engine can be play-tested headlessly with Node.

export type Setting = "jungle" | "castle";

export type Goal =
  | { kind: "eat"; text: string }
  | { kind: "defeat"; foe: "zombie" | "knight"; count?: number; text: string }
  /** Open chests (each holds a key). `count` defaults to 1. */
  | { kind: "chest"; count?: number; text: string }
  /** Unlock gates (each uses up a key). `count` defaults to 1. */
  | { kind: "gate"; count?: number; text: string }
  | { kind: "dragon"; text: string }
  | { kind: "crystals"; text: string }
  | { kind: "free"; text: string }
  | { kind: "exit"; text: string }
  /** Get to a place on the map, marked by a digit ('1' to '4'). */
  | { kind: "reach"; mark: string; text: string }
  /** Beat the boss knight ('X'). */
  | { kind: "boss"; text: string };

export interface Chapter {
  levelId: string;
  title: string;
  icon: string;
  setting: Setting;
  /**
   * The map, one character per 16px tile:
   *   #  jungle trees (wall)   W  castle wall   .  grass   _  stone floor   r  carpet
   *   P  you   Z  zombie   K  knight   D  dragon   b  jungle hog
   *   B  berry bush (hit it for fruit)   n  a snack   h  heart flower
   *   C  chest (holds the castle key)   G  locked gate   F  campfire (you wake up here)   E  the way on
   *   S  the soul's cage   c  a chain crystal holding the cage
   * Long quests (Worlds 8 and 9) also use:
   *   ~  river (you need a boat)   d  a dock: walk off it onto the water and you're boating
   *   ,  snow   *  snowy pine (wall)   X  the boss knight   M  where the companion stands at the start
   *   1 to 4  places on the map (for "reach" goals, and where you carry on from after each level)
   */
  map: string[];
  guide: string;
  intro: string[];
  /** Only the first chapter: lines after the shadow takes your colours. */
  afterSteal?: string[];
  outro: string[];
  goals: Goal[];
  /** The first chapter starts in colour and plays the shadow stealing it. */
  stealColour?: boolean;
  /** You already carry the castle key. */
  startKey?: boolean;
  /** Long quests are in full colour (only World 5 takes your colours away). */
  fullColour?: boolean;
  /**
   * A companion at the start: "taken" (a shadow carries them off, and they wait in the cage at the end),
   * or "betray" (they lock you in and walk away).
   */
  companion?: "taken" | "betray";
  /** Lines after the companion scene. */
  afterCompanion?: string[];
  /**
   * One long map that is a whole world: each listed goal (by index) completes the next level of the world,
   * so progress is saved along the way and you carry on from the last level you finished.
   */
  milestones?: { goal: number; title: string }[];
  skill: { name: string; card: string; upgrade: string };
  practiceTip: string;
  reward: number;
}

// ---------------------------------------------------------------- map builders
function rng(seed: number) {
  let h = seed | 0;
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Grid = string[][];
const grid = (w: number, h: number, ch: string): Grid => Array.from({ length: h }, () => Array(w).fill(ch));
const carve = (g: Grid, x: number, y: number, w: number, h: number, ch: string) => {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) g[j][i] = ch;
};
const put = (g: Grid, list: [number, number][], ch: string) => list.forEach(([x, y]) => (g[y][x] = ch));
const rows = (g: Grid) => g.map((r) => r.join(""));

interface MazeOpts {
  seed: number;
  cols: number;
  rows: number;
  zombies: number;
  bushes: number;
  hogs: number;
  snacks: number;
  hearts: number;
  chest?: boolean;
  clearings: number;
}

/**
 * A jungle maze with paths two tiles wide (room to swing a sword), a few loops and clearings.
 * You start top left; the way on is the furthest point; the chest hides in the furthest dead end.
 */
function jungleMaze(o: MazeOpts): string[] {
  const rand = rng(o.seed);
  const W = o.cols * 3 + 1;
  const H = o.rows * 3 + 1;
  const g = grid(W, H, "#");
  const id = (x: number, y: number) => y * o.cols + x;
  const links: Set<number>[] = Array.from({ length: o.cols * o.rows }, () => new Set());
  for (let y = 0; y < o.rows; y++) for (let x = 0; x < o.cols; x++) carve(g, 1 + 3 * x, 1 + 3 * y, 2, 2, ".");
  const open = (ax: number, ay: number, bx: number, by: number) => {
    links[id(ax, ay)].add(id(bx, by));
    links[id(bx, by)].add(id(ax, ay));
    if (bx !== ax) carve(g, 3 * Math.max(ax, bx), 1 + 3 * ay, 1, 2, ".");
    else carve(g, 1 + 3 * ax, 3 * Math.max(ay, by), 2, 1, ".");
  };
  const near = (x: number, y: number) =>
    ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).map(([dx, dy]) => [x + dx, y + dy] as [number, number]).filter(([a, b]) => a >= 0 && b >= 0 && a < o.cols && b < o.rows);

  // carve a perfect maze, then add loops so there's more than one way round
  const seen = new Set([0]);
  const stack: [number, number][] = [[0, 0]];
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = near(x, y).filter(([a, b]) => !seen.has(id(a, b)));
    if (!next.length) {
      stack.pop();
      continue;
    }
    const [a, b] = next[Math.floor(rand() * next.length)];
    open(x, y, a, b);
    seen.add(id(a, b));
    stack.push([a, b]);
  }
  for (let y = 0; y < o.rows; y++)
    for (let x = 0; x < o.cols; x++)
      if (rand() < 0.12) {
        const n = near(x, y).filter(([a, b]) => !links[id(x, y)].has(id(a, b)));
        if (n.length) open(x, y, ...n[Math.floor(rand() * n.length)]);
      }
  // clearings: open 2 x 2 cells into one glade
  for (let k = 0; k < o.clearings; k++) {
    const x = 1 + Math.floor(rand() * (o.cols - 2));
    const y = 1 + Math.floor(rand() * (o.rows - 2));
    carve(g, 1 + 3 * x, 1 + 3 * y, 5, 5, ".");
    open(x, y, x + 1, y);
    open(x, y, x, y + 1);
    open(x + 1, y, x + 1, y + 1);
    open(x, y + 1, x + 1, y + 1);
  }

  // how far each cell is from the start
  const dist = new Array(o.cols * o.rows).fill(-1);
  dist[0] = 0;
  const q = [0];
  while (q.length) {
    const c = q.shift()!;
    for (const n of links[c]) if (dist[n] < 0) (dist[n] = dist[c] + 1), q.push(n);
  }
  const cells = dist.map((d, c) => ({ c, d, x: c % o.cols, y: Math.floor(c / o.cols) })).sort((a, b) => b.d - a.d);
  const used = new Set<number>([0]);
  const at = (c: { x: number; y: number }, corner = 0): [number, number] => [1 + 3 * c.x + (corner & 1), 1 + 3 * c.y + (corner >> 1)];
  const take = (pick: (typeof cells)[number] | undefined, ch: string, corner = 0) => {
    if (!pick) return;
    used.add(pick.c);
    put(g, [at(pick, corner)], ch);
  };

  take(cells[0], "E", 3);
  const deadEnds = cells.filter((c) => links[c.c].size === 1 && !used.has(c.c));
  if (o.chest) take(deadEnds.shift(), "C", 0);
  // a campfire about halfway, so a rest never sends you far back
  const half = cells[0].d / 2;
  take([...cells].filter((c) => !used.has(c.c)).sort((a, b) => Math.abs(a.d - half) - Math.abs(b.d - half))[0], "F", 3);
  for (let k = 0; k < o.bushes; k++) take(deadEnds.shift() ?? cells.find((c) => !used.has(c.c) && c.d > 1), "B", 0);
  // zombies spread evenly along the way, never right next to the start
  const far = cells.filter((c) => c.d >= 3 && !used.has(c.c)).reverse();
  for (let k = 0; k < o.zombies && far.length; k++) take(far[Math.floor(((k + 0.5) * far.length) / o.zombies)], "Z", 3);
  const free = () => cells.filter((c) => !used.has(c.c) && c.d >= 2);
  for (let k = 0; k < o.hogs; k++) {
    const f = free();
    take(f[Math.floor(rand() * f.length)], "b", 3);
  }
  for (let k = 0; k < o.snacks; k++) {
    const f = free();
    take(f[Math.floor(rand() * f.length)], "n", 1);
  }
  for (let k = 0; k < o.hearts; k++) {
    const f = free();
    take(f[Math.floor(rand() * f.length)], "h", 2);
  }
  // two bushes near the start so the first meal is close
  put(g, ([[2, 4], [5, 2]] as [number, number][]).filter(([x, y]) => g[y][x] === "."), "B");
  g[1][1] = "P";
  return rows(g);
}

/** The jungle edge, the outer gate, the courtyard of knights and the great hall. */
function castleGate(): string[] {
  const g = grid(34, 26, "W");
  // jungle at the bottom
  carve(g, 1, 19, 32, 6, ".");
  put(g, [[3, 20], [4, 23], [28, 21], [30, 23], [12, 23], [22, 22], [7, 20]], "#");
  put(g, [[2, 23], [31, 20], [10, 21], [25, 24]], "B");
  put(g, [[8, 22], [26, 21]], "Z");
  put(g, [[5, 21]], "b");
  put(g, [[19, 20]], "n");
  // the outer wall and its gate
  put(g, [[16, 18], [17, 18]], "G");
  // the courtyard
  carve(g, 1, 10, 32, 8, "_");
  carve(g, 6, 12, 2, 2, "W");
  carve(g, 26, 12, 2, 2, "W");
  carve(g, 16, 10, 2, 8, "r");
  put(g, [[9, 15], [24, 15], [16, 12]], "K");
  put(g, [[2, 11], [31, 16]], "n");
  put(g, [[31, 11]], "h");
  put(g, [[15, 16]], "F");
  // through the inner wall to the great hall
  carve(g, 15, 9, 4, 1, "_");
  carve(g, 4, 2, 26, 7, "_");
  carve(g, 15, 2, 4, 7, "r");
  carve(g, 9, 4, 2, 2, "W");
  carve(g, 23, 4, 2, 2, "W");
  put(g, [[7, 6], [27, 6]], "K");
  put(g, [[5, 3]], "n");
  put(g, [[16, 2], [17, 2]], "E");
  put(g, [[16, 23]], "P");
  return rows(g);
}

/** A wide hall with four pillars: room to dodge. */
function dragonKeep(): string[] {
  const g = grid(30, 22, "W");
  carve(g, 1, 1, 28, 20, "_");
  carve(g, 13, 1, 4, 20, "r");
  for (const [x, y] of [[6, 6], [22, 6], [6, 14], [22, 14]]) carve(g, x, y, 2, 2, "W");
  put(g, [[15, 7]], "D");
  put(g, [[2, 2], [27, 2], [2, 19], [27, 19], [10, 10]], "n");
  put(g, [[2, 10], [27, 10]], "h");
  put(g, [[14, 1], [15, 1]], "E");
  put(g, [[16, 19]], "F");
  put(g, [[15, 18]], "P");
  return rows(g);
}

/** The top of the tower: the cage, three chain crystals and the last guards. */
function soulTower(): string[] {
  const g = grid(30, 24, "W");
  carve(g, 1, 1, 28, 22, "_");
  carve(g, 11, 5, 8, 8, "r");
  put(g, [[14, 8], [15, 8], [14, 9], [15, 9]], "S");
  put(g, [[10, 6], [19, 6], [14, 13]], "c");
  carve(g, 5, 15, 2, 2, "W");
  carve(g, 23, 15, 2, 2, "W");
  put(g, [[5, 4], [24, 4], [4, 19], [25, 19]], "K");
  put(g, [[9, 17], [20, 17], [14, 16]], "Z");
  put(g, [[2, 2], [27, 21], [2, 21], [27, 2]], "n");
  put(g, [[2, 12], [27, 12]], "h");
  put(g, [[14, 21]], "F");
  put(g, [[15, 21]], "P");
  return rows(g);
}

// ---------------------------------------------------------------- the chapters
export const CHAPTERS: Chapter[] = [
  {
    levelId: "going_out_discomfort-1",
    title: "The Grey Jungle",
    icon: "🌴",
    setting: "jungle",
    map: jungleMaze({ seed: 51, cols: 11, rows: 7, zombies: 5, bushes: 4, hogs: 3, snacks: 3, hearts: 1, clearings: 2 }),
    guide: "Marina",
    stealColour: true,
    intro: [
      "Welcome to the Endless Journey, traveller. I'm Marina. Far from home, the jungle can feel big and strange.",
      "Wait. Do you feel that chill? Something is coming...",
    ],
    afterSteal: [
      "Oh no! A shadow took your Soul of Freedom, and all your colours went with it.",
      "It flew far away, past the jungle and up to the castle tower. We'll get it back, one step at a time.",
      "Keep an eye on your tummy. Out here you need food to keep going: hit berry bushes, pick up nuts, or hunt the jungle hogs. Press E (or Eat) to eat.",
      "Sleepy jungle zombies wander the maze. Swing your sword with Space (or the ⚔ button) to send them back to sleep.",
    ],
    outro: ["You found the way out of the jungle maze! Far from home, and still going. That's brave."],
    goals: [
      { kind: "eat", text: "Your tummy is rumbling: find some food and eat it" },
      { kind: "defeat", foe: "zombie", count: 3, text: "Send 3 jungle zombies back to sleep" },
      { kind: "exit", text: "Find the glowing way out of the jungle maze" },
    ],
    skill: { name: "Awareness", card: "Notice what feels hard about being far from home.", upgrade: "Awareness: you noticed the strange, scary feeling, and kept exploring anyway." },
    practiceTip: "Name one place that feels far from your safe place, and one small thing that would make it feel a bit closer.",
    reward: 8,
  },
  {
    levelId: "going_out_discomfort-2",
    title: "The Buried Chest",
    icon: "🗝️",
    setting: "jungle",
    map: jungleMaze({ seed: 77, cols: 13, rows: 8, zombies: 8, bushes: 5, hogs: 4, snacks: 3, hearts: 2, chest: true, clearings: 3 }),
    guide: "Marina",
    intro: [
      "The castle is locked tight. Long ago, someone hid the castle key in an old chest deep in this jungle.",
      "The maze is bigger here, and the zombies are grumpier. Keep your tummy full.",
      "If you get too tired, you'll wake up at the last campfire you passed. Nothing is lost.",
    ],
    outro: ["The castle key! It's heavy and warm in your hand. Next stop: the castle."],
    goals: [
      { kind: "chest", text: "Find the old chest hidden in the jungle and open it" },
      { kind: "exit", text: "Carry the castle key out of the jungle" },
    ],
    skill: { name: "Planning", card: "A plan with rest stops makes a long way feel shorter.", upgrade: "Planning: you used campfires as rest stops and kept your energy up." },
    practiceTip: "Plan a short trip with one rest stop and one way back, even if you don't take it yet.",
    reward: 9,
  },
  {
    levelId: "going_out_discomfort-3",
    title: "The Castle Gate",
    icon: "🏰",
    setting: "castle",
    map: castleGate(),
    guide: "Marina",
    startKey: true,
    intro: [
      "There's the castle. Your key fits the big gate at the top of the path.",
      "Knights guard the courtyard and the great hall. Their shields block your sword from the front.",
      "Wait for a knight to lunge at you, step aside, then strike while it catches its breath.",
    ],
    outro: ["The knights bow and step aside. Brave and kind, that's you."],
    goals: [
      { kind: "gate", text: "Unlock the castle gate with your key" },
      { kind: "defeat", foe: "knight", text: "Get past every castle knight" },
      { kind: "exit", text: "Go through the great hall to the dragon's keep" },
    ],
    skill: { name: "Gradual practice", card: "One step, then the next. Small wins add up.", upgrade: "Gradual practice: one knight at a time, you made it through the whole castle." },
    practiceTip: "Choose one small step towards a place you've been avoiding, like walking to the end of your street.",
    reward: 10,
  },
  {
    levelId: "going_out_discomfort-4",
    title: "The Dragon's Keep",
    icon: "🐉",
    setting: "castle",
    map: dragonKeep(),
    guide: "Marina",
    startKey: true,
    intro: [
      "A dragon guards the stairs to the tower. It isn't mean. It's scared, just like we all get sometimes.",
      "Before it breathes fire, the floor glows. Step out of the glow, and the fire can't reach you.",
      "After breathing, it lands to rest. That's your moment to tap it with your sword.",
      "Big feelings are like dragon fire: they rise, they peak, and they pass.",
    ],
    outro: ["The dragon lets out a long, slow breath and settles. Then it flies off to rest. Even big fears calm down in time."],
    goals: [
      { kind: "dragon", text: "Calm the dragon: strike it while it rests" },
      { kind: "exit", text: "Climb the stairs to the tower top" },
    ],
    skill: { name: "Psychoeducation", card: "Panic is like a wave: it rises, peaks and passes.", upgrade: "Psychoeducation: you waited out the fire, and it passed every time." },
    practiceTip: "Next time a big feeling rises, notice it peak and count slowly while it passes.",
    reward: 12,
  },
  {
    levelId: "going_out_discomfort-5",
    title: "The Soul of Freedom",
    icon: "🌈",
    setting: "castle",
    map: soulTower(),
    guide: "Marina",
    startKey: true,
    intro: [
      "The top of the tower! Your Soul of Freedom glows inside that cage, held by three chain crystals.",
      "Break the crystals with your sword, then open the cage. The last guards are here too.",
      "You've come so far. You've got this.",
    ],
    outro: [
      "Your Soul of Freedom is home, and so are your colours: your hair, your clothes, your smile. You're you again!",
      "Freedom isn't about never feeling scared. It's knowing you can go out, explore, and find your way home.",
    ],
    goals: [
      { kind: "crystals", text: "Break the 3 chain crystals holding the cage" },
      { kind: "free", text: "Open the cage and take back your Soul of Freedom" },
    ],
    skill: { name: "Confidence", card: "Your safe place comes with you, inside.", upgrade: "Confidence: you travelled far from home and brought your colours back." },
    practiceTip: "Pick one place you'd like to go, and plan it as a small adventure, with snacks and a way home.",
    reward: 15,
  },
];

export function getChapter(levelId: string): Chapter | undefined {
  return CHAPTERS.find((c) => c.levelId === levelId);
}
