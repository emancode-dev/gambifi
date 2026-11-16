// The game's logo: a little pixel gem with a sparkle (the same drawing is the browser tab icon, app/icon.svg).

export const LOGO_ROWS = [
  "..............w.",
  ".............www",
  "....kkkkkkkk..w.",
  "...kwwllllppk...",
  "..kwlllllpppdk..",
  ".kkkkkkkkkkkkkk.",
  ".kllllllpppppdk.",
  "..kllllppppppk..",
  "...klllpppppk...",
  "....kllppppk....",
  ".....klpppk.....",
  "......kppk......",
  ".......kk.......",
  "................",
];
export const LOGO_COLORS: Record<string, string> = { k: "#1a1620", w: "#ffffff", l: "#f0a8f8", p: "#c050e0", d: "#7028a8" };

export function Logo({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 14" shapeRendering="crispEdges" className={className} aria-hidden>
      {LOGO_ROWS.flatMap((row, y) => [...row].map((ch, x) => (LOGO_COLORS[ch] ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={LOGO_COLORS[ch]} /> : null)))}
    </svg>
  );
}
