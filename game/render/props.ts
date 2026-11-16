// Room props: furniture from the pack's interior sheet, and story machines drawn here (our own art)
// with states: "broken" shows sparks and loose wires, "on"/"lit"/"fixed"/... light up.

import { makeCanvas, sheet } from "@/game/engine/art";
import type { PropKind } from "@/game/engine/types";
import { OUTLINE } from "@/game/assets/paperdoll";

export type Ctx = CanvasRenderingContext2D;

/** Furniture from element.png: [tx, ty, tw, th] in tiles, plus footprint [w, h] in tiles. */
const FURNITURE: Partial<Record<PropKind, { r: [number, number, number, number]; foot: [number, number]; wall?: boolean }>> = {
  plant: { r: [0, 7, 1, 2], foot: [1, 1] },
  drawers: { r: [1, 7, 1, 2], foot: [1, 1] },
  dresser: { r: [2, 7, 1, 2], foot: [1, 1] },
  bookcase: { r: [3, 7, 1, 2], foot: [1, 1] },
  shelf: { r: [4, 7, 1, 2], foot: [1, 1] },
  wideDrawers: { r: [6, 7, 2, 2], foot: [2, 1] },
  bigBookcase: { r: [8, 7, 2, 2], foot: [2, 1] },
  bigShelf: { r: [10, 7, 2, 2], foot: [2, 1] },
  chair: { r: [0, 9, 1, 1], foot: [1, 1] },
  box: { r: [4, 9, 1, 1], foot: [1, 1] },
  table: { r: [2, 10, 3, 1], foot: [3, 1] },
  painting: { r: [8, 10, 1, 1], foot: [1, 0], wall: true },
  frame: { r: [6, 10, 1, 1], foot: [1, 0], wall: true },
  vase: { r: [0, 10, 1, 1], foot: [1, 1] },
  telephone: { r: [0, 11, 1, 1], foot: [1, 1] },
  clock: { r: [6, 3, 1, 2], foot: [1, 1] },
  sofa: { r: [4, 4, 2, 1], foot: [2, 1] },
  wardrobe: { r: [1, 5, 1, 2], foot: [1, 1] },
  chest: { r: [3, 1, 1, 1], foot: [1, 1] },
  counter: { r: [11, 1, 4, 1], foot: [4, 1] },
  pot: { r: [4, 1, 1, 1], foot: [1, 1] },
  sink: { r: [6, 1, 1, 1], foot: [1, 1] },
  stool: { r: [12, 0, 1, 1], foot: [1, 1] },
  jar: { r: [1, 0, 1, 1], foot: [1, 1] },
  barrel: { r: [0, 0, 1, 1], foot: [1, 1] },
  crate: { r: [8, 0, 1, 1], foot: [1, 1] },
};

// ---------------------------------------------------------------- story machines
// o outline. Letters map to the machine's palette. L = light (dim when off, bright when on).
// X = only when broken (sparks). Z = only while not working (loose bits). G = only when working.
type Art = { rows: string[]; pal: Record<string, string>; light: string; foot: [number, number] };

const WOOD = { w: "#b8743c", W: "#8a5028", v: "#d89a5c" };
const METAL = { m: "#9aa4b8", M: "#6c748a", n: "#c8d0de" };

