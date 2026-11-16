// The Discussion Chamber's rooms: cosy halls where signed-in players walk around and chat.
// Built as story rooms with no story (just furniture), so they reuse the house engine and art.

import type { Prop, RoomDef, RoomTheme } from "@/game/engine/types";

export type ChamberRoomId = "lobby" | "victories" | "tips" | "private";

export const CHAMBER_ROOMS: { id: Exclude<ChamberRoomId, "private">; label: string; desc: string }[] = [
  { id: "lobby", label: "🏰 Lounge", desc: "Say hi to other adventurers." },
  { id: "victories", label: "🏆 Victory Hall", desc: "Share a quest you finished or a small win." },
  { id: "tips", label: "🗝 Tips Corner", desc: "Game tips: puzzles, fights, gear." },
];

const theme = (wall: string, wallAccent: string, pattern: RoomTheme["pattern"], trim: string, floor: string, floorDark: string, rug: string): RoomTheme => ({ wall, wallAccent, pattern, trim, floor, floorDark, rug });

function room(id: ChamberRoomId, name: string, th: RoomTheme, cols: number, rows: number, props: Prop[]): RoomDef {
  return {
    levelId: `social_interaction-chamber-${id}`,
    house: name,
    host: "",
    summary: "",
    minutes: 0,
    roof: "#7c3cc8",
    houseWall: "#f4e4c4",
    theme: th,
    cols,
    rows,
    intro: [],
    npcs: [],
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

export function chamberRoom(id: ChamberRoomId): RoomDef {
  if (id === "victories")
    return room(id, "Victory Hall", theme("#f8e4a8", "#ecd088", "diamonds", "#8c5c10", "#b88850", "#906430", "#d82800"), 22, 12, [
      { id: "bell", kind: "bell", tx: 10, ty: 2, name: "victory bell", state: "quiet", flavor: "Ring it for a win! (Everyone does.)" },
      { id: "board", kind: "noticeBoard", tx: 6, ty: 2, name: "trophy board", flavor: "Pinned up: \"I said hi to a neighbour!\", \"Beat the slimes!\", \"Went to the library!\"" },
      { id: "board2", kind: "noticeBoard", tx: 14, ty: 2, name: "trophy board", flavor: "\"Small wins are still wins.\"" },
      { id: "lamp", kind: "lantern", tx: 2, ty: 2, name: "lantern", state: "lit" },
      { id: "lamp2", kind: "lantern", tx: 19, ty: 2, name: "lantern", state: "lit" },
      { id: "table", kind: "table", tx: 9, ty: 6, name: "feast table", flavor: "Cake. There's always cake in the Victory Hall." },
      { id: "sofa", kind: "sofa", tx: 3, ty: 8, name: "sofa" },
      { id: "sofa2", kind: "sofa", tx: 17, ty: 8, name: "sofa" },
      { id: "plant", kind: "plant", tx: 1, ty: 10, name: "plant" },
      { id: "plant2", kind: "plant", tx: 20, ty: 10, name: "plant" },
    ]);
  if (id === "tips")
    return room(id, "Tips Corner", theme("#d0e4f0", "#b8d4e8", "plaid", "#3c5c7c", "#a88860", "#806440", "#3c7cd8"), 20, 11, [
      { id: "books", kind: "bigBookcase", tx: 2, ty: 2, name: "bookcase", flavor: "Guides: \"Slimes and How to Shoo Them\", \"Jigsaws: Corners First\"." },
      { id: "books2", kind: "bigBookcase", tx: 16, ty: 2, name: "bookcase", flavor: "\"Breathing for Beginners\", \"The Big Book of Lifts\"." },
      { id: "board", kind: "noticeBoard", tx: 9, ty: 2, name: "tips board", flavor: "Top tip: you can always skip a puzzle. The story carries on." },
      { id: "scope", kind: "telescope", tx: 13, ty: 2, name: "telescope", state: "on", flavor: "You can see all three worlds from here." },
      { id: "lamp", kind: "lantern", tx: 6, ty: 2, name: "lantern", state: "lit" },
      { id: "table", kind: "table", tx: 8, ty: 6, name: "map table", flavor: "A big map with little flags where people found secrets." },
      { id: "chair", kind: "chair", tx: 3, ty: 7, name: "chair" },
      { id: "chair2", kind: "chair", tx: 16, ty: 7, name: "chair" },
      { id: "plant", kind: "plant", tx: 18, ty: 9, name: "plant" },
    ]);
  if (id === "private")
    return room(id, "Private Room", theme("#f4d8e4", "#e8c0d4", "dots", "#7c3c5c", "#b88868", "#946448", "#a048c8"), 16, 9, [
      { id: "fire", kind: "stove", tx: 7, ty: 2, name: "fireplace", state: "lit", flavor: "A crackling fire. Cosy." },
      { id: "tea", kind: "teaSet", tx: 11, ty: 2, name: "teapot", state: "full", flavor: "Tea for two." },
      { id: "music", kind: "musicBox", tx: 3, ty: 2, name: "music box", state: "playing", flavor: "A soft tune just for this room." },
      { id: "sofa", kind: "sofa", tx: 3, ty: 5, name: "sofa" },
      { id: "sofa2", kind: "sofa", tx: 11, ty: 5, name: "sofa" },
      { id: "plant", kind: "plant", tx: 14, ty: 7, name: "plant" },
      { id: "plant2", kind: "plant", tx: 1, ty: 7, name: "plant" },
    ]);
  return room(id, "Lounge", theme("#e8d4f0", "#d8c0e8", "stripes", "#5c3c7c", "#b08860", "#8c6440", "#7c3cc8"), 22, 12, [
    { id: "fire", kind: "stove", tx: 10, ty: 2, name: "fireplace", state: "lit", flavor: "A big, friendly fire. People gather here to chat." },
    { id: "board", kind: "noticeBoard", tx: 3, ty: 2, name: "rules board", flavor: "Be kind. No personal details. Report anything that feels wrong." },
    { id: "music", kind: "musicBox", tx: 7, ty: 2, name: "music box", state: "playing", flavor: "Soft lounge music." },
    { id: "tea", kind: "teaSet", tx: 14, ty: 2, name: "teapot", state: "full", flavor: "Help yourself. It never runs out." },
    { id: "books", kind: "bigBookcase", tx: 17, ty: 2, name: "bookcase", flavor: "Stories from every world." },
    { id: "sofa", kind: "sofa", tx: 4, ty: 6, name: "sofa" },
    { id: "sofa2", kind: "sofa", tx: 15, ty: 6, name: "sofa" },
    { id: "table", kind: "table", tx: 9, ty: 7, name: "table", flavor: "A game of draughts, half-played." },
    { id: "plant", kind: "plant", tx: 1, ty: 10, name: "plant" },
    { id: "plant2", kind: "plant", tx: 20, ty: 10, name: "plant" },
    { id: "lamp", kind: "lantern", tx: 1, ty: 5, name: "lantern", state: "lit" },
    { id: "lamp2", kind: "lantern", tx: 20, ty: 5, name: "lantern", state: "lit" },
  ]);
}
