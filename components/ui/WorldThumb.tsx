"use client";

import { useEffect, useRef, useState } from "react";
import { drawChar, type Look } from "@/game/assets/chibi";
import { artReady, loadArt } from "@/game/engine/art";
import { drawBuilding, drawDecor, gradeFor, paintBlobFill, SKINS, type BuildingId } from "@/game/render/tiles";
import type { Biome } from "@/content/worlds";

const W = 112;
const H = 64;

/** A tiny scene of a world (its ground, a landmark, trees, and a hero) drawn with the real game art. */
export function WorldThumb({ biome, building, hero, label }: { biome: Biome; building: BuildingId; hero?: Look; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (artReady()) setReady(true);
    else loadArt().then(() => setReady(true), () => undefined);
  }, []);
  useEffect(() => {
    if (!ready || !ref.current) return;
    const c = ref.current.getContext("2d")!;
    c.imageSmoothingEnabled = false;
    const skin = SKINS[biome];
    const g = gradeFor(skin, skin.ground.sheet);
    for (let y = 0; y < H; y += 16)
      for (let x = 0; x < W; x += 16) {
        // snowy worlds use the blob's inner tile (plain snow); the rest use the outer fill with details
        if (skin.groundInner) {
          paintBlobFill(c, skin.ground, g, 0, x, y);
          c.fillStyle = "rgba(250,252,255,0.85)";
          c.fillRect(x, y, 16, 16);
        } else paintBlobFill(c, skin.ground, g, (x * 7 + y * 3) % 23, x, y);
      }
    const trees = skin.trees.length ? skin.trees : skin.small;
    if (trees[0]) drawDecor(c, skin, trees[0], 14, 30);
    if (trees[1 % trees.length]) drawDecor(c, skin, trees[1 % trees.length], 100, 36, true);
    drawBuilding(c, skin, building, 58, 44);
    if (skin.small[0]) drawDecor(c, skin, skin.small[0], 22, 60);
    if (hero) drawChar(c, hero, 80, 60, "down", 0);
  }, [ready, biome, building, hero]);
  return <canvas ref={ref} width={W} height={H} className="pixelated block h-auto w-full border-4 border-black bg-[#6a9a3a]" role="img" aria-label={label} />;
}
