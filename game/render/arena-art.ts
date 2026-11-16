// The Training Arena's stadium, drawn between the floor and the people: a chalk ring on the sand, two rows
// of wooden benches full of cheering villagers along the top wall, and the pack's flags at the ring ends.

import { drawChar, type Look } from "@/game/assets/chibi";
import { NPCS } from "@/game/assets/sprites";
import { ARENA_COLS, RING } from "@/content/arena";
import { drawFlag } from "@/game/render/pack-art";

type Ctx = CanvasRenderingContext2D;

const crowds = new Map<number, { look: Look; x: number; y: number; phase: number }[]>();
function fans(cols: number) {
  const hit = crowds.get(cols);
  if (hit) return hit;
  const crowd: { look: Look; x: number; y: number; phase: number }[] = [];
  const looks = Object.values(NPCS);
  let k = 7;
  for (const [row, y] of [[0, 15], [1, 29]] as const)
    for (let x = 10 + row * 7; x < cols * 16 - 8; x += 14) {
      k = (k * 16807) % 2147483647;
      if (k % 5 === 0) continue; // a few empty seats
      crowd.push({ look: looks[k % looks.length], x, y, phase: (k % 100) / 16 });
    }
  crowds.set(cols, crowd);
  return crowd;
}

/** `cheering` makes the crowd hop (a duel or a battle is on). Any stadium size: pass its columns and ring. */
export function drawStadium(c: Ctx, camX: number, camY: number, t: number, still: boolean, cheering: boolean, cols = ARENA_COLS, ring: { cx: number; cy: number; rx: number; ry: number } = RING) {
  const W = cols * 16;
  const RING_ = ring;
  // the ring: light sand inside a chalk line
  const cx = RING_.cx * 16 + 8 - camX;
  const cy = RING_.cy * 16 + 8 - camY;
  c.save();
  c.fillStyle = "rgba(255,240,200,0.35)";
  c.beginPath();
  c.ellipse(cx, cy, RING_.rx * 16, RING_.ry * 16, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#ffffff";
  c.lineWidth = 2;
  c.stroke();
  c.strokeStyle = "rgba(255,255,255,0.6)";
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(cx, cy - RING_.ry * 16 + 6);
  c.lineTo(cx, cy + RING_.ry * 16 - 6);
  c.stroke();
  c.beginPath();
  c.arc(cx, cy, 10, 0, Math.PI * 2);
  c.stroke();
  c.restore();

  // benches along the top wall, full of villagers
  for (const y of [17, 31]) {
    c.fillStyle = "#1a1620";
    c.fillRect(-camX, y - 1 - camY, W, 5);
    c.fillStyle = "#a8743c";
    c.fillRect(-camX, y - camY, W, 3);
    c.fillStyle = "#c89058";
    c.fillRect(-camX, y - camY, W, 1);
  }
  for (const f of fans(cols)) {
    const hop = cheering && !still ? Math.max(0, Math.round(Math.sin(t * 9 + f.phase) * 2)) : 0;
    drawChar(c, f.look, f.x - camX, f.y - camY - hop, "down", 0);
  }

  // flags at both ends of the ring
  drawFlag(c, RING_.cx * 16 + 8 - RING_.rx * 16 - 6 - camX, RING_.cy * 16 + 8 - camY, "red", t, still);
  drawFlag(c, RING_.cx * 16 + 8 + RING_.rx * 16 + 6 - camX, RING_.cy * 16 + 8 - camY, "blue", t, still);
}
