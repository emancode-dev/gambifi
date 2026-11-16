// House interiors: the pack's wall ring and floor tiles (graded per world), a painted back wall with
// windows, rugs, and the house's surroundings drawn around the room so it fills any screen.

import { makeCanvas, sheet, type Grade } from "@/game/engine/art";
import type { RoomDef } from "@/game/engine/types";
import { OUTLINE } from "@/game/assets/paperdoll";

const T = 16;
/** Extra painted space around the room (house surroundings), so tall phones never show bars. */
export const MARGIN_X = 96;
export const MARGIN_Y = 200;

interface Style {
  floor: [number, number] | "planks";
  ring: [number, number];
  grade: Grade;
  outside: "grass" | "snow" | "sand" | "stone" | "swamp" | "ash";
}

const STYLES: Record<string, Style> = {
  social_interaction: { floor: "planks", ring: [0, 0], grade: { hue: 0, sat: 1, light: 1 }, outside: "grass" },
  crowd_discomfort: { floor: [1, 13], ring: [5, 0], grade: { hue: 0, sat: 1, light: 1 }, outside: "stone" },
  enclosed_space_discomfort: { floor: [12, 13], ring: [0, 6], grade: { hue: 10, sat: 0.9, light: 1.05 }, outside: "stone" },
  pattern_discomfort: { floor: [6, 1], ring: [0, 0], grade: { hue: 200, sat: 0.6, light: 1.04 }, outside: "snow" },
  going_out_discomfort: { floor: [16, 4], ring: [0, 0], grade: { hue: 0, sat: 1.05, light: 1.03 }, outside: "sand" },
  overthinking: { floor: [16, 10], ring: [5, 6], grade: { hue: 0, sat: 1, light: 1.04 }, outside: "grass" },
  low_mood: { floor: [16, 4], ring: [0, 6], grade: { hue: -10, sat: 0.95, light: 0.95 }, outside: "swamp" },
  self_blame: { floor: [6, 14], ring: [5, 0], grade: { hue: 0, sat: 1, light: 0.98 }, outside: "sand" },
  self_doubt: { floor: [16, 14], ring: [0, 6], grade: { hue: 0, sat: 0.8, light: 1.0 }, outside: "ash" },
  self_care: { floor: [6, 1], ring: [0, 0], grade: { hue: -30, sat: 1.1, light: 1.03 }, outside: "grass" },
};

export function styleFor(levelId: string): Style {
  return STYLES[levelId.slice(0, levelId.lastIndexOf("-"))] ?? STYLES.social_interaction;
}

