"use client";

import { useGame } from "@/components/GameProvider";
import { PageShell } from "@/components/ui/TopBar";
import { ShopPanel } from "@/components/game/ShopPanel";
import { Hearts } from "@/components/game/Hud";

/** The Toolkit Shop: an actual shop (shelves, counter and the shopkeeper behind you), not a menu. */
export default function ShopPage() {
  const { state, ready } = useGame();
  if (!ready) return null;
  return (
    <PageShell wide backdrop="shop">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="flex items-center gap-2 border-4 border-black bg-[#a8743c] px-3 py-1 font-pixel text-3xl text-[#fff4d8] shadow-[4px_4px_0_#000] sm:text-4xl">🛒 Toolkit Shop</h1>
        <Hearts halves={state.hearts} />
      </div>
      <div className="mt-4">
        <ShopPanel />
      </div>
    </PageShell>
  );
}
