// Builds the quest rooms for worlds 2–10 from the 100-level catalogue, a riddle pool, and room templates.
// Every level gets: a villager host, three riddles → three machine pieces, a broken machine to fix, and a story moment.

import { NPCS } from "@/game/assets/sprites";
import { levelsFor } from "@/content/catalogue";
import { worldFor } from "@/content/worlds";
import type { RoomDef } from "@/game/engine/types";
import { adaptLegacy, type LegacyRoom, type MachineKind, type ObjectKind, type RoomObject } from "@/content/rooms/legacy";

const RIDDLES: Partial<Record<ObjectKind, { r: string[]; hint: string }>> = {
  bookshelf: { r: ["Where stories sleep in tidy rows, a secret hides between the prose.", "I have many leaves, but I'm not a tree. Look where the tales are kept by me."], hint: "Lots of books." },
  window: { r: ["I let the sunshine in and keep the rain out. Look through me to find what this is about.", "I'm a hole in the wall you can't climb through. Look where the sky peeks in at you."], hint: "Glass and curtains." },
  fireplace: { r: ["I eat logs but I'm never full. Search where the warmest flames pull.", "Crackle and glow, I keep toes warm. Look by my hearth, safe from the storm."], hint: "The warmest spot in the room." },
  clock: { r: ["I have a face and hands, but I can't clap. Look behind my tick and tock.", "I run all day but never leave the wall. Look behind me, after all."], hint: "Tick, tock." },
  cabinet: { r: ["I have doors but no house, and cups but no party. Look inside me.", "Two little doors and shelves in a row, open me up and see what I know."], hint: "Doors and shelves." },
  table: { r: ["I have four legs but never walk. Look where people sit and talk.", "Plates and cups ride on my back. Look on top of me for the next track."], hint: "Four legs, flat top." },
  plant: { r: ["I drink but never eat, and grow toward the light. Look in my pot, tucked out of sight.", "Green and leafy, in a pot I stay. Dig a little to find your way."], hint: "Green and leafy." },
  lamp: { r: ["At night I'm the sun of this little room. Look beneath my glow.", "I wear a hat, I stand on one leg, and I shine when it's dark."], hint: "It glows." },
  armchair: { r: ["I have arms but can't hug, and a seat but can't sit. Check my cushions.", "Soft and comfy, I hold you tight. Look in my cushions, left and right."], hint: "A comfy seat." },
  oven: { r: ["I'm hot inside, but I'm not the sun. Bread comes out when I'm done.", "Warm and round, I bake all day. Look beside me right away."], hint: "Where bread bakes." },
  painting: { r: ["A window that never opens, a view that never moves. Look behind my golden frame.", "I hold a whole landscape on one wall. Look behind me."], hint: "A picture in a frame." },
  sacks: { r: ["Fat and floury, tied up tight. Look behind the bags of white.", "I hold the flour that makes the bread. Search behind me instead."], hint: "Bags of flour." },
  barrel: { r: ["Round and wooden, I hold the rain. Look inside me once again.", "Hoops around my belly, planks along my side, peek inside me."], hint: "Round and wooden." },
  crate: { r: ["Square and wooden with an X on my face. Look inside this packing place.", "I'm a box that carries things from town. Lift my lid and look down."], hint: "A box with an X." },
  workbench: { r: ["Saws and hammers live on me. Search where the tools would be.", "I'm a table for making, not for eating. Look among my tools."], hint: "Tools on a table." },
  bed: { r: ["I have a head and a foot but no body. Look under my blanket.", "Where dreams begin each night, look under my pillow, out of sight."], hint: "Where you sleep." },
  coatrack: { r: ["I wear everyone's coat but never go outside. Check my pockets.", "Tall and thin, with hooks for arms, look in the coats I hold."], hint: "Coats and hats." },
};

