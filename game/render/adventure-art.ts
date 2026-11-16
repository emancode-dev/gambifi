// Drawing for the World 5 adventure (game/scenes/adventure.ts): jungle and castle tiles, zombies, hogs,
// knights, the dragon, food, the chest, the gate, the soul's cage, and you in black and white.

import { drawChar, drawSlashFx, type Gear, type Look } from "@/game/assets/chibi";
import { drawBoat, drawMob } from "@/game/render/actors";
import { icon, makeCanvas, sheet } from "@/game/engine/art";
import { iconUrl } from "@/game/render/icons";
import { drawDecor, gradeFor, paintBlobFill, SKINS, type DecorId } from "@/game/render/tiles";
import { deepWall, drawBoar, drawChest, paintBushWall, paintTerrain } from "@/game/render/pack-art";
import { AdventureSim, FOOD, TILE, type Foe } from "@/game/scenes/adventure";

type Ctx = CanvasRenderingContext2D;
const NEUTRAL = { hue: 0, sat: 1, light: 1 };

function hash(x: number, y: number) {
  let h = Math.imul(x * 374761393 + y * 668265263, 1274126177);
  h ^= h >>> 13;
  return ((h >>> 0) % 1000) / 1000;
}

// ---------------------------------------------------------------- the map (painted once, in the pack's tiles)
const JUNGLE = SKINS.meadow;
const CASTLE = SKINS.castle;
const STONE = { sheet: "floor" as const, bx: 11, by: 14 };
const SNOW = SKINS.crystal;
const JUNGLE_TREES: DecorId[] = ["tLush", "tRound", "tLush"];

export function paintMap(sim: AdventureSim): HTMLCanvasElement {
  const W = sim.cols;
  const H = sim.rows;
  const at = (x: number, y: number) => sim.ch.map[Math.max(0, Math.min(H - 1, y))]?.[Math.max(0, Math.min(W - 1, x))] ?? "#";
  const wallish = (ch: string) => ch === "#" || ch === "W";
  // grass everywhere outdoors (the village's own grass), and the river with its shores
  const cv = paintTerrain(W, H, (x, y) => (at(x, y) === "~" ? 2 : 0), JUNGLE);
  const c = cv.getContext("2d")!;
  const stoneGrade = gradeFor(CASTLE, "floor");
  const rel = sheet("relief", CASTLE.grade);
  const snow = sheet("floor", SNOW.grade);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const px = x * TILE;
      const py = y * TILE;
      const g = sim.ground[y][x];
      const t = at(x, y);
      if (g === "_" || g === "r" || t === "W") paintBlobFill(c, STONE, stoneGrade, hash(x, y) * 1000, px, py);
      // snow: the Frost Peaks' own snow tile
      if (g === "," && t !== "~") c.drawImage(snow, 1 * 16, 15 * 16, 16, 16, px, py, 16, 16);
      // a wooden dock
      if (t === "d") {
        c.fillStyle = "#6c4424";
        c.fillRect(px, py, TILE, TILE);
        c.fillStyle = "#a8743c";
        for (let k = 0; k < 4; k++) c.fillRect(px, py + k * 4, TILE, 3);
        c.fillStyle = "#3c2414";
        c.fillRect(px + (x % 2 ? 4 : 11), py, 1, TILE);
      }
      if (g === "r" && t !== "W") {
        c.fillStyle = "#a8303c";
        c.fillRect(px, py, TILE, TILE);
        c.fillStyle = "#c04450";
        c.fillRect(px + 1, py + 1, TILE - 2, 1);
        c.fillStyle = "#e8b040";
        const carpet = (ch: string) => ch === "r" || "SceKZnhFPD".includes(ch);
        if (!carpet(at(x - 1, y))) c.fillRect(px, py, 2, TILE);
        if (!carpet(at(x + 1, y))) c.fillRect(px + TILE - 2, py, 2, TILE);
      }
      if (t === "W") {
        // castle walls: the pack's cliff faces, greyed into stone, with dark tops
        const col = 4 + ((x * 7 + y) % 3);
        if (!wallish(at(x, y + 1))) c.drawImage(rel, col * 16, 7 * 16, 16, 16, px, py, 16, 16);
        else if (!wallish(at(x, y + 2))) c.drawImage(rel, col * 16, 6 * 16, 16, 16, px, py, 16, 16);
        else {
          c.fillStyle = "#3c3a4c";
          c.fillRect(px, py, TILE, TILE);
          c.fillStyle = "#4a4860";
          if ((x + y) % 3 === 0) c.fillRect(px + 3, py + 4, 4, 2);
        }
      } else if (t === "#") {
        // the jungle's walls: rows of the village's round bushes
        paintBushWall(c, JUNGLE, x, y, px, py);
      }
    }
  // the odd tree growing out of the thickest hedges (never over a path)
  const hedge = (a: number, b: number) => at(a, b) === "#";
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (hedge(x, y) && deepWall(x, y, hedge) && hash(x * 3, y * 7) < 0.15) drawDecor(c, JUNGLE, JUNGLE_TREES[Math.floor(hash(x, y) * JUNGLE_TREES.length)], x * TILE + 8, y * TILE + 14, hash(y, x) < 0.5);
      // snowy pines on the snowfield
      else if (at(x, y) === "*") drawDecor(c, SNOW, hash(x, y) < 0.5 ? "tSnowPine" : "tSnowPine2", x * TILE + 8, y * TILE + 14, hash(y, x) < 0.5);
  return cv;
}

