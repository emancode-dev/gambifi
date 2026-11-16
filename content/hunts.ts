// World 7, The Hunting Grounds: no houses, just an open forest maze full of animals. Each level is a timed
// hunt against computer rival hunters (and any friends who join). Hunting is gentle: tap an animal with
// your sword and it drops a trophy and scampers off into the bushes. Hunt the most to win and move on to
// the next grounds, where the animals are quicker and tougher.
// No runtime imports here, so the hunt engine can be play-tested headlessly with Node.

export type AnimalKind = "chicken" | "boar" | "fox" | "wolf" | "lion";

export interface HuntDef {
  levelId: string;
  n: number;
  title: string;
  icon: string;
  animal: AnimalKind;
  /** Plural name for messages. */
  animals: string;
  /** How many animals roam the grounds at once. */
  count: number;
  /** Taps needed per animal. */
  hp: number;
  speed: number;
  /** How close you can get before it runs. */
  flee: number;
  seconds: number;
  rivals: number;
  /** Rival hunters' speed (yours is 72) and how often they land a tap (0 to 1). */
  rivalSpeed: number;
  rivalAim: number;
  map: string[];
  intro: string[];
  skill: { name: string; card: string; upgrade: string };
  practiceTip: string;
  reward: number;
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

/**
 * An open maze: paths three tiles wide, many loops and grassy glades, trees ('#') for walls.
 * 'P' is where you start (bottom middle).
 */
export function openMaze(seed: number, cols: number, rows: number, loops = 0.3, glades = 4): string[] {
  const rand = rng(seed);
  const W = cols * 4 + 1;
  const H = rows * 4 + 1;
  const g = Array.from({ length: H }, () => Array(W).fill("#"));
  const carve = (x: number, y: number, w: number, h: number) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (j > 0 && i > 0 && j < H - 1 && i < W - 1) g[j][i] = ".";
  };
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) carve(1 + 4 * x, 1 + 4 * y, 3, 3);
  const open = (ax: number, ay: number, bx: number, by: number) => {
    if (bx !== ax) carve(4 * Math.max(ax, bx), 1 + 4 * ay, 1, 3);
    else carve(1 + 4 * ax, 4 * Math.max(ay, by), 3, 1);
  };
  const seen = new Set<number>();
  const stack: [number, number][] = [[Math.floor(cols / 2), rows - 1]];
  seen.add(stack[0][1] * cols + stack[0][0]);
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
      .map(([dx, dy]) => [x + dx, y + dy] as [number, number])
      .filter(([a, b]) => a >= 0 && b >= 0 && a < cols && b < rows && !seen.has(b * cols + a));
    if (!next.length) {
      stack.pop();
      continue;
    }
    const [a, b] = next[Math.floor(rand() * next.length)];
    open(x, y, a, b);
    seen.add(b * cols + a);
    stack.push([a, b]);
  }
  // loops, so animals (and you) can circle round
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      if (x + 1 < cols && rand() < loops) open(x, y, x + 1, y);
      if (y + 1 < rows && rand() < loops) open(x, y, x, y + 1);
    }
  // grassy glades
  for (let k = 0; k < glades; k++) {
    const x = Math.floor(rand() * (cols - 1));
    const y = Math.floor(rand() * (rows - 1));
    carve(1 + 4 * x, 1 + 4 * y, 7, 7);
  }
  g[H - 3][1 + 4 * Math.floor(cols / 2) + 1] = "P";
  return g.map((r) => r.join(""));
}

