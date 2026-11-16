"use client";

// A living backdrop for the login page: the Chamber's lounge, drawn with the real room engine, full of
// players wandering about and chatting (friendly pretend players, nothing is sent anywhere).

import { onViewportChange } from "@/lib/viewport";
import { useEffect, useMemo, useRef, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { BubbleLayer } from "@/components/game/BubbleLayer";
import { DEFAULT_LOOK, type Dir, type Look } from "@/game/assets/paperdoll";
import { NPCS } from "@/game/assets/sprites";
import { artReady, loadArt } from "@/game/engine/art";
import { RoomScene } from "@/game/scenes/room";
import { chamberRoom } from "@/content/chamber";
import { effectiveLook, gearFrom } from "@/lib/state";

const NAMES = ["Zoe", "Kai", "Milo", "Ava", "Remy", "Nia", "Juno", "Ezra"];
const CHAT = [
  "hiii 👋",
  "anyone up for the arena?",
  "just won the Grand Prix 🏁",
  "my farm is so cozy rn",
  "brb feeding my chickens 🐔",
  "W stadium run",
  "who wants to hunt? 🦊",
  "gg everyone",
  "the snow tracks go hard",
  "main character energy ✨",
  "saved my friend on the mountain!!",
  "duel me 😤",
];

interface Bot {
  id: string;
  name: string;
  look: Look;
  x: number;
  y: number;
  tx: number;
  ty: number;
  dir: Dir;
  wait: number;
}

export function ChamberBackdrop() {
  const { state } = useGame();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(artReady());
  const look: Look = state.avatar ? effectiveLook(state) : DEFAULT_LOOK;
  const scene = useMemo(() => {
    const s = new RoomScene({ def: chamberRoom("lobby"), look, gear: gearFrom(state), still: state.settings.reducedMotion, intensity: "standard", onTarget: () => undefined });
    s.myId = "me";
    s.myName = "You";
    s.px = (s.def.cols / 2) * 16;
    s.py = (s.def.rows - 3) * 16 + 10;
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const bots = useMemo<Bot[]>(() => {
    const looks = Object.values(NPCS);
    return NAMES.map((name, i) => {
      const x = 40 + ((i * 53) % (scene.def.cols * 16 - 80));
      const y = 4 * 16 + ((i * 37) % ((scene.def.rows - 6) * 16));
      return { id: `bot${i}`, name, look: looks[(i * 3 + 1) % looks.length], x, y, tx: x, ty: y, dir: "down", wait: i * 0.4 };
    });
  }, [scene]);

  useEffect(() => {
    if (!ready) loadArt().then(() => setReady(true), () => setReady(true));
  }, [ready]);

  useEffect(() => {
    if (!ready || !canvas.current) return;
    const cv = canvas.current;
    const c = cv.getContext("2d")!;
    const RW = scene.def.cols * 16;
    const RH = scene.def.rows * 16;
    const size = { W: RW, H: RH };
    const resize = () => {
      // cover the screen with the room, chunky pixels
      const sc = Math.max(window.innerWidth / RW, window.innerHeight / RH);
      size.W = Math.round(window.innerWidth / sc);
      size.H = Math.round(window.innerHeight / sc);
      cv.width = size.W;
      cv.height = size.H;
      c.imageSmoothingEnabled = false;
    };
    resize();
    const stopFitting = onViewportChange(resize);
    let last = performance.now();
    let chatAt = 0;
    let raf = 0;
    const frame = (ms: number) => {
      const dt = Math.min(0.05, (ms - last) / 1000);
      last = ms;
      const t = ms / 1000;
      for (const b of bots) {
        b.wait -= dt;
        const dx = b.tx - b.x;
        const dy = b.ty - b.y;
        const d = Math.hypot(dx, dy);
        if (d < 2 && b.wait <= 0) {
          // wander somewhere else in the lounge
          b.tx = 24 + Math.random() * (RW - 48);
          b.ty = 4 * 16 + Math.random() * (RH - 7 * 16);
          b.wait = 1 + Math.random() * 3;
        } else if (d >= 2) {
          const step = Math.min(d, 22 * dt);
          b.x += (dx / d) * step;
          b.y += (dy / d) * step;
          b.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
        }
        scene.setRemote({ id: b.id, name: b.name, look: b.look, x: b.x, y: b.y, dir: b.dir });
      }
      if (t > chatAt) {
        chatAt = t + 2.5 + Math.random() * 2.5;
        const b = bots[Math.floor(Math.random() * bots.length)];
        scene.say(b.id, CHAT[Math.floor(Math.random() * CHAT.length)]);
      }
      scene.update(dt, { x: 0, y: 0 });
      scene.draw(c, size.W, size.H, t);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      stopFitting();
    };
  }, [ready, scene, bots]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-[#2a1810]" aria-hidden>
      <canvas ref={canvas} className="pixelated absolute inset-0 h-full w-full" />
      <BubbleLayer scene={scene} />
      <div className="absolute inset-0 bg-black/25" />
    </div>
  );
}