// ---------------------------------------------------------------- little sprites
/** The pack's green demon as a jungle zombie, or a skeleton inside the castle. */
function drawZombie(c: Ctx, f: Foe, x: number, y: number, t: number, still: boolean, castle: boolean) {
  drawMob(c, castle ? "skeleton" : "zombie", x, y, f.face, f.moving ? t : 0, f.hurt > 0, still, NEUTRAL);
}

/** The pack's wild boar. */
function drawHog(c: Ctx, f: Foe, x: number, y: number, t: number, still: boolean) {
  const frame = still || !f.moving ? 0 : Math.floor(f.step / 4) % 2;
  drawBoar(c, x, y, f.face === "right", frame, f.hurt > 0 ? 0.6 : 1);
  if (f.state === "flee" && !still) {
    c.fillStyle = "#88c8f8";
    c.fillRect(Math.round(x) - 1, Math.round(y) - 18 - (Math.floor(t * 6) % 2), 2, 3);
  }
}

/** The pack's knight, with a shield while it's ready and stars while it catches its breath. */
function drawKnight(c: Ctx, f: Foe, x: number, y: number, t: number, still: boolean) {
  drawMob(c, "knight", x, y, f.face, f.moving || f.state === "lunge" ? t * 1.5 : 0, f.hurt > 0, still, NEUTRAL);
  // the shield faces you while the knight is ready
  if (f.state !== "tired") {
    const [ox, oy] = f.face === "left" ? [-8, -10] : f.face === "right" ? [3, -10] : f.face === "down" ? [-3, -8] : [-3, -14];
    if (f.face !== "up") {
      c.fillStyle = "#1a1620";
      c.fillRect(Math.round(x + ox) - 1, Math.round(y + oy) - 1, 7, 9);
      c.fillStyle = "#3c6cd8";
      c.fillRect(Math.round(x + ox), Math.round(y + oy), 5, 7);
      c.fillStyle = "#fcc838";
      c.fillRect(Math.round(x + ox) + 2, Math.round(y + oy) + 1, 1, 5);
    }
  }
  if (f.state === "wind") {
    c.fillStyle = "#1a1620";
    c.fillRect(Math.round(x) - 2, Math.round(y) - 34, 4, 8);
    c.fillStyle = "#f04040";
    c.fillRect(Math.round(x) - 1, Math.round(y) - 33, 2, 4);
    c.fillRect(Math.round(x) - 1, Math.round(y) - 28, 2, 1);
  }
  if (f.state === "tired") {
    // little stars: catching its breath
    c.fillStyle = "#fcc838";
    for (let k = 0; k < 3; k++) {
      const a = (still ? 0 : t * 4) + (k * Math.PI * 2) / 3;
      c.fillRect(Math.round(x + Math.cos(a) * 7) - 1, Math.round(y - 28 + Math.sin(a) * 2) - 1, 2, 2);
    }
  }
}

