"use client";

// The world map: one big island made with the same tiles as the worlds, each region in its own
// colour grade, a winding road between the ten worlds, a landmark for each, fog over locked lands.
// Labels are real text (crisp at any size). Drag to look around; tap a world to select it.

import { onViewportChange } from "@/lib/viewport";
import { useEffect, useRef, useState } from "react";
import { drawChar, type Look } from "@/game/assets/chibi";
import { artReady, loadArt, makeCanvas, sheet } from "@/game/engine/art";
import { rng } from "@/game/render/world-art";
import { drawBuilding, drawDecor, gradeFor, paintBlobFill, paintBlobTile, SKINS, type BuildingId, type Skin } from "@/game/render/tiles";
import { WORLDS } from "@/content/worlds";

export type NodeState = "done" | "open" | "current" | "locked" | "soon";

const T = 16;
const MW = 54; // map size in tiles
const MH = 40;

/** Node positions in tiles, in play order (a winding road from the south up and around). */
const NODES: [number, number][] = [
  [26, 34], [16, 29], [9, 21], [14, 12], [25, 7], [37, 9], [45, 16], [40, 24], [32, 20], [44, 32],
];
const LANDMARK: BuildingId[] = ["cottageA", "inn", "manor", "iglooA", "strawHut", "roundStone", "treehouse", "caveDoor", "dome", "pagoda"];

type Cell = { region: number; land: boolean; road: boolean };

function buildCells(): Cell[] {
  const cells: Cell[] = [];
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++) {
      // island shape: a wobbly ellipse
      const a = Math.atan2(y - MH / 2, x - MW / 2);
      const wob = 1 + 0.08 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7 + 2);
      const d = ((x - MW / 2) / (MW * 0.47 * wob)) ** 2 + ((y - MH / 2) / (MH * 0.46 * wob)) ** 2;
      // nearest world, with a smooth warp so borders curve instead of speckling tile by tile
      const wx = x + 1.8 * Math.sin(y * 0.42 + 1.3) + 0.9 * Math.sin(y * 0.97 + x * 0.31);
      const wy = y + 1.6 * Math.sin(x * 0.38 + 0.4) + 0.8 * Math.sin(x * 1.03 - y * 0.27);
      let best = 0;
      let bd = Infinity;
      NODES.forEach(([nx, ny], i) => {
        const dd = Math.hypot(nx - wx, ny - wy);
        if (dd < bd) (bd = dd), (best = i);
      });
      cells.push({ region: best, land: d < 1, road: false });
    }
  // little lakes
  for (const [cx, cy, rx, ry] of [[20, 20, 2.6, 1.8], [33, 14, 2.2, 1.6], [30, 28, 3, 2]] as const)
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) cells[y * MW + x].land = false;
  // the road
  const mark = (x: number, y: number) => {
    if (x >= 0 && y >= 0 && x < MW && y < MH) cells[y * MW + x].road = true;
  };
  for (let i = 1; i < NODES.length; i++) {
    const [ax, ay] = NODES[i - 1];
    const [bx, by] = NODES[i];
    const midY = Math.round((ay + by) / 2);
    for (let y = Math.min(ay, midY); y <= Math.max(ay, midY); y++) mark(ax, y);
    for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) mark(x, midY);
    for (let y = Math.min(midY, by); y <= Math.max(midY, by); y++) mark(bx, y);
  }
  return cells;
}

function groundTile(c: CanvasRenderingContext2D, skin: Skin, v: number, X: number, Y: number) {
  const g = gradeFor(skin, skin.ground.sheet);
  if (skin.groundInner) {
    const s = sheet(skin.ground.sheet, g);
    c.drawImage(s, (skin.ground.bx + 1) * T, (skin.ground.by + 1) * T, T, T, X, Y, T, T);
  } else paintBlobFill(c, skin.ground, g, v, X, Y);
}

