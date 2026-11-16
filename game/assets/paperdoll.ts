// Our own layered "paper doll" hero, drawn in the chunky 16px style of the world art.
// Pure TypeScript (no DOM) so it can be previewed from Node. Layers: hair-back, cape, body,
// outfit, armour, boots, head, face, hair, hat. Every layer is recoloured from the player's choices
// and their gear, so buying boots or armour visibly changes the hero.

export interface Look {
  skin: number;
  hair: number; // style
  hairColor: number;
  eyes: number;
  outfitStyle: number;
  outfit: number; // colour
  accessory: number;
  cape: number; // 0 = none
}

export interface Gear {
  boots: number; // 0 plain shoes, 1 swift, 2 wind
  armor: number; // 0 none, 1 leather, 2 knight
}

export type Dir = "down" | "up" | "left" | "right";

export const SKIN: [string, string][] = [
  ["#ffe2c8", "#eab896"],
  ["#f8c99c", "#dc9f72"],
  ["#e6a872", "#c47f4e"],
  ["#c3814f", "#9c5c34"],
  ["#8f5a36", "#6c3e22"],
  ["#663b22", "#4a2814"],
];
export const HAIR_COLORS = ["#4a2a1c", "#8a4f2a", "#e8963a", "#f4d77a", "#eef0f6", "#e04a3c", "#f27fb4", "#4f7fe8", "#56c46a", "#9a62e0"];
export const EYE_COLORS = ["#3b7fe0", "#3fa04a", "#8f5426", "#9c46cc", "#d64242", "#3a3a5c"];
export const OUTFIT_COLORS = ["#d94a3c", "#3d7ee0", "#46ad55", "#f0b43a", "#8f5ad6", "#ef7fb4", "#2fb5b8", "#eef0f4"];
export const CAPE_COLORS = ["", "#c8323e", "#2f56c8", "#eef0f6", "#7a3cc0", "#f0b43a", "#2f9c5c"];

// Extra colours, capes and hats sold in the Toolkit Shop (indices continue after the free ones).
export const PREMIUM_OUTFIT_COLORS: [string, string][] = [["Midnight", "#2c2f4a"], ["Royal Gold", "#d9a521"], ["Forest", "#2f6b3a"], ["Rose", "#f2a7bd"], ["Sky", "#92d4f2"]];
export const PREMIUM_HAIR_COLORS: [string, string][] = [["Silver", "#c4ccdc"], ["Sunset", "#ff8a5c"], ["Mint", "#8ee8c0"]];
export const PREMIUM_CAPES: [string, string][] = [["Starry", "#3a3a8a"], ["Phoenix", "#ff6a3c"]];
export const PREMIUM_HATS = ["Leaf crown", "Pirate hat"];
const OUTFIT_ALL = [...OUTFIT_COLORS, ...PREMIUM_OUTFIT_COLORS.map((p) => p[1])];
const HAIR_ALL = [...HAIR_COLORS, ...PREMIUM_HAIR_COLORS.map((p) => p[1])];
const CAPE_ALL = [...CAPE_COLORS, ...PREMIUM_CAPES.map((p) => p[1])];

export const HAIR_STYLES = ["Short", "Long", "Spiky", "Bun", "Twin tails", "Bob"];
export const OUTFIT_STYLES = ["Tunic", "Robe", "Dress", "Armor", "Hoodie"];
export const ACCESSORIES = ["None", "Wizard hat", "Crown", "Headband", "Flower", "Cap", "Halo"];
export const CAPE_NAMES = ["None", "Red", "Blue", "White", "Purple", "Gold", "Green"];

export const DEFAULT_LOOK: Look = { skin: 2, hair: 0, hairColor: 1, eyes: 0, outfitStyle: 0, outfit: 1, accessory: 0, cape: 0 };
export const NO_GEAR: Gear = { boots: 0, armor: 0 };

export const PW = 18; // frame width
export const PH = 24; // frame height
export const FEET = 23; // y of the ground line under the feet
const OX = 1; // templates are 16 wide, centred in the frame
const OY = 3;
export const OUTLINE = "#1a1620";