function drawFoodIcon(c: Ctx, kind: keyof typeof FOOD | "heart", x: number, y: number, t: number, still: boolean) {
  const bob = still ? 0 : Math.round(Math.sin(t * 3 + x) * 1);
  c.globalAlpha = 0.25;
  c.fillStyle = "#10141c";
  c.fillRect(Math.round(x) - 4, Math.round(y) - 1, 8, 2);
  c.globalAlpha = 1;
  if (kind === "heart") {
    const rows = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
    rows.forEach((r, j) => [...r].forEach((ch, i) => ch === "X" && ((c.fillStyle = i === 1 && j === 1 ? "#fcc0d0" : "#f04060"), c.fillRect(Math.round(x) - 3 + i, Math.round(y) - 10 + j + bob, 1, 1))));
    return;
  }
  const img = icon(iconUrl(FOOD[kind].icon));
  if (img) c.drawImage(img, Math.round(x) - 6, Math.round(y) - 13 + bob, 12, 12);
  else {
    c.fillStyle = "#e05040";
    c.fillRect(Math.round(x) - 3, Math.round(y) - 8 + bob, 6, 6);
  }
}

function drawSoul(c: Ctx, x: number, y: number, t: number, still: boolean, r = 6) {
  const hue = still ? 280 : (t * 40) % 360;
  const g = c.createRadialGradient(x, y, 1, x, y, r * 2.2);
  g.addColorStop(0, "rgba(255,255,255,0.9)");
  g.addColorStop(0.35, `hsla(${hue},90%,70%,0.8)`);
  g.addColorStop(1, `hsla(${(hue + 120) % 360},90%,60%,0)`);
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r * 2.2, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.arc(x, y, r * 0.5, 0, Math.PI * 2);
  c.fill();
}

// ---------------------------------------------------------------- you, in colour or not
let heroCv: HTMLCanvasElement | null = null;
/** Draw the hero into a small canvas, take the colour out by `grey` (0 to 1), then stamp it. */
function drawHero(c: Ctx, sim: AdventureSim, look: Look, gear: Gear, sword: number, x: number, y: number, t: number, still: boolean) {
  if (!heroCv) heroCv = makeCanvas(64, 64);
  const h = heroCv.getContext("2d", { willReadFrequently: true })!;
  h.clearRect(0, 0, 64, 64);
  const frame = sim.moving && !still ? [1, 0, 2, 0][Math.floor(sim.walkT * 8) % 4] : 0;
  const k = (sim.t - sim.slashT) / 0.22;
  const blink = sim.invuln > 0 && !still && Math.floor(t * 12) % 2 === 0;
  if (sim.boating) {
    // sailing the river: the pack's little sailboat, with you standing in it
    drawBoat(h, 32, 48, 2, sim.dir, t, still);
    drawChar(h, look, 32, 43, sim.dir, 0, 1, gear, null);
  } else drawChar(h, look, 32, 44, sim.dir, frame, blink ? 0.5 : 1, gear, sim.phase === "play" ? { kind: "sword", level: sword, swing: k >= 0 && k < 1 ? k : null } : null);
  if (sim.grey > 0.01) {
    const img = h.getImageData(0, 0, 64, 64);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
      d[i] += (l - d[i]) * sim.grey;
      d[i + 1] += (l - d[i + 1]) * sim.grey;
      d[i + 2] += (l - d[i + 2]) * sim.grey;
    }
    h.putImageData(img, 0, 0);
  }
  c.drawImage(heroCv, Math.round(x) - 32, Math.round(y) - 44);
  if (k >= 0 && k < 1) drawSlashFx(c, x + (sim.dir === "right" ? 8 : sim.dir === "left" ? -8 : 0), y + (sim.dir === "down" ? 6 : sim.dir === "up" ? -10 : -2), sim.dir, k);
}