type O = [string, ObjectKind, number, number];
const TEMPLATES: { objs: O[]; host: [number, number]; machine: [number, number] }[] = [
  { objs: [["shelf", "bookshelf", 2, 3], ["window", "window", 5, 0], ["fire", "fireplace", 8, 3], ["clock", "clock", 12, 0], ["cabinet", "cabinet", 14, 3], ["table", "table", 3, 6], ["plant", "plant", 15, 6], ["lamp", "lamp", 6, 7], ["chair", "armchair", 11, 7]], host: [7, 5], machine: [13, 5] },
  { objs: [["oven", "oven", 2, 3], ["window", "window", 6, 0], ["cabinet", "cabinet", 9, 3], ["painting", "painting", 12, 0], ["shelf", "bookshelf", 14, 3], ["sacks", "sacks", 3, 6], ["barrel", "barrel", 15, 5], ["table", "table", 11, 6], ["crate", "crate", 6, 7]], host: [8, 5], machine: [13, 8] },
  { objs: [["bench", "workbench", 2, 3], ["clock", "clock", 6, 0], ["shelf", "bookshelf", 8, 3], ["window", "window", 12, 0], ["plant", "plant", 15, 3], ["crate", "crate", 3, 7], ["barrel", "barrel", 5, 7], ["lamp", "lamp", 15, 7], ["chair", "armchair", 11, 6]], host: [7, 6], machine: [12, 8] },
  { objs: [["fire", "fireplace", 2, 3], ["painting", "painting", 6, 0], ["cabinet", "cabinet", 8, 3], ["window", "window", 12, 0], ["lamp", "lamp", 14, 3], ["bed", "bed", 15, 5], ["table", "table", 4, 6], ["plant", "plant", 2, 7], ["rack", "coatrack", 11, 7]], host: [8, 6], machine: [11, 4] },
];

const MACHINES: Record<MachineKind, { name: string; items: [string, string, string]; prompt: string; choices: string[]; fixed: string }> = {
  phone: { name: "the old telephone", items: ["the receiver", "a coil of phone wire", "the number dial"], prompt: "RING RING! The phone is ringing!", choices: ["Hello!", "Hi there!"], fixed: "It's a friend calling just to say hi. It's nice to hear a kind voice." },
  musicbox: { name: "the music box", items: ["a tiny gear", "the wind-up key", "the song cylinder"], prompt: "The music box is ready.", choices: ["Wind it up ♪"], fixed: "A gentle tune fills the room. Your shoulders drop a little." },
  lantern: { name: "the old lantern", items: ["a new wick", "the glass chimney", "a flask of oil"], prompt: "The lantern is ready to light.", choices: ["Light it"], fixed: "Warm light fills every corner of the room." },
  compass: { name: "the brass compass", items: ["the needle", "the glass face", "the brass ring"], prompt: "The compass is whole again.", choices: ["Hold it steady"], fixed: "The needle settles and points the way forward." },
  radio: { name: "the crackly radio", items: ["the antenna", "the tuning knob", "a battery"], prompt: "The radio hums…", choices: ["Switch it on"], fixed: "A calm voice says: \"One small step today is plenty.\"" },
  telescope: { name: "the telescope", items: ["the glass lens", "the brass tube", "the tripod leg"], prompt: "The telescope is fixed!", choices: ["Take a look"], fixed: "Far away you spot the next house, it's not so far after all." },
  clockwork: { name: "the stopped clock", items: ["the pendulum", "a coiled spring", "the minute hand"], prompt: "Everything is back in place.", choices: ["Give it a push"], fixed: "Tick, tock. Time moves on, and so do hard moments." },
  map: { name: "the torn map", items: ["the north corner", "the middle strip", "the south corner"], prompt: "All three pieces fit together.", choices: ["Unroll the map"], fixed: "The map shows the path ahead, with rest stops along the way." },
  fountain: { name: "the little fountain", items: ["a copper pipe", "the valve wheel", "the spout"], prompt: "The fountain is fixed!", choices: ["Turn the valve"], fixed: "Cool water bubbles up and the plants perk up straight away." },
  mirror: { name: "the cracked mirror", items: ["the first shard", "the second shard", "the last shard"], prompt: "The mirror is whole.", choices: ["Look into it"], fixed: "The mirror shows you, braver than you thought." },
};
const MACHINE_ORDER: MachineKind[] = ["phone", "musicbox", "lantern", "compass", "radio", "telescope", "clockwork", "map", "fountain", "mirror"];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const cache = new Map<string, RoomDef[]>();