function r(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Paint the room and its surroundings. The room's (0,0) is at (MARGIN_X, MARGIN_Y) in the canvas. */
export function paintInterior(def: RoomDef, exitX: number): HTMLCanvasElement {
  const RW = def.cols * T;
  const RH = def.rows * T;
  const cv = makeCanvas(RW + MARGIN_X * 2, RH + MARGIN_Y * 2);
  const c = cv.getContext("2d")!;
  const st = styleFor(def.levelId);
  const th = def.theme;
  const floorSheet = sheet("interiorFloor", st.grade);
  const wallSheet = sheet("interiorWall", st.grade);

  // ---- surroundings: the house wall rising above, the yard below
  const X0 = MARGIN_X;
  const Y0 = MARGIN_Y;
  r(c, 0, 0, cv.width, Y0 + 24, shadeCol(th.wall, -0.45));
  for (let x = 0; x < cv.width; x += 24) r(c, x, 0, 3, Y0 + 24, shadeCol(th.wall, -0.55));
  for (let y = 12; y < Y0; y += 36) r(c, 0, y, cv.width, 2, shadeCol(th.wall, -0.55));
  const yard = st.outside === "snow" ? ["#eef2f8", "#d8e0ec"] : st.outside === "sand" ? ["#f0cc8c", "#dcb070"] : st.outside === "stone" ? ["#a8a0a8", "#908890"] : st.outside === "swamp" ? ["#4a6a3a", "#3a5a2e"] : st.outside === "ash" ? ["#5a5258", "#4a4448"] : ["#9ac24a", "#86ae3c"];
  r(c, 0, Y0 + RH - 8, cv.width, cv.height - (Y0 + RH - 8), yard[0]);
  for (let i = 0; i < 260; i++) {
    const x = (i * 97) % cv.width;
    const y = Y0 + RH + ((i * 53) % (MARGIN_Y - 8));
    r(c, x, y, 2, 1, yard[1]);
  }
  // a path from the door down into the yard
  r(c, X0 + exitX * T - 4, Y0 + RH - 8, T + 8, MARGIN_Y + 8, "#c8a070");
  for (let y = Y0 + RH; y < cv.height; y += 10) r(c, X0 + exitX * T - 2 + ((y / 10) % 2) * 6, y, 8, 5, "#b08858");
  // side walls of the house around the room
  r(c, 0, Y0 + 24, X0 + 2, RH - 32, shadeCol(th.wall, -0.4));
  r(c, X0 + RW - 2, Y0 + 24, MARGIN_X + 2, RH - 32, shadeCol(th.wall, -0.4));

  // ---- floor
  for (let y = 1; y < def.rows - 1; y++)
    for (let x = 1; x < def.cols - 1; x++) {
      const X = X0 + x * T;
      const Y = Y0 + y * T;
      if (st.floor === "planks") {
        r(c, X, Y, T, T, th.floor);
        for (let k = 0; k < 2; k++) r(c, X, Y + k * 8 + 7, T, 1, th.floorDark);
        r(c, X + ((x * 7 + y * 3) % 12), Y + (y % 2 ? 0 : 8), 1, 8, th.floorDark);
        if ((x * 13 + y * 7) % 9 === 0) r(c, X + 4, Y + 3, 2, 1, shadeCol(th.floor, 0.15));
      } else c.drawImage(floorSheet, st.floor[0] * T, st.floor[1] * T, T, T, X, Y, T, T);
    }
  // soft shadow under the back wall
  r(c, X0 + T, Y0 + 2 * T, RW - 2 * T, 3, "rgba(0,0,0,0.22)");

  // ---- rug
  if (th.rug) {
    const rw = Math.round(def.cols * 0.42) * T;
    const rx = X0 + Math.round((RW - rw) / 2 / T) * T;
    const ry = Y0 + 5 * T;
    const rh = Math.min(3, def.rows - 7) * T;
    r(c, rx, ry, rw, rh, OUTLINE);
    r(c, rx + 1, ry + 1, rw - 2, rh - 2, th.rug);
    r(c, rx + 4, ry + 4, rw - 8, rh - 8, "rgba(255,255,255,0.22)");
    r(c, rx + 6, ry + 6, rw - 12, rh - 12, th.rug);
    for (let x = rx + 10; x < rx + rw - 10; x += 8) r(c, x, ry + rh / 2 - 1, 3, 3, "rgba(255,255,255,0.35)");
    for (let x = rx + 2; x < rx + rw - 2; x += 4) r(c, x, ry + rh, 2, 2, th.rug), r(c, x, ry - 2, 2, 2, th.rug);
  }

  // ---- back wall face (row 1) with windows
  const wallTop = Y0 + T;
  r(c, X0 + T, wallTop, RW - 2 * T, T, th.wall);
  const a = th.wallAccent;
  for (let x = X0 + T; x < X0 + RW - T; x += 8) {
    if (th.pattern === "stripes") r(c, x, wallTop + 1, 3, 11, a);
    if (th.pattern === "dots") (x / 8) % 2 === 0 && r(c, x + 3, wallTop + 4, 2, 2, a);
    if (th.pattern === "plaid") r(c, x, wallTop, 1, 13, a);
    if (th.pattern === "diamonds") (x / 8) % 2 === 0 && (r(c, x + 3, wallTop + 4, 2, 1, a), r(c, x + 2, wallTop + 5, 4, 1, a), r(c, x + 3, wallTop + 6, 2, 1, a));
    if (th.pattern === "stone") r(c, x + ((x / 8) % 2) * 4, wallTop + 6, 1, 6, a);
  }
  if (th.pattern === "plaid" || th.pattern === "stone") r(c, X0 + T, wallTop + 6, RW - 2 * T, 1, a);
  r(c, X0 + T, wallTop + 12, RW - 2 * T, 4, th.trim);
  r(c, X0 + T, wallTop + 12, RW - 2 * T, 1, shadeCol(th.trim, 0.25));
  // windows (skip spots where wall props hang)
  const wallTaken = new Set<number>();
  for (const p of def.props) if (p.ty <= 1) for (let i = 0; i < 2; i++) wallTaken.add(p.tx + i);
  for (let x = 2; x < def.cols - 3; x += 5) {
    if (wallTaken.has(x) || wallTaken.has(x + 1)) continue;
    const wx = X0 + x * T + 4;
    r(c, wx - 1, wallTop - 9, 26, 22, OUTLINE);
    r(c, wx, wallTop - 8, 24, 20, "#f4e4c4");
    r(c, wx + 2, wallTop - 6, 20, 16, st.outside === "snow" ? "#d8ecff" : st.outside === "ash" ? "#e8a070" : "#9fdcf8");
    r(c, wx + 2, wallTop + 4, 20, 6, st.outside === "snow" ? "#ffffff" : st.outside === "sand" ? "#f0cc8c" : "#8cc85a");
    r(c, wx + 11, wallTop - 6, 2, 16, "#f4e4c4");
    r(c, wx + 2, wallTop + 1, 20, 2, "#f4e4c4");
    r(c, wx + 4, wallTop - 4, 3, 2, "rgba(255,255,255,0.8)");
  }

  // ---- wall ring (pack tiles): top, sides, front with the doorway
  const [vx, vy] = st.ring;
  const tile = (tx: number, ty: number, x: number, y: number) => c.drawImage(wallSheet, (vx + tx) * T, (vy + ty) * T, T, T, X0 + x * T, Y0 + y * T, T, T);
  for (let x = 1; x < def.cols - 1; x++) tile(x % 2 ? 1 : 3, 0, x, 0);
  tile(0, 0, 0, 0);
  tile(4, 0, def.cols - 1, 0);
  for (let y = 1; y < def.rows - 1; y++) tile(0, y % 2 ? 1 : 3, 0, y), tile(4, y % 2 ? 1 : 3, def.cols - 1, y);
  tile(0, 4, 0, def.rows - 1);
  tile(4, 4, def.cols - 1, def.rows - 1);
  for (let x = 1; x < def.cols - 1; x++) if (x !== exitX) tile(x % 2 ? 1 : 3, 4, x, def.rows - 1);
  // doorway and mat
  const dX = X0 + exitX * T;
  const dY = Y0 + (def.rows - 1) * T;
  r(c, dX, dY, T, T, "#5a3a22");
  r(c, dX + 1, dY + 2, T - 2, T - 4, "#c84c3c");
  r(c, dX + 3, dY + 4, T - 6, T - 8, "#e87060");
  return cv;
}

export function shadeCol(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("")}`;
}
