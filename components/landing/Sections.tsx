"use client";

// Landing page pieces drawn in the game's own style:
//   OrbitGlobe   a little pixel planet turning slowly, with the game's items circling it
//   FeatureTrail big feature cards joined by a wavy dirt path, sliding in as you scroll
//   PhoneDemo    the game running live inside a phone
//   MazeScene    your hero standing in a little hedge maze
//   MapBackdrop  the world map, slowly touring the ten lands, behind the last section and the footer
// All of it holds still with reduced motion.

import { useEffect, useRef, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { ItemIconImg } from "@/components/ui/ItemIconImg";
import { PixelSprite } from "@/components/ui/PixelSprite";
import { WorldMap, type NodeState } from "@/components/game/WorldMap";
import { Showreel } from "@/components/landing/Showreel";
import { drawChar, type Dir, type Look } from "@/game/assets/chibi";
import { NPCS } from "@/game/assets/sprites";
import { artReady, loadArt, makeCanvas } from "@/game/engine/art";
import { paintBushWall, paintTerrain } from "@/game/render/pack-art";
import { drawDecor, SKINS } from "@/game/render/tiles";
import type { ItemIcon } from "@/game/engine/types";
import { PATHWAYS } from "@/content/pathways";

function useArt() {
  const [ready, setReady] = useState(artReady());
  useEffect(() => {
    if (!ready) loadArt().then(() => setReady(true), () => setReady(true));
  }, [ready]);
  return ready;
}

// ---------------------------------------------------------------- the globe
/** A tiny world texture: sea, grassy continents with beaches, and snowy poles (the game's own colours). */
function planetTexture() {
  const W = 128;
  const H = 64;
  const cv = makeCanvas(W, H);
  const c = cv.getContext("2d")!;
  const n = (x: number, y: number) => Math.sin(x * 0.19) * Math.cos(y * 0.27) + Math.sin(x * 0.07 + y * 0.11) * 0.8 + Math.cos(x * 0.31 - y * 0.05) * 0.4;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = n(x, y) + n(x + W, y) * (x / W); // wraps round the planet
      const pole = Math.abs(y - H / 2) / (H / 2);
      c.fillStyle = pole > 0.86 ? "#f4f4fa" : v > 0.55 ? "#3cb44c" : v > 0.35 ? "#7cd054" : v > 0.25 ? "#f0dca8" : (x + y) % 7 === 0 ? "#5aa8f0" : "#3a88d8";
      c.fillRect(x, y, 1, 1);
    }
  return cv;
}

const INNER: ItemIcon[] = ["key-gold", "gem-purple", "heart", "map", "compass", "chest", "coin", "book"];
const OUTER: ItemIcon[] = ["egg", "milk", "meat", "apple", "fish", "flower", "feather", "bomb", "scroll", "bell", "honey", "gem-red"];

export function OrbitGlobe() {
  const ready = useArt();
  const { state } = useGame();
  const still = state.settings.reducedMotion;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ready || !ref.current) return;
    const c = ref.current.getContext("2d")!;
    const tex = planetTexture();
    const R = 30;
    let raf = 0;
    const frame = (ms: number) => {
      const off = still ? 20 : (ms / 1000) * 6;
      c.clearRect(0, 0, 64, 64);
      c.save();
      c.beginPath();
      c.arc(32, 32, R, 0, Math.PI * 2);
      c.clip();
      const x = -(off % 128);
      c.drawImage(tex, x, 0);
      c.drawImage(tex, x + 128, 0);
      // light from the top left, night on the right
      const g = c.createRadialGradient(22, 20, 4, 32, 32, R);
      g.addColorStop(0, "rgba(255,255,255,0.25)");
      g.addColorStop(0.6, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(10,10,40,0.55)");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
      c.restore();
      c.strokeStyle = "#1a1620";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(32, 32, R, 0, Math.PI * 2);
      c.stroke();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [ready, still]);

  const ring = (items: React.ReactNode[], radius: number, spin: string) => (
    <div className={`absolute inset-0 ${spin}`} aria-hidden>
      {items.map((it, i) => {
        const a = (i / items.length) * Math.PI * 2;
        return (
          <div key={i} className="absolute" style={{ left: `${50 + Math.cos(a) * radius}%`, top: `${50 + Math.sin(a) * radius}%`, transform: "translate(-50%,-50%)" }}>
            <div className={spin.includes("reverse") ? "motion-safe:animate-[orbit_60s_linear_infinite]" : "motion-safe:animate-[orbit_40s_linear_infinite_reverse]"}>{it}</div>
          </div>
        );
      })}
    </div>
  );
  const chip = (icon: ItemIcon) => (
    <span className="flex h-11 w-11 items-center justify-center border-4 border-black bg-[#fff8e8] shadow-[3px_3px_0_#000] sm:h-12 sm:w-12">
      <ItemIconImg icon={icon} className="h-7 w-7" />
    </span>
  );
  const people = [NPCS.wren, NPCS.odo, NPCS.miri, NPCS.pell].map((l, i) => (
    <span key={`p${i}`} className="block">
      <PixelSprite look={l} size={44} />
    </span>
  ));

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[560px]" role="img" aria-label="A little planet turning slowly, with the game's items circling it: keys, gems, hearts, maps, eggs, milk, swords and more.">
      {/* orbit lines */}
      <div className="absolute inset-[6%] rounded-full border-2 border-dashed border-white/30" aria-hidden />
      <div className="absolute inset-[22%] rounded-full border-2 border-dashed border-white/25" aria-hidden />
      {ring([...OUTER.map(chip), ...people], 44, "motion-safe:animate-[orbit_60s_linear_infinite_reverse]")}
      {ring(INNER.map(chip), 28, "motion-safe:animate-[orbit_40s_linear_infinite]")}
      <canvas ref={ref} width={64} height={64} className="pixelated absolute left-1/2 top-1/2 h-[34%] w-[34%] -translate-x-1/2 -translate-y-1/2 drop-shadow-[6px_6px_0_rgba(0,0,0,0.45)]" />
    </div>
  );
}

