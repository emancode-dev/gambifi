// The older quest format (three riddles, three pieces, one machine) and an adapter that turns it into
// a story with steps, so worlds whose stories haven't been rewritten yet still play in the new engine.

import type { Item, ItemIcon, Prop, PropKind, RoomDef, RoomTheme, Step } from "@/game/engine/types";
import type { Look } from "@/game/assets/paperdoll";

export type ObjectKind =
  | "bookshelf" | "fireplace" | "window" | "bed" | "table" | "plant" | "lamp" | "clock" | "painting"
  | "loom" | "oven" | "sacks" | "cabinet" | "barrel" | "armchair" | "coatrack" | "workbench" | "crate" | "longtable";

export interface RoomObject {
  id: string;
  kind: ObjectKind;
  tx: number;
  ty: number;
  name?: string;
  flavor?: string;
}

export interface RiddleStep {
  riddle: string;
  hint: string;
  target: string;
  found: string[];
}

export type MachineKind = "phone" | "musicbox" | "lantern" | "compass" | "radio" | "telescope" | "clockwork" | "map" | "fountain" | "mirror";

export interface Machine {
  kind: MachineKind;
  name: string;
  tx: number;
  ty: number;
  items: [string, string, string];
  ending: { prompt: string; choices: string[]; lines: string[] };
}

export interface LegacyRoom {
  levelId: string;
  house: string;
  host: string;
  hostLook?: Look & { name: string; greeting: string };
  summary: string;
  minutes: number;
  roof: string;
  houseWall: string;
  theme: RoomTheme;
  cols: number;
  rows: number;
  intro: string[];
  npcs: { key: string; tx: number; ty: number; lines: string[] }[];
  objects: RoomObject[];
  steps: RiddleStep[];
  machine: Machine;
  outro: string[];
  skill: { key: string; name: string; card: string; upgrade: string };
  gems: number;
  saveAs?: { key: string; title: string; items: string[] };
  practiceTip: string;
}

const OBJ: Record<ObjectKind, PropKind> = {
  bookshelf: "bigBookcase", fireplace: "stove", window: "frame", bed: "wardrobe", table: "table", plant: "plant", lamp: "lantern",
  clock: "clock", painting: "painting", loom: "loom", oven: "stove", sacks: "box", cabinet: "wideDrawers", barrel: "barrel",
  armchair: "sofa", coatrack: "wardrobe", workbench: "workbench", crate: "crate", longtable: "counter",
};
const OBJ_NAME: Record<ObjectKind, string> = {
  bookshelf: "bookshelf", fireplace: "stove", window: "window", bed: "wardrobe", table: "table", plant: "plant", lamp: "lantern",
  clock: "clock", painting: "painting", loom: "loom", oven: "oven", sacks: "flour sacks", cabinet: "cabinet", barrel: "barrel",
  armchair: "sofa", coatrack: "coat stand", workbench: "workbench", crate: "crate", longtable: "long table",
};
const MACH: Record<MachineKind, PropKind> = {
  phone: "phoneBooth", musicbox: "musicBox", lantern: "lantern", compass: "compassTable", radio: "radio",
  telescope: "telescope", clockwork: "clock", map: "noticeBoard", fountain: "bell", mirror: "frame",
};
const PIECE_ICON: ItemIcon[] = ["gear", "wire", "lens"];
const WIRES = [["red", "blue", "yellow"], ["green", "pink", "white"], ["orange", "blue", "purple"], ["yellow", "red", "green"]];

/** Turn a riddle room into a story: find three pieces, fit them with a little wiring puzzle, then the ending choice. */
export function adaptLegacy(r: LegacyRoom): RoomDef {
  const props: Prop[] = r.objects.map((o) => ({
    id: o.id,
    kind: OBJ[o.kind],
    // the new rooms' back wall is two rows tall; wall things hang on it
    tx: o.tx,
    ty: o.ty <= 1 ? 0 : Math.max(2, o.ty),
    name: o.name ?? OBJ_NAME[o.kind],
    flavor: o.flavor,
  }));
  const m = r.machine;
  props.push({ id: "machine", kind: MACH[m.kind], tx: m.tx, ty: Math.max(2, m.ty), name: m.name.replace(/^the /, ""), state: "broken" });
  const items: Item[] = m.items.map((name, k) => ({ id: `piece${k}`, name: name.replace(/^(the|a|an) /, ""), icon: PIECE_ICON[k] }));
  const steps: Step[] = r.steps.map((s, k) => ({ id: `find${k}`, kind: "find", goal: s.riddle, hint: s.hint, at: s.target, gives: `piece${k}`, done: s.found }));
  steps.push({
    id: "fit",
    kind: "use",
    goal: `Bring the pieces to ${m.name} and fit them.`,
    hint: `Walk to ${m.name}, pick a piece in your bag, and use it there.`,
    item: "piece0",
    on: "machine",
    done: [`You fit ${m.items[0]}. Now the other pieces need wiring up.`],
  });
  const h = r.levelId.length;
  steps.push({
    id: "wire",
    kind: "puzzle",
    goal: `Connect the wires inside ${m.name}.`,
    hint: "Each colour goes to the same colour.",
    at: "machine",
    puzzle: { type: "wires", colors: WIRES[h % WIRES.length] },
    sets: "on",
    done: [`${m.name[0].toUpperCase()}${m.name.slice(1)} works again!`],
  });
  steps.push({
    id: "ending",
    kind: "choice",
    at: "machine",
    goal: m.ending.prompt,
    hint: "Any answer is a good one.",
    prompt: m.ending.prompt,
    options: m.ending.choices.map((c) => ({ text: c, reply: m.ending.lines[0] ?? "" })),
    done: m.ending.lines.slice(1),
  });
  return {
    levelId: r.levelId,
    house: r.house,
    host: r.host,
    hostLook: r.hostLook,
    summary: r.summary.replace(/Three riddles, three pieces, fix ([^!]+)!/, "Solve the riddles and bring $1 back to life."),
    minutes: r.minutes,
    roof: r.roof,
    houseWall: r.houseWall,
    theme: r.theme,
    cols: r.cols,
    rows: r.rows,
    intro: r.intro.map((l) => l.replace("Three pieces are missing.", "Some pieces are missing.").replace("Solve each riddle to find a piece, then bring it to", "Solve each riddle to find a piece, then fix")),
    npcs: r.npcs.map((n) => ({ ...n, ty: Math.max(2, n.ty) })),
    props,
    items: [...items],
    steps,
    finale: { lines: ["It works! Thank you, truly."], key: "A brass key" },
    outro: r.outro,
    skill: r.skill,
    gems: r.gems,
    saveAs: r.saveAs,
    practiceTip: r.practiceTip,
  };
}
