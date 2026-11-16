// World 6, The War Era: five stadiums. Open the weapon chest, then fight waves of monsters that fight back,
// and finally a boss twice your size. Every stadium is tougher than the last, so the gear you find (and the
// gear in the shop) matters. Friends can come along as a team: invite them from Friends, then go in together.
// No losing: running out of hearts just catches your breath and the wave starts again.

import type { FoeSpawn, RoomDef, RoomTheme } from "@/game/engine/types";

const COLS = 24;
const ROWS = 14;
const RING = { cx: 11, cy: 8, rx: 7, ry: 3.5 };

const theme = (floor: string, floorDark: string, wall: string, wallAccent: string, trim: string): RoomTheme => ({ wall, wallAccent, pattern: "stone", trim, floor, floorDark });

const COACH = { skin: 3, hair: 2, hairColor: 0, eyes: 5, outfitStyle: 3, outfit: 0, accessory: 3, cape: 1, name: "Coach Brutus", greeting: "Ready to fight?" };

const f = (kind: FoeSpawn["kind"], tx: number, ty: number, hp: number, dmg: number, extra: Partial<FoeSpawn> = {}): FoeSpawn => ({ kind, tx, ty, hp, dmg, ...extra });

interface Stadium {
  n: number;
  name: string;
  summary: string;
  theme: RoomTheme;
  heroHp: number;
  gear: NonNullable<RoomDef["upgrade"]>;
  waves: { goal: string; hint: string; done: string[]; foes: FoeSpawn[] }[];
  intro: string[];
  finale: string[];
  skill: RoomDef["skill"];
  practiceTip: string;
  gems: number;
}

function stadium(s: Stadium): RoomDef {
  return {
    levelId: `overthinking-${s.n}`,
    house: s.name,
    host: "coach",
    hostLook: COACH,
    summary: s.summary,
    minutes: 5,
    roof: "#c83c3c",
    houseWall: "#e8d8b8",
    theme: s.theme,
    cols: COLS,
    rows: ROWS,
    intro: [...s.intro, "Tip: invite a friend from 👥 Friends and come in together to fight as a team."],
    npcs: [],
    props: [
      { id: "chest", kind: "chest", tx: 11, ty: 3, name: "weapon chest", flavor: "Empty now. You've got the good stuff." },
      { id: "lamp", kind: "lantern", tx: 2, ty: 2, name: "torch", state: "lit" },
      { id: "lamp2", kind: "lantern", tx: 21, ty: 2, name: "torch", state: "lit" },
      { id: "barrel", kind: "barrel", tx: 1, ty: 12, name: "water barrel", flavor: "A drink between rounds." },
      { id: "barrel2", kind: "barrel", tx: 22, ty: 12, name: "water barrel", flavor: "A drink between rounds." },
    ],
    items: [{ id: "gear", name: s.gear.name, icon: "chest" }],
    steps: [
      {
        id: "chest",
        kind: "find",
        at: "chest",
        gives: "gear",
        goal: `Open the weapon chest: ${s.gear.name} is inside`,
        hint: "The big chest at the top of the stadium.",
        done: [`You found the ${s.gear.name}!`],
      },
      ...s.waves.map((w, i) => ({ id: `wave${i + 1}`, kind: "fight" as const, goal: w.goal, hint: w.hint, done: w.done, foes: w.foes })),
    ],
    finale: { lines: s.finale, key: "Stadium medal" },
    outro: [],
    skill: s.skill,
    gems: s.gems,
    practiceTip: s.practiceTip,
    stadium: { heroHp: s.heroHp, ring: RING },
    upgrade: { ...s.gear, step: "chest" },
  };
}

