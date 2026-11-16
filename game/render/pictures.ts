// Pictures for the jigsaw activity, painted from the game's own art (so they match the worlds).

import { makeCanvas } from "@/game/engine/art";
import { drawChar } from "@/game/assets/chibi";
import { DEFAULT_LOOK } from "@/game/assets/paperdoll";
import { drawBuilding, drawDecor, gradeFor, paintBlobFill, SKINS } from "@/game/render/tiles";
import type { JigsawPicture } from "@/game/engine/types";

export const PIC_W = 160;
export const PIC_H = 96;

export function paintPicture(pic: JigsawPicture): HTMLCanvasElement {
  const cv = makeCanvas(PIC_W, PIC_H);
  const c = cv.getContext("2d")!;
  if (pic.kind === "plan") paintPlan(c);
  else paintScene(c, pic);
  return cv;
}

function paintScene(c: CanvasRenderingContext2D, pic: Extract<JigsawPicture, { kind: "scene" }>) {
  const skin = SKINS[pic.biome];
  const g = gradeFor(skin, skin.ground.sheet);
  for (let y = 0; y < PIC_H; y += 16) for (let x = 0; x < PIC_W; x += 16) paintBlobFill(c, skin.ground, g, (x * 7 + y * 3) % 23, x, y);
  const trees = skin.trees.length ? skin.trees : skin.small;
  if (trees[0]) drawDecor(c, skin, trees[0], 18, 44);
  if (trees[0]) drawDecor(c, skin, trees[0], 142, 50, true);
  if (trees[1 % trees.length]) drawDecor(c, skin, trees[1 % trees.length], 34, 92);
  drawBuilding(c, skin, pic.building, 82, 66);
  if (skin.small[0]) drawDecor(c, skin, skin.small[0], 120, 88);
  if (skin.small[1 % skin.small.length]) drawDecor(c, skin, skin.small[1 % skin.small.length], 60, 90);
  drawChar(c, { ...DEFAULT_LOOK, outfit: 1, cape: 1 }, 104, 86, "down", 0);
  if (pic.night) {
    c.fillStyle = "rgba(20,16,60,0.55)";
    c.fillRect(0, 0, PIC_W, PIC_H);
    // a string of festival lanterns across the top
    for (let i = 0; i < 9; i++) {
      const x = 10 + i * 18;
      const y = 10 + Math.round(Math.sin(i * 0.9) * 3);
      const gr = c.createRadialGradient(x, y, 0, x, y, 12);
      gr.addColorStop(0, "rgba(255,210,110,0.85)");
      gr.addColorStop(1, "rgba(255,210,110,0)");
      c.fillStyle = gr;
      c.fillRect(x - 12, y - 12, 24, 24);
      c.fillStyle = ["#f04848", "#fcc838", "#fc80c0"][i % 3];
      c.fillRect(x - 2, y - 3, 5, 6);
    }
    c.fillStyle = "#fff6c0";
    for (const [x, y] of [[30, 30], [70, 24], [128, 34], [150, 20]]) c.fillRect(x, y, 1, 1);
  }
}

/** The castle floor plan: parchment, rooms, doors and a compass rose (our own drawing). */
function paintPlan(c: CanvasRenderingContext2D) {
  c.fillStyle = "#e8d4a0";
  c.fillRect(0, 0, PIC_W, PIC_H);
  c.fillStyle = "#d8bc80";
  for (let i = 0; i < 60; i++) c.fillRect((i * 37) % PIC_W, (i * 53) % PIC_H, 2, 1);
  c.strokeStyle = "#8c5424";
  c.lineWidth = 2;
  c.strokeRect(4, 4, PIC_W - 8, PIC_H - 8);
  const room = (x: number, y: number, w: number, h: number, fill: string) => {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
    c.strokeStyle = "#5c3418";
    c.lineWidth = 2;
    c.strokeRect(x, y, w, h);
  };
  room(14, 14, 56, 34, "#f4e4b8"); // great hall
  room(74, 14, 30, 20, "#f4dcc0"); // library
  room(108, 14, 38, 34, "#e8f0c8"); // courtyard
  room(74, 38, 30, 10, "#f0d8c8"); // corridor
  room(14, 52, 24, 30, "#f4e4b8"); // kitchen
  room(42, 52, 28, 30, "#e0d8f0"); // tower
  room(74, 52, 72, 30, "#e8f0c8"); // garden
  // doors (gaps)
  c.fillStyle = "#f4e4b8";
  for (const [x, y, w, h] of [[38, 46, 8, 4], [68, 24, 8, 4], [102, 22, 8, 4], [24, 48, 6, 6], [54, 48, 6, 6], [70, 64, 6, 6], [118, 46, 8, 8]]) c.fillRect(x, y, w, h);
  // tower stairs and the hall's long table
  c.fillStyle = "#8c5424";
  for (let i = 0; i < 4; i++) c.fillRect(48 + i * 4, 60 + i * 4, 10, 2);
  c.fillRect(24, 28, 36, 4);
  // garden trees and the courtyard sundial
  c.fillStyle = "#5c9c3c";
  for (const [x, y] of [[86, 64], [100, 72], [118, 62], [134, 72]]) c.fillRect(x, y, 6, 6);
  c.fillStyle = "#c8a040";
  c.fillRect(125, 29, 4, 4);
  // compass rose
  c.fillStyle = "#a83228";
  c.fillRect(148, 80, 2, 8);
  c.fillRect(145, 83, 8, 2);
  c.fillStyle = "#5c3418";
  c.fillRect(148, 76, 2, 2);
}
