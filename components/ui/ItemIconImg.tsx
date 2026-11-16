"use client";

import { useEffect, useState } from "react";
import { iconUrl } from "@/game/render/icons";
import type { ItemIcon } from "@/game/engine/types";

/** An item picture that is safe to server-render: our own icons are drawn in the browser, so the src is set after mount. */
export function ItemIconImg({ icon, className = "" }: { icon: ItemIcon; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => setSrc(iconUrl(icon)), [icon]);
  return (
    <span className={`inline-block ${className}`} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt="" className="pixelated h-full w-full object-contain" />}
    </span>
  );
}
