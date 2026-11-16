// Racing arenas: some quests are a race instead of a house. Every finish counts, there is no losing.
// World 4 (The Pattern Dimension) is about visual patterns, so the tracks use soft, solid colours:
// no checkered flags, no striped kerbs and no flashing.
// No runtime imports here, so the race engine can be tested headlessly with Node.

export type Vehicle = "car" | "boat" | "horse";

/** A stretch of track from `from` (0 to 1 around the lap) until the next zone starts. */
export interface Zone {
  from: number;
  vehicle: Vehicle;
  /** Top speed (arena pixels per second). */
  speed: number;
  /** How quickly the vehicle follows its nose (1 = instantly). Boats drift. */
  grip: number;
}

/** Something on the track: `at` is how far around the lap (0 to 1), `lane` is across it (-1 to 1). */
export interface Spot {
  at: number;
  lane: number;
}

export interface RaceDef {
  levelId: string;
  /** The vehicle on the menu and the world map. Zone races change vehicle as they go. */
  vehicle: Vehicle;
  icon: string;
  arena: string;
  host: string;
  intro: string[];
  /** Control points of the closed track, in a 1000 x 620 arena. */
  track: [number, number][];
  /** Track width in arena pixels. */
  width: number;
  /** One zone for a simple race; several for a rally. */
  zones: Zone[];
  /** Laps; when missing, it follows intensity (2 on gentle, 3 otherwise). */
  laps?: number;
  /** Rivals on the grid (3 or 5). */
  rivals: number;
  /** Rival speed multiplier on top of intensity. */
  pace: number;
  /** Your place on the starting grid (0 = front). */
  grid: number;
  obstacles: Spot[];
  boosts: Spot[];
  gems: Spot[];
  skill: { name: string; card: string; upgrade: string };
  practiceTip: string;
  reward: number;
}

const ellipse = (cx: number, cy: number, rx: number, ry: number, n: number): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry)];
  });

/** A figure eight (lemniscate) that crosses itself in the middle of the arena. */
const eight = (cx: number, cy: number, rx: number, ry: number, n: number): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    const d = 1 + Math.sin(t) ** 2;
    return [Math.round(cx + (rx * Math.cos(t)) / d), Math.round(cy + (ry * 2 * Math.sin(t) * Math.cos(t)) / d)];
  });

const spots = (list: [number, number][]): Spot[] => list.map(([at, lane]) => ({ at, lane }));

const CAR: Omit<Zone, "from"> = { vehicle: "car", speed: 270, grip: 1 };
const BOAT: Omit<Zone, "from"> = { vehicle: "boat", speed: 225, grip: 0.07 };
const HORSE: Omit<Zone, "from"> = { vehicle: "horse", speed: 250, grip: 0.5 };

