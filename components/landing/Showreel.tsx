"use client";

// The landing page's showreel: a slow-motion fly-over of all ten worlds, drawn live with the real world maps.
// The camera drifts along each world's roads, the picture slowly zooms, and the worlds fade from one to the
// next with their names. Reduced motion keeps the camera still and the fades gentle.

import { useEffect, useMemo, useRef, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { DEFAULT_LOOK } from "@/game/assets/paperdoll";
import { artReady, loadArt, makeCanvas } from "@/game/engine/art";
import { pointAt, WorldScene, type WorldHouse } from "@/game/scenes/world";
import { T } from "@/game/engine/grid";
import { PATHWAYS } from "@/content/pathways";
import { WORLDS } from "@/content/worlds";
import { roomsFor } from "@/content/quests";
import { statsFrom } from "@/content/shop";

const W = 384;
const H = 216;
const SLIDE = 9; // seconds per world
const FADE = 1.6;
const DRIFT = 15; // camera speed, pixels per second (slow motion)

export const TAGLINE: Record<string, string> = {
  social_interaction: "Light the village lanterns",
  crowd_discomfort: "Find your calm in the busy market",
  enclosed_space_discomfort: "Every castle door opens from the inside",
  pattern_discomfort: "Race karts, boats and horses on the snow",
  going_out_discomfort: "One long journey to win your colours back",
  overthinking: "Stadium battles with your squad",
  low_mood: "Hunt the most, win the grounds",
  self_doubt: "Jungle, river, snow: save your friend",
  self_blame: "Break out of the dungeon",
  self_care: "Build your own farm and home",
};

interface Reel {
  scene: WorldScene;
  path: [number, number][];
  warm: boolean;
}

const noop = () => undefined;

function makeReel(i: number, still: boolean): Reel {
  const p = PATHWAYS[i];
  // the first three worlds still have their houses; the rest are open worlds now
  const houses: WorldHouse[] =
    i < 3 ? roomsFor(p.id).map((r, k) => ({ levelId: r.levelId, number: k + 1, name: r.house, roof: r.roof, wall: r.houseWall, state: "completed", host: r.host })) : [];
  const scene = new WorldScene({
    world: WORLDS[i],
    houses,
    look: DEFAULT_LOOK,
    still,
    intensity: "standard",
    collected: [],
    stats: statsFrom({}),
    hearts: 16,
    cb: { onNear: noop, onGem: noop, onHearts: noop, onFaint: noop, onSteal: noop, onToast: noop },
  });
  scene.showcase = true;
  const L = scene.L;
  const path: [number, number][] = [[L.start[0] * T + 8, L.start[1] * T], ...L.nodes.map((n) => [n.door[0] * T + 8, n.door[1] * T + 8] as [number, number])];
  return { scene, path, warm: false };
}

/** `compact`: just the moving picture (e.g. inside the phone on the landing page). */
export function Showreel({ children, compact = false }: { children?: React.ReactNode; compact?: boolean }) {
  const { state } = useGame();
  const still = state.settings.reducedMotion;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(artReady());
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reels = useMemo(() => new Map<number, Reel>(), []);
  const clock = useRef({ start: 0, index: 0, paused: false, at: 0 });
  clock.current.paused = paused;

  useEffect(() => {
    if (!ready) loadArt().then(() => setReady(true), () => setReady(true));
  }, [ready]);

  const go = (i: number) => {
    clock.current.index = (i + PATHWAYS.length) % PATHWAYS.length;
    clock.current.start = performance.now() / 1000;
    setIndex(clock.current.index);
  };

  useEffect(() => {
    if (!ready || !canvas.current) return;
    const c = canvas.current.getContext("2d")!;
    c.imageSmoothingEnabled = false;
    const warmCv = makeCanvas(W, H).getContext("2d")!;
    const reel = (i: number) => {
      let r = reels.get(i);
      if (!r) reels.set(i, (r = makeReel(i, still)));
      return r;
    };
    clock.current.start = performance.now() / 1000;
    let raf = 0;
    const frame = (ms: number) => {
      const now = ms / 1000;
      const ck = clock.current;
      if (ck.paused) ck.start += now - (ck.at || now);
      ck.at = now;
      let e = now - ck.start;
      if (e > SLIDE) {
        go(ck.index + 1);
        e = 0;
      }
      const r = reel(ck.index);
      // the camera drifts slowly along the world's road (it starts a little way in)
      const [x, y] = pointAt(r.path, 40 + (still ? 0 : e * DRIFT));
      r.scene.px = x;
      r.scene.py = y;
      r.scene.draw(c, W, H, now);
      // a slow push-in over each world
      if (!still && canvas.current) canvas.current.style.transform = `scale(${(1 + 0.08 * (e / SLIDE)).toFixed(4)})`;
      // fade in from black, fade out to black: a slow, film-like change of world
      const fade = Math.max(0, 1 - e / FADE, (e - (SLIDE - FADE)) / FADE);
      if (fade > 0) {
        c.fillStyle = `rgba(10,8,20,${Math.min(1, fade)})`;
        c.fillRect(0, 0, W, H);
      }
      // get the next world's ground painted halfway through, so the change is smooth
      if (e > SLIDE / 2) {
        const n = reel((ck.index + 1) % PATHWAYS.length);
        if (!n.warm) {
          n.scene.px = n.path[0][0];
          n.scene.py = n.path[0][1];
          n.scene.draw(warmCv, W, H, now);
          n.warm = true;
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, still]);

  const p = PATHWAYS[index];
  if (compact)
    return (
      <div className="relative h-full w-full overflow-hidden bg-[#0a0814]">
        <canvas ref={canvas} width={W} height={H} className="pixelated absolute inset-0 h-full w-full object-cover" style={{ transformOrigin: "50% 55%" }} aria-hidden />
        <p key={index} className="pointer-events-none absolute inset-x-0 top-2 text-center font-pixel text-[11px] text-white [text-shadow:1px_1px_0_#000] motion-safe:animate-[reel-in_2.2s_ease-out_both]">
          {p.world}
        </p>
      </div>
    );
  return (
    <section className="relative h-[min(82vh,62vw)] min-h-[440px] overflow-hidden border-b-4 border-black bg-[#0a0814]" aria-label="A slow fly-over of the ten worlds">
      <canvas ref={canvas} width={W} height={H} className="pixelated absolute inset-0 h-full w-full object-cover" style={{ transformOrigin: "50% 55%" }} aria-hidden />
      {/* letterbox bars and a soft vignette: a little cinema */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[6%] bg-black" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[6%] bg-black" aria-hidden />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(0,0,0,0.55))]" aria-hidden />

      {/* this world's name, rising in slowly */}
      <div key={index} className="pointer-events-none absolute right-4 top-[9%] text-right motion-safe:animate-[reel-in_2.2s_ease-out_both] sm:right-8">
        <p className="font-pixel text-sm text-[#fcc838] [text-shadow:2px_2px_0_#000]">World {index + 1}</p>
        <p className="title-outline font-pixel text-2xl sm:text-4xl">{p.world}</p>
        <p className="mt-1 font-pixel text-sm text-white [text-shadow:2px_2px_0_#000] sm:text-base">{TAGLINE[p.id]}</p>
      </div>

      {children && <div className="absolute inset-x-0 bottom-[7%] px-4 sm:px-8">{children}</div>}

      {/* pick a world, or pause the reel */}
      <div className="absolute bottom-[1.2%] right-3 z-10 flex items-center gap-1 sm:right-6">
        {PATHWAYS.map((w, i) => (
          <button key={w.id} onClick={() => go(i)} aria-label={`Show world ${i + 1}: ${w.world}`} aria-current={i === index} className={`h-3 w-3 border-2 border-black ${i === index ? "bg-[#fcc838]" : "bg-white/70"}`} />
        ))}
        <button onClick={() => setPaused((x) => !x)} className="ml-2 border-2 border-black bg-white px-1 font-pixel text-[10px] text-black" aria-label={paused ? "Play the showreel" : "Pause the showreel"}>
          {paused ? "▶" : "❚❚"}
        </button>
      </div>
    </section>
  );
}