export const WAR_ERA: RoomDef[] = [
  stadium({
    n: 1,
    name: "The Bronze Colosseum",
    summary: "Slimes, then skeletons, then the Skeleton Captain.",
    theme: theme("#e0c490", "#c8a870", "#b0947c", "#9c8068", "#6c4c2c"),
    heroHp: 8,
    gear: { step: "chest", slot: "armor", level: 1, name: "Leather Armor" },
    intro: [
      "Welcome to the War Era! I'm Coach Brutus. Every stadium here has monsters that fight back.",
      "Each monster is a worry in armour. On its own, a worry is smaller than it looks. Face them one at a time.",
      "First, open the weapon chest. Then the first wave comes in. Swing with Space (or ⚔).",
    ],
    waves: [
      { goal: "Wave 1: bounce the slimes out of the ring", hint: "Slimes are slow. Tap, step back, tap again.", done: ["Wave one, done!"], foes: [f("slime", 6, 8, 2, 1), f("slime", 16, 8, 2, 1), f("slime", 11, 11, 2, 1)] },
      { goal: "Wave 2: the Skeleton Captain and his guards", hint: "Big monsters charge every few seconds. Step aside, then strike.", done: ["The Skeleton Captain clatters to the ground!"], foes: [f("skeleton", 5, 9, 3, 1), f("skeleton", 17, 9, 3, 1), f("skeleton", 11, 6, 10, 2, { boss: true, speed: 22 })] },
    ],
    finale: ["The crowd goes wild! First stadium, won.", "Worries look big from far away. Up close, one at a time, you can handle them."],
    skill: { key: "overthinking-1", name: "Awareness", card: "Notice the worry before it grows: name it, and face it one at a time.", upgrade: "Awareness: you faced each monster one at a time." },
    practiceTip: "Write one worry down. Seeing it on paper often makes it smaller.",
    gems: 8,
  }),
  stadium({
    n: 2,
    name: "The Sand Pit",
    summary: "Snakes and lizards, then the gladiators and their champion.",
    theme: theme("#ecc888", "#d4ac68", "#c89c6c", "#b08458", "#7c5428"),
    heroHp: 8,
    gear: { step: "chest", slot: "sword", level: 2, name: "Iron Sword" },
    intro: ["Welcome to the Sand Pit. These fighters are quicker, so the chest has a sharper sword for you.", "The Iron Sword hits twice as hard. Grab it first!"],
    waves: [
      { goal: "Wave 1: snakes and lizards", hint: "They come at you fast. Keep moving.", done: ["The sand is clear!"], foes: [f("snake", 5, 7, 3, 1), f("snake", 17, 7, 3, 1), f("lizard", 7, 11, 3, 1), f("lizard", 15, 11, 3, 1)] },
      { goal: "Wave 2: the Gladiator Champion", hint: "Watch the champion's rush, then strike while it slows down.", done: ["The Gladiator Champion bows to you!"], foes: [f("gladiator", 5, 9, 4, 2), f("gladiator", 17, 9, 4, 2), f("gladiator", 11, 6, 14, 2, { boss: true, speed: 28 })] },
    ],
    finale: ["Two stadiums down! Your sword is sharper, and so is your thinking.", "Facts are a sharp tool against what-ifs."],
    skill: { key: "overthinking-2", name: "Cognitive awareness", card: "Separate what you know from what you're guessing.", upgrade: "Cognitive awareness: you met each fact head on." },
    practiceTip: "Next time you worry, sort it: what do I know for sure, and what am I guessing?",
    gems: 10,
  }),
  stadium({
    n: 3,
    name: "The Iron Ring",
    summary: "Armoured knights, then the Knight Commander.",
    theme: theme("#c8c0b0", "#aca494", "#8c8ca4", "#74748c", "#4c4c64"),
    heroHp: 10,
    gear: { step: "chest", slot: "armor", level: 2, name: "Knight Armor" },
    intro: ["The Iron Ring. Knights hit hard here, so put on the Knight Armor from the chest.", "Armour gives you extra hearts and softens every hit."],
    waves: [
      { goal: "Wave 1: three knights", hint: "Don't stand still. Hit and step away.", done: ["The knights step back to the walls."], foes: [f("knight", 5, 8, 5, 2), f("knight", 17, 8, 5, 2), f("knight", 11, 11, 5, 2)] },
      { goal: "Wave 2: the Knight Commander", hint: "Keep your distance during the charge.", done: ["The Knight Commander salutes you!"], foes: [f("knight", 6, 10, 5, 2), f("knight", 16, 10, 5, 2), f("knight", 11, 6, 18, 3, { boss: true, speed: 30 })] },
    ],
    finale: ["The Iron Ring is yours.", "When a problem is big, take it one step at a time: that's how knights win."],
    skill: { key: "overthinking-3", name: "Cognitive restructuring", card: "A heavy thought can be rebuilt into a lighter, truer one.", upgrade: "Cognitive restructuring: you broke a big fight into small moves." },
    practiceTip: "Take one heavy thought and rewrite it in a kinder, more balanced way.",
    gems: 12,
  }),
  stadium({
    n: 4,
    name: "The Shadow Coliseum",
    summary: "Spiders and bats, then zombies and the Zombie King.",
    theme: theme("#a8a0b8", "#8c84a0", "#5c5874", "#4c4864", "#2c2840"),
    heroHp: 10,
    gear: { step: "chest", slot: "boots", level: 1, name: "Swift Boots" },
    intro: ["The Shadow Coliseum. It's darker in here and the monsters are quick.", "Swift Boots are in the chest: faster feet to dodge the charges."],
    waves: [
      { goal: "Wave 1: spiders and bats", hint: "Bats wobble. Wait for them to come to you.", done: ["The shadows clear."], foes: [f("spider", 5, 8, 4, 2), f("spider", 17, 8, 4, 2), f("spider", 11, 11, 4, 2), f("bat", 8, 6, 3, 1), f("bat", 14, 6, 3, 1)] },
      { goal: "Wave 2: the Zombie King", hint: "Zombies are slow but tough. Keep tapping.", done: ["The Zombie King crumbles into leaves!"], foes: [f("zombie", 5, 10, 6, 2), f("zombie", 17, 10, 6, 2), f("zombie", 11, 11, 6, 2), f("zombie", 11, 6, 22, 3, { boss: true, speed: 20 })] },
    ],
    finale: ["Even in the shadows, you kept going.", "Uncertain moments feel dark, but you can move through them."],
    skill: { key: "overthinking-4", name: "Uncertainty tolerance", card: "You don't need every answer to keep moving.", upgrade: "Uncertainty tolerance: you fought on without knowing what came next." },
    practiceTip: "Let one small question stay unanswered today, and notice that you're okay.",
    gems: 14,
  }),
  stadium({
    n: 5,
    name: "The Dragon Stadium",
    summary: "Flames, the elite guard, and the Great Dragon.",
    theme: theme("#d8a890", "#c08c74", "#8c5c4c", "#744c3c", "#4c2c1c"),
    heroHp: 12,
    gear: { step: "chest", slot: "boots", level: 2, name: "Wind Boots" },
    intro: ["The final stadium! The Great Dragon is waiting.", "Wind Boots are in the chest. You'll need every bit of speed."],
    waves: [
      { goal: "Wave 1: the flames", hint: "Flames dart around. Hit them as they pass.", done: ["The flames flicker out."], foes: [f("flam", 5, 8, 5, 2), f("flam", 17, 8, 5, 2), f("flam", 11, 11, 5, 2)] },
      { goal: "Wave 2: the elite guard", hint: "Skeletons and knights together. Fight them one at a time.", done: ["The elite guard steps aside."], foes: [f("skeleton", 5, 9, 6, 3), f("skeleton", 17, 9, 6, 3), f("knight", 8, 11, 6, 3), f("knight", 14, 11, 6, 3)] },
      { goal: "Wave 3: the Great Dragon", hint: "Dodge the dragon's rush, then strike. You've got this!", done: ["The Great Dragon bows its head. You've won the War Era!"], foes: [f("dragon", 11, 7, 30, 3, { boss: true, speed: 26 })] },
    ],
    finale: ["Champion of the War Era!", "Every worry you met, you faced one at a time. That's the skill. Carry it with you."],
    skill: { key: "overthinking-5", name: "Decision-making", card: "Enough information is enough. Choose, and move forward.", upgrade: "Decision-making: you chose your moves and won the War Era." },
    practiceTip: "Make one small decision today without checking it twice.",
    gems: 18,
  }),
];