export const HUNTS: HuntDef[] = [
  {
    levelId: "low_mood-1",
    n: 1,
    title: "The Meadow Hunt",
    icon: "🐔",
    animal: "chicken",
    animals: "chickens",
    count: 9,
    hp: 1,
    speed: 34,
    flee: 40,
    seconds: 90,
    rivals: 2,
    rivalSpeed: 46,
    rivalAim: 0.45,
    map: openMaze(71, 9, 7, 0.35, 3),
    intro: [
      "Welcome to the Hunting Grounds! No houses here, just an open maze full of animals.",
      "Tap an animal with your sword and it drops a trophy, then scampers off into the bushes. Nobody gets hurt.",
      "Two rival hunters are out here too. Collect the most trophies before time runs out to win!",
    ],
    skill: { name: "Behavioural activation", card: "Starting small still counts as starting.", upgrade: "Behavioural activation: you got moving, one chicken at a time." },
    practiceTip: "Choose one small, enjoyable activity and do just the first step.",
    reward: 8,
  },
  {
    levelId: "low_mood-2",
    n: 2,
    title: "The Boar Woods",
    icon: "🐗",
    animal: "boar",
    animals: "wild boars",
    count: 8,
    hp: 2,
    speed: 46,
    flee: 56,
    seconds: 100,
    rivals: 3,
    rivalSpeed: 52,
    rivalAim: 0.5,
    map: openMaze(97, 10, 8, 0.3, 4),
    intro: ["The Boar Woods. Boars are quick and take two taps each.", "Corner them where the paths end, and keep moving. Three rivals this time!"],
    skill: { name: "Momentum", card: "One small step makes the next one easier.", upgrade: "Momentum: every trophy made the next one easier." },
    practiceTip: "Do one small task, then notice how you feel afterwards.",
    reward: 10,
  },
  {
    levelId: "low_mood-3",
    n: 3,
    title: "The Fox Thicket",
    icon: "🦊",
    animal: "fox",
    animals: "foxes",
    count: 8,
    hp: 2,
    speed: 56,
    flee: 70,
    seconds: 110,
    rivals: 3,
    rivalSpeed: 58,
    rivalAim: 0.55,
    map: openMaze(131, 11, 8, 0.25, 4),
    intro: ["The Fox Thicket. Foxes are sly: they spot you from further away.", "Come at them round a corner, and keep a steady rhythm."],
    skill: { name: "Routine", card: "A steady rhythm carries you through the day.", upgrade: "Routine: a steady rhythm outsmarted the foxes." },
    practiceTip: "Pick one routine anchor (a walk, a meal, a bedtime) to keep this week.",
    reward: 12,
  },
  {
    levelId: "low_mood-4",
    n: 4,
    title: "The Wolf Hills",
    icon: "🐺",
    animal: "wolf",
    animals: "wolves",
    count: 7,
    hp: 3,
    speed: 64,
    flee: 76,
    seconds: 120,
    rivals: 4,
    rivalSpeed: 62,
    rivalAim: 0.6,
    map: openMaze(167, 12, 9, 0.28, 5),
    intro: ["The Wolf Hills. Wolves are swift and need three taps.", "Hunting with a friend helps here: invite one from 👥 Friends and hunt side by side!"],
    skill: { name: "Connection", card: "Hard things feel lighter with someone beside you.", upgrade: "Connection: you kept going in the hardest hills." },
    practiceTip: "Send a short message to someone you trust.",
    reward: 14,
  },
  {
    levelId: "low_mood-5",
    n: 5,
    title: "The Legend Grounds",
    icon: "🦁",
    animal: "lion",
    animals: "lions",
    count: 6,
    hp: 4,
    speed: 70,
    flee: 84,
    seconds: 130,
    rivals: 4,
    rivalSpeed: 66,
    rivalAim: 0.65,
    map: openMaze(211, 12, 10, 0.3, 6),
    intro: ["The Legend Grounds! The lions here are the fastest animals of all.", "Everything you've learned comes together. Win this and you're a Hunting Legend."],
    skill: { name: "Mastery", card: "Notice what you can do. You've earned it.", upgrade: "Mastery: you became a Hunting Legend." },
    practiceTip: "Write down one thing you did well this week.",
    reward: 18,
  },
];

export function getHunt(levelId: string): HuntDef | undefined {
  return HUNTS.find((h) => h.levelId === levelId);
}
