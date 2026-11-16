// Pixel-art painters for the overworld: houses, trees, decor, gems, creatures, boats and projectiles.
import { makeCanvas, outlineCanvas, type Dir } from "@/game/assets/chibi";
import { disc, glow, rect, sign, text, type Ctx } from "@/game/render/draw";

export type HouseState = "locked" | "open" | "completed" | "skipped";

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function paintHouse(roof: string, wall: string, n: number): HTMLCanvasElement {
  const W = 112;
  const cv = makeCanvas(W, 118);
  const c = cv.getContext("2d")!;
  const dk = (hex: string, a: number) => shadeHex(hex, a);
  // chimney
  rect(c, 82, 4, 13, 34, "#b4acb0");
  for (let y = 8; y < 36; y += 5) rect(c, 82, y, 13, 1, "#8c8490");
  rect(c, 80, 2, 17, 4, "#8c8490");
  // roof (3/4 view trapezoid)
  for (let y = 18; y < 78; y++) {
    const tt = (y - 18) / 60;
    const inset = Math.round(16 * (1 - tt));
    rect(c, inset + 1, y, W - 2 - inset * 2, 1, roof);
    if ((y - 18) % 7 === 0) rect(c, inset + 1, y, W - 2 - inset * 2, 1, dk(roof, -0.25));
  }
  for (let row = 0; row < 8; row++) {
    const y = 19 + row * 7;
    const inset = Math.round(16 * (1 - (y - 18) / 60));
    for (let x = inset + 4 + (row % 2) * 5; x < W - inset - 3; x += 10) rect(c, x, y, 1, 6, dk(roof, -0.18));
    rect(c, inset + 2, y + 1, W - 4 - inset * 2, 1, dk(roof, 0.18));
  }
  rect(c, 16, 18, W - 32, 3, dk(roof, 0.3));
  rect(c, 0, 74, W, 5, dk(roof, -0.35));
  // attic window
  disc(c, 56, 44, 7, "#fcfcfc");
  disc(c, 56, 44, 5, "#8cd8f8");
  rect(c, 55, 39, 2, 10, "#fcfcfc");
  rect(c, 51, 43, 10, 2, "#fcfcfc");
  rect(c, 53, 41, 2, 2, "#e8f8fc");
  // front wall with vertical planks
  rect(c, 6, 79, 100, 33, wall);
  for (let x = 9; x < 106; x += 7) rect(c, x, 79, 1, 33, dk(wall, -0.16));
  rect(c, 6, 79, 100, 3, dk(wall, -0.35));
  rect(c, 4, 108, 104, 6, "#a8a8b8");
  for (let x = 6; x < 108; x += 9) rect(c, x, 108, 1, 6, "#84849c");
  rect(c, 4, 110, 104, 1, "#84849c");
  // windows with shutters and flower boxes
  for (const wx of [17, 77]) {
    rect(c, wx - 6, 84, 5, 17, "#48a848");
    rect(c, wx + 19, 84, 5, 17, "#48a848");
    rect(c, wx - 5, 87, 3, 1, "#2c8030");
    rect(c, wx + 20, 87, 3, 1, "#2c8030");
    rect(c, wx - 1, 83, 20, 19, "#fcfcfc");
    rect(c, wx + 1, 85, 16, 15, "#8cd8f8");
    rect(c, wx + 8, 85, 2, 15, "#fcfcfc");
    rect(c, wx + 1, 91, 16, 2, "#fcfcfc");
    rect(c, wx + 2, 86, 3, 3, "#e8f8fc");
    rect(c, wx - 2, 102, 22, 5, "#a0522d");
    for (let k = 0; k < 6; k++) rect(c, wx - 1 + k * 4, 100, 2, 2, ["#f04848", "#fce07c", "#fc80c0"][k % 3]);
  }
  // door + number plaque
  rect(c, 47, 85, 18, 27, "#6c3818");
  rect(c, 49, 87, 14, 25, "#b8682c");
  rect(c, 50, 99, 12, 1, "#8c4c20");
  rect(c, 55, 88, 2, 23, "#8c4c20");
  rect(c, 51, 89, 10, 5, "#8cd8f8");
  rect(c, 60, 101, 2, 2, "#fcc838");
  rect(c, 50, 79, 12, 6, "#fcfcfc");
  text(c, String(n), 56, 84, "#2a1e3c");
  rect(c, 43, 112, 26, 4, "#d8b888");
  outlineCanvas(cv);
  return cv;
}

