"use client";

// Name tags and speech bubbles over the people in a room, drawn as crisp HTML on top of the pixel canvas.
// Positions follow the scene every frame without re-rendering React.

import { useEffect, useRef, useState } from "react";
import type { Label } from "@/game/scenes/room";

interface Source {
  labels(): Label[];
  camX: number;
  camY: number;
  viewW: number;
  viewH: number;
}

export function BubbleLayer({ scene, onTap }: { scene: Source; onTap?: (id: string) => void }) {
  const [ids, setIds] = useState<string>("");
  const els = useRef(new Map<string, HTMLDivElement>());
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const list = scene.labels();
      const key = list.map((l) => `${l.id}:${l.bubble ?? ""}:${l.name}`).join("|");
      setIds((k) => (k === key ? k : key));
      const box = host.current?.getBoundingClientRect();
      if (box) {
        const sx = box.width / scene.viewW;
        const sy = box.height / scene.viewH;
        for (const l of list) {
          const el = els.current.get(l.id);
          if (!el) continue;
          el.style.transform = `translate(${Math.round((l.x - scene.camX) * sx)}px, ${Math.round((l.y - scene.camY) * sy)}px) translate(-50%, -100%)`;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [scene]);

  const list = ids ? scene.labels() : [];
  return (
    <div ref={host} className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden>
      {list.map((l) => (
        <div
          key={l.id}
          ref={(el) => {
            if (el) els.current.set(l.id, el);
            else els.current.delete(l.id);
          }}
          className="absolute left-0 top-0 flex flex-col items-center gap-1"
        >
          {l.bubble && <span className="max-w-[220px] break-words border-4 border-black bg-white px-2 py-1 text-center text-sm leading-snug text-black shadow-[3px_3px_0_#000]">{l.bubble}</span>}
          <button
            className={`pointer-events-auto whitespace-nowrap border-2 border-black px-1 font-pixel text-[11px] leading-tight ${l.me ? "bg-[#fcc838] text-black" : "bg-[#1a1620]/85 text-white"}`}
            onClick={() => !l.me && onTap?.(l.id)}
            tabIndex={-1}
          >
            {l.name}
          </button>
        </div>
      ))}
    </div>
  );
}
