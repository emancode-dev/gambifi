"use client";

import { useEffect, useRef } from "react";
import { MAX_HALF_HEARTS, type Weapon } from "@/content/shop";
import { paintWeapon } from "@/game/assets/paperdoll";

/** A crisp pixel picture of a weapon (our own art, the same one the hero holds). */
export function WeaponIcon({ weapon, level = 1, size = 24 }: { weapon: Weapon; level?: number; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const art = weapon === "magic" ? "staff" : weapon === "bow" ? "bow" : level >= 2 ? "sword2" : "sword";
  const px = paintWeapon(art, level);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const c = cv.getContext("2d")!;
    const img = c.createImageData(px.w, px.h);
    img.data.set(px.data);
    c.putImageData(img, 0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [art, level]);
  const scale = size / Math.max(px.w, px.h);
  return <canvas ref={ref} width={px.w} height={px.h} className="pixelated" style={{ width: px.w * scale, height: px.h * scale, transform: weapon === "bow" ? "none" : "rotate(45deg)" }} aria-hidden />;
}

const HEART = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];

/** 8 pixel hearts; each holds two halves. */
export function Hearts({ halves, small = false }: { halves: number; small?: boolean }) {
  const size = small ? 14 : 20;
  return (
    <div className="flex gap-0.5" role="img" aria-label={`${halves / 2} of ${MAX_HALF_HEARTS / 2} hearts`}>
      {Array.from({ length: MAX_HALF_HEARTS / 2 }, (_, i) => {
        const fill = Math.max(0, Math.min(2, halves - i * 2));
        return (
          <svg key={i} width={size} height={size} viewBox="-1 -1 9 8" shapeRendering="crispEdges" aria-hidden>
            {HEART.flatMap((row, y) =>
              [...row].map((ch, x) =>
                ch === "X" ? (
                  <rect key={`${x}-${y}`} x={x - 0.5} y={y - 0.5} width={2} height={2} fill="#2a1e3c" />
                ) : null,
              ),
            )}
            {HEART.flatMap((row, y) =>
              [...row].map((ch, x) =>
                ch === "X" ? (
                  <rect key={`f${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill === 2 || (fill === 1 && x < 4) ? (x === 1 && y === 1 ? "#fcc0d0" : "#f04060") : "#5c4c64"} />
                ) : null,
              ),
            )}
          </svg>
        );
      })}
    </div>
  );
}

const ICON: Record<Weapon, string> = { sword: "sword", bow: "bow", magic: "magic" };
const NAME: Record<Weapon, string> = { sword: "Sword", bow: "Bow", magic: "Magic" };

export function WeaponBar({ weapon, owned, onPick }: { weapon: Weapon; owned: Record<Weapon, boolean>; onPick: (w: Weapon) => void }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Weapon">
      {(Object.keys(ICON) as Weapon[]).map((w) => (
        <button
          key={w}
          role="radio"
          aria-checked={weapon === w}
          aria-label={NAME[w] + (owned[w] ? "" : " (buy it in the shop)")}
          disabled={!owned[w]}
          onClick={() => onPick(w)}
          className={`flex h-10 w-10 items-center justify-center border-4 text-lg shadow-[2px_2px_0_#000] ${weapon === w ? "border-black bg-[#fcc838]" : "border-black bg-white"} disabled:opacity-35`}
        >
          <span className="flex items-center justify-center">
            <WeaponIcon weapon={w} size={22} />
          </span>
        </button>
      ))}
    </div>
  );
}