// ---------------------------------------------------------------- colour helpers
export function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("")}`;
}
function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// ---------------------------------------------------------------- templates (16 wide)
// o outline · s skin · S skin shade · E pupil · e iris · r blush · M mouth
// h hair · H hair shade · L hair light · c cloth · C cloth shade · k cloth light · a sleeve
// q belt · p legs · b boot · B boot shade · x cape · X cape shade · '.' nothing
type Rows = string[];

const FACE: Record<"down" | "up" | "side", Rows> = {
  down: [
    "................",
    "................",
    "....ssssssss....",
    "..ssssssssssss..",
    ".ssssssssssssss.",
    ".ssssssssssssss.",
    ".ssssssssssssss.",
    ".ssssssssssssss.",
    ".ssssssssssssss.",
    ".ssssEssssEssss.",
    ".ssrsessssesrss.",
    ".SsssssMMsssssS.",
    "..SSssssssssSS..",
  ],
  up: [
    "................",
    "................",
    "....ssssssss....",
    "..ssssssssssss..",
    ".ssssssssssssss.",
    ".ssssssssssssss.",
    ".ssssssssssssss.",
    ".ssssssssssssss.",
    ".ssssssssssssss.",
    ".ssssssssssssss.",
    ".ssssssssssssss.",
    ".SssssssssssssS.",
    "..SSSSSSSSSSSS..",
  ],
  side: [
    "................",
    "................",
    "....ssssssss....",
    "..sssssssssss...",
    ".sssssssssssss..",
    ".ssssssssssssss.",
    ".ssssssssssssss.",
    ".ssssssssssssss.",
    ".ssssssssssssss.",
    ".ssssssssssEsss.",
    ".ssssssssrsesss.",
    ".SsssssssssMss..",
    "..SSssssssss....",
  ],
};

const HAIR: Record<"down" | "up" | "side", Rows> = {
  down: [
    "................",
    "................",
    "....hhhhhhhh....",
    "..hhhhLLhhhhhh..",
    ".hhhhLhhhhhhhhh.",
    ".hhhhhhhhhhhhhh.",
    ".hhhhhhhhhhhhhh.",
    ".hHhhHhhhhHhhHh.",
    ".hH.HH.HH.HH.Hh.",
    ".h............h.",
  ],
  up: [
    "................",
    "................",
    "....hhhhhhhh....",
    "..hhhhhLLhhhhh..",
    ".hhhhhLhhhhhhhh.",
    ".hhhhhhhhhhhhhh.",
    ".hhhhhhhhhhhhhh.",
    ".hhhhhhhhhhhhhh.",
    ".hhhhhhhhhhhhhh.",
    ".hhhhhhhhhhhhhh.",
    ".hHhhhhhhhhhhHh.",
    ".HhHhhhhhhhhHhH.",
    "..HHHHHHHHHHHH..",
  ],
  side: [
    "................",
    "................",
    "....hhhhhhhh....",
    "..hhhhhLLhhhh...",
    ".hhhhhLhhhhhhh..",
    ".hhhhhhhhhhhhhh.",
    ".hhhhhhhhhhhhhh.",
    ".hhhhhhhhHhHhHh.",
    ".hhhhhhhH.H.H.H.",
    ".hhhhhH.........",
    ".hhhhH..........",
    ".HhhH...........",
    "..HH............",
  ],
};

// Extra hair per style, painted over the base cut. Back layers sit behind the body.
const STYLE_FRONT: Record<number, Partial<Record<"down" | "up" | "side", Rows>>> = {
  2: {
    down: ["...h..h..h..h...", "..hh.hhLhhh.hh..", "..hhhhhhhhhhhh.."],
    up: ["...h..h..h..h...", "..hh.hhLhhh.hh..", "..hhhhhhhhhhhh.."],
    side: ["....h..h..h.....", "...hh.hhLhh.....", "..hhhhhhhhhh...."],
  },
  3: {
    down: [".....hhhhhh.....", "....hhLLhhhh....", ".....hhhhhh....."],
    up: [".....hhhhhh.....", "....hhLLhhhh....", ".....hhhhhh....."],
    side: ["..hhhhh.........", ".hhLLhhh........", "..hhhhh........."],
  },
  5: {
    down: ["", "", "", "", "", "", "", "", "", ".hh..........hh.", ".hH..........Hh.", ".HH..........HH.", "..H..........H.."],
    side: ["", "", "", "", "", "", "", "", "", ".hhhhhh.........", ".hhhhhH.........", ".hhhhHH.........", "..HHHH.........."],
  },
};
const STYLE_BACK: Record<number, Partial<Record<"down" | "up" | "side", Rows>>> = {
  1: {
    down: ["", "", "", "", "", "", "", "", "", "hh............hh", "hh............hh", "hH............Hh", "hH............Hh", "hH............Hh", "Hh............hH", ".H............H."],
    up: ["", "", "", "", "", "", "", "", "", "", "", "", ".hhhhhhhhhhhhhh.", ".hhhhhhhhhhhhhh.", ".hHhhhhhhhhhhHh.", ".HhHhhhhhhhHhHH.", "..HH.HHHHHH.HH.."],
    side: ["", "", "", "", "", "", "", "", "", "hhh.............", "hhh.............", "hHh.............", "hhH.............", "HhH.............", ".HH............."],
  },
  4: {
    down: ["", "", "", "", "", "", "hh............hh", "hh............hh", "hL............Lh", "hh............hh", "hH............Hh", ".H............H.", ".H............H."],
    up: ["", "", "", "", "", "", "hh............hh", "hh............hh", "hh............hh", "hh............hh", "hH............Hh", ".H............H.", ".H............H."],
    side: ["", "", "", "", "", "", "hh..............", "hh..............", "hL..............", "hh..............", "hH..............", ".H..............", ".H.............."],
  },
};

// Body rows 13..20: idle plus two walking frames per facing.
const BODY: Record<"down" | "up" | "side", Rows[]> = {
  down: [
    [
      "...acccccccca...",
      "..aacckkkkccaa..",
      "..ssCqqqqqqCss..",
      "....CccccccC....",
      "....pppppppp....",
      "....ppp..ppp....",
      "....bbb..bbb....",
      "................",
    ],
    [
      "...acccccccca...",
      "..aacckkkkccaa..",
      "..ssCqqqqqqCss..",
      "....CccccccC....",
      "....pppppppp....",
      "....bbb..ppp....",
      ".........bbb....",
      "................",
    ],
    [
      "...acccccccca...",
      "..aacckkkkccaa..",
      "..ssCqqqqqqCss..",
      "....CccccccC....",
      "....pppppppp....",
      "....ppp..bbb....",
      "....bbb.........",
      "................",
    ],
  ],
  up: [
    [
      "...acccccccca...",
      "..aaccccccccaa..",
      "..ssCqqqqqqCss..",
      "....CccccccC....",
      "....pppppppp....",
      "....ppp..ppp....",
      "....bbb..bbb....",
      "................",
    ],
    [
      "...acccccccca...",
      "..aaccccccccaa..",
      "..ssCqqqqqqCss..",
      "....CccccccC....",
      "....pppppppp....",
      "....bbb..ppp....",
      ".........bbb....",
      "................",
    ],
    [
      "...acccccccca...",
      "..aaccccccccaa..",
      "..ssCqqqqqqCss..",
      "....CccccccC....",
      "....pppppppp....",
      "....ppp..bbb....",
      "....bbb.........",
      "................",
    ],
  ],
  side: [
    [
      ".....ccccccc....",
      ".....cCaakcc....",
      ".....Cqssqqq....",
      ".....Cccccc.....",
      "......pppp......",
      "......pppp......",
      "......bbbbb.....",
      "................",
    ],
    [
      ".....ccccccc....",
      ".....cCaakcc....",
      "......qssqqq....",
      ".....Cccccc.....",
      ".....pp..pp.....",
      "....pp....pp....",
      "....bb....bbb...",
      "................",
    ],
    [
      ".....ccccccc....",
      ".....cCcaakc....",
      ".....Cqqqssq....",
      ".....Cccccc.....",
      "......pppp......",
      "......ppbbb.....",
      "......bb........",
      "................",
    ],
  ],
};

const HATS: Record<number, Rows> = {
  1: [
    "........kk......",
    ".......kccc.....",
    "......cccccc....",
    ".....cccqcccc...",
    "....cccccccccc..",
    "..ccccccccccccc.",
    ".CCCCCCCCCCCCCCC",
  ],
  2: ["", "...q..q..q..q...", "...qq.qq.qq.qq..", "...qqqqqrqqqqq..", "...qqqqqqqqqqq.."],
  3: ["", "", "", "", "", "", ".xxxxxxxxxxxxxx.", ".XXXXXXXXXXXXXX."],
  4: ["", "", "", "...........r.r..", "............q...", "...........r.r.."],
  5: ["", "", "....cccccccc....", "..cccckkcccccc..", ".cccccccccccccc.", ".CCCCCCCCCCCCCC.", "CCCC........CCCC"],
  6: ["....qqqqqqqq....", "...q........q...", "....qqqqqqqq...."],
  7: ["", "", "..g.g..g..g.g...", ".gggGgggggGggg..", ".GgggrgggrgggG..", "................"],
  8: ["", ".....kkkkkk.....", "...pppppppppp...", "..ppppwppwpppp..", ".PPPPPPPPPPPPPP.", "PPP..........PPP"],
};

// ---------------------------------------------------------------- composition
export interface Pixels {
  w: number;
  h: number;
  data: Uint8ClampedArray;
}

function blank(): Pixels {
  return { w: PW, h: PH, data: new Uint8ClampedArray(PW * PH * 4) };
}

function put(px: Pixels, x: number, y: number, hex: string) {
  if (x < 0 || y < 0 || x >= px.w || y >= px.h) return;
  const [r, g, b] = rgb(hex);
  const i = (y * px.w + x) * 4;
  px.data[i] = r;
  px.data[i + 1] = g;
  px.data[i + 2] = b;
  px.data[i + 3] = 255;
}
function opaque(px: Pixels, x: number, y: number) {
  return x >= 0 && y >= 0 && x < px.w && y < px.h && px.data[(y * px.w + x) * 4 + 3] > 0;
}

function stamp(px: Pixels, rows: Rows, y0: number, pal: Record<string, string>, mirror: boolean) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === "." || ch === " ") continue;
      const col = pal[ch];
      if (!col) continue;
      const x = mirror ? 15 - i : i;
      put(px, OX + x, OY + y0 + j, col);
    }
  });
}

function outline(px: Pixels) {
  const marks: [number, number][] = [];
  for (let y = 0; y < px.h; y++)
    for (let x = 0; x < px.w; x++)
      if (!opaque(px, x, y) && (opaque(px, x - 1, y) || opaque(px, x + 1, y) || opaque(px, x, y - 1) || opaque(px, x, y + 1))) marks.push([x, y]);
  for (const [x, y] of marks) put(px, x, y, OUTLINE);
}

export const ARMOR_NAMES = ["", "Leather Armor", "Knight Armor"];
export const BOOT_NAMES = ["", "Swift Boots", "Wind Boots"];

/** Paint one frame. frame: 0 idle, 1 and 2 are walking steps. */
export function paintHero(look: Look, gear: Gear, dir: Dir, frame: number): Pixels {
  const px = blank();
  const view: "down" | "up" | "side" = dir === "left" || dir === "right" ? "side" : dir;
  const mirror = dir === "left";
  const [skin, skinD] = SKIN[look.skin % SKIN.length];
  const hc = HAIR_ALL[look.hairColor % HAIR_ALL.length];
  const oc = OUTFIT_ALL[look.outfit % OUTFIT_ALL.length];
  const style = look.outfitStyle % OUTFIT_STYLES.length;
  const hairStyle = look.hair % HAIR_STYLES.length;
  const cape = CAPE_ALL[look.cape % CAPE_ALL.length];
  const eye = EYE_COLORS[look.eyes % EYE_COLORS.length];

  let cloth = oc;
  let clothD = shade(oc, -0.28);
  let clothL = shade(oc, 0.3);
  let sleeve = oc;
  let belt = "#6a3d22";
  if (style === 3) {
    cloth = "#c7d0dc";
    clothD = "#8e98ac";
    clothL = oc;
    sleeve = "#a8b2c4";
  }
  if (gear.armor === 1) {
    cloth = "#9a6438";
    clothD = "#6e4224";
    clothL = "#c08a52";
    belt = "#4a2a16";
  } else if (gear.armor >= 2) {
    cloth = "#c4ccd8";
    clothD = "#7e889c";
    clothL = "#f0c43c";
    sleeve = "#a4aec0";
    belt = "#f0c43c";
  }
  const pants = style === 2 ? skin : style === 4 ? "#3a4166" : "#3d4a7a";
  const boots = gear.boots >= 2 ? ["#eef2f8", "#f0c43c"] : gear.boots === 1 ? ["#2f9c78", "#1f6e54"] : ["#6c3c22", "#4a2814"];
  const pal: Record<string, string> = {
    o: OUTLINE, s: skin, S: skinD, E: OUTLINE, e: eye, r: "#f29aa0", M: "#9c3a3a",
    h: hc, H: shade(hc, -0.3), L: shade(hc, 0.38),
    c: cloth, C: clothD, k: clothL, a: sleeve, q: belt, p: pants, b: boots[0], B: boots[1],
    x: cape || oc, X: shade(cape || oc, -0.3),
  };

  // cape behind everything (peeks out at the sides)
  if (cape && view !== "up") {
    const capeRows = view === "side" ? ["...xxx..........", "...xxxx.........", "...xXxx.........", "...xxXx.........", "...XXXX........."] : ["..xxxxxxxxxxxx..", ".xxxxxxxxxxxxxx.", ".xXxxxxxxxxxxXx.", ".xxXxxxxxxxxXxx.", ".XXXX......XXXX."];
    stamp(px, capeRows, 13, pal, mirror);
  }
  // hair that hangs behind the body
  const back = STYLE_BACK[hairStyle]?.[view];
  if (back && view !== "up") stamp(px, back, 0, pal, mirror);

  // body
  let body = BODY[view][frame % 3].slice();
  if (style === 1) {
    // robe: long cloth covering the legs, feet peeking out
    body = view === "side"
      ? [body[0], body[1], body[2], ".....Ccccccc....", ".....cccccccc...", ".....Ccccccc....", "......bb.bbb....", body[7]]
      : [body[0], body[1], body[2], "...cCcccccccCc..", "...cccckkccccc..", "...CcccccccccC..", frame === 1 ? ".........bbb...." : frame === 2 ? "....bbb........." : "....bbb..bbb....", body[7]];
  } else if (style === 2) {
    // dress: a flared skirt
    body = view === "side"
      ? [body[0], body[1], body[2], ".....cccccccc...", "....Ccccccccc...", body[5], body[6], body[7]]
      : [body[0], body[1], body[2].replace(/q/g, "k"), "...cccccccccc...", "..CcccccccccccC.", body[5], body[6], body[7]];
  } else if (style === 4) {
    // hoodie: a front pocket and drawstrings
    if (view === "down") body = [body[0], "..aackcckcccaa..", "..ssCCCCCCCCss..", body[3], body[4], body[5], body[6], body[7]];
  }
  if (gear.boots > 0) {
    // taller boots: the lowest leg row becomes boot cuffs
    body = body.map((row, j) => (j === 5 ? row.replace(/p/g, "B") : row));
  }
  stamp(px, body, 13, pal, mirror);
  if (gear.armor >= 1 && view !== "side") {
    // shoulder pads
    const pad = gear.armor >= 2 ? "C" : "k";
    stamp(px, [`..${pad}${pad}..........${pad}${pad}..`], 13, pal, false);
  }
  if (cape && view === "up") {
    stamp(px, ["...xxxxxxxxxx...", "..xxxxxxxxxxxx..", "..xXxxxxxxxxXx..", "..xxXxxxxxxXxx..", "..XXXXXXXXXXXX.."], 13, pal, false);
  }

  // head, hair, face
  stamp(px, FACE[view], 0, pal, mirror);
  stamp(px, HAIR[view], 0, pal, mirror);
  const front = STYLE_FRONT[hairStyle]?.[view];
  if (front) stamp(px, front, 0, pal, mirror);
  if (back && view === "up") stamp(px, back, 0, pal, false);

  // hat / accessory
  const acc = look.accessory % (ACCESSORIES.length + PREMIUM_HATS.length);
  const hat = HATS[acc];
  if (hat) {
    const hatPal: Record<string, string> = {
      c: acc === 1 ? shade(oc === "#eef0f4" ? "#7a3cc0" : oc, -0.1) : shade(oc, -0.08),
      C: acc === 1 ? shade(oc === "#eef0f4" ? "#7a3cc0" : oc, -0.4) : shade(oc, -0.35),
      k: "#f0c43c", q: "#f0c43c", r: acc === 4 ? "#f27fb4" : "#e04a3c", x: "#e04a3c", X: "#9c2a2a",
      g: "#5cc45a", G: "#2f8a3c", p: "#2a2a36", P: "#16161e", w: "#eef0f6",
    };
    const y0 = acc === 1 ? -4 : acc === 3 ? 0 : acc === 6 ? -1 : acc === 2 ? -2 : 0;
    stamp(px, hat, y0 + 2, hatPal, mirror);
  }
  outline(px);
  return px;
}

// ---------------------------------------------------------------- held weapons (our own art)
// 'o' outline, 'w' blade, 'W' blade shade, 'g' guard, 'G' gold, 'h' handle, 'm' magic gem
export const WEAPON_ART: Record<string, Rows> = {
  sword: ["..o..", ".owo.", ".owo.", ".owo.", ".oWo.", ".oWo.", ".oWo.", "ogggo", ".oho.", ".oGo.", "..o.."],
  sword2: ["..o..", ".owo.", "owwWo", "owwWo", "owwWo", "owwWo", "owwWo", "owwWo", "oGGGGo", ".oho.", ".oho.", ".oGo.", "..o.."],
  bow: ["..oo..", ".ohho.", "oh..o.", "oh..o.", "oh..o.", "oh..o.", "oh..o.", "oh..o.", "oh..o.", ".ohho.", "..oo.."],
  staff: [".omo.", "ommmo", ".omo.", ".oho.", ".oho.", ".oho.", ".oho.", ".oho.", ".oho.", ".oho.", "..o.."],
};
export function weaponPalette(kind: string, level: number): Record<string, string> {
  if (kind === "staff") {
    const gem = level >= 3 ? "#f8e858" : level === 2 ? "#ff7a3c" : "#7ad8ff";
    return { o: OUTLINE, h: "#9a6438", m: gem, G: "#f0c43c" };
  }
  if (kind === "bow") return { o: OUTLINE, h: "#b0743e" };
  return { o: OUTLINE, w: level >= 2 ? "#e8f0fa" : "#d8dee8", W: level >= 2 ? "#a8b8d0" : "#9aa2b0", g: level >= 2 ? "#f0c43c" : "#8a5a34", G: "#f0c43c", h: "#6c3c22" };
}

export function paintWeapon(kind: string, level: number): Pixels {
  const rows = WEAPON_ART[kind] ?? WEAPON_ART.sword;
  const w = Math.max(...rows.map((r) => r.length));
  const px: Pixels = { w, h: rows.length, data: new Uint8ClampedArray(w * rows.length * 4) };
  const pal = weaponPalette(kind, level);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = pal[row[x]];
      if (col) put(px, x, y, col);
    }
  });
  return px;
}
