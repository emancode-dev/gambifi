// The ten worlds: biome look, enemies, water/islands, villagers, and world-specific wisdom.
import type { PathwayId } from "./pathways";
import type { RoomTheme } from "@/game/engine/types";

export type EnemyKind = "lizard" | "fox" | "thief" | "dragon" | "shark" | "pirate" | "bat" | "spider" | "flam" | "snake" | "slime" | "spirit";
export type Biome = "meadow" | "town" | "castle" | "crystal" | "coast" | "maze" | "forest" | "canyon" | "volcano" | "garden";

export interface WorldDef {
  pathwayId: PathwayId;
  biome: Biome;
  enemies: EnemyKind[];
  /** Unused since worlds got their own layouts (game/scenes/layouts.ts). Kept for old saves/tools. */
  islands: number[];
  lake: boolean;
  roofs: string[];
  walls: string[];
  room: RoomTheme;
  /** Short story-wisdom lines revealed with each found piece. */
  tips: string[];
  villagers: string[]; // names for generated hosts
}

const R = (wall: string, wallAccent: string, pattern: RoomTheme["pattern"], trim: string, floor: string, floorDark: string, rug?: string): RoomTheme => ({ wall, wallAccent, pattern, trim, floor, floorDark, rug });

export const WORLDS: WorldDef[] = [
  {
    pathwayId: "social_interaction", biome: "meadow", enemies: ["lizard", "fox"], islands: [], lake: true,
    roofs: [], walls: [], room: R("#f4c27a", "#e8a85a", "diamonds", "#a85a24", "#c8783c", "#9c5424", "#d82800"),
    tips: [], villagers: [],
  },
  {
    pathwayId: "crowd_discomfort", biome: "town", enemies: ["thief", "fox", "slime"], islands: [], lake: false,
    roofs: ["#d83c3c", "#3c7cd8", "#e8a030", "#48a848", "#a048c8"], walls: ["#fce8c8", "#f4f4f4", "#e8d0b0"],
    room: R("#f8e0b8", "#ecc890", "stripes", "#8c4c20", "#c89058", "#a06c38", "#3c7cd8"),
    tips: ["You can always step to the edge of a crowd and breathe.", "Notice five calm things around you, it helps your body settle.", "A plan with exits and rest stops makes busy places feel smaller.", "Leaving early is allowed. Trying is the brave part.", "Busy moments pass. You can wait for a quieter one.", "Bring a friend, two people make a crowd feel friendlier."],
    villagers: ["Rosa", "Theo", "Mags", "Ivo", "Juno", "Basil", "Pip", "Nell", "Otto", "Wynn"],
  },
  {
    pathwayId: "enclosed_space_discomfort", biome: "castle", enemies: ["spider", "thief", "dragon"], islands: [], lake: true,
    roofs: ["#7c7ca8", "#5c8cc8", "#a85c5c", "#6ca86c"], walls: ["#d8d8e4", "#c8c0d0"],
    room: R("#d8d8e8", "#c0c0d8", "stone", "#5c5c7c", "#b0a090", "#8c7c6c", "#8c3cc8"),
    tips: ["Your body's alarm is loud, but it isn't always right.", "Doors open from the inside too. Exits are always there.", "Open spaces first, smaller ones later, at your own pace.", "Lights, pauses and a friend are all fair tools.", "Stairs instead of the lift is a perfectly good choice.", "Breathe out slowly, longer out than in."],
    villagers: ["Sir Bo", "Dame Iris", "Quill", "Hollis", "Marlo", "Tess", "Garrick", "Liesel", "Fitz", "Odette"],
  },
  {
    pathwayId: "pattern_discomfort", biome: "crystal", enemies: ["spirit", "fox"], islands: [], lake: true,
    roofs: ["#c86cd8", "#6cc8d8", "#f088b0", "#8c8cf0"], walls: ["#f4ecfc", "#e8f8fc"],
    room: R("#f0e4fc", "#dcc8f4", "dots", "#7c5ca8", "#c8b4e0", "#a890c8", "#38c8c8"),
    tips: ["Looking away is a skill, not a failure.", "Discomfort isn't danger. You can name it and let it pass.", "You choose the distance. Always.", "Some things just aren't for you, and that's okay.", "A calm picture in your mind can be your safe spot.", "Boundaries with screens and images are healthy."],
    villagers: ["Lumi", "Prism", "Ash", "Coral", "Nova", "Zephyr", "Iri", "Opal", "Sky", "Facet"],
  },
  {
    pathwayId: "going_out_discomfort", biome: "coast", enemies: ["slime", "shark", "pirate"], islands: [], lake: true,
    roofs: ["#3c8cd8", "#f0f0f0", "#e8603c", "#38b8a8"], walls: ["#fcf4e0", "#e0f0f8"],
    room: R("#e0f0fc", "#c8e4f8", "stripes", "#2c6c9c", "#d8c098", "#b89c70", "#e8603c"),
    tips: ["Panic is a wave, it rises, peaks, and passes.", "Small trips count. The front gate is a journey too.", "Plan a route with rest stops and a way back.", "A trusted person can come along for the first try.", "Detours aren't failures, they're new routes.", "Your safe place comes with you, inside."],
    villagers: ["Captain Sol", "Marina", "Gull", "Skipper", "Coral", "Tide", "Harbor", "Pearl", "Finn", "Breeze"],
  },
  {
    pathwayId: "overthinking", biome: "maze", enemies: ["fox", "thief", "slime"], islands: [], lake: false,
    roofs: ["#48a848", "#3c7c3c", "#c8a030", "#7c5ca8"], walls: ["#f4f0e0", "#e8e8d8"],
    room: R("#e4f4dc", "#cce8c0", "plaid", "#3c6c3c", "#b8a07c", "#988060", "#7c5ca8"),
    tips: ["A thought is a guess, not a fortune-teller.", "Some worries need action; some just need time.", "Enough information is enough. You can decide.", "Put the worry down and come back to now.", "Write it down, then let your head rest.", "Unanswered questions can wait on the shelf."],
    villagers: ["Sage", "Puzzle", "Rook", "Maple", "Riddle", "Hedge", "Clover", "Knot", "Ivy", "Echo"],
  },
  {
    pathwayId: "low_mood", biome: "forest", enemies: ["snake", "lizard", "shark"], islands: [], lake: true,
    roofs: ["#8c5c3c", "#c84c3c", "#4c8c4c", "#d8a040"], walls: ["#e8d8b8", "#d8c8a8"],
    room: R("#e8f0d0", "#d0e0b0", "dots", "#5c4c2c", "#a8885c", "#886840", "#c84c3c"),
    tips: ["One tiny step is still a step forward.", "You don't have to feel like it to start.", "Rest and a little movement both help.", "A message to someone kind can lift the fog a bit.", "Small joys count, even small ones.", "Reaching out for help is strong, not weak."],
    villagers: ["Fern", "Moss", "Bramble", "Willow", "Acorn", "Hazel", "Birch", "Rowan", "Sorrel", "Thistle"],
  },
  {
    pathwayId: "self_doubt", biome: "volcano", enemies: ["flam", "dragon", "lizard"], islands: [], lake: false,
    roofs: ["#5c5c6c", "#c83c2c", "#3c3c4c", "#e8803c"], walls: ["#e8e0e0", "#d8d0d0"],
    room: R("#f0e0d8", "#e0c8bc", "stone", "#6c3c2c", "#a89088", "#88706c", "#e8803c"),
    tips: ["You've done hard things before. That's evidence.", "Different starting points make different paths.", "A big goal is just small steps stacked up.", "Try it and see, that's how scientists learn.", "Feedback is about the task, not your worth.", "Effort counts, even when it isn't perfect."],
    villagers: ["Ember", "Cinder", "Basalt", "Blaze", "Obsidian", "Ash", "Magma", "Pumice", "Scoria", "Flare"],
  },
  {
    pathwayId: "self_blame", biome: "canyon", enemies: ["bat", "spider", "thief"], islands: [], lake: false,
    roofs: ["#c8603c", "#e8a040", "#a84c2c", "#5c8cc8"], walls: ["#fce8c8", "#f0d8b0"],
    room: R("#fce0c0", "#f0c898", "diamonds", "#a8582c", "#d8a870", "#b08048", "#5c8cc8"),
    tips: ["A thought isn't a verdict.", "Some of it was yours. Much of it wasn't.", "Talk to yourself like you'd talk to a friend.", "Mistakes are lessons, not life sentences.", "Repair what you can, then put the weight down.", "Strengths and growth areas live together in everyone."],
    villagers: ["Dusty", "Mesa", "Ochre", "Canyon", "Sunny", "Flint", "Amber", "Sierra", "Clay", "Rusty"],
  },
  {
    pathwayId: "self_care", biome: "garden", enemies: ["slime", "fox", "shark"], islands: [], lake: true,
    roofs: ["#f088b0", "#a8d860", "#f0c040", "#88a8f0"], walls: ["#fcf8f0", "#f4fce8"],
    room: R("#fcecf4", "#f4d4e4", "stripes", "#a85c7c", "#d8b890", "#b89870", "#a8d860"),
    tips: ["Water, food and sleep are skills too.", "Rest is not something you have to earn.", "A gentle routine beats a perfect one.", "It's okay to say no to protect your energy.", "Asking for help is a kind of self-care.", "On hard days, the minimum is enough."],
    villagers: ["Poppy", "Daisy", "Bloom", "Petal", "Jasmine", "Lark", "Honey", "Sprout", "Lily", "Meadow"],
  },
];

