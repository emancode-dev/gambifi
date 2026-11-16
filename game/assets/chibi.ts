// Canvas side of the paper-doll hero (game/assets/paperdoll.ts): caches painted frames, draws the
// hero with a shadow, and draws the held weapon (sword, bow or staff) in the hand, swinging on attack.

import {
  FEET, NO_GEAR, OUTLINE, PH, PW, paintHero, paintWeapon, type Dir, type Gear, type Look, type Pixels,
} from "./paperdoll";
import { makeCanvas as mk, sheet } from "@/game/engine/art";

export * from "./paperdoll";

export const CW = PW;
export const CH = PH;

export function makeCanvas(w: number, h: number) {
  return mk(w, h);
}

function toCanvas(px: Pixels): HTMLCanvasElement {
  const cv = makeCanvas(px.w, px.h);
  const c = cv.getContext("2d")!;
  const img = c.createImageData(px.w, px.h);
  img.data.set(px.data);
  c.putImageData(img, 0, 0);
  return cv;
}

/** Add a 1px dark outline around every opaque shape. */
export function outlineCanvas(cv: HTMLCanvasElement, color = OUTLINE) {
  const ctx = cv.getContext("2d")!;
  const { width: w, height: h } = cv;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 40;
  const marks: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) marks.push(x, y);
  ctx.fillStyle = color;
  for (let i = 0; i < marks.length; i += 2) ctx.fillRect(marks[i], marks[i + 1], 1, 1);
}

const cache = new Map<string, HTMLCanvasElement>();
function lookKey(l: Look) {
  return `${l.skin}.${l.hair}.${l.hairColor}.${l.eyes}.${l.outfitStyle}.${l.outfit}.${l.accessory}.${l.cape}`;
}

/** One cached frame. frame: 0 idle, 1 and 2 walking steps. */
export function getSprite(look: Look, dir: Dir, frame: number, gear: Gear = NO_GEAR): HTMLCanvasElement {
  // guard against a bad frame (negative or NaN timers) or facing, which would crash the painter
  const f = Number.isFinite(frame) ? ((Math.floor(frame) % 3) + 3) % 3 : 0;
  const d: Dir = dir === "up" || dir === "left" || dir === "right" ? dir : "down";
  const key = `${lookKey(look)}|${gear.boots}.${gear.armor}|${d}|${f}`;
  let cv = cache.get(key);
  if (!cv) {
    cv = toCanvas(paintHero(look, gear, d, f));
    cache.set(key, cv);
  }
  return cv;
}

export type HeldKind = "sword" | "bow" | "magic";
export interface Held {
  kind: HeldKind;
  level: number;
  /** 0..1 progress through an attack, or null when not attacking. */
  swing: number | null;
}

const weaponCache = new Map<string, HTMLCanvasElement>();
function weaponCanvas(kind: string, level: number) {
  const key = `${kind}${level}`;
  let cv = weaponCache.get(key);
  if (!cv) {
    cv = toCanvas(paintWeapon(kind, level));
    weaponCache.set(key, cv);
  }
  return cv;
}

const FACING: Record<Dir, number> = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

/** Where the hand is, relative to the feet point, for each facing. */
function hand(dir: Dir, frame: number): [number, number] {
  const bob = frame === 1 ? -1 : frame === 2 ? 1 : 0;
  if (dir === "down") return [-7, -5 + bob];
  if (dir === "up") return [7, -5 - bob];
  if (dir === "right") return [2, -5];
  return [-2, -5];
}

function drawHeld(ctx: CanvasRenderingContext2D, x: number, y: number, dir: Dir, frame: number, held: Held) {
  const art = held.kind === "magic" ? "staff" : held.kind === "bow" ? "bow" : held.level >= 2 ? "sword2" : "sword";
  const w = weaponCanvas(art, held.level);
  const [hx, hy] = hand(dir, frame);
  const face = FACING[dir];
  let angle: number;
  if (held.swing !== null && held.kind === "sword") {
    // a wide arc across the facing direction
    const s = held.swing;
    angle = face - 1.5 + 2.6 * (1 - Math.pow(1 - s, 2));
  } else if (held.kind === "bow") {
    angle = held.swing !== null ? face : dir === "down" ? Math.PI * 0.62 : dir === "up" ? -Math.PI * 0.62 : face + (dir === "right" ? -0.9 : 0.9);
  } else if (held.swing !== null) {
    angle = face - 0.4 * (1 - held.swing);
  } else if (held.kind === "magic") {
    // the staff stands upright beside the hero
    angle = -Math.PI / 2 + (dir === "right" ? 0.15 : dir === "left" ? -0.15 : 0);
  } else {
    // the sword rests pointing down and outward, away from the face
    angle = dir === "down" ? Math.PI * 0.62 : dir === "up" ? -Math.PI * 0.35 : dir === "right" ? Math.PI * 0.3 : Math.PI * 0.7;
  }
  ctx.save();
  ctx.translate(Math.round(x + hx), Math.round(y + hy));
  // art points up (-90deg); rotate so it points along `angle`
  ctx.rotate(held.kind === "bow" ? angle : angle + Math.PI / 2);
  if (held.kind === "bow") ctx.drawImage(w, -Math.floor(w.width / 2), -Math.floor(w.height / 2));
  else ctx.drawImage(w, -Math.floor(w.width / 2), -w.height + 3);
  ctx.restore();
}

/** The sword's slash arc (pack FX), drawn in front of the hero. */
export function drawSlashFx(ctx: CanvasRenderingContext2D, x: number, y: number, dir: Dir, k: number) {
  const s = sheet("slash");
  if (s.width < 10) return;
  const fw = 38;
  const frames = Math.floor(s.width / fw);
  const f = Math.min(frames - 1, Math.floor(k * frames));
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y - 8));
  ctx.rotate(FACING[dir] - Math.PI / 2);
  ctx.drawImage(s, f * fw, 0, fw, s.height, -fw / 2, -2, fw, s.height);
  ctx.restore();
}

/** Draw a character with feet at (x, y). Optionally with gear and a held weapon. */
export function drawChar(
  ctx: CanvasRenderingContext2D,
  look: Look,
  x: number,
  y: number,
  dir: Dir,
  frame: number,
  alpha = 1,
  gear: Gear = NO_GEAR,
  held?: Held | null,
) {
  ctx.save();
  ctx.globalAlpha = 0.28 * alpha;
  ctx.fillStyle = "#10141c";
  ctx.beginPath();
  ctx.ellipse(Math.round(x), Math.round(y), 6, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha;
  const behind = held && (dir === "up" || (held.kind === "bow" && held.swing === null && dir !== "down"));
  if (held && behind) drawHeld(ctx, x, y, dir, frame, held);
  ctx.drawImage(getSprite(look, dir, frame, gear), Math.round(x - PW / 2), Math.round(y - FEET));
  if (held && !behind) drawHeld(ctx, x, y, dir, frame, held);
  ctx.restore();
}
