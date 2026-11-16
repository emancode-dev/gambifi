"use client";

// Game scenery behind a page, drawn live with the real engines (instead of a plain sky):
//   village: a slow drift over the Silent Village   shop: the Toolkit Shop with its shopkeeper
//   library: the Skill Library   lounge: the Chamber's lounge
// It fills the screen in chunky pixels and sits behind everything (it never takes clicks or keys).

import { onViewportChange } from "@/lib/viewport";
import { useEffect, useRef, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { DEFAULT_LOOK, NO_GEAR } from "@/game/assets/paperdoll";
import { artReady, loadArt } from "@/game/engine/art";
import { RoomScene } from "@/game/scenes/room";
import { pointAt, WorldScene } from "@/game/scenes/world";
import { T } from "@/game/engine/grid";
import { WORLDS } from "@/content/worlds";
import { roomsFor } from "@/content/quests";
import { statsFrom } from "@/content/shop";
import { chamberRoom } from "@/content/chamber";
import { LIBRARY_ROOM, SHOP_ROOM } from "@/content/backdrops";

export type Backdrop = "village" | "shop" | "library" | "lounge";

const noop = () => undefined;

export function SceneBackdrop({ kind = "village" }: { kind?: Backdrop }) {
  const { state } = useGame();
  const still = state.settings.reducedMotion;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(artReady());

  useEffect(() => {
    if (!ready) loadArt().then(() => setReady(true), () => setReady(true));
  }, [ready]);

  useEffect(() => {
    if (!ready || !canvas.current) return;
    const cv = canvas.current;
    const c = cv.getContext("2d")!;
    let draw: (W: number, H: number, t: number) => void;
    let cover: (vw: number, vh: number) => [number, number];

    if (kind === "village") {
      const world = WORLDS[0];
      const houses = roomsFor("social_interaction").map((r, k) => ({ levelId: r.levelId, number: k + 1, name: r.house, roof: r.roof, wall: r.houseWall, state: "completed" as const, host: r.host }));
      const scene = new WorldScene({ world, houses, look: DEFAULT_LOOK, still, intensity: "standard", collected: [], stats: statsFrom({}), hearts: 16, cb: { onNear: noop, onGem: noop, onHearts: noop, onFaint: noop, onSteal: noop, onToast: noop } });
      scene.showcase = true;
      const path: [number, number][] = [[scene.L.start[0] * T + 8, scene.L.start[1] * T], ...scene.L.nodes.map((n) => [n.door[0] * T + 8, n.door[1] * T + 8] as [number, number])];
      const len = path.reduce((n, q, i) => (i ? n + Math.hypot(q[0] - path[i - 1][0], q[1] - path[i - 1][1]) : 0), 0);
      cover = (vw, vh) => [Math.round((200 * vw) / vh), 200];
      draw = (W, H, t) => {
        // drift slowly up the village road and back down again
        const s = still ? 60 : len / 2 + Math.sin(t / 60) * (len / 2 - 40);
        const [x, y] = pointAt(path, s);
        scene.px = x;
        scene.py = y;
        scene.draw(c, W, H, t);
      };
    } else {
      const def = kind === "shop" ? SHOP_ROOM : kind === "library" ? LIBRARY_ROOM : chamberRoom("lobby");
      const scene = new RoomScene({ def, look: DEFAULT_LOOK, gear: NO_GEAR, still, intensity: "standard", onTarget: noop });
      scene.hideMe = true;
      scene.px = (def.cols / 2) * 16;
      scene.py = (def.rows / 2) * 16;
      const RW = def.cols * 16;
      const RH = def.rows * 16;
      cover = (vw, vh) => {
        const sc = Math.max(vw / RW, vh / RH);
        return [Math.round(vw / sc), Math.round(vh / sc)];
      };
      draw = (W, H, t) => scene.draw(c, W, H, t);
    }

    const size = { W: 320, H: 200 };
    const resize = () => {
      const [W, H] = cover(window.innerWidth, window.innerHeight);
      size.W = W;
      size.H = H;
      cv.width = W;
      cv.height = H;
      c.imageSmoothingEnabled = false;
    };
    resize();
    const stopFitting = onViewportChange(resize);
    let raf = 0;
    let last = 0;
    const frame = (ms: number) => {
      // scenery doesn't need 60 frames a second: 20 is plenty and kinder to batteries
      if (ms - last > 50) {
        last = ms;
        draw(size.W, size.H, ms / 1000);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      stopFitting();
    };
  }, [ready, kind, still]);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#2a1810]" aria-hidden>
      <canvas ref={canvas} className="pixelated absolute inset-0 h-full w-full" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.05)_30%,rgba(0,0,0,0.45))]" />
    </div>
  );
}