const MACHINES: Partial<Record<PropKind, Art>> = {
  phoneBooth: {
    foot: [1, 1], light: "#8ff0ff",
    pal: { r: "#d8443a", R: "#9c2a26", y: "#f4e4b0", g: "#9fd8f0", G2: "#c8f0ff", k: "#2a2a36", s: "#e8e8f0", X: "#ffe040", Z: "#3a3a48", G: "#fff7a0" },
    rows: [
      "....rrrrrrrr....",
      "...rRRRRRRRRr...",
      "..rrrrrrrrrrrr..",
      "..ryyyyyyyyyyr..",
      "..rrrrrrrrrrrr..",
      "..rggggggggggr..",
      "..rgsggkkkgggr..",
      "..rggggkLkgggr..",
      "..rggggkkkgggr..",
      "..rgggggkggXgr..",
      "..rggggZkgXggr..",
      "..rgggggZggggr..",
      "..rrrrrrrrrrrr..",
      "..rggggggggggr..",
      "..rgsgggggGggr..",
      "..rggggggggggr..",
      "..rggggggggggr..",
      "..rrrrrrrrrrrr..",
      "..rRrrrrrrrrRr..",
      "..RRRRRRRRRRRR..",
    ],
  },
  fuseBox: {
    foot: [1, 1], light: "#5cff7a",
    pal: { ...METAL, k: "#2a2a36", y: "#f0c43c", X: "#ffe040", Z: "#3a3a48", G: "#5cff7a" },
    rows: [
      "...oooooooooo...",
      "...onnnnnnnnmo..",
      "...ommmmmmmmmo..",
      "...omkkmkkmkkmo.",
      "...omLkmLkmLkmo.",
      "...omkkmkkmkkmo.",
      "...ommmmmmmmmmo.",
      "...omyyyymXmmmo.",
      "...ommmmmmmmXmo.",
      "...omMMMMMMMMmo.",
      "...oooooooooooo.",
      "......oMMo......",
      "......oMMo......",
      ".....oMMMMo.....",
    ],
  },
  router: {
    foot: [1, 1], light: "#5cff7a",
    pal: { ...WOOD, k: "#2a2a36", a: "#3a3a48", c: "#e8e8f0", C: "#b8bcc8", X: "#ffe040", G: "#5cff7a", Z: "#ff5a5a" },
    rows: [
      "..a........a....",
      "..a........a....",
      "..a...G....a....",
      "..aoooooooooo...",
      "..occcccccccco..",
      "..ocLcLcLcZccCo.",
      "..oCCCCCCCCCCo..",
      "..oooooooooooo..",
      "..wwwwwwwwwwww..",
      "..WWWWWWWWWWWW..",
      "...W........W...",
      "...W........W...",
    ],
  },
  stove: {
    foot: [1, 1], light: "#ffb040",
    pal: { k: "#3a3440", K: "#24202a", m: "#6c6474", X: "#ffe040", G: "#ffd070", Z: "#4a4450" },
    rows: [
      ".......kk.......",
      ".......kk...G...",
      ".......kk..G....",
      ".......kk.......",
      "...kkkkkkkkkk...",
      "..kmmmmmmmmmmk..",
      "..kKKKKKKKKKKk..",
      "..kmmkkkkkkmmk..",
      "..kmkLLLLLLkmk..",
      "..kmkLLLLLLkmk..",
      "..kmkLLLLLLkmk..",
      "..kmmkkkkkkmmk..",
      "..kKKKKKKKKKKk..",
      "..kk........kk..",
    ],
  },
  lantern: {
    foot: [1, 1], light: "#ffd24a",
    pal: { k: "#3a3440", y: "#f0c43c", g: "#fff4c0", G: "#fff7a0", Z: "#5a5a6a" },
    rows: [
      "......kkkk......",
      ".....k....k.....",
      "....kkkkkkkk....",
      "....kyyyyyyk....",
      "....kLLLLLLk....",
      "....kLLLLLLk....",
      "....kLLGGLLk....",
      "....kLLLLLLk....",
      "....kyyyyyyk....",
      ".....kkkkkk.....",
      ".......kk.......",
      ".......kk.......",
      ".......kk.......",
      ".......kk.......",
      ".....kkkkkk.....",
      "....kkkkkkkk....",
    ],
  },
  radio: {
    foot: [1, 1], light: "#ffd24a",
    pal: { ...WOOD, k: "#3a2a20", c: "#f0e0c0", X: "#ffe040", G: "#8ff0ff", Z: "#3a3a48" },
    rows: [
      "..........k.....",
      "...........k....",
      "..wwwwwwwwwwww..",
      "..wvvvvvvvvvvw..",
      "..wkckckckLLLw..",
      "..wckckckcLLLw..",
      "..wkckckckwwww..",
      "..wckckckcwkXw..",
      "..wkckckckwZkw..",
      "..wWWWWWWWWWWw..",
      "..WW........WW..",
      "...G..G..G......",
    ],
  },
  musicBox: {
    foot: [1, 1], light: "#ffd24a",
    pal: { ...WOOD, p: "#f27fb4", P: "#c8508a", y: "#f0c43c", G: "#fff7a0", Z: "#6c4a30" },
    rows: [
      "....G.....G.....",
      ".......p........",
      "......pPp.......",
      ".......p........",
      "..wwwwwywwwwww..",
      "..wvvvvvvvvvvw..",
      "..wwwwwwwwwwww..",
      "..wpppppppppPw..",
      "..wpyypppyypPw..",
      "..wppppLppppPw..",
      "..wWWWWWWWWWWw..",
      "..WWWWWWWWWWWW..",
    ],
  },
  teaSet: {
    foot: [1, 1], light: "#ffffff",
    pal: { ...WOOD, c: "#f4f4f8", C: "#c8c8d8", b: "#7ac8e8", G: "#ffffff" },
    rows: [
      ".....G....G.....",
      "......G....G....",
      "....ccccc.......",
      "...cbbbbbcc.....",
      "...ccccccc.c....",
      "...cCCCCCc..cc..",
      "....ccccc...cc..",
      "..wwwwwwwwwwwwww",
      "..wvvvvvvvvvvvvw",
      "..wWWWWWWWWWWWWw",
      "...W..........W.",
    ],
  },
  mailbox: {
    foot: [1, 1], light: "#ffd24a",
    pal: { b: "#3a6ad8", B: "#24459c", k: "#1a1a28", y: "#f0c43c", r: "#e04a3c", G: "#e04a3c", Z: "#8a8aa0" },
    rows: [
      "....bbbbbbbb....",
      "...bbbbbbbbbb...",
      "...bkkkkkkkkb.Z.",
      "...bbbbbbbbbb.Z.",
      "...byyyyyyyyb.G.",
      "...bbbbbbbbbb.G.",
      "...bbbLLLbbbb.G.",
      "...bbbbbbbbbb...",
      "...BBBBBBBBBB...",
      "......BBBB......",
      "......BBBB......",
      ".....BBBBBB.....",
    ],
  },
  noticeBoard: {
    foot: [2, 1], light: "#ffffff",
    pal: { ...WOOD, c: "#c89058", C: "#a87040", p: "#f4f0e0", P: "#e8d8b0", r: "#e04a3c", G: "#f0c43c", Z: "#d8c8a0" },
    rows: [
      "..wwwwwwwwwwwwwwwwwwwwwwwwwwww..",
      "..wccccccccccccccccccccccccccw..",
      "..wcpppcccrccccccGGGGGGGccccCw..",
      "..wcpPpcccppppcccGpppppGccccCw..",
      "..wcpppcccpPppcccGpPPPpGccccCw..",
      "..wcccccccppppcccGpppppGccccCw..",
      "..wcccppppcccccccGGGGGGGccccCw..",
      "..wcccpPppccZZZZccccccccccccCw..",
      "..wcccppppccZZZZccccccccccccCw..",
      "..wCCCCCCCCCCCCCCCCCCCCCCCCCCw..",
      "..wwwwwwwwwwwwwwwwwwwwwwwwwwww..",
      "...W........................W...",
      "...W........................W...",
      "...W........................W...",
    ],
  },
  telescope: {
    foot: [1, 1], light: "#8ff0ff",
    pal: { b: "#3a6ad8", B: "#24459c", y: "#f0c43c", k: "#3a3440", X: "#ffe040", G: "#fff7a0", Z: "#8a8aa0" },
    rows: [
      "............LL..",
      "..........bbLL..",
      "........bbbbb...",
      "......bbbbbB....",
      "....ybbbbbB.....",
      "...ybbbbB.......",
      "...yybB.........",
      "......kk........",
      "......kk........",
      ".....k..k.......",
      ".....k..k.......",
      "....k....k......",
      "....k....k......",
      "...k......k.....",
    ],
  },
  compassTable: {
    foot: [1, 1], light: "#f0c43c",
    pal: { ...WOOD, p: "#f4e4b0", P: "#d8c08a", r: "#e04a3c", G: "#e04a3c", Z: "#c8b080" },
    rows: [
      "..pppppppppppp..",
      "..pPpppGpppPpp..",
      "..ppppGGGppppp..",
      "..ppZpLLLpppPp..",
      "..pppppGpppppp..",
      "..PPPPPPPPPPPP..",
      "..wwwwwwwwwwww..",
      "..wvvvvvvvvvvw..",
      "...W........W...",
      "...W........W...",
      "...W........W...",
    ],
  },
  workbench: {
    foot: [2, 1], light: "#f0c43c",
    pal: { ...WOOD, ...METAL, r: "#e04a3c", G: "#f0c43c", Z: "#6c4a30" },
    rows: [
      "....mm......................r...",
      "...mnnm.....M..............rr...",
      "....mm.....MMM....nnnnn...rr....",
      "...........M.M....nmmmn.........",
      "..vvvvvvvvvvvvvvvvvvvvvvvvvvvvv.",
      "..wwwwwwwwwwwwwwwwwwwwwwwwwwwww.",
      "..wWWWWWWWWWWWWWWWWWWWWWWWWWWWw.",
      "..ww.......LL.........G.....ww..",
      "..ww........................ww..",
      "..WW........................WW..",
    ],
  },
  loom: {
    foot: [2, 1], light: "#f27fb4",
    pal: { ...WOOD, t: "#f27fb4", T: "#7ac8e8", y: "#f0c43c", G: "#5cc45a", Z: "#d8c8a0" },
    rows: [
      "..ww........................ww..",
      "..wwwwwwwwwwwwwwwwwwwwwwwwwwww..",
      "..wwtTtTtTtTtTtTtTtTtTtTtTtTww..",
      "..wwtTtTtTtTtTtTtTtTtTtTtTtTww..",
      "..wwyyyyyyyyyyGGGGGGGGLLLLLLww..",
      "..wwyyyyyyyyyyGGGGGGGGLLLLLLww..",
      "..wwtTtTtTZtTtTtZtTtTtTtTZtTww..",
      "..wwwwwwwwwwwwwwwwwwwwwwwwwwww..",
      "..ww........................ww..",
      "..WW........................WW..",
    ],
  },
  bell: {
    foot: [1, 1], light: "#f0c43c",
    pal: { ...WOOD, y: "#f0c43c", Y: "#b8901c", G: "#fff7a0" },
    rows: [
      "..wwwwwwwwwwww..",
      "..w.....y....w..",
      "..w....yyy...w..",
      "..w...yyyyy..w..",
      "..w...yyyyY..w..",
      "..w..yyyyyYY.w..",
      "..w..YYYLYYY.w..",
      "..w.....Y....w..",
      "..w..G.....G.w..",
      "..W..........W..",
      "..W..........W..",
      ".WWW........WWW.",
    ],
  },
};

