// The Training Arena: a stadium built like the Chamber's rooms (same room engine and art), with a sandy
// ring, training dummies, crowd stands, banners and a victory bell. Friends train and duel here.

import type { RoomDef } from "@/game/engine/types";

/** Duel stakes on offer (diamonds). 0 is a friendly duel. */
export const DUEL_STAKES = [0, 5, 10, 25] as const;
/** Hearts in a duel, in half hearts. */
export const DUEL_HP = 8;

export const ARENA_COLS = 28;
export const ARENA_ROWS = 16;

/** Where the ring sits (tiles): the duel happens inside it. */
export const RING = { cx: 14, cy: 9, rx: 8, ry: 4.5 };

export function arenaRoom(): RoomDef {
  return {
    levelId: "arena-training",
    house: "Training Arena",
    host: "",
    summary: "",
    minutes: 0,
    roof: "#c83c3c",
    houseWall: "#f4e4c4",
    theme: { wall: "#9c94b0", wallAccent: "#8a82a0", pattern: "stone", trim: "#5c4c7c", floor: "#e0c490", floorDark: "#c8a870" },
    cols: ARENA_COLS,
    rows: ARENA_ROWS,
    intro: [],
    npcs: [],
    props: [
      { id: "bell", kind: "bell", tx: 13, ty: 2, name: "victory bell", state: "quiet", flavor: "Ring it after a good duel. Win or lose, a bow is the best part." },
      { id: "rules", kind: "noticeBoard", tx: 9, ty: 2, name: "arena rules", flavor: "Duels are just for fun. Only friends can duel, both must agree, and a bow at the end is the rule." },
      { id: "tips", kind: "noticeBoard", tx: 17, ty: 2, name: "training tips", flavor: "Tap the dummies to warm up. In a duel, step aside, then swing!" },
      { id: "lamp", kind: "lantern", tx: 2, ty: 2, name: "lantern", state: "lit" },
      { id: "lamp2", kind: "lantern", tx: 25, ty: 2, name: "lantern", state: "lit" },
      { id: "barrel", kind: "barrel", tx: 1, ty: 13, name: "water barrel", flavor: "Fresh water for thirsty fighters." },
      { id: "barrel2", kind: "barrel", tx: 26, ty: 13, name: "water barrel", flavor: "Fresh water for thirsty fighters." },
      { id: "crate", kind: "crate", tx: 1, ty: 6, name: "practice swords", flavor: "Wooden practice swords. Nobody gets hurt here." },
      { id: "crate2", kind: "crate", tx: 26, ty: 6, name: "spare shields", flavor: "Shields with a smiley face painted on." },
      { id: "plant", kind: "plant", tx: 1, ty: 9, name: "plant" },
      { id: "plant2", kind: "plant", tx: 26, ty: 9, name: "plant" },
    ],
    items: [],
    // the training dummies stand along the bottom; they stand back up after you've tapped them all
    steps: [
      {
        id: "train",
        kind: "fight",
        goal: "Warm up on the training dummies",
        hint: "Face a dummy and press Space (or ⚔).",
        done: [],
        foes: [
          { kind: "dummy", tx: 4, ty: 12 },
          { kind: "dummy", tx: 7, ty: 13 },
          { kind: "dummy", tx: 20, ty: 13 },
          { kind: "dummy", tx: 23, ty: 12 },
        ],
      },
    ],
    finale: { lines: [], key: "" },
    outro: [],
    skill: { key: "", name: "", card: "", upgrade: "" },
    gems: 0,
    practiceTip: "",
  };
}
