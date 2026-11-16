// Quest schema. Every house holds a little story: a list of steps of different kinds (find, use,
// combine, talk, puzzles, choices). Props in the room change state as the story moves on.

export type Intensity = "gentle" | "standard" | "challenge";

export const INTENSITY_RANK: Record<Intensity, number> = { gentle: 0, standard: 1, challenge: 2 };

// ---------------------------------------------------------------- props
/** Furniture and story objects. Furniture comes from the tileset; story machines are our own art with states. */
export type PropKind =
  // furniture
  | "plant" | "drawers" | "dresser" | "bookcase" | "shelf" | "bigBookcase" | "bigShelf" | "wideDrawers" | "chair" | "box"
  | "table" | "painting" | "frame" | "vase" | "telephone" | "clock" | "sofa" | "wardrobe" | "chest" | "counter" | "pot"
  | "sink" | "stool" | "jar" | "barrel" | "crate" | "bed" | "rug" | "window" | "fireplace" | "lamp"
  // story machines (states)
  | "phoneBooth" | "router" | "fuseBox" | "generator" | "radio" | "telescope" | "musicBox" | "lantern" | "mailbox"
  | "stove" | "tap" | "piano" | "flowerBed" | "fishTank" | "easel" | "loom" | "mirror" | "compassTable" | "door"
  | "safe" | "cageBird" | "candles" | "map" | "kite" | "bell" | "aquarium" | "hourglass" | "scale" | "fountain"
  | "workbench" | "noticeBoard" | "computer" | "crystalBall" | "seedTray" | "teaSet" | "cauldron" | "bookStand";

export interface Prop {
  id: string;
  kind: PropKind;
  tx: number; // tile column of its footprint's top-left
  ty: number; // tile row
  name: string;
  /** What you see when it isn't part of the current step (kind words, never a penalty). */
  flavor?: string;
  /** Starting state for story machines, e.g. "broken". */
  state?: string;
}

export type ItemIcon =
  | "key-gold" | "key-silver" | "letter" | "letter2" | "stamp" | "book" | "bag" | "hourglass" | "flute" | "gourd" | "dice"
  | "scroll" | "scroll-empty" | "hammer" | "shovel" | "watering-can" | "pickaxe" | "axe" | "sickle" | "hoe" | "copper" | "iron"
  | "gold-bar" | "branch" | "feather" | "gem-green" | "gem-red" | "gem-yellow" | "gem-purple" | "rock" | "water" | "grass"
  | "heart-potion" | "water-pot" | "milk" | "empty-pot" | "medipack" | "heart" | "fish" | "honey" | "seed" | "seed2" | "seed3"
  | "nut" | "tea" | "onigiri" | "noodle" | "cookie" | "meat" | "bomb" | "chest" | "coin" | "cup"
  // our own little icons
  | "wire" | "pliers" | "fuse" | "battery" | "gear" | "lens" | "bulb" | "note" | "photo" | "ribbon" | "candle" | "match"
  | "string" | "paint" | "map" | "compass" | "flower" | "cloth" | "card" | "tape" | "plug" | "bell" | "badge" | "shell"
  | "egg" | "flour" | "butter" | "sugar" | "whisk" | "bowl" | "apple" | "brush" | "ball" | "plaster" | "torch" | "cake" | "fig";

export interface Item {
  id: string;
  name: string;
  icon: ItemIcon;
}

// ---------------------------------------------------------------- activities
/** Something to pick, give or spot in an activity: a label and a picture. */
export interface Thing {
  name: string;
  icon: ItemIcon;
}

/** Pictures for the jigsaw, painted from the game's own art. */
export type JigsawPicture =
  | { kind: "scene"; biome: import("@/content/worlds").Biome; building: import("@/game/render/tiles").BuildingId; night?: boolean }
  | { kind: "plan" };

/** Animals for pet care and chases. */
export type Pet = "dog" | "cat" | "owl" | "parrot";

/** Opponents in a room fight. Dummies stand still; the rest come to you, slowly. The War Era's stadiums add tougher ones. */
export type RoomFoe = "dummy" | "slime" | "thief" | "bat" | "spider" | "lizard" | "snake" | "skeleton" | "zombie" | "knight" | "gladiator" | "flam" | "dragon";

/** One opponent in a fight step. The optional numbers make it tougher than usual; a boss is drawn twice as big and charges. */
export interface FoeSpawn {
  kind: RoomFoe;
  tx: number;
  ty: number;
  hp?: number;
  /** Half hearts per bump. */
  dmg?: number;
  speed?: number;
  boss?: boolean;
}

/** Animals that run off with something in a chase. */
export type Runner = "beast" | "parrot" | "dog" | "cat";