// ---------------------------------------------------------------- the feature trail
export interface Feature {
  icon: ItemIcon;
  title: string;
  text: string;
}

/** Big cards zigzagging down the page, joined by a wavy dirt path; each slides in as it comes into view. */
export function FeatureTrail({ features }: { features: Feature[] }) {
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const [seen, setSeen] = useState<Set<number>>(new Set());
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (!e.isIntersecting) return;
          const i = Number((e.target as HTMLElement).dataset.i);
          setSeen((s) => (s.has(i) ? s : new Set(s).add(i)));
        }),
      { threshold: 0.25 },
    );
    items.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [features.length]);

  const n = features.length;
  // the path: a smooth wave through each card's side, drawn in a 100 x (n*100) box
  const pts = features.map((_, i) => [i % 2 ? 72 : 28, i * 100 + 50] as const);
  let d = `M 50 0 C 50 20, ${pts[0][0]} 30, ${pts[0][0]} 50`;
  for (let i = 1; i < n; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    d += ` C ${ax} ${ay + 50}, ${bx} ${by - 50}, ${bx} ${by}`;
  }

  return (
    <div className="relative mt-8">
      {/* the wavy path (a dirt road with a dark edge), behind the cards */}
      <svg className="pointer-events-none absolute inset-0 hidden h-full w-full md:block" viewBox={`0 0 100 ${n * 100}`} preserveAspectRatio="none" aria-hidden>
        <path d={d} fill="none" stroke="#1a1620" strokeWidth="9" vectorEffect="non-scaling-stroke" />
        <path d={d} fill="none" stroke="#e8c890" strokeWidth="5" strokeDasharray="10 7" vectorEffect="non-scaling-stroke" />
      </svg>
      {/* on phones, a straight trail down the left */}
      <div className="absolute bottom-0 left-[22px] top-0 w-2 border-x-2 border-black bg-[#e8c890] md:hidden" aria-hidden />
      <ol className="relative space-y-6 md:space-y-0">
        {features.map((f, i) => {
          const right = i % 2 === 1;
          const shown = seen.has(i);
          return (
            <li
              key={f.title}
              ref={(el) => {
                items.current[i] = el;
              }}
              data-i={i}
              className={`flex items-center md:min-h-[200px] ${right ? "md:justify-end" : "md:justify-start"}`}
            >
              {/* a waypoint on the trail */}
              <span className="relative z-10 mr-3 flex h-12 w-12 shrink-0 items-center justify-center border-4 border-black bg-[#d82800] font-pixel text-lg text-white shadow-[3px_3px_0_#000] md:hidden">{i + 1}</span>
              <div
                className={`relative w-full min-w-0 max-w-md border-4 border-black bg-[#fff8e8] p-4 text-[#1a1620] sm:p-5 shadow-[6px_6px_0_rgba(0,0,0,0.5)] transition-all duration-700 ease-out motion-reduce:transition-none md:w-[46%] ${
                  shown ? "translate-x-0 opacity-100" : `${right ? "md:translate-x-12" : "md:-translate-x-12"} translate-y-4 opacity-0`
                }`}
              >
                <span className="absolute -top-4 left-4 hidden h-9 w-9 items-center justify-center border-4 border-black bg-[#d82800] font-pixel text-white md:flex">{i + 1}</span>
                <div className="flex items-start gap-3 sm:gap-4">
                  <span className="flex h-12 w-12 shrink-0 sm:h-16 sm:w-16 items-center justify-center border-4 border-black bg-[linear-gradient(#fdf0c8,#f4dca0)] shadow-[3px_3px_0_#000]">
                    <ItemIconImg icon={f.icon} className="h-8 w-8 sm:h-10 sm:w-10" />
                  </span>
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <h3 className="font-pixel text-xl leading-tight">{f.title}</h3>
                    <p className="mt-1">{f.text}</p>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ---------------------------------------------------------------- the phone
export function PhoneDemo() {
  return (
    <div className="relative mx-auto w-[min(280px,72vw)]" aria-label="The game running on a phone">
      <div className="relative aspect-[9/19] rounded-[34px] border-[6px] border-black bg-[#1a1620] p-3 shadow-[8px_8px_0_rgba(0,0,0,0.45)]">
        <span className="absolute left-1/2 top-2 z-10 h-4 w-20 -translate-x-1/2 rounded-full bg-black" aria-hidden />
        <div className="relative h-full w-full overflow-hidden rounded-[22px] border-2 border-black">
          <Showreel compact />
          {/* the touch controls you'd see while playing */}
          <span className="absolute bottom-5 left-4 flex h-16 w-16 items-center justify-center rounded-full border-4 border-dashed border-white/70 bg-black/20 font-pixel text-[9px] leading-tight text-white" aria-hidden>
            drag
            <br />
            to walk
          </span>
          <span className="absolute bottom-6 right-4 flex h-14 w-14 items-center justify-center rounded-full border-4 border-black bg-[#f04040] font-pixel text-xs text-white shadow-[0_3px_0_#000]" aria-hidden>
            ⚔
          </span>
          <span className="absolute left-2 top-7 border-2 border-black bg-white px-1 font-pixel text-[9px] text-black" aria-hidden>
            ❤❤❤ ◆ 24
          </span>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the hero in a little maze
const MAZE = ["##########", "#........#", "#.##.###.#", "#.#....#.#", "#...##...#", "#.#....#.#", "#.###.##.#", "#........#", "##########"];

export function MazeScene({ hero }: { hero: Look }) {
  const ready = useArt();
  const { state } = useGame();
  const still = state.settings.reducedMotion;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ready || !ref.current) return;
    const c = ref.current.getContext("2d")!;
    c.imageSmoothingEnabled = false;
    const skin = SKINS.meadow;
    const wall = (x: number, y: number) => MAZE[y]?.[x] === "#";
    const ground = paintTerrain(10, 9, () => 0, skin);
    const g = ground.getContext("2d")!;
    for (let y = 0; y < 9; y++) for (let x = 0; x < 10; x++) if (wall(x, y)) paintBushWall(g, skin, x, y, x * 16, y * 16);
    drawDecor(g, skin, "flowerY", 2 * 16 + 8, 1 * 16 + 14);
    drawDecor(g, skin, "flowerR", 7 * 16 + 8, 7 * 16 + 14);
    const dirs: Dir[] = ["down", "right", "down", "left"];
    let raf = 0;
    const frame = (ms: number) => {
      const t = ms / 1000;
      c.drawImage(ground, 0, 0);
      const dir = still ? "down" : dirs[Math.floor(t / 2) % 4];
      drawChar(c, hero, 4 * 16 + 8, 4 * 16 - 2, dir, 0, 1, undefined, { kind: "sword", level: 1, swing: null });
      // a little gem waiting nearby
      if (!still && Math.floor(t * 2) % 2 === 0) {
        c.fillStyle = "#ffffff";
        c.fillRect(7 * 16 + 6, 3 * 16 + 4, 2, 2);
      }
      c.fillStyle = "#c050e0";
      c.fillRect(7 * 16 + 5, 3 * 16 + 7, 5, 5);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [ready, hero, still]);
  return <canvas ref={ref} width={160} height={144} className="pixelated block h-auto w-full border-4 border-black shadow-[6px_6px_0_rgba(0,0,0,0.5)]" role="img" aria-label="Your hero standing in a little hedge maze, sword ready, with a gem nearby" />;
}

// ---------------------------------------------------------------- the world map, behind the end of the page
export function MapBackdrop({ hero }: { hero: Look }) {
  const { state } = useGame();
  const still = state.settings.reducedMotion;
  const [focus, setFocus] = useState(0);
  useEffect(() => {
    if (still) return;
    const id = setInterval(() => setFocus((f) => (f + 1) % PATHWAYS.length), 5000);
    return () => clearInterval(id);
  }, [still]);
  const states: NodeState[] = PATHWAYS.map((_, i) => (i === focus ? "current" : "open"));
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {/* the map sizes itself to the window, so give it a window-shaped box and let the section crop it */}
      <div className="absolute inset-x-0 top-1/2 h-[100vh] -translate-y-1/2">
        <WorldMap states={states} names={PATHWAYS.map((p) => p.world)} selected={focus} avatar={hero} still={still} onSelect={() => undefined} />
      </div>
      <div className="absolute inset-0 bg-[linear-gradient(rgba(10,8,20,0.25),rgba(10,8,20,0.6))]" />
    </div>
  );
}
