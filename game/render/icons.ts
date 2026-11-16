// Item icons: most come from the pack (public/art/items), the rest are our own 12px drawings.
import type { ItemIcon } from "@/game/engine/types";
import { OUTLINE } from "@/game/assets/paperdoll";

const OWN: Partial<Record<ItemIcon, { rows: string[]; pal: Record<string, string> }>> = {
  wire: { pal: { r: "#e04a3c", b: "#3a6ad8", y: "#f0c43c" }, rows: ["............", "..rrr.......", ".r...r......", ".r....r.....", "..r....r....", "...r....bb..", "....rrbb..b.", "..........b.", "......bbbbb.", ".....y......", "....yy......", "............"] },
  pliers: { pal: { m: "#9aa4b8", M: "#6c748a", r: "#e04a3c" }, rows: ["....mm..mm..", "....mm..mm..", ".....mMMm...", "......MM....", ".....mMMm...", "....rr..rr..", "...rr....rr.", "..rr......rr", "..r........r", "............", "............", "............"] },
  fuse: { pal: { g: "#c8f0ff", m: "#9aa4b8", y: "#f0c43c" }, rows: ["............", "....mmmm....", "....mmmm....", "....gggg....", "....gyyg....", "....gyyg....", "....gyyg....", "....gggg....", "....mmmm....", "....mmmm....", "............", "............"] },
  battery: { pal: { g: "#5cc45a", G: "#2f8a3c", k: "#3a3a48", y: "#f0c43c" }, rows: ["............", ".....yy.....", "....kkkk....", "....gggg....", "....gGgg....", "....gggg....", "....gggg....", "....kkkk....", "....kkkk....", "....kkkk....", "............", "............"] },
  gear: { pal: { m: "#c8d0de", M: "#7e889c" }, rows: ["............", ".....mm.....", "..m.mmmm.m..", "...mmmmmm...", "..mmmMMmmm..", ".mmmM..Mmmm.", ".mmmM..Mmmm.", "..mmmMMmmm..", "...mmmmmm...", "..m.mmmm.m..", ".....mm.....", "............"] },
  lens: { pal: { g: "#9fdcf8", w: "#ffffff", y: "#f0c43c" }, rows: ["............", "....yyyy....", "...yggggy...", "..ygwwgggy..", "..ygwggggy..", "..ygggggggy.", "..yggggggy..", "...yggggy...", "....yyyy....", "............", "............", "............"] },
  bulb: { pal: { y: "#fff0a0", Y: "#f0c43c", m: "#9aa4b8" }, rows: ["............", "....yyyy....", "...yyyyyy...", "...yyYyyy...", "...yyYyyy...", "....yYyy....", ".....yy.....", "....mmmm....", "....mmmm....", ".....mm.....", "............", "............"] },
  note: { pal: { p: "#fff4a0", P: "#e8d870", k: "#3a3a48" }, rows: ["............", "..pppppppp..", "..pkkkkkpp..", "..pppppppp..", "..pkkkkppp..", "..pppppppp..", "..pkkkkkkp..", "..pppppppp..", "..pPPPPPPP..", "............", "............", "............"] },
  photo: { pal: { w: "#f4f4f8", s: "#9fdcf8", g: "#5cc45a", y: "#f0c43c" }, rows: ["............", ".wwwwwwwwww.", ".wssssssssw.", ".wsssyysssw.", ".wsssyysssw.", ".wssssgsssw.", ".wsgggggggw.", ".wggggggggw.", ".wwwwwwwwww.", ".wwwwwwwwww.", "............", "............"] },
  ribbon: { pal: { r: "#f27fb4", R: "#c8508a" }, rows: ["............", "............", ".rr......rr.", ".rrr....rrr.", ".rrrr..rrrr.", ".rrrRRRRrrr.", ".rrrRRRRrrr.", ".rrr.RR.rrr.", ".rr..RR..rr.", ".....RR.....", "....R..R....", "............"] },
  candle: { pal: { w: "#f4f0e0", W: "#d8d0b8", y: "#ffd24a", r: "#ff7a2c" }, rows: [".....y......", "....yry.....", ".....r......", ".....k......", "....wwww....", "....wwWw....", "....wwWw....", "....wwWw....", "....wwWw....", "...WWWWWW...", "............", "............"].map((r) => r.replace(/k/g, ".")) },
  match: { pal: { w: "#d8a060", r: "#e04a3c" }, rows: ["............", ".........rr.", "........rrr.", ".......ww...", "......ww....", ".....ww.....", "....ww......", "...ww.......", "..ww........", "............", "............", "............"] },
  string: { pal: { w: "#f4f0e0", W: "#c8bfa0" }, rows: ["............", "....wwww....", "...wWwwWw...", "..wwWwwwWw..", "..wWwwWwww..", "..wwwWwwWw..", "...wWwwWw...", "....wwww.w..", "..........w.", "...........w", "............", "............"] },
  paint: { pal: { r: "#e04a3c", b: "#3a6ad8", y: "#f0c43c", w: "#f4f4f8", m: "#9aa4b8" }, rows: ["............", "...mmmmmm...", "..mrrbbyym..", "..m......m..", "..mwwwwwwm..", "..mwwwwwwm..", "..mwwwwwwm..", "..mmmmmmmm..", "............", "............", "............", "............"] },
  map: { pal: { p: "#f4e4b0", P: "#d8c08a", r: "#e04a3c", g: "#5cc45a" }, rows: ["............", ".pppPpppPpp.", ".pggPpppPpp.", ".pggPprpPpp.", ".pppPrrrPgp.", ".pppPprpPgg.", ".pppPpppPpp.", ".pppPpppPpp.", "............", "............", "............", "............"] },
  compass: { pal: { y: "#f0c43c", w: "#f4f4f8", r: "#e04a3c", k: "#3a3a48" }, rows: ["............", "....yyyy....", "...ywwwwy...", "..ywwrwwwy..", "..ywwrwwwy..", "..ywwkwwwy..", "..ywwkwwwy..", "...ywwwwy...", "....yyyy....", "............", "............", "............"] },
  flower: { pal: { p: "#f27fb4", y: "#f0c43c", g: "#5cc45a" }, rows: ["............", "....pp......", "...pyyp.....", "...pyyp.....", "....pp......", ".....g......", ".....g.gg...", ".....gg.....", ".....g......", ".....g......", "............", "............"] },
  cloth: { pal: { b: "#7ac8e8", B: "#4a9cc8" }, rows: ["............", "..bbbbbbbb..", "..bBbbbbBb..", "..bbbBbbbb..", "..bbbbbBbb..", "..bBbbbbbb..", "..bbbBbbBb..", "..bbbbbbbb..", "............", "............", "............", "............"] },
  card: { pal: { w: "#f4f4f8", r: "#e04a3c", p: "#f27fb4" }, rows: ["............", "..wwwwwwww..", "..wwwwwwww..", "..wwrpprww..", "..wwrpprww..", "..wwwrrwww..", "..wwwwwwww..", "..wwwwwwww..", "............", "............", "............", "............"] },
  tape: { pal: { g: "#c8c8d8", w: "#f4f4f8" }, rows: ["............", "....gggg....", "...gggggg...", "..ggg..ggg..", "..gg....gg..", "..gg....gg..", "..ggg..ggg..", "...gggggg...", "....ggggwww.", "........www.", "............", "............"] },
  plug: { pal: { m: "#c8d0de", k: "#3a3a48" }, rows: ["............", "...m...m....", "...m...m....", "..kkkkkkk...", "..kkkkkkk...", "..kkkkkkk...", "...kkkkk....", ".....k......", ".....k......", ".....kkkk...", "............", "............"] },
  bell: { pal: { y: "#f0c43c", Y: "#b8901c" }, rows: ["............", ".....yy.....", "....yyyy....", "...yyyyyy...", "...yyyyyY...", "..yyyyyyYY..", "..YYYYYYYY..", ".....Y......", "............", "............", "............", "............"] },
  badge: { pal: { y: "#f0c43c", r: "#e04a3c", b: "#3a6ad8" }, rows: ["...rr..bb...", "...rr..bb...", "....rrbb....", ".....yy.....", "....yyyy....", "...yyyyyy...", "...yyyyyy...", "....yyyy....", ".....yy.....", "............", "............", "............"] },
  shell: { pal: { p: "#f8c8d8", P: "#d898b0" }, rows: ["............", "............", ".....pp.....", "....pPpp....", "...pPpPpp...", "..pPpPpPpp..", "..pPpPpPpp..", "...pppppp...", "............", "............", "............", "............"] },
  // kitchen
  egg: { pal: { w: "#fbf6ea", W: "#e2d6bc", h: "#ffffff" }, rows: ["............", ".....ww.....", "....wwww....", "...wwhwww...", "...whwwww...", "..wwwwwwww..", "..wwwwwwwW..", "..wwwwwwWW..", "...wwwwWW...", "....WWWW....", "............", "............"] },
  flour: { pal: { s: "#e8dcc0", S: "#c8b890", k: "#8c6c3c", w: "#ffffff" }, rows: ["....kkkk....", "...s.kk.s...", "...ssssss...", "..ssssssss..", "..sswwwwss..", "..swwkwwws..", "..swkkkwws..", "..sswwwwss..", "..ssssssss..", "..SSSSSSSS..", "............", "............"] },
  butter: { pal: { y: "#ffe27a", Y: "#e8b83c", p: "#f4f4f8", P: "#c8c8d8" }, rows: ["............", "............", "............", "...yyyyyy...", "..yyyyyyYY..", "..yyyyyyYY..", "..YYYYYYYY..", ".pppppppppp.", ".PPPPPPPPPP.", "............", "............", "............"] },
  sugar: { pal: { b: "#7ac8e8", B: "#4a9cc8", w: "#ffffff" }, rows: ["............", "....bbbb....", "...bbbbbb...", "...bwwwwb...", "...bwbbwb...", "...bwwwwb...", "...bbbbbb...", "...bwbwbb...", "...bbbbbb...", "...BBBBBB...", "............", "............"] },
  whisk: { pal: { m: "#c8d0de", M: "#7e889c", k: "#8c5c2c" }, rows: ["....mmmm....", "...m.mm.m...", "..m.m..m.m..", "..m.m..m.m..", "..m.m..m.m..", "...m.mm.m...", "....mmmm....", ".....MM.....", ".....kk.....", ".....kk.....", ".....kk.....", "............"] },
  bowl: { pal: { b: "#e8a060", B: "#b8703c", c: "#fff4d8" }, rows: ["............", "............", "............", "............", ".bbbbbbbbbb.", ".bccccccccb.", "..bccccccb..", "..bbbbbbbb..", "...BbbbbB...", "....BBBB....", "............", "............"] },
  apple: { pal: { r: "#e04a3c", R: "#a83228", g: "#5cc45a", k: "#6c4020", w: "#ff9c8c" }, rows: [".....k.g....", ".....kgg....", "...rrrrrr...", "..rrwrrrrr..", "..rwrrrrrr..", "..rrrrrrrR..", "..rrrrrrRR..", "...rrrrRR...", "....RRRR....", "............", "............", "............"] },
  cake: { pal: { p: "#f8c8d8", P: "#e090b0", c: "#c8783c", C: "#9c5424", r: "#e04a3c", w: "#ffffff" }, rows: [".....r......", ".....w......", "..pppppppp..", ".pwpppwppp.", ".pPpPpPpPp.", ".cccccccccc.", ".cCccCccCcc.", ".pppppppppp.", ".cccccccccc.", ".CCCCCCCCCC.", "............", "............"].map((r) => r.padEnd(12, ".")) },
  fig: { pal: { p: "#8f5ad6", P: "#5c3c9c", g: "#5cc45a", w: "#c8a8f0" }, rows: [".....g......", ".....gg.....", "....pppp....", "...pwpppp...", "..pwppppPp..", "..pppppPPp..", "..ppppPPPp..", "...ppPPPp...", "....PPPP....", "............", "............", "............"] },
  // care, healing, light
  brush: { pal: { k: "#a86c3c", K: "#7c4c24", b: "#f4e4b0", B: "#c8b480" }, rows: ["............", "..kkkkkkkk..", "..kKkKkKkk..", "..bbbbbbbb..", "..bBbBbBbB..", "..bBbBbBbB..", "............", "............", "............", "............", "............", "............"] },
  ball: { pal: { r: "#e04a3c", y: "#f0c43c", w: "#ffffff", b: "#3a6ad8" }, rows: ["............", "....rrrr....", "...rrwrrr...", "..rrwrrrrr..", "..yyyyyyyy..", "..bbbbbbbb..", "..bbbbbbbb..", "..rrrrrrrr..", "...rrrrrr...", "....rrrr....", "............", "............"] },
  plaster: { pal: { s: "#f4c890", S: "#d8a468", w: "#fff4e0" }, rows: ["............", "............", "............", ".ssssssssss.", ".sSsswwssSs.", ".ssSswwsSss.", ".sSsswwssSs.", ".ssssssssss.", "............", "............", "............", "............"] },
  torch: { pal: { y: "#ffe27a", o: "#ff8a3c", r: "#e04a3c", k: "#8c5c2c", K: "#5c3c1c" }, rows: [".....y......", "....yoy.....", "....yoo.....", "...oorro....", "....orr.....", "....KKKK....", ".....kk.....", ".....kk.....", ".....kk.....", ".....kk.....", ".....KK.....", "............"] },
};

const cache = new Map<ItemIcon, string>();

/** A data URL (own icons) or a file URL (pack icons) for the item picture. */
export function iconUrl(icon: ItemIcon): string {
  const own = OWN[icon];
  if (!own) return `/art/items/${icon}.png`;
  const hit = cache.get(icon);
  if (hit) return hit;
  if (typeof document === "undefined") return "";
  const cv = document.createElement("canvas");
  cv.width = 14;
  cv.height = 14;
  const c = cv.getContext("2d")!;
  own.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = own.pal[row[x]];
      if (!col) continue;
      c.fillStyle = col;
      c.fillRect(x + 1, y + 1, 1, 1);
    }
  });
  const img = c.getImageData(0, 0, 14, 14);
  const d = img.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < 14 && y < 14 && d[(y * 14 + x) * 4 + 3] > 0;
  c.fillStyle = OUTLINE;
  const marks: [number, number][] = [];
  for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) marks.push([x, y]);
  for (const [x, y] of marks) c.fillRect(x, y, 1, 1);
  const url = cv.toDataURL();
  cache.set(icon, url);
  return url;
}