const LIT_STATES = new Set(["on", "lit", "fixed", "playing", "sent", "open", "glowing", "marked", "done", "tuned", "pinned", "baking", "ringing", "set", "clean", "full", "bloom"]);

export function propFoot(kind: PropKind): [number, number] {
  const f = FURNITURE[kind];
  if (f) return f.foot;
  const m = MACHINES[kind];
  if (m) return m.foot;
  return [1, 1];
}

export function isWallProp(kind: PropKind) {
  return !!FURNITURE[kind]?.wall;
}

const cache = new Map<string, HTMLCanvasElement>();
function machineSprite(kind: PropKind, state: string) {
  const art = MACHINES[kind]!;
  const on = LIT_STATES.has(state);
  const broken = state === "broken";
  const key = `${kind}|${on ? 1 : 0}|${broken ? 1 : 0}`;
  let cv = cache.get(key);
  if (cv) return cv;
  const w = Math.max(...art.rows.map((r) => r.length));
  const h = art.rows.length;
  cv = makeCanvas(w + 2, h + 2);
  const c = cv.getContext("2d")!;
  art.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === ".") continue;
      let col: string | undefined;
      if (ch === "L") col = on ? art.light : "#4a4a58";
      else if (ch === "X") col = broken ? art.pal.X : undefined;
      else if (ch === "Z") col = on ? undefined : art.pal.Z;
      else if (ch === "G") col = on ? art.pal.G : undefined;
      else if (ch === "o") col = OUTLINE;
      else col = art.pal[ch];
      if (!col) continue;
      c.fillStyle = col;
      c.fillRect(x + 1, y + 1, 1, 1);
    }
  });
  // bold outline around the silhouette
  const img = c.getImageData(0, 0, cv.width, cv.height);
  const d = img.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < cv!.width && y < cv!.height && d[(y * cv!.width + x) * 4 + 3] > 0;
  const marks: [number, number][] = [];
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) marks.push([x, y]);
  c.fillStyle = OUTLINE;
  for (const [x, y] of marks) c.fillRect(x, y, 1, 1);
  cache.set(key, cv);
  return cv;
}