function paintMap(): { cv: HTMLCanvasElement; decor: { id: string; x: number; y: number; region: number; flip: boolean }[] } {
  const cells = buildCells();
  const cv = makeCanvas(MW * T, MH * T);
  const c = cv.getContext("2d")!;
  const r = rng(77);
  const at = (x: number, y: number) => cells[Math.max(0, Math.min(MH - 1, y)) * MW + Math.max(0, Math.min(MW - 1, x))];
  const water = (x: number, y: number) => !at(x, y).land || x < 0 || y < 0 || x >= MW || y >= MH;
  const roady = (x: number, y: number) => at(x, y).road && at(x, y).land;
  const skins = WORLDS.map((w) => SKINS[w.biome]);
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++) {
      const cell = at(x, y);
      const skin = skins[cell.region];
      const X = x * T;
      const Y = y * T;
      const v = Math.floor(r() * 1000);
      // rocky floors look busy with pebble variants at map scale, so they stay plain
      groundTile(c, skin, skin.ground.bx === 11 ? 22 : v, X, Y);
      if (water(x, y)) paintBlobTile(c, { sheet: "water", bx: 0, by: 6 }, gradeFor(skins[0], "water"), water, x, y, X, Y);
      else if (cell.road) paintBlobTile(c, { sheet: "floor", bx: 0, by: 7 }, skins[0].grade, roady, x, y, X, Y);
      if (cell.road && water(x, y)) {
        const plank = sheet("water");
        c.drawImage(plank, 16, 12 * 16, 16, 16, X, Y, 16, 16);
      }
    }
  // decor per region, kept off the road and away from the landmarks
  const decor: { id: string; x: number; y: number; region: number; flip: boolean }[] = [];
  for (let n = 0; n < 900; n++) {
    const x = 1 + Math.floor(r() * (MW - 2));
    const y = 2 + Math.floor(r() * (MH - 3));
    const cell = at(x, y);
    if (!cell.land || cell.road || at(x, y - 1).road || at(x + 1, y).road || at(x - 1, y).road || at(x, y + 1).road) continue;
    if (NODES.some(([nx, ny]) => Math.abs(nx - x) <= 3 && y <= ny + 1 && y >= ny - 4)) continue;
    if (decor.some((d) => Math.abs(d.x - x) < 2 && Math.abs(d.y - y) < 2)) continue;
    const skin = skins[cell.region];
    const pool = r() < 0.75 ? skin.trees : skin.small;
    if (!pool.length) continue;
    decor.push({ id: pool[Math.floor(r() * pool.length)], x, y, region: cell.region, flip: r() < 0.5 });
  }
  decor.sort((a, b) => a.y - b.y);
  return { cv, decor };
}