export function shadeHex(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("")}`;
}

const treeCache = new Map<string, HTMLCanvasElement>();
export function treeSprite(v: number, pal: string[] = ["#3cb44c", "#48c048", "#30a858"]) {
  const key = v + pal.join();
  let cv = treeCache.get(key);
  if (cv) return cv;
  cv = makeCanvas(44, 52);
  const c = cv.getContext("2d")!;
  rect(c, 19, 34, 7, 15, "#8c5428");
  rect(c, 23, 34, 3, 15, "#6c3c18");
  rect(c, 16, 47, 13, 3, "#8c5428");
  const base = pal[v % pal.length];
  const dark = shadeHex(base, -0.3);
  const light = shadeHex(base, 0.35);
  disc(c, 22, 24, 17, dark);
  disc(c, 12, 28, 10, dark);
  disc(c, 32, 28, 10, dark);
  disc(c, 22, 21, 15, base);
  disc(c, 12, 25, 8, base);
  disc(c, 32, 25, 8, base);
  disc(c, 22, 12, 10, base);
  disc(c, 17, 14, 5, light);
  disc(c, 28, 20, 3, light);
  if (v === 1) for (const [x, y] of [[14, 22], [28, 14], [30, 28], [19, 30]]) rect(c, x, y, 2, 2, "#f04848");
  if (v === 2) for (const [x, y] of [[12, 18], [26, 10], [32, 24], [20, 28]]) rect(c, x, y, 2, 2, "#fcc0e0");
  outlineCanvas(cv);
  treeCache.set(key, cv);
  return cv;
}

let rockCv: HTMLCanvasElement | null = null;
export function rockSprite() {
  if (rockCv) return rockCv;
  rockCv = makeCanvas(16, 13);
  const c = rockCv.getContext("2d")!;
  rect(c, 2, 4, 12, 8, "#b8b4c8");
  rect(c, 4, 2, 8, 2, "#b8b4c8");
  rect(c, 4, 3, 5, 3, "#e0dcec");
  rect(c, 2, 10, 12, 2, "#8c88a0");
  outlineCanvas(rockCv);
  return rockCv;
}

export function drawFence(c: Ctx, x: number, y: number) {
  rect(c, x, y + 6, 16, 2, "#c88848");
  rect(c, x, y + 11, 16, 2, "#c88848");
  rect(c, x, y + 8, 16, 1, "#7c4418");
  rect(c, x + 2, y + 3, 3, 12, "#e0a860");
  rect(c, x + 11, y + 3, 3, 12, "#e0a860");
  rect(c, x + 2, y + 3, 3, 1, "#fcd898");
  rect(c, x + 11, y + 3, 3, 1, "#fcd898");
  rect(c, x + 4, y + 4, 1, 11, "#9c6430");
  rect(c, x + 13, y + 4, 1, 11, "#9c6430");
}

export function drawLamp(c: Ctx, x: number, y: number, state: HouseState, t: number, still: boolean) {
  rect(c, x - 1, y - 26, 3, 26, "#3c3448");
  rect(c, x - 3, y - 2, 7, 2, "#3c3448");
  const lit = state === "completed";
  const col = lit ? "#fcc838" : state === "open" ? "#fff2b8" : state === "skipped" ? "#bcd8fc" : "#7c7890";
  if (lit || state === "open") glow(c, x, y - 30, lit ? 22 : 14, lit ? "252,200,60" : "255,240,180", still ? 0.5 : 0.4 + Math.sin(t * 3) * 0.1);
  rect(c, x - 4, y - 35, 9, 9, "#3c3448");
  rect(c, x - 3, y - 34, 7, 7, col);
  rect(c, x - 5, y - 37, 11, 2, "#3c3448");
  if (lit) {
    rect(c, x - 1, y - 33, 3, 1, "#ffffff");
  }
}

export function drawPadlock(c: Ctx, x: number, y: number) {
  rect(c, x - 4, y + 4, 9, 7, "#2a1e3c");
  rect(c, x - 3, y + 5, 7, 5, "#fcc838");
  rect(c, x - 2, y, 1, 5, "#2a1e3c");
  rect(c, x + 2, y, 1, 5, "#2a1e3c");
  rect(c, x - 2, y, 5, 1, "#2a1e3c");
  rect(c, x, y + 7, 1, 2, "#2a1e3c");
}

export function drawArrow(c: Ctx, x: number, y: number) {
  rect(c, x - 3, y, 7, 7, "#2a1e3c");
  rect(c, x - 6, y + 6, 13, 3, "#2a1e3c");
  rect(c, x - 4, y + 9, 9, 2, "#2a1e3c");
  rect(c, x - 2, y + 11, 5, 2, "#2a1e3c");
  rect(c, x - 2, y + 1, 5, 6, "#fcc838");
  rect(c, x - 5, y + 7, 11, 1, "#fcc838");
  rect(c, x - 3, y + 8, 7, 2, "#fcc838");
  rect(c, x - 1, y + 10, 3, 2, "#fcc838");
}

export function drawSignpost(c: Ctx, x: number, y: number, label: string) {
  rect(c, x - 1, y - 14, 3, 14, "#7c4418");
  sign(c, label, x, y - 24, "#e8b878");
}

export function drawGem(c: Ctx, x: number, y: number, id: string) {
  const hue = id.charCodeAt(id.length - 1) % 3;
  const [mid, dark] = hue === 0 ? ["#3cd8fc", "#0c78b8"] : hue === 1 ? ["#fc4c9c", "#a8105c"] : ["#58d854", "#0c8c0c"];
  c.fillStyle = "rgba(20,40,20,0.25)";
  c.fillRect(Math.round(x) - 3, Math.round(y) + 2, 7, 2);
  const X = Math.round(x) - 4;
  const Y = Math.round(y) - 10;
  glow(c, X + 4, Y + 4, 8, "255,255,255", 0.3);
  rect(c, X + 2, Y, 5, 1, "#2a1e3c");
  rect(c, X + 1, Y + 1, 7, 1, "#2a1e3c");
  rect(c, X, Y + 2, 9, 3, "#2a1e3c");
  rect(c, X + 1, Y + 5, 7, 1, "#2a1e3c");
  rect(c, X + 2, Y + 6, 5, 1, "#2a1e3c");
  rect(c, X + 3, Y + 7, 3, 1, "#2a1e3c");
  rect(c, X + 4, Y + 8, 1, 1, "#2a1e3c");
  rect(c, X + 3, Y + 1, 3, 1, "#ffffff");
  rect(c, X + 1, Y + 2, 7, 3, mid);
  rect(c, X + 2, Y + 5, 5, 1, dark);
  rect(c, X + 3, Y + 6, 3, 1, dark);
  rect(c, X + 2, Y + 2, 1, 1, "#ffffff");
}

const lizardCache = new Map<string, HTMLCanvasElement>();
export function lizardSprite(face: Dir, frame: number) {
  const key = `${face}${frame}`;
  let cv = lizardCache.get(key);
  if (cv) return cv;
  // paint facing right, then rotate/flip
  const src = makeCanvas(18, 18);
  const c = src.getContext("2d")!;
  const G1 = "#4cc04c";
  const G2 = "#2c8c34";
  const G3 = "#9ce07c";
  rect(c, 4, 7, 9, 5, G1);
  rect(c, 5, 6, 7, 7, G1);
  rect(c, 6, 9, 6, 1, G3);
  rect(c, 6, 7, 1, 1, G2), rect(c, 9, 8, 1, 1, G2), rect(c, 7, 11, 1, 1, G2), rect(c, 11, 10, 1, 1, G2);
  rect(c, 13, 7, 4, 5, G1);
  rect(c, 15, 7, 1, 1, "#ffffff"), rect(c, 15, 11, 1, 1, "#ffffff");
  rect(c, 16, 7, 1, 1, "#000000"), rect(c, 16, 11, 1, 1, "#000000");
  const tail = frame ? -1 : 1;
  rect(c, 1, 9 + tail, 4, 1, G1);
  rect(c, 0, 9 + tail * 2, 2, 1, G1);
  const a = frame ? 1 : -1;
  rect(c, 6 + a, 4, 2, 3, G2), rect(c, 6 - a, 12, 2, 3, G2);
  rect(c, 11 - a, 4, 2, 3, G2), rect(c, 11 + a, 12, 2, 3, G2);
  outlineCanvas(src);
  cv = makeCanvas(18, 18);
  const d = cv.getContext("2d")!;
  d.translate(9, 9);
  if (face === "left") d.scale(-1, 1);
  if (face === "down") d.rotate(Math.PI / 2);
  if (face === "up") d.rotate(-Math.PI / 2);
  d.drawImage(src, -9, -9);
  lizardCache.set(key, cv);
  return cv;
}

export function drawLizard(c: Ctx, x: number, y: number, face: Dir, frame: number) {
  c.fillStyle = "rgba(20,40,20,0.22)";
  c.beginPath();
  c.ellipse(Math.round(x), Math.round(y) + 1, 8, 3, 0, 0, Math.PI * 2);
  c.fill();
  c.drawImage(lizardSprite(face, frame), Math.round(x) - 9, Math.round(y) - 13);
}
