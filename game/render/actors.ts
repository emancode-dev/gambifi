// Creatures, projectiles, boats and pickups drawn from the pack's sprite sheets (with each world's grade).

import type { Dir } from "@/game/assets/paperdoll";
import { blit, makeCanvas, sheet, type Grade, type SheetName } from "@/game/engine/art";

export type Ctx = CanvasRenderingContext2D;

export type MobKind = "lizard" | "fox" | "thief" | "dragon" | "shark" | "pirate" | "bat" | "spider" | "flam" | "snake" | "slime" | "spirit" | "owl" | "beast" | "zombie" | "skeleton" | "knight" | "gladiator";

const MOB_SHEET: Record<Exclude<MobKind, "pirate">, SheetName> = {
  lizard: "lizard", fox: "beast", beast: "beast", thief: "thief", dragon: "dragon", shark: "fish", bat: "bat", spider: "spider", flam: "flam", snake: "snake", slime: "slime", spirit: "spirit", owl: "owl",
  zombie: "zombie", skeleton: "skeleton", knight: "knight", gladiator: "gladiator",
};
const COL: Record<Dir, number> = { down: 0, up: 1, left: 2, right: 3 };

/** Flying creatures hover (their shadow stays on the ground). */
export const FLYING: Partial<Record<MobKind, number>> = { dragon: 10, bat: 8, spirit: 6, flam: 4 };