export function WorldMap({
  states,
  names,
  selected,
  avatar,
  still,
  onSelect,
}: {
  states: NodeState[];
  names: string[];
  selected: number | null;
  avatar: Look;
  still: boolean;
  onSelect: (i: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(artReady());
  const props = useRef({ states, selected, avatar, still, onSelect });
  props.current = { states, selected, avatar, still, onSelect };

  useEffect(() => {
    if (!ready) loadArt().then(() => setReady(true), () => setReady(true));
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const { cv: ground, decor } = paintMap();
    const skins = WORLDS.map((w) => SKINS[w.biome]);
    const view = { W: 400, H: 240, scale: 1 };
    const cam = { x: NODES[0][0] * T, y: NODES[0][1] * T, tx: 0, ty: 0, drag: false };
    let userPanUntil = 0;

    const resize = () => {
      // the box the map is really drawn in (window.innerHeight can lag behind it on iPhones)
      const box = (canvas.parentElement ?? canvas).getBoundingClientRect();
      const vw = Math.round(box.width) || window.innerWidth;
      const vh = Math.round(box.height) || window.innerHeight;
      const portrait = vh > vw;
      // more of the map on big screens, still chunky on phones
      const H = portrait ? Math.round(Math.min(420, 300 * (vh / vw) * 0.62)) : Math.min(420, Math.max(260, Math.round(vh / 2.5)));
      const W = Math.round((H * vw) / vh);
      view.W = W;
      view.H = H;
      view.scale = vh / H;
      canvas.width = W;
      canvas.height = H;
      ctx.imageSmoothingEnabled = false;
    };
    resize();
    const stopFitting = onViewportChange(resize);
    const watchBox = new ResizeObserver(resize);
    if (canvas.parentElement) watchBox.observe(canvas.parentElement);

    const clampCam = () => {
      const maxX = MW * T - view.W / 2;
      const maxY = MH * T - view.H / 2;
      cam.x = view.W >= MW * T ? (MW * T) / 2 : Math.max(view.W / 2, Math.min(maxX, cam.x));
      cam.y = view.H >= MH * T ? (MH * T) / 2 : Math.max(view.H / 2, Math.min(maxY, cam.y));
    };

    let raf = 0;
    const frame = (now: number) => {
      const t = now / 1000;
      const p = props.current;
      const focus = p.selected ?? Math.max(0, p.states.indexOf("current"));
      if (!cam.drag && now > userPanUntil) {
        const [fx, fy] = NODES[focus];
        cam.x += (fx * T + 8 - cam.x) * (p.still ? 1 : 0.08);
        cam.y += (fy * T - 10 - cam.y) * (p.still ? 1 : 0.08);
      }
      clampCam();
      const ox = Math.round(view.W / 2 - cam.x);
      const oy = Math.round(view.H / 2 - cam.y);
      ctx.fillStyle = "#3a9ad8";
      ctx.fillRect(0, 0, view.W, view.H);
      // open sea texture
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      for (let i = 0; i < 40; i++) {
        const sx = ((i * 137 + (p.still ? 0 : t * 6)) % (view.W + 40)) - 20;
        const sy = (i * 71) % view.H;
        ctx.fillRect(Math.round(sx), sy, 4, 1);
      }
      ctx.drawImage(ground, ox, oy);
      // sparkles on water
      if (!p.still) {
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        for (let i = 0; i < 30; i++) {
          const k = (t * 0.5 + i * 0.37) % 1;
          if (k > 0.3) continue;
          ctx.fillRect(ox + ((i * 97) % (MW * T)), oy + ((i * 53) % (MH * T)), 3, 1);
        }
      }
      type D = { y: number; draw: () => void };
      const list: D[] = [];
      for (const d of decor) list.push({ y: d.y * T + 14, draw: () => drawDecor(ctx, skins[d.region], d.id as never, ox + d.x * T + 8, oy + d.y * T + 14, d.flip) });
      NODES.forEach(([nx, ny], i) => {
        const st = p.states[i];
        list.push({
          y: ny * T + 2,
          draw: () => {
            const x = ox + nx * T + 8;
            const y = oy + ny * T + 2;
            drawBuilding(ctx, skins[i], LANDMARK[i], x, y);
            // a flag on finished worlds
            if (st === "done") {
              ctx.fillStyle = "#1a1620";
              ctx.fillRect(x + 20, y - 40, 2, 24);
              ctx.fillStyle = "#fcc838";
              const wave = p.still ? 0 : Math.round(Math.sin(t * 4 + i));
              ctx.fillRect(x + 22, y - 40 + wave, 9, 6);
            }
          },
        });
      });
      list.sort((a, b) => a.y - b.y);
      for (const d of list) d.draw();
      // the hero stands at the focused world
      {
        const [nx, ny] = NODES[focus];
        const hop = p.still ? 0 : Math.abs(Math.sin(t * 3)) * 3;
        drawChar(ctx, p.avatar, ox + nx * T + 8, oy + (ny + 1) * T + 6 - hop, "down", 0);
      }
      // gloom over locked lands
      NODES.forEach(([nx, ny], i) => {
        if (p.states[i] !== "locked" && p.states[i] !== "soon") return;
        const x = ox + nx * T + 8;
        const y = oy + ny * T - 8;
        const r = 70;
        const g = ctx.createRadialGradient(x, y, 8, x, y, r);
        g.addColorStop(0, "rgba(40,20,60,0.78)");
        g.addColorStop(0.7, "rgba(40,20,60,0.5)");
        g.addColorStop(1, "rgba(40,20,60,0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
        if (!p.still) {
          ctx.fillStyle = "rgba(120,90,160,0.35)";
          for (let k = 0; k < 5; k++) ctx.fillRect(Math.round(x + Math.cos(t * 0.6 + k * 1.3) * 34), Math.round(y + Math.sin(t * 0.8 + k) * 20), 14, 3);
        }
      });
      // pulsing ring under the selected world
      if (p.selected !== null) {
        const [nx, ny] = NODES[p.selected];
        ctx.strokeStyle = "#fcc838";
        ctx.lineWidth = 2;
        const rr = 26 + (p.still ? 0 : Math.sin(t * 4) * 2);
        ctx.beginPath();
        ctx.ellipse(ox + nx * T + 8, oy + ny * T + 6, rr, rr * 0.4, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // vignette
      const v = ctx.createRadialGradient(view.W / 2, view.H / 2, Math.min(view.W, view.H) * 0.45, view.W / 2, view.H / 2, Math.max(view.W, view.H) * 0.8);
      v.addColorStop(0, "rgba(10,20,40,0)");
      v.addColorStop(1, "rgba(10,20,40,0.35)");
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, view.W, view.H);
      // move the HTML labels with the map
      if (labelsRef.current) labelsRef.current.style.transform = `translate(${ox * view.scale}px, ${oy * view.scale}px) scale(${view.scale})`;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    // drag to look around, tap to pick a world
    let down: { x: number; y: number; cx: number; cy: number; moved: boolean } | null = null;
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false };
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = (e.clientX - down.x) / view.scale;
      const dy = (e.clientY - down.y) / view.scale;
      if (Math.hypot(dx, dy) > 4) down.moved = true;
      if (down.moved) {
        cam.drag = true;
        cam.x = down.cx - dx;
        cam.y = down.cy - dy;
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!down) return;
      if (!down.moved) {
        const r = canvas.getBoundingClientRect();
        const mx = ((e.clientX - r.left) * view.W) / r.width - (view.W / 2 - cam.x);
        const my = ((e.clientY - r.top) * view.H) / r.height - (view.H / 2 - cam.y);
        let best = -1;
        let bd = 40;
        NODES.forEach(([nx, ny], i) => {
          const d = Math.hypot(nx * T + 8 - mx, ny * T - 12 - my);
          if (d < bd) (bd = d), (best = i);
        });
        if (best >= 0) props.current.onSelect(best);
      } else userPanUntil = performance.now() + 4000;
      cam.drag = false;
      down = null;
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    return () => {
      cancelAnimationFrame(raf);
      stopFitting();
      watchBox.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
  }, [ready]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#3a9ad8]">
      <canvas ref={canvasRef} className="pixelated absolute inset-0 h-full w-full cursor-pointer touch-none" role="img" aria-label="The world map: ten lands joined by a winding road. Locked lands are covered in gloom." />
      {/* labels: real text, moved with the map */}
      <div ref={labelsRef} className="pointer-events-none absolute left-0 top-0 origin-top-left" aria-hidden>
        {NODES.map(([nx, ny], i) => {
          const st = states[i];
          const sel = selected === i;
          return (
            <div key={i} className="absolute -translate-x-1/2" style={{ left: nx * T + 8, top: ny * T + 12 }}>
              <div
                className={`flex items-center gap-[3px] whitespace-nowrap rounded-[2px] border px-[4px] py-[1px] leading-none shadow-[1px_1px_0_rgba(0,0,0,0.6)] ${
                  sel ? "border-[#1a1620] bg-[#fcc838] text-[#1a1620]" : st === "locked" || st === "soon" ? "border-[#1a1620] bg-[#3a2e48]/90 text-[#c8bcd8]" : "border-[#1a1620] bg-[#fcf0c8] text-[#1a1620]"
                }`}
                style={{ fontSize: 6.5, fontFamily: "var(--font-body, system-ui), system-ui, sans-serif", fontWeight: 800, letterSpacing: 0.1 }}
              >
                <span className={`flex h-[8px] min-w-[8px] items-center justify-center rounded-full px-[1px] text-[5px] ${st === "done" ? "bg-[#46ad55] text-white" : st === "locked" || st === "soon" ? "bg-[#1a1620] text-[#c8bcd8]" : "bg-[#d82800] text-white"}`}>
                  {st === "done" ? "✓" : st === "soon" ? "⏳" : st === "locked" ? "🔒" : i + 1}
                </span>
                {names[i]}
              </div>
            </div>
          );
        })}
      </div>
      {!ready && <p className="absolute inset-0 flex items-center justify-center font-pixel text-white">Unrolling the map...</p>}
    </div>
  );
}
