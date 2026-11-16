// Low-level pixel drawing helpers. Everything is drawn from rectangles so it stays crisp when scaled up.

export type Ctx = CanvasRenderingContext2D;

export const PAL = {
  sky: "#5c94fc",
  skyLow: "#7cacfc",
  cloud: "#fcfcfc",
  cloudShade: "#bcd8fc",
  outline: "#000000",
  hill: "#00a800",
  hillLight: "#58d854",
  hillDark: "#005800",
  bush: "#80d010",
  bushDark: "#00a800",
  brick: "#c84c0c",
  brickLight: "#fc9838",
  mortar: "#5c1800",
  grass: "#80d010",
  grassDark: "#00a800",
  gold: "#fcbc3c",
  goldDark: "#c87000",
  red: "#d82800",
  white: "#fcfcfc",
  wood: "#a0522d",
  woodDark: "#5c2c0c",
  woodLight: "#c87838",
};

export function rect(c: Ctx, x: number, y: number, w: number, h: number, col: string) {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function box(c: Ctx, x: number, y: number, w: number, h: number, fill: string, line = PAL.outline) {
  rect(c, x, y, w, h, line);
  rect(c, x + 1, y + 1, w - 2, h - 2, fill);
}

export function disc(c: Ctx, cx: number, cy: number, r: number, col: string) {
  c.fillStyle = col;
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy));
    c.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2 + 1, 1);
  }
}

/** Upper half-disc sitting on baseY (hills, bushes). */
export function dome(c: Ctx, cx: number, baseY: number, r: number, col: string) {
  c.fillStyle = col;
  for (let dy = 0; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - (r - dy) * (r - dy)));
    c.fillRect(Math.round(cx - half), Math.round(baseY - r + dy), half * 2 + 1, 1);
  }
}

// Original 3×5 bitmap font so in-game text stays razor sharp when scaled up.
const GLYPHS: Record<string, string> = {
  "A": ".#.#.#####.##.#",
  "B": "##.#.###.#.###.",
  "C": ".###..#..#...##",
  "D": "##.#.##.##.###.",
  "E": "####..##.#..###",
  "F": "####..##.#..#..",
  "G": ".###..#.##.#.##",
  "H": "#.##.#####.##.#",
  "I": "###.#..#..#.###",
  "J": "..#..#..##.#.#.",
  "K": "#.##.###.#.##.#",
  "L": "#..#..#..#..###",
  "M": "#.########.##.#",
  "N": "##.#.##.##.##.#",
  "O": ".#.#.##.##.#.#.",
  "P": "##.#.###.#..#..",
  "Q": ".#.#.##.###..##",
  "R": "##.#.###.#.##.#",
  "S": ".###...#...###.",
  "T": "###.#..#..#..#.",
  "U": "#.##.##.##.####",
  "V": "#.##.##.##.#.#.",
  "W": "#.##.########.#",
  "X": "#.##.#.#.#.##.#",
  "Y": "#.##.#.#..#..#.",
  "Z": "###..#.#.#..###",
  "0": "####.##.##.####",
  "1": ".#.##..#..#.###",
  "2": "##...#.#.#..###",
  "3": "##...#.#...###.",
  "4": "#.##.####..#..#",
  "5": "####..##...###.",
  "6": ".###..####.####",
  "7": "###..#.#..#..#.",
  "8": "####.#####.####",
  "9": "####.####..###.",
  "?": "##...#.#.....#.",
  "!": ".#..#..#.....#.",
  "/": "..#..#.#.#..#..",
  "-": "......###......",
  ".": ".............#.",
  ",": "..........#.#..",
  "'": ".#..#..........",
  ">": "#...#...#.#.#..",
  "<": "..#.#.#...#...#",
  " ": "...............",
};

function glyph(ch: string): string {
  const g = GLYPHS[ch] ?? GLYPHS["?"];
  return g;
}

export function textWidth(s: string, scale = 1) {
  return Math.max(0, s.length * 4 - 1) * scale;
}

/** Draws pixel-font text. `y` is the baseline (bottom of the glyphs). */
export function text(c: Ctx, s: string, x: number, y: number, col = "#000", size = 7, align: CanvasTextAlign = "center") {
  const scale = size >= 8 ? 2 : 1;
  const str = s.toUpperCase();
  const w = textWidth(str, scale);
  let x0 = Math.round(align === "center" ? x - w / 2 : align === "right" || align === "end" ? x - w : x);
  const top = Math.round(y - 5 * scale);
  c.fillStyle = col;
  for (const ch of str) {
    const g = glyph(ch);
    for (let i = 0; i < 15; i++) if (g[i] === "#") c.fillRect(x0 + (i % 3) * scale, top + Math.floor(i / 3) * scale, scale, scale);
    x0 += 4 * scale;
  }
}

/** Little sign with a label. An empty label draws nothing. */
export function sign(c: Ctx, label: string, cx: number, y: number, bg = "#fcf0c8", fg = "#000") {
  if (!label) return;
  const w = textWidth(label.toUpperCase()) + 6;
  box(c, Math.round(cx - w / 2), y, w, 9, bg);
  text(c, label, cx, y + 7, fg);
}

export function glow(c: Ctx, x: number, y: number, r: number, rgb: string, alpha: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

export function sparkle(c: Ctx, x: number, y: number, t: number, still: boolean) {
  const s = still ? 1 : Math.round((Math.sin(t * 5 + x) + 1) * 1.2);
  const col = s >= 2 ? PAL.white : PAL.gold;
  rect(c, x - 1 - s, y, 3 + s * 2, 1, col);
  rect(c, x, y - 1 - s, 1, 3 + s * 2, col);
  rect(c, x - 1, y - 1, 3, 3, PAL.white);
}

/** Speech bubble (like a villager saying hello), tail pointing down at (cx, bottom). */
export function bubble(c: Ctx, label: string, cx: number, bottom: number) {
  const w = textWidth(label.toUpperCase()) + 8;
  const x = Math.round(cx - w / 2);
  const y = Math.round(bottom - 14);
  rect(c, x + 1, y, w - 2, 11, PAL.outline);
  rect(c, x, y + 1, w, 9, PAL.outline);
  rect(c, x + 1, y + 1, w - 2, 9, PAL.white);
  rect(c, Math.round(cx) - 2, y + 10, 5, 2, PAL.outline);
  rect(c, Math.round(cx) - 1, y + 10, 3, 1, PAL.white);
  rect(c, Math.round(cx), y + 12, 1, 2, PAL.outline);
  text(c, label, cx, y + 8, "#2a1e3c");
}