/** Sprite height in pixels (for click boxes and labels). */
export function propHeight(kind: PropKind): number {
  const f = FURNITURE[kind];
  if (f) return f.r[3] * 16;
  const m = MACHINES[kind];
  if (m) return m.rows.length + 2;
  return 16;
}
export function propWidth(kind: PropKind): number {
  const f = FURNITURE[kind];
  if (f) return f.r[2] * 16;
  const m = MACHINES[kind];
  if (m) return Math.max(...m.rows.map((r) => r.length)) + 2;
  return 16;
}

/** Draw a prop with its footprint's bottom-left at (x, bottom). */
export function drawProp(c: Ctx, kind: PropKind, state: string, x: number, bottom: number, t: number, still: boolean) {
  const f = FURNITURE[kind];
  if (f) {
    const s = sheet("element");
    const [tx, ty, tw, th] = f.r;
    c.drawImage(s, tx * 16, ty * 16, tw * 16, th * 16, Math.round(x), Math.round(bottom - th * 16 + (f.wall ? 0 : 2)), tw * 16, th * 16);
    return;
  }
  const art = MACHINES[kind];
  if (!art) {
    // a mystery crate for anything without its own art yet
    const s = sheet("element");
    c.drawImage(s, 4 * 16, 9 * 16, 16, 16, Math.round(x), Math.round(bottom - 14), 16, 16);
    return;
  }
  const cv = machineSprite(kind, state);
  const w = art.foot[0] * 16;
  const dx = Math.round(x + (w - cv.width) / 2);
  const dy = Math.round(bottom - cv.height + 2);
  c.drawImage(cv, dx, dy);
  if (state === "broken" && !still && Math.floor(t * 3) % 3 === 0) {
    c.fillStyle = "#ffe040";
    c.fillRect(dx + cv.width - 4, dy + 6 + (Math.floor(t * 9) % 4), 2, 1);
  }
  if (LIT_STATES.has(state)) {
    const gr = c.createRadialGradient(dx + cv.width / 2, dy + cv.height / 2, 0, dx + cv.width / 2, dy + cv.height / 2, cv.width);
    gr.addColorStop(0, `rgba(255,230,140,${still ? 0.18 : 0.14 + Math.sin(t * 3) * 0.04})`);
    gr.addColorStop(1, "rgba(255,230,140,0)");
    c.fillStyle = gr;
    c.fillRect(dx - cv.width / 2, dy - cv.height / 2, cv.width * 2, cv.height * 2);
  }
}

export function hasArt(kind: PropKind) {
  return !!FURNITURE[kind] || !!MACHINES[kind];
}