/** Small animals from 2-frame side-view sheets (dog, cat, parrot). They face right in the sheet. */
export function drawCritter(c: Ctx, name: "dog" | "cat" | "parrot", x: number, y: number, faceLeft: boolean, t: number, moving: boolean, still: boolean, fly = 0) {
  const s = sheet(name);
  const frame = still || !moving ? 0 : Math.floor(t * 8) % 2;
  const bob = fly && !still ? Math.round(Math.sin(t * 9) * 2) : 0;
  c.save();
  c.globalAlpha = 0.25;
  c.fillStyle = "#10141c";
  c.beginPath();
  c.ellipse(Math.round(x), Math.round(y), 6, 2, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.save();
  c.translate(Math.round(x), Math.round(y - 15 - fly + bob));
  if (faceLeft) c.scale(-1, 1);
  c.drawImage(s, frame * 16, 0, 16, 16, -8, 0, 16, 16);
  c.restore();
}

/** A straw training dummy on a post (our own art). It wobbles when hit. */
export function drawDummy(c: Ctx, x: number, y: number, hurt: number, still: boolean) {
  const X = Math.round(x);
  const Y = Math.round(y);
  const wob = still ? 0 : Math.round(Math.sin(hurt * 30) * hurt * 6);
  c.save();
  c.globalAlpha = 0.25;
  c.fillStyle = "#10141c";
  c.beginPath();
  c.ellipse(X, Y, 6, 2, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
  const k = "#1a1620";
  const px = (dx: number, dy: number, w: number, h: number, col: string) => {
    c.fillStyle = col;
    c.fillRect(X + dx + (dy < -6 ? wob : 0), Y + dy, w, h);
  };
  px(-1, -8, 3, 8, k); // post outline
  px(0, -8, 1, 8, "#8c5c2c");
  px(-6, -19, 13, 12, k); // body
  px(-5, -18, 11, 10, "#e8c868");
  px(-5, -14, 11, 1, "#c8a040");
  px(-8, -16, 17, 3, k); // arms
  px(-7, -15, 15, 1, "#e8c868");
  px(-4, -26, 9, 8, k); // head
  px(-3, -25, 7, 6, "#f0d888");
  px(-2, -23, 1, 1, k);
  px(2, -23, 1, 1, k);
  px(-1, -21, 3, 1, "#c8a040");
  px(-4, -12, 9, 2, "#d82800"); // belt
}

export function drawMob(c: Ctx, kind: MobKind, x: number, y: number, face: Dir, t: number, hurt: boolean, still: boolean, g: Grade) {
  if (kind === "pirate") return drawShip(c, x, y, face === "left", t, hurt, still);
  const s = sheet(MOB_SHEET[kind]);
  const frame = still ? 0 : Math.floor(t * 7) % 4;
  const hover = FLYING[kind] ?? 0;
  const bob = hover && !still ? Math.round(Math.sin(t * 5 + x) * 2) : 0;
  c.save();
  c.globalAlpha = 0.25;
  c.fillStyle = "#10141c";
  c.beginPath();
  c.ellipse(Math.round(x), Math.round(y), 6, 2, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
  if (kind === "shark") {
    // a fish lurking just under the surface: only the top half shows, with a ripple
    c.save();
    c.beginPath();
    c.rect(Math.round(x) - 10, Math.round(y) - 18, 20, 13);
    c.clip();
    blit(c, s, COL[face] * 16, frame * 16, 16, 16, x - 8, y - 14);
    c.restore();
    c.fillStyle = "rgba(255,255,255,0.7)";
    c.fillRect(Math.round(x) - 7 + (Math.floor(t * 4) % 3), Math.round(y) - 5, 5, 1);
    c.fillRect(Math.round(x) + 2 - (Math.floor(t * 4) % 3), Math.round(y) - 4, 4, 1);
    return;
  }
  c.save();
  if (hurt) c.globalAlpha = 0.55;
  blit(c, s, COL[face] * 16, frame * 16, 16, 16, x - 8, y - 15 - hover + bob);
  c.restore();
  void g;
}

// ---------------------------------------------------------------- boats
let plank: HTMLCanvasElement | null = null;
function plankTex() {
  if (plank) return plank;
  plank = makeCanvas(16, 16);
  plank.getContext("2d")!.drawImage(sheet("water"), 16, 12 * 16, 16, 16, 0, 0, 16, 16);
  return plank;
}

/** The player's raft (level 0/1), sailboat (2) or armoured ship (3). */
export function drawBoat(c: Ctx, x: number, y: number, level: number, dir: Dir, t: number, still: boolean) {
  const bob = still ? 0 : Math.round(Math.sin(t * 3) * 1);
  const horiz = dir === "left" || dir === "right";
  const w = horiz ? 26 : 18;
  const h = horiz ? 14 : 22;
  const X = Math.round(x - w / 2);
  const Y = Math.round(y - h / 2 - 2 + bob);
  // wake
  if (!still) {
    c.fillStyle = "rgba(255,255,255,0.55)";
    const k = Math.floor(t * 6) % 4;
    if (horiz) c.fillRect(dir === "right" ? X - 4 - k : X + w + k, Y + h - 3, 3, 1);
    else c.fillRect(X + 2 + k, dir === "down" ? Y - 2 : Y + h + 1, w - 4 - k * 2, 1);
  }
  c.fillStyle = "#1a1620";
  c.fillRect(X - 1, Y - 1, w + 2, h + 2);
  const tex = plankTex();
  c.save();
  c.beginPath();
  c.rect(X, Y, w, h);
  c.clip();
  if (horiz) {
    c.translate(X, Y + h);
    c.rotate(-Math.PI / 2);
    for (let i = 0; i < w; i += 16) c.drawImage(tex, 0, i, h, Math.min(16, w - i));
  } else for (let j = 0; j < h; j += 16) c.drawImage(tex, X, Y + j, w, 16);
  c.restore();
  if (level >= 3) {
    c.fillStyle = "#7e889c";
    c.fillRect(X, Y, w, 2);
    c.fillRect(X, Y + h - 2, w, 2);
    c.fillStyle = "#f0c43c";
    for (let i = 3; i < w - 2; i += 6) c.fillRect(X + i, Y + 1, 1, 1);
  }
  if (level >= 2) {
    const sail = sheet("sail");
    c.drawImage(sail, Math.round(x - sail.width / 2 + (horiz ? (dir === "right" ? -3 : 3) : 0)), Y - sail.height + 10 + bob);
  }
}

export function drawShip(c: Ctx, x: number, y: number, left: boolean, t: number, hurt: boolean, still: boolean) {
  const s = sheet("boat");
  const bob = still ? 0 : Math.round(Math.sin(t * 2 + x) * 1);
  c.save();
  if (hurt) c.globalAlpha = 0.6;
  blit(c, s, 0, 0, s.width, s.height, x - s.width / 2, y - s.height + 4 + bob, left);
  const sail = sheet("sail");
  c.drawImage(sail, Math.round(x - sail.width / 2), Math.round(y - s.height - sail.height + 18 + bob));
  c.restore();
}

// ---------------------------------------------------------------- projectiles
export type ProjKind = "arrow" | "spark" | "fireball" | "lightning" | "enemyfire" | "cannon";

export function drawProjectile(c: Ctx, kind: ProjKind, x: number, y: number, vx: number, vy: number, t: number) {
  const ang = Math.atan2(vy, vx);
  c.save();
  c.translate(Math.round(x), Math.round(y));
  if (kind === "arrow") {
    c.rotate(ang);
    const s = sheet("arrow");
    c.drawImage(s, -s.width / 2, -s.height / 2);
  } else if (kind === "fireball" || kind === "enemyfire") {
    c.rotate(ang);
    const s = sheet("fireball");
    const f = Math.floor(t * 12) % 4;
    if (kind === "enemyfire") c.filter = "hue-rotate(-20deg)";
    c.drawImage(s, f * 16, 0, 16, 16, -8, -8, 16, 16);
  } else if (kind === "spark") {
    const s = sheet("energy");
    const f = Math.floor(t * 12) % 4;
    c.drawImage(s, f * 16, 0, 16, 16, -8, -8, 16, 16);
  } else if (kind === "lightning") {
    c.rotate(ang + Math.PI / 2);
    const s = sheet("thunder");
    const fw = 32;
    const f = Math.floor(t * 14) % Math.max(1, Math.floor(s.width / fw));
    c.drawImage(s, f * fw, 0, fw, s.height, -fw / 2, -s.height / 2, fw, s.height);
  } else {
    const s = sheet("cannon");
    const f = Math.floor(t * 10) % 5;
    c.drawImage(s, f * 16, 0, 16, 16, -8, -8, 16, 16);
  }
  c.restore();
}

// ---------------------------------------------------------------- pickups
const GEM_COLS: [string, string, string][] = [
  ["#ff6a8a", "#c8264a", "#ffd0dc"],
  ["#4fe0a0", "#1c9a62", "#d0ffe8"],
  ["#5cc8ff", "#1f78c8", "#d8f4ff"],
  ["#c88aff", "#7a3cc8", "#f0dcff"],
];
const gemCache = new Map<number, HTMLCanvasElement>();
function gemSprite(k: number) {
  let cv = gemCache.get(k);
  if (cv) return cv;
  const [mid, dark, light] = GEM_COLS[k];
  const rows = ["...ooooo...", "..olllmmo..", ".ollmmmmmo.", "oommmmmmmoo", ".odmmmmmdo.", "..odmmmdo..", "...odmdo...", "....odo....", ".....o....."];
  const pal: Record<string, string> = { o: "#1a1620", l: light, m: mid, d: dark };
  cv = makeCanvas(11, 9);
  const c = cv.getContext("2d")!;
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (pal[ch]) (c.fillStyle = pal[ch]), c.fillRect(x, y, 1, 1);
  }));
  gemCache.set(k, cv);
  return cv;
}
export function drawGem(c: Ctx, x: number, y: number, id: string, t: number, still: boolean) {
  const k = id.charCodeAt(id.length - 1) % GEM_COLS.length;
  const bob = still ? 0 : Math.round(Math.sin(t * 3 + x) * 1.5);
  c.save();
  c.globalAlpha = 0.25;
  c.fillStyle = "#10141c";
  c.beginPath();
  c.ellipse(Math.round(x), Math.round(y), 4, 1.5, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
  const X = Math.round(x - 5);
  const Y = Math.round(y - 12 + bob);
  c.drawImage(gemSprite(k), X, Y);
  const tw = still ? 0 : (Math.floor(t * 4 + x * 0.13) % 6);
  if (tw < 2) {
    c.fillStyle = "#ffffff";
    c.fillRect(X + 8, Y - 1 - tw, 1, 3 + tw * 2);
    c.fillRect(X + 7 - tw, Y + tw, 3 + tw * 2, 1);
  }
}
