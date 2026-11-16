// Long quests: a whole world on one map, no houses. Each stage of the map is one of the world's five
// levels, so progress is saved as you go and you carry on from the last stage you finished.
//
// World 8, The Mountain of Doubt: your companion is taken by a shadow at the start. Fight through the
// jungle, sail a long river by boat, cross the snowfield, calm the frost dragon and set your companion free.
// World 9, The Valley of Blame: the companion you saved locks you in a dungeon and walks away. Fight the
// guards, find the keys, get past the Warden and climb out into the daylight. Their choice was not your fault.
//
// The companion's name is filled in by the game: "{mate}" in any line.
// No runtime imports here, so the engine can be play-tested headlessly with Node.

import type { Chapter } from "./adventure.ts";
import { openMaze } from "./hunts.ts";

type Grid = string[][];
const grid = (w: number, h: number, ch: string): Grid => Array.from({ length: h }, () => Array(w).fill(ch));
const carve = (g: Grid, x: number, y: number, w: number, h: number, ch: string) => {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (g[j]?.[i] !== undefined) g[j][i] = ch;
};
const put = (g: Grid, list: [number, number][], ch: string) => list.forEach(([x, y]) => (g[y][x] = ch));

function rng(seed: number) {
  let h = seed | 0;
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- World 8: jungle, river, snow, dragon
function mountainMap(): string[] {
  const W = 40;
  const jungle = openMaze(808, 9, 5, 0.35, 2); // 37 x 21
  const JH = jungle.length;
  const RIVER = 46;
  const SNOW = 26;
  const ARENA = 18;
  const H = ARENA + SNOW + RIVER + JH + 2;
  const g = grid(W, H, "#");
  const rand = rng(88);

  // the jungle maze along the bottom (you start at its bottom middle, your companion beside you)
  const jy = H - JH - 1;
  jungle.forEach((row, y) => [...row].forEach((c, x) => (g[jy + y][1 + x] = c === "#" ? "#" : c)));
  const [sx, sy] = (() => {
    for (let y = 0; y < JH; y++) for (let x = 0; x < W; x++) if (g[jy + y][x] === "P") return [x, jy + y];
    return [20, H - 3];
  })();
  g[sy][sx + 1] = "M";
  const floor: [number, number][] = [];
  for (let y = jy + 1; y < jy + JH - 4; y++) for (let x = 1; x < W - 1; x++) if (g[y][x] === ".") floor.push([x, y]);
  const take = (ch: string, n: number) => {
    for (let k = 0; k < n && floor.length; k++) {
      const i = Math.floor(rand() * floor.length);
      const [x, y] = floor.splice(i, 1)[0];
      g[y][x] = ch;
    }
  };
  take("Z", 7);
  take("b", 3);
  take("n", 3);
  take("h", 1);
  take("F", 1);
  // berry bushes stand in the open (never block a path: a bush sits where a hedge used to be)
  for (let k = 0, done = 0; k < 400 && done < 5; k++) {
    const x = 2 + Math.floor(rand() * (W - 4));
    const y = jy + 1 + Math.floor(rand() * (JH - 2));
    if (g[y][x] === "." && g[y][x - 1] === "." && g[y][x + 1] === "." && g[y - 1][x] === "." && g[y + 1][x] === ".") (g[y][x] = "B"), done++;
  }

  // the river: a dock at the top of the jungle, a long winding river, and a dock at the far end
  const ry = jy - RIVER;
  const mid = (y: number) => Math.round(20 + 9 * Math.sin((y - ry) / 7));
  for (let y = ry; y < jy; y++) carve(g, mid(y) - 2, y, 5, 1, "~");
  // a way out of the jungle up to the bottom dock
  const bx = mid(jy - 1);
  carve(g, bx - 1, jy - 1, 3, 2, "d");
  carve(g, bx - 1, jy + 1, 3, 1, ".");
  for (let x = Math.min(bx, 20); x <= Math.max(bx, 20); x++) g[jy + 1][x] = ".";
  g[jy + 1][bx] = "1"; // carry on from just below the bottom dock
  // the top dock
  const tx = mid(ry);
  carve(g, tx - 1, ry - 1, 3, 2, "d");

  // the snowfield: snow, a few snowy pines, frost zombies and knights
  const sy0 = ry - 1 - SNOW;
  carve(g, 1, sy0, W - 2, SNOW, ",");
  g[ry - 3][tx] = "2"; // carry on from just past the top dock
  for (let k = 0; k < 30; k++) {
    const x = 2 + Math.floor(rand() * (W - 4));
    const y = sy0 + 2 + Math.floor(rand() * (SNOW - 6));
    if (Math.abs(x - tx) > 3 && Math.abs(x - 20) > 2) g[y][x] = "*";
  }
  put(g, [[8, sy0 + 6], [31, sy0 + 8], [14, sy0 + 15], [26, sy0 + 18]], "Z");
  put(g, [[12, sy0 + 10], [28, sy0 + 12], [20, sy0 + 5]], "K");
  put(g, [[4, sy0 + 20], [35, sy0 + 4], [6, sy0 + 3]], "n");
  put(g, [[34, sy0 + 20]], "h");
  put(g, [[22, sy0 + 21]], "F");
  for (let x = 0; x < W; x++) if (g[sy0][x] === ",") g[sy0][x] = "*"; // pines along the top edge
  // the frost dragon's arena, with your companion's cage at the top
  const ay = sy0 - ARENA;
  carve(g, 4, ay, W - 8, ARENA, ",");
  carve(g, 18, sy0 - 1, 4, 2, ",");
  g[sy0 + 1][20] = "3"; // carry on from the arena gate
  put(g, [[19, ay + 1], [20, ay + 1], [19, ay + 2], [20, ay + 2]], "S");
  g[ay + 9][20] = "D";
  g[ay + 5][20] = "4"; // after the dragon: right by the cage
  put(g, [[6, ay + 2], [33, ay + 2], [6, ay + 15]], "n");
  put(g, [[33, ay + 15]], "h");
  put(g, [[21, sy0 - 2]], "F");
  return g.map((r) => r.join(""));
}

// ---------------------------------------------------------------- World 9: the dungeon
function dungeonMap(): string[] {
  const W = 34;
  const H = 64;
  const g = grid(W, H, "W");
  // your cell at the bottom, with a loose key in a chest, and the companion outside the bars
  carve(g, 14, 56, 6, 5, "_");
  put(g, [[16, 59]], "P");
  put(g, [[18, 57]], "C");
  put(g, [[16, 55], [17, 55]], "G");
  carve(g, 12, 50, 10, 5, "_");
  put(g, [[19, 52]], "M");
  put(g, [[16, 53]], "1"); // carry on from just outside the cell
  // the guard halls: a long winding way up, with skeleton guards and knights
  carve(g, 3, 44, 28, 6, "_");
  carve(g, 3, 30, 6, 14, "_");
  carve(g, 3, 30, 28, 5, "_");
  carve(g, 25, 35, 6, 9, "_");
  carve(g, 13, 37, 8, 5, "r");
  carve(g, 9, 39, 16, 1, "_"); // a corridor through the carpet room
  put(g, [[6, 46], [26, 47], [5, 38], [20, 32], [28, 40], [11, 33], [16, 45]], "Z");
  put(g, [[22, 46], [6, 33], [28, 37]], "K");
  put(g, [[29, 45]], "C"); // the deep key
  put(g, [[4, 48], [29, 31], [15, 39]], "n");
  put(g, [[4, 31]], "h");
  put(g, [[17, 47]], "F");
  put(g, [[16, 46]], "2"); // carry on from the guard hall
  // the iron door up to the Warden's hall
  carve(g, 16, 27, 3, 3, "_");
  put(g, [[16, 26], [17, 26], [18, 26]], "G");
  put(g, [[17, 28]], "3"); // carry on from in front of the iron door
  carve(g, 5, 8, 24, 18, "_");
  carve(g, 15, 8, 5, 18, "r");
  carve(g, 9, 13, 2, 2, "W");
  carve(g, 24, 13, 2, 2, "W");
  carve(g, 9, 20, 2, 2, "W");
  carve(g, 24, 20, 2, 2, "W");
  put(g, [[17, 14]], "X");
  put(g, [[8, 18], [27, 18]], "K");
  put(g, [[6, 24], [28, 9]], "n");
  put(g, [[28, 24]], "h");
  put(g, [[19, 24]], "F");
  put(g, [[17, 10]], "4"); // after the Warden
  // the stairs out into the daylight
  carve(g, 16, 3, 3, 5, "_");
  put(g, [[17, 3]], "E");
  return g.map((r) => r.join(""));
}

export const LONG_QUESTS: (Chapter & { pathwayId: string })[] = [
  {
    pathwayId: "self_doubt",
    levelId: "self_doubt-quest",
    title: "The Mountain of Doubt",
    icon: "⛰️",
    setting: "jungle",
    map: mountainMap(),
    guide: "Marina",
    fullColour: true,
    companion: "taken",
    intro: [
      "Hi {mate}! Ready for a big adventure? The Mountain of Doubt is the tallest place in the world.",
      "{mate}: \"Let's go together. I'm not sure I can make it, but with you, maybe I can.\"",
      "Wait... what's that cold wind?",
    ],
    afterCompanion: [
      "A shadow swept {mate} away, up towards the top of the mountain!",
      "The way is long: through the jungle, along the river by boat, across the snowfield, and up to the frost dragon.",
      "Doubt says \"you can't\". Every step you take says \"I can\". Let's go and bring {mate} home.",
      "Keep your tummy full, and rest at campfires. Swing with Space, eat with E.",
    ],
    outro: [
      "{mate}: \"You came for me! All the way up the mountain!\"",
      "Doubt said you couldn't. You did it anyway, one step at a time. That's what courage looks like.",
    ],
    goals: [
      { kind: "defeat", foe: "zombie", count: 5, text: "Clear a path: send 5 jungle zombies back to sleep" },
      { kind: "reach", mark: "2", text: "Sail the long river to the far dock" },
      { kind: "defeat", foe: "knight", count: 3, text: "Get past the 3 frost knights in the snowfield" },
      { kind: "dragon", text: "Calm the frost dragon: strike it while it rests" },
      { kind: "free", text: "Open the cage and free {mate}" },
    ],
    milestones: [
      { goal: 0, title: "The Whispering Jungle" },
      { goal: 1, title: "The Long River" },
      { goal: 2, title: "The Snowfall" },
      { goal: 3, title: "The Frost Dragon" },
      { goal: 4, title: "Together Again" },
    ],
    skill: { name: "Self-efficacy", card: "You've done hard things before. That's evidence you can again.", upgrade: "Self-efficacy: you climbed the whole Mountain of Doubt." },
    practiceTip: "Write down one hard thing you've done before. It's evidence you can do hard things.",
    reward: 30,
  },
  {
    pathwayId: "self_blame",
    levelId: "self_blame-quest",
    title: "The Valley of Blame",
    icon: "⛓️",
    setting: "castle",
    map: dungeonMap(),
    guide: "Marina",
    fullColour: true,
    companion: "betray",
    intro: [
      "{mate}: \"Come on, I know a shortcut through the old valley fort.\"",
      "{mate}: \"In here... and... sorry.\" CLANG! The cell door slams shut.",
      "{mate}: \"I had to. They promised me the treasure.\"",
    ],
    afterCompanion: [
      "{mate} walked away and left you locked in the dungeon.",
      "That hurts. But their choice was theirs, not yours. Being trusting is not a mistake.",
      "There's a loose chest in the corner of your cell. Let's find a way out, one gate at a time.",
    ],
    outro: [
      "Daylight! You climbed out of the dungeon all by yourself.",
      "What someone else chooses to do isn't your fault. You can let go of the blame, and keep the lesson.",
    ],
    goals: [
      { kind: "gate", count: 1, text: "Find the key in your cell and open the door" },
      { kind: "defeat", foe: "zombie", count: 6, text: "Get past 6 skeleton guards in the halls" },
      { kind: "gate", count: 2, text: "Find the deep key and open the iron door" },
      { kind: "boss", text: "Beat the Warden (strike when it's tired after a lunge)" },
      { kind: "exit", text: "Climb the stairs out into the daylight" },
    ],
    milestones: [
      { goal: 0, title: "Locked In" },
      { goal: 1, title: "The Guard Halls" },
      { goal: 2, title: "The Iron Door" },
      { goal: 3, title: "The Warden" },
      { goal: 4, title: "Daylight" },
    ],
    skill: { name: "Responsibility boundaries", card: "Some of it was yours. Much of it wasn't. Carry only what's yours.", upgrade: "Responsibility boundaries: you set down blame that was never yours." },
    practiceTip: "Think of something that went wrong. Write what was yours to carry, and what wasn't.",
    reward: 30,
  },
];

export function getLongQuest(pathwayId: string) {
  return LONG_QUESTS.find((q) => q.pathwayId === pathwayId);
}
