"use client";

import { useEffect, useRef } from "react";
import { CH, CW, DEFAULT_LOOK, drawChar, NO_GEAR, type Dir, type Gear, type Held, type Look } from "@/game/assets/chibi";

const PAD_X = 12;
const PAD_Y = 6;

/** Renders the hero crisply at any size, optionally with gear and a held weapon. `size` is the CSS height. */
export function PixelSprite({
  look,
  size = 96,
  label,
  dir = "down",
  frame = 0,
  gear = NO_GEAR,
  held = null,
}: {
  look: Partial<Look>;
  size?: number;
  label?: string;
  dir?: Dir;
  frame?: number;
  gear?: Gear;
  held?: Held | null;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const full: Look = { ...DEFAULT_LOOK, ...look };
  const padded = !!held;
  const W = CW + (padded ? PAD_X * 2 : 0);
  const H = CH + (padded ? PAD_Y : 0);
  const key = JSON.stringify([full, dir, frame, gear, held]);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const c = cv.getContext("2d")!;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, W, H);
    drawChar(c, full, W / 2, H - 1 - (padded ? 2 : 0), dir, frame, 1, gear, held);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, W, H]);
  return (
    <canvas
      ref={ref}
      width={W}
      height={H}
      className="pixelated"
      style={{ height: size, width: (size * W) / H }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