// ---------------------------------------------------------------- one frame
export interface View {
  camX: number;
  camY: number;
}

/** `mate`: the long quests' companion (World 8 rescues them, World 9 they walk away). */
export function drawAdventure(c: Ctx, sim: AdventureSim, map: HTMLCanvasElement, W: number, H: number, t: number, look: Look, gear: Gear, sword: number, still: boolean, mate: Look | null = null): View {
  const MW = sim.cols * TILE;
  const MH = sim.rows * TILE;
  const camX = Math.round(MW <= W ? (MW - W) / 2 : Math.max(0, Math.min(MW - W, sim.px - W / 2)));
  const camY = Math.round(MH <= H ? (MH - H) / 2 : Math.max(0, Math.min(MH - H, sim.py - 8 - H / 2)));
  c.fillStyle = sim.ch.setting === "jungle" ? "#1a4c28" : "#3c3c50";
  c.fillRect(0, 0, W, H);
  c.drawImage(map, -camX, -camY);
  const sx = (x: number) => x - camX;
  const sy = (y: number) => y - camY;

  type D = { y: number; draw: () => void };
  const list: D[] = [];
  const pulse = still ? 0.6 : 0.5 + Math.sin(t * 2) * 0.2;

  // objects on the map
  for (let ty = 0; ty < sim.rows; ty++)
    for (let tx = 0; tx < sim.cols; tx++) {
      const ch = sim.tiles[ty][tx];
      const orig = sim.ch.map[ty][tx];
      const x = sx(tx * TILE);
      const y = sy(ty * TILE);
      if (x < -TILE * 2 || y < -TILE * 2 || x > W + TILE || y > H + TILE) continue;
      if (ch === "E") {
        const ready = sim.goal?.kind === "exit";
        c.save();
        c.globalAlpha = ready ? pulse : 0.35;
        c.fillStyle = ready ? "#fce070" : "#c8c8c8";
        c.beginPath();
        c.ellipse(x + 8, y + 10, 8, 5, 0, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
        c.strokeStyle = "#1a1620";
        c.lineWidth = 1;
        c.stroke();
        c.restore();
      } else if (ch === "F") {
        list.push({
          y: ty * TILE + 14,
          draw: () => {
            // the pack's campfire, with the pack's flame on top
            drawDecor(c, JUNGLE, "campfire", x + 8, y + 15);
            const fire = sheet("fire");
            const n = Math.max(1, Math.floor(fire.width / fire.height));
            const f = still ? 0 : Math.floor(t * 10) % n;
            c.drawImage(fire, f * fire.height, 0, fire.height, fire.height, x + 2, y - 4, fire.height, fire.height);
          },
        });
      } else if (ch === "B") {
        const full = !sim.bushes.has(`${tx},${ty}`);
        list.push({
          y: ty * TILE + 15,
          draw: () => {
            // the pack's bush, with red berries while there's fruit on it
            drawDecor(c, JUNGLE, "bush", x + 8, y + 15);
            if (full) {
              c.fillStyle = "#e83c48";
              for (const [a, b] of [[4, 9], [10, 7], [8, 12], [11, 11]]) c.fillRect(x + a, y + b, 2, 2);
            }
          },
        });
      } else if (orig === "C") {
        list.push({
          y: ty * TILE + 15,
          draw: () => {
            const open = sim.openedChests.has(`${tx},${ty}`);
            drawChest(c, x + 8, y + 15, open);
            if (!open) {
              c.globalAlpha = pulse;
              c.fillStyle = "#fff8c0";
              c.fillRect(x + 12, y + 2, 2, 2);
              c.globalAlpha = 1;
            }
          },
        });
      } else if (ch === "G") {
        list.push({
          y: ty * TILE + 15,
          draw: () => {
            c.fillStyle = "#2c2c38";
            c.fillRect(x, y, TILE, TILE);
            c.fillStyle = "#6c6c80";
            for (let k = 1; k < TILE; k += 4) c.fillRect(x + k, y + 1, 2, TILE - 2);
            c.fillRect(x, y + 5, TILE, 2);
            c.fillStyle = "#fcc838";
            c.fillRect(x + 6, y + 8, 4, 4);
          },
        });
      } else if (orig === "c" && ch === "c") {
        list.push({
          y: ty * TILE + 15,
          draw: () => {
            // a chain to the cage
            c.strokeStyle = "#c0c0d0";
            c.lineWidth = 1;
            c.beginPath();
            c.moveTo(x + 8, y + 8);
            c.lineTo(sx(sim.cage.x), sy(sim.cage.y));
            c.stroke();
            // the pack's crystal, a little taller on a stone base
            c.fillStyle = "#4a4860";
            c.fillRect(x + 3, y + 12, 10, 3);
            drawDecor(c, CASTLE, "crystal", x + 8, y + 12);
            drawDecor(c, CASTLE, "crystalB", x + 8, y + 5);
          },
        });
      }
    }

  // the soul's cage (2 x 2 tiles)
  if (sim.cage.x) {
    const cx = sx(sim.cage.x);
    const cy = sy(sim.cage.y);
    list.push({
      y: sim.cage.y + 14,
      draw: () => {
        if (!sim.freed && sim.phase !== "freeing") {
          // World 8 keeps your companion in the cage; World 5 keeps your soul
          if (mate && sim.ch.companion === "taken") drawChar(c, mate, cx, cy + 9, "down", 0);
          else drawSoul(c, cx, cy, t, still);
        }
        c.fillStyle = "#1a1620";
        c.fillRect(cx - 15, cy + 10, 30, 5);
        c.fillStyle = "#8c6c2c";
        c.fillRect(cx - 14, cy + 11, 28, 3);
        const open = sim.crystalsLeft() === 0;
        c.fillStyle = "#e8b040";
        for (let k = -12; k <= 12; k += 4) if (!(open && (sim.freed || sim.phase === "freeing") && Math.abs(k) < 6)) c.fillRect(cx + k, cy - 14, 2, 25);
        c.fillRect(cx - 13, cy - 15, 27, 2);
      },
    });
  }

  // food and hearts on the ground
  for (const d of sim.drops) list.push({ y: d.y, draw: () => drawFoodIcon(c, d.kind, sx(d.x), sy(d.y), t, still) });

  // creatures
  for (const f of sim.foes) {
    const fade = f.dead ? 1 - (sim.t - f.deadAt) / 0.45 : 1;
    if (fade <= 0) continue;
    list.push({
      y: f.y,
      draw: () => {
        c.save();
        c.globalAlpha = Math.max(0, fade);
        if (f.kind === "zombie") drawZombie(c, f, sx(f.x), sy(f.y), t, still, sim.ch.setting === "castle");
        else if (f.kind === "hog") drawHog(c, f, sx(f.x), sy(f.y), t, still);
        else if (f.boss) {
          // the Warden: the pack's knight, twice the size
          c.translate(Math.round(sx(f.x)), Math.round(sy(f.y)));
          c.scale(2, 2);
          drawKnight(c, f, 0, 0, t, still);
        } else drawKnight(c, f, sx(f.x), sy(f.y), t, still);
        c.restore();
      },
    });
  }

  // the dragon: three times bigger than the little dragons on the world map
  const dr = sim.dragon;
  if (dr && dr.state !== "gone") {
    if (dr.state === "aim" || dr.state === "breathe") {
      // the floor glows where the fire will go: step out of the glow
      c.save();
      c.fillStyle = dr.state === "aim" ? "rgba(255,140,40,0.28)" : "rgba(255,90,30,0.4)";
      c.beginPath();
      c.moveTo(sx(dr.x), sy(dr.y));
      c.arc(sx(dr.x), sy(dr.y), 130, dr.aim - 0.42, dr.aim + 0.42);
      c.closePath();
      c.fill();
      c.restore();
    }
    list.push({
      y: dr.y,
      draw: () => {
        c.save();
        c.globalAlpha = 0.3;
        c.fillStyle = "#10141c";
        c.beginPath();
        c.ellipse(sx(dr.x), sy(dr.y), 18, 6, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
        c.save();
        c.translate(Math.round(sx(dr.x)), Math.round(sy(dr.y) - dr.hover));
        c.scale(3, 3);
        drawMob(c, "dragon", 0, 10, dr.face, dr.state === "rest" ? t * 0.3 : t, dr.hurt > 0 && Math.floor(t * 20) % 2 === 0, still, NEUTRAL);
        c.restore();
        if (dr.state === "rest") {
          c.fillStyle = "#ffffff";
          c.font = "bold 8px monospace";
          c.fillText("z", sx(dr.x) + 16, sy(dr.y) - 30 - (still ? 0 : Math.floor(t * 2) % 3));
        }
        // a calm health bar: how close it is to settling down
        if (dr.state !== "calm") {
          const w = 40;
          const bx = Math.round(sx(dr.x) - w / 2);
          const by = Math.round(sy(dr.y) - dr.hover - 44);
          c.fillStyle = "#1a1620";
          c.fillRect(bx - 1, by - 1, w + 2, 5);
          c.fillStyle = "#5c4c64";
          c.fillRect(bx, by, w, 3);
          c.fillStyle = "#f08030";
          c.fillRect(bx, by, Math.round((w * dr.hp) / dr.max), 3);
        }
      },
    });
    if (dr.state === "breathe") {
      list.push({
        y: 1e9,
        draw: () => {
          for (let k = 0; k < 14; k++) {
            const r = ((k * 37 + (still ? 0 : t * 260)) % 130) + 8;
            const a = dr.aim + Math.sin(k * 7.3) * 0.32;
            c.fillStyle = k % 3 ? "#f08030" : "#fcd848";
            c.beginPath();
            c.arc(sx(dr.x + Math.cos(a) * r), sy(dr.y + Math.sin(a) * r) - 6, 3 + (r / 130) * 4, 0, Math.PI * 2);
            c.fill();
          }
        },
      });
    }
  }

  // you
  list.push({ y: sim.py, draw: () => drawHero(c, sim, look, gear, sword, sx(sim.px), sy(sim.py), t, still) });

  // the companion: beside you before the story starts, and walking away in World 9's scene
  if (mate && sim.mate) {
    const m = sim.mate;
    if (sim.stealT === 0 && sim.phase === "ready") list.push({ y: m.y, draw: () => drawChar(c, mate, sx(m.x), sy(m.y), m.x > sim.px ? "left" : "right", 0) });
    else if (sim.phase === "steal" && sim.ch.companion === "betray") {
      const k = Math.min(1, sim.stealT / 3);
      const walk = still ? 0 : [1, 0, 2, 0][Math.floor(sim.stealT * 8) % 4];
      list.push({ y: m.y - k * 60, draw: () => drawChar(c, mate, sx(m.x), sy(m.y - k * 60), "up", walk, 1 - k) });
    }
  }
  // after the rescue, your companion stands by the open cage
  if (mate && sim.freed && sim.ch.companion === "taken") list.push({ y: sim.cage.y + 26, draw: () => drawChar(c, mate, sx(sim.cage.x), sy(sim.cage.y + 26), "down", 0) });

  list.sort((a, b) => a.y - b.y);
  for (const d of list) d.draw();

  // puffs
  for (const p of sim.puffs) {
    const k = (sim.t - p.t0) / 0.6;
    c.save();
    c.globalAlpha = 1 - k;
    c.fillStyle = p.color;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      c.fillRect(Math.round(sx(p.x) + Math.cos(a) * k * 12) - 1, Math.round(sy(p.y) + Math.sin(a) * k * 10) - 1, 3, 3);
    }
    c.restore();
  }

  // story moments
  if (sim.phase === "steal" && sim.ch.companion !== "betray") {
    // a shadow swoops in and flies off north with your soul (World 5) or your companion (World 8)
    const k = sim.stealT;
    const taking = !!mate && sim.ch.companion === "taken" && !!sim.mate;
    const hx = sx(sim.px);
    const hy = sy(sim.py) - 12;
    const swoop = Math.min(1, k / 1.2);
    const away = Math.max(0, (k - 1.4) / 2);
    // the shadow swoops at your companion (or at you), then carries them away
    const ax = taking ? sx(sim.mate!.x) : hx;
    const ay = taking ? sy(sim.mate!.y) - 12 : hy;
    const shx = ax + (1 - swoop) * 120 + away * 30;
    const shy = ay - (1 - swoop) * 70 - away * 180;
    if (taking) {
      // your companion stands there until the shadow reaches them, then is lifted away with it
      const mx = k < 1.2 ? sx(sim.mate!.x) : shx;
      const my = k < 1.2 ? sy(sim.mate!.y) : shy + 26;
      drawChar(c, mate!, mx, my, "down", 0, k < 1.2 ? 1 : Math.max(0.2, 1 - away));
    }
    c.save();
    c.translate(Math.round(shx), Math.round(shy));
    c.scale(2, 2);
    c.globalAlpha = 0.85;
    drawMob(c, "spirit", 0, 8, "down", t, false, still, NEUTRAL);
    c.restore();
    if (k > 1.1 && !taking) drawSoul(c, shx, shy + 10, t, still, 4);
  }
  if (sim.phase === "freeing" && mate && sim.ch.companion === "taken") {
    // the cage opens and your companion steps out to you
    const k = Math.min(1, sim.freeT / 2);
    const ox = sx(sim.cage.x);
    const oy = sy(sim.cage.y) + 9;
    const walk = still ? 0 : [1, 0, 2, 0][Math.floor(sim.freeT * 8) % 4];
    drawChar(c, mate, ox, oy + k * 17, "down", walk);
    if (!still)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + sim.freeT * 2;
        c.fillStyle = "#fcc838";
        c.fillRect(Math.round(ox + Math.cos(a) * 14) - 1, Math.round(oy - 10 + k * 17 + Math.sin(a) * 8) - 1, 2, 2);
      }
  } else if (sim.phase === "freeing") {
    const k = Math.min(1, sim.freeT / 1.6);
    const ox = sx(sim.cage.x);
    const oy = sy(sim.cage.y);
    const hx = sx(sim.px);
    const hy = sy(sim.py) - 12;
    if (k < 1) drawSoul(c, ox + (hx - ox) * k, oy + (hy - oy) * k - Math.sin(k * Math.PI) * 30, t, still, 6);
    else
      for (let i = 0; i < 10; i++) {
        // colour sparkles around you as your colours return
        const a = (i / 10) * Math.PI * 2 + (still ? 0 : sim.freeT * 2);
        const r = 10 + (sim.freeT - 1.6) * 8;
        c.fillStyle = `hsl(${i * 36},90%,65%)`;
        c.fillRect(Math.round(hx + Math.cos(a) * r) - 1, Math.round(hy + Math.sin(a) * r * 0.7) - 1, 3, 3);
      }
  }
  // falling snow on the snowfield (gentle, and none with reduced motion)
  const [ptx, pty] = [Math.floor(sim.px / TILE), Math.floor((sim.py - 3) / TILE)];
  if (!still && sim.ground[pty]?.[ptx] === ",") {
    c.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 60; i++) {
      const fx = (i * 97 + t * (14 + (i % 5) * 4) + Math.sin(t + i) * 6) % W;
      const fy = (i * 53 + t * (22 + (i % 7) * 3)) % H;
      c.fillRect(Math.round((fx + W) % W), Math.round(fy), i % 3 ? 1 : 2, i % 3 ? 1 : 2);
    }
  }
  return { camX, camY };
}
