// Rooms used as page scenery (drawn with the house engine and art): the shop with its shopkeeper, and the
// library where your skill cards live.

import type { Prop, RoomDef, RoomTheme } from "@/game/engine/types";

function room(id: string, name: string, theme: RoomTheme, cols: number, rows: number, props: Prop[], npcs: RoomDef["npcs"] = []): RoomDef {
  return {
    levelId: `backdrop-${id}`,
    house: name,
    host: "",
    summary: "",
    minutes: 0,
    roof: "#c83c3c",
    houseWall: "#f4e4c4",
    theme,
    cols,
    rows,
    intro: [],
    npcs,
    props,
    items: [],
    steps: [],
    finale: { lines: [], key: "" },
    outro: [],
    skill: { key: "", name: "", card: "", upgrade: "" },
    gems: 0,
    practiceTip: "",
  };
}

const p = (id: string, kind: Prop["kind"], tx: number, ty: number, state?: string): Prop => ({ id, kind, tx, ty, name: id, state });

export const SHOP_ROOM = room(
  "shop",
  "Toolkit Shop",
  { wall: "#e8c890", wallAccent: "#d8b070", pattern: "stripes", trim: "#7c4c1c", floor: "#b88850", floorDark: "#946430", rug: "#c83c3c" },
  22,
  12,
  [
    p("shelf1", "bigShelf", 1, 2),
    p("shelf2", "bigShelf", 5, 2),
    p("lamp1", "lantern", 9, 2, "lit"),
    p("clock", "clock", 11, 2),
    p("lamp2", "lantern", 13, 2, "lit"),
    p("shelf3", "bigBookcase", 15, 2),
    p("shelf4", "bigShelf", 18, 2),
    p("counter1", "counter", 8, 6),
    p("counter2", "counter", 10, 6),
    p("counter3", "counter", 12, 6),
    p("jar", "jar", 14, 6),
    p("barrel1", "barrel", 1, 9),
    p("barrel2", "barrel", 2, 10),
    p("crate1", "crate", 19, 9),
    p("crate2", "crate", 20, 10),
    p("chest", "chest", 16, 9),
    p("pot", "pot", 5, 10),
    p("plant1", "plant", 1, 6),
    p("plant2", "plant", 20, 6),
  ],
  [{ key: "odo", tx: 11, ty: 5, lines: [] }],
);

export const LIBRARY_ROOM = room(
  "library",
  "The Skill Library",
  { wall: "#d0e4f0", wallAccent: "#b8d4e8", pattern: "plaid", trim: "#3c5c7c", floor: "#a88860", floorDark: "#806440", rug: "#3c7cd8" },
  22,
  12,
  [
    p("books1", "bigBookcase", 1, 2),
    p("books2", "bigBookcase", 4, 2),
    p("lamp1", "lantern", 7, 2, "lit"),
    p("board", "noticeBoard", 9, 2),
    p("window", "window", 12, 0),
    p("lamp2", "lantern", 14, 2, "lit"),
    p("books3", "bigBookcase", 15, 2),
    p("books4", "bigBookcase", 18, 2),
    p("table1", "table", 6, 7),
    p("table2", "table", 14, 7),
    p("chair1", "chair", 5, 8),
    p("chair2", "chair", 17, 8),
    p("stand", "bookStand", 10, 6),
    p("globe", "telescope", 20, 6, "on"),
    p("plant1", "plant", 1, 9),
    p("plant2", "plant", 20, 10),
  ],
  [{ key: "quill", tx: 11, ty: 8, lines: [] }],
);