export const RACES: RaceDef[] = [
  {
    levelId: "pattern_discomfort-1",
    vehicle: "car",
    icon: "🏎️",
    arena: "The Crystal Speedway",
    host: "Lumi",
    intro: [
      "Welcome to the Crystal Speedway! I'm Lumi, the race marshal.",
      "Fast things can make your heart beat quicker. That's just your body getting ready, and it's okay.",
      "Keep your eyes on the road just ahead of your kart. You choose where to look.",
      "Every finish counts, first or last. Ready?",
    ],
    track: [[150, 120], [500, 90], [850, 120], [910, 310], [850, 500], [640, 520], [500, 390], [360, 520], [150, 500], [90, 310]],
    width: 74,
    zones: [{ from: 0, ...CAR }],
    rivals: 3,
    pace: 1,
    grid: 0,
    obstacles: [],
    boosts: [],
    gems: [],
    skill: { name: "Awareness", card: "Notice how your body reacts, then choose where to look.", upgrade: "Awareness: you noticed your body's reaction and kept your eyes where you chose." },
    practiceTip: "Next time something feels busy to look at, try resting your eyes on one calm spot for a few breaths.",
    reward: 6,
  },
  {
    levelId: "pattern_discomfort-2",
    vehicle: "boat",
    icon: "⛵",
    arena: "The Shimmer Lake Regatta",
    host: "Coral",
    intro: [
      "Ahoy! I'm Coral, and this is the Shimmer Lake Regatta.",
      "The water sparkles a lot out here. If it feels too busy, look at the orange buoys instead. They stay still.",
      "Boats drift a little when they turn, so steer early and gently.",
      "Follow the buoys around the lake. Any finish is a good finish!",
    ],
    track: [[140, 160], [380, 90], [620, 170], [860, 110], [920, 330], [780, 520], [500, 470], [220, 530], [80, 350]],
    width: 92,
    zones: [{ from: 0, ...BOAT, speed: 230, grip: 0.06 }],
    rivals: 3,
    pace: 1,
    grid: 0,
    obstacles: [],
    boosts: [],
    gems: [],
    skill: { name: "Trigger awareness", card: "Notice which sights feel busy, and find a steady thing to look at.", upgrade: "Trigger awareness: you found the steady buoys when the water felt busy." },
    practiceTip: "Notice one place where things look busy, and pick a steady thing nearby you could look at instead.",
    reward: 6,
  },
  {
    levelId: "pattern_discomfort-3",
    vehicle: "horse",
    icon: "🐎",
    arena: "The Prism Derby",
    host: "Opal",
    intro: [
      "Hello, rider! I'm Opal. Welcome to the Prism Derby.",
      "Horses love a steady rhythm. Gallop, gallop, gallop. Your breathing can find a rhythm too.",
      "If you feel wobbly, slow down for a moment. The horse won't mind.",
      "Round and round the meadow track. Let's ride!",
    ],
    track: ellipse(500, 310, 400, 225, 14),
    width: 84,
    zones: [{ from: 0, ...HORSE }],
    rivals: 3,
    pace: 1,
    grid: 0,
    obstacles: [],
    boosts: [],
    gems: [],
    skill: { name: "Regulation", card: "A slow, steady rhythm helps your body settle.", upgrade: "Regulation: you found a steady rhythm, and slowed down when you needed to." },
    practiceTip: "When your body feels wound up, try breathing to a slow, steady count, like a horse's gallop.",
    reward: 7,
  },
  {
    levelId: "pattern_discomfort-4",
    vehicle: "car",
    icon: "🏁",
    arena: "The Crystal Grand Prix",
    host: "Prism",
    intro: [
      "Welcome to the Grand Prix! I'm Prism. This track is a figure eight, so you'll cross your own path in the middle.",
      "Crystal rocks sit on the road. Bumping one just slows you down for a moment. It's a surprise, not a danger.",
      "Blue arrow pads give you a burst of speed, and the purple gems are yours to collect.",
      "Five rivals this time, and they're quick. Steer around the rocks, and remember every finish counts!",
    ],
    track: eight(500, 310, 440, 270, 18),
    width: 70,
    zones: [{ from: 0, ...CAR, speed: 280 }],
    laps: 3,
    rivals: 5,
    pace: 1.02,
    grid: 3,
    obstacles: spots([[0.09, -0.45], [0.15, 0.5], [0.3, 0], [0.38, -0.5], [0.46, 0.45], [0.59, 0.5], [0.65, -0.45], [0.8, 0], [0.88, 0.5], [0.95, -0.5]]),
    boosts: spots([[0.05, 0.4], [0.22, -0.4], [0.55, -0.4], [0.72, 0.4]]),
    gems: spots([[0.12, 0], [0.19, -0.5], [0.26, 0.5], [0.34, 0.5], [0.42, -0.2], [0.62, 0], [0.69, 0.5], [0.76, -0.5], [0.84, -0.5], [0.92, 0]]),
    skill: { name: "Cognitive flexibility", card: "A jolt of surprise isn't the same as danger. Name it, then carry on.", upgrade: "Cognitive flexibility: bumps slowed you down, and you kept going." },
    practiceTip: "When something startles you, name it: \"that was a surprise, not a danger\", and take one slow breath.",
    reward: 8,
  },
  {
    levelId: "pattern_discomfort-5",
    vehicle: "car",
    icon: "🌈",
    arena: "The Rainbow Rally",
    host: "Nova",
    intro: [
      "This is it, the Rainbow Rally! I'm Nova, and this is the biggest race in the Pattern Dimension.",
      "It's three races in one. Drive the road in a kart, sail the lake in a boat, then gallop the meadow on a horse.",
      "You'll switch automatically at each change. Watch for cones on the road, logs on the lake and hay bales on the trail.",
      "You start in the middle of the pack, and the rivals are fast. Take the boosts, grab the gems, and go at your own pace.",
    ],
    track: [[120, 150], [330, 85], [520, 150], [700, 90], [900, 170], [910, 330], [760, 420], [880, 540], [600, 545], [420, 460], [240, 550], [85, 430], [165, 290]],
    width: 76,
    zones: [
      { from: 0, ...CAR, speed: 285 },
      { from: 0.36, ...BOAT, speed: 225 },
      { from: 0.68, ...HORSE, speed: 255 },
    ],
    laps: 3,
    rivals: 5,
    pace: 1.04,
    grid: 2,
    obstacles: spots([[0.08, 0.45], [0.16, -0.45], [0.24, 0.3], [0.31, -0.4], [0.44, 0.45], [0.52, -0.45], [0.6, 0.35], [0.74, -0.4], [0.82, 0.45], [0.92, -0.3]]),
    boosts: spots([[0.04, -0.3], [0.2, 0.4], [0.4, 0], [0.57, -0.3], [0.71, 0.4], [0.87, -0.4]]),
    gems: spots([[0.11, 0], [0.19, -0.5], [0.28, 0.5], [0.47, -0.4], [0.55, 0.4], [0.64, -0.3], [0.78, 0.4], [0.85, 0], [0.95, 0.5]]),
    skill: { name: "Agency", card: "Things change. You can still choose how you meet each change.", upgrade: "Agency: the race kept changing, and you stayed in charge of how you rode it." },
    practiceTip: "Pick one change in your day, big or small, and choose one way you want to meet it.",
    reward: 10,
  },
];

export function getRace(levelId: string): RaceDef | undefined {
  return RACES.find((r) => r.levelId === levelId);
}