export function worldFor(pathwayId: string): WorldDef | undefined {
  return WORLDS.find((w) => w.pathwayId === pathwayId);
}

export const BIOME_GROUND: Record<Biome, { grass: [string, string]; tuft: string; speck: string; path: string; pathDark: string; pathLight: string; tree: string[]; name: string }> = {
  meadow: { grass: ["#7cd054", "#78cc50"], tuft: "#5cb43c", speck: "#a8e478", path: "#ecc890", pathDark: "#d8b07c", pathLight: "#f8dcac", tree: ["#3cb44c", "#48c048", "#30a858"], name: "meadow" },
  town: { grass: ["#84d458", "#80d054"], tuft: "#64b840", speck: "#ace47c", path: "#c8c0b8", pathDark: "#a8a098", pathLight: "#e0d8d0", tree: ["#48c048", "#3cb44c", "#5cc858"], name: "town" },
  castle: { grass: ["#70c058", "#6cbc54"], tuft: "#54a040", speck: "#98d878", path: "#b8b4c4", pathDark: "#9894a8", pathLight: "#d8d4e4", tree: ["#2ca04c", "#38ac54", "#48b860"], name: "castle grounds" },
  crystal: { grass: ["#b8e0f8", "#c0e4fc"], tuft: "#90c8f0", speck: "#ffffff", path: "#f0d0f0", pathDark: "#d8b0e0", pathLight: "#fce8fc", tree: ["#c070e0", "#60c8e0", "#f080b8"], name: "crystal fields" },
  coast: { grass: ["#f0dca8", "#ecd8a4"], tuft: "#d8c088", speck: "#fcf0d0", path: "#c8925c", pathDark: "#a87440", pathLight: "#dcac78", tree: ["#38b058", "#48c060", "#2ca050"], name: "sunny coast" },
  maze: { grass: ["#88d460", "#84d05c"], tuft: "#64b444", speck: "#b0e888", path: "#e8d8a8", pathDark: "#ccb880", pathLight: "#f8ecc8", tree: ["#2c9c3c", "#30a444", "#289038"], name: "hedge maze" },
  forest: { grass: ["#5cc048", "#58bc44"], tuft: "#40a034", speck: "#90dc68", path: "#c8a070", pathDark: "#a88050", pathLight: "#dcb888", tree: ["#2c9c48", "#3cb050", "#4cc058"], name: "bright forest" },
  canyon: { grass: ["#ecc088", "#e8bc84"], tuft: "#d0a068", speck: "#fcdcac", path: "#d89c68", pathDark: "#b87c48", pathLight: "#f0b884", tree: ["#68b048", "#78c050", "#5ca040"], name: "sunny canyon" },
  volcano: { grass: ["#a8a0a8", "#a49ca4"], tuft: "#8c848c", speck: "#c8c0c8", path: "#d8b0a0", pathDark: "#b89080", pathLight: "#ecc8b8", tree: ["#58a848", "#68b850", "#4c9c40"], name: "volcano slopes" },
  garden: { grass: ["#8cd860", "#88d45c"], tuft: "#6cbc44", speck: "#fcc8e8", path: "#f4dcb8", pathDark: "#dcc098", pathLight: "#fcecd4", tree: ["#f080b0", "#48c060", "#f0a8d0"], name: "flower garden" },
};

/** One story line per world, shown as a chapter on the world map. */
export const CHAPTERS: string[] = [
  "The village lanterns have gone dark and nobody says hello anymore. Help the villagers find their voices again.",
  "The kingdom market bustles and the crowds feel heavy. Find the calm hidden inside the busy streets.",
  "Behind the frosty walls are rooms that feel too small. Discover that every door can open from the inside.",
  "Strange shimmering patterns cover the crystal peaks. You get to choose what you look at, and how close.",
  "Ships wait in the harbour, but leaving home feels like a long way. Plan the route, one step at a time.",
  "Old ruins twist into a maze of what-ifs. Find the way out by sorting facts from guesses.",
  "The mystic woods have lost their colour. Small steps bring the light back, one tree at a time.",
  "The volcano rumbles with doubt. Climb it with the evidence of everything you have already done.",
  "Hot winds blow blame across the sands. Learn to carry only what is truly yours.",
  "A quiet garden waits beside the lake. Tend it, and you tend yourself.",
];