export function generateRooms(pathwayId: string): RoomDef[] {
  const hit = cache.get(pathwayId);
  if (hit) return hit;
  const world = worldFor(pathwayId);
  if (!world) return [];
  const rooms = levelsFor(pathwayId).map((lv, i): LegacyRoom => {
    const h = hash(lv.id);
    const tpl = TEMPLATES[(i + world.biome.length) % TEMPLATES.length];
    const objects: RoomObject[] = tpl.objs.map(([id, kind, tx, ty]) => ({ id, kind, tx, ty }));
    // three distinct riddle targets, chosen deterministically
    const pool = objects.filter((o) => RIDDLES[o.kind]);
    const picks: RoomObject[] = [];
    for (let k = 0; picks.length < 3; k++) {
      const o = pool[(h + k * 7) % pool.length];
      if (!picks.includes(o)) picks.push(o);
    }
    const mk = MACHINE_ORDER[(i + world.biome.length) % MACHINE_ORDER.length];
    const m = MACHINES[mk];
    const name = world.villagers[i % world.villagers.length];
    const key = `v:${lv.id}`;
    if (!NPCS[key]) {
      NPCS[key] = {
        name,
        greeting: "Hello!",
        skin: h % 6,
        hair: (h >>> 3) % 6,
        hairColor: (h >>> 6) % 10,
        eyes: (h >>> 9) % 6,
        outfitStyle: (h >>> 12) % 5,
        outfit: (h >>> 15) % 8,
        accessory: (h >>> 18) % 7,
        cape: (h >>> 21) % 7 > 4 ? (h >>> 21) % 7 : 0,
      };
    }
    const tips = world.tips;
    return {
      levelId: lv.id,
      house: lv.title,
      host: key,
      summary: `${lv.objective} Three riddles, three pieces, fix ${m.name}!`,
      minutes: 4,
      roof: world.roofs[i % world.roofs.length],
      houseWall: world.walls[i % world.walls.length],
      theme: world.room,
      cols: 18,
      rows: 10,
      intro: [`Welcome, traveller! I'm ${name}. This is a quest room.`, `Oh no, ${m.name} is broken! Three pieces are missing.`, "Solve each riddle to find a piece, then bring it to " + m.name + " to fix it."],
      npcs: [{ key, tx: tpl.host[0], ty: tpl.host[1], lines: [tips[i % tips.length]] }],
      objects,
      steps: picks.map((o, k) => {
        const rd = RIDDLES[o.kind]!;
        return {
          riddle: rd.r[(h + k) % rd.r.length],
          hint: rd.hint,
          target: o.id,
          found: [`🧩 You found ${m.items[k]}!`, `${name}: "${tips[(i + k + 1) % tips.length]}"`],
        };
      }),
      machine: { kind: mk, name: m.name, tx: tpl.machine[0], ty: tpl.machine[1], items: m.items, ending: { prompt: m.prompt, choices: m.choices, lines: [m.fixed, `${name}: "${lv.practice}"`] } },
      outro: [`You fixed it! That's the skill of ${lv.skill.toLowerCase()}, and you just practised it.`],
      skill: { key: `${lv.id}`, name: lv.skill, card: tips[i % tips.length], upgrade: `${lv.skill}: ${lv.objective}` },
      gems: 5 + Math.floor(i / 3),
      practiceTip: lv.practice,
    };
  });
  const adapted = rooms.map(adaptLegacy);
  cache.set(pathwayId, adapted);
  return adapted;
}