// ---------------------------------------------------------------- puzzles
export type Puzzle =
  /** Pick the recipe's ingredients from little boxes on the table (with a few that don't belong), then mix them in order. */
  | { type: "cook"; dish: string; ingredients: Thing[]; decoys: Thing[] }
  /** Drag the pieces of a picture into place. */
  | { type: "jigsaw"; picture: JigsawPicture; cols: number; rows: number; caption: string }
  /** Spot the things on the list in a jumbled box. */
  | { type: "seek"; box: string; targets: Thing[]; clutter: ItemIcon[] }
  /** Look after an animal: give it what each need asks for. */
  | { type: "care"; pet: Pet; name: string; needs: { need: string; give: Thing }[]; extras: Thing[] }
  /** Help someone feel better: choose a remedy, then where it helps. */
  | { type: "heal"; patient: string; spots: { spot: string; feels: string; remedy: Thing }[] }
  /** Several people explain; the clues show whose story doesn't fit. Wrong picks explain kindly. */
  | { type: "fib"; question: string; clues: string[]; people: { npc: string; says: string; why: string }[]; answer: number }
  /** Join each coloured end on the left to the same colour on the right. */
  | { type: "wires"; colors: string[] }
  /** Enter a code; the clue tells you where it comes from. */
  | { type: "dial"; code: string; clue: string; labels?: string[] }
  /** Press buttons in the right order (shown by the clue). */
  | { type: "sequence"; buttons: string[]; order: number[]; clue: string }
  /** Sort cards into two baskets. */
  | { type: "sort"; bins: [string, string]; cards: { text: string; bin: 0 | 1 }[] }
  /** Pair each thing on the left with its partner on the right. */
  | { type: "match"; pairs: [string, string][] }
  /** Follow a slow breathing light (a grounding moment, never failed). */
  | { type: "breathe"; rounds: number; words?: [string, string] }
  /** Put the pieces in order (e.g. steps of a plan). */
  | { type: "order"; items: string[] };

// ---------------------------------------------------------------- steps
interface StepBase {
  id: string;
  /** What to do now, shown in the goal banner. */
  goal: string;
  /** A gentle nudge. */
  hint: string;
  /** What happens when the step is done (story lines). */
  done: string[];
  /** Only on standard/challenge intensity (gentle skips it). */
  minIntensity?: Intensity;
}

export type Step =
  /** Look inside a prop and receive an item. */
  | (StepBase & { kind: "find"; at: string; gives: string })
  /** Use an item from your bag on a prop. The prop may change state. */
  | (StepBase & { kind: "use"; item: string; on: string; sets?: string; keep?: boolean; gives?: string })
  /** Put two items together to make a new one. */
  | (StepBase & { kind: "combine"; a: string; b: string; makes: string })
  /** Talk with someone; they may want an item and may give you something. */
  | (StepBase & { kind: "talk"; npc: string; lines: string[]; wants?: string; gives?: string })
  /** A little puzzle at a prop. */
  | (StepBase & { kind: "puzzle"; at: string; puzzle: Puzzle; sets?: string; gives?: string })
  /** A friendly fight in the room: defeat every opponent with your sword. Running out of hearts just restarts the fight. */
  | (StepBase & { kind: "fight"; foes: FoeSpawn[]; gives?: string })
  /** Something runs off with an item: catch it (touch it) a few times. It slows down each time. */
  | (StepBase & { kind: "chase"; runner: Runner; name: string; from: [number, number]; tags: number; gives?: string })
  /** A choice with no wrong answer: every option is answered kindly. */
  | (StepBase & { kind: "choice"; at?: string; npc?: string; prompt: string; options: { text: string; reply: string }[]; sets?: string; gives?: string });

export interface RoomTheme {
  wall: string;
  wallAccent: string;
  pattern: "stripes" | "diamonds" | "dots" | "plaid" | "stone";
  trim: string;
  floor: string;
  floorDark: string;
  rug?: string;
}

export interface RoomDef {
  levelId: string;
  house: string;
  host: string; // NPC key, or a generated villager id
  hostLook?: import("@/game/assets/paperdoll").Look & { name: string; greeting: string };
  summary: string;
  minutes: number;
  roof: string;
  houseWall: string;
  theme: RoomTheme;
  cols: number;
  rows: number;
  intro: string[];
  npcs: { key: string; tx: number; ty: number; lines: string[] }[];
  props: Prop[];
  items: Item[];
  steps: Step[];
  /** The story moment at the end, then the key to the next house. */
  finale: { lines: string[]; key: string };
  outro: string[];
  skill: { key: string; name: string; card: string; upgrade: string };
  gems: number;
  saveAs?: { key: string; title: string; items: string[] };
  /** The room starts dark. Carrying the torch item widens your light; lit lamps light up the room around them. */
  dark?: { torch: string };
  /** A War Era stadium: crowd stands and a ring are drawn, and the hero starts with this many half hearts. */
  stadium?: { heroHp: number; ring: { cx: number; cy: number; rx: number; ry: number } };
  /** Gear you find in this level (a weapon chest): equipped as soon as that step is done. */
  upgrade?: { step: string; slot: "sword" | "armor" | "boots"; level: number; name: string };
  practiceTip: string;
}
