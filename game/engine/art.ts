// Sprite sheets from the Ninja Adventure pack (CC0), loaded once and recoloured per world so each
// place gets its own palette. Every sheet is turned into a canvas so recolouring and blitting are cheap.

export type Sheet = HTMLCanvasElement;

const URLS = {
  floor: "/art/tiles/floor.png",
  water: "/art/tiles/water.png",
  nature: "/art/tiles/nature.png",
  house: "/art/tiles/house.png",
  relief: "/art/tiles/relief.png",
  element: "/art/tiles/element.png",
  camp: "/art/tiles/camp.png",
  towers: "/art/tiles/towers.png",
  dungeon: "/art/tiles/dungeon.png",
  desert: "/art/tiles/desert.png",
  floorDetail: "/art/tiles/floor-detail.png",
  interior: "/art/tiles/interior.png",
  interiorFloor: "/art/tiles/interior-floor.png",
  interiorWall: "/art/tiles/interior-wall.png",
  interiorElements: "/art/tiles/interior-elements.png",
  boat: "/art/tiles/boat.png",
  sail: "/art/tiles/sail.png",
  lizard: "/art/mob/lizard.png",
  beast: "/art/mob/beast.png",
  dragon: "/art/mob/dragon.png",
  fish: "/art/mob/fish.png",
  bat: "/art/mob/bat.png",
  spider: "/art/mob/spider.png",
  flam: "/art/mob/flam.png",
  snake: "/art/mob/snake.png",
  slime: "/art/mob/slime.png",
  spirit: "/art/mob/spirit.png",
  mushroom: "/art/mob/mushroom.png",
  thief: "/art/mob/thief.png",
  cat: "/art/mob/cat.png",
  dog: "/art/mob/dog.png",
  chicken: "/art/mob/chicken.png",
  owl: "/art/mob/owl.png",
  parrot: "/art/mob/parrot.png",
  zombie: "/art/mob/zombie.png",
  skeleton: "/art/mob/skeleton.png",
  knight: "/art/mob/knight.png",
  gladiator: "/art/mob/gladiator.png",
  boar: "/art/mob/boar.png",
  horseSide: "/art/mob/horse-side.png",
  horseFront: "/art/mob/horse-front.png",
  cow: "/art/mob/cow.png",
  pig: "/art/mob/pig.png",
  fox: "/art/mob/fox.png",
  wolf: "/art/mob/wolf.png",
  lion: "/art/mob/lion.png",
  flagRed: "/art/fx/flag-red.png",
  flagBlue: "/art/fx/flag-blue.png",
  flagYellow: "/art/fx/flag-yellow.png",
  slash: "/art/fx/slash.png",
  fireball: "/art/fx/fireball.png",
  energy: "/art/fx/energy.png",
  cannon: "/art/fx/cannon.png",
  thunder: "/art/fx/thunder.png",
  smoke: "/art/fx/smoke.png",
  snow: "/art/fx/snow.png",
  leaf: "/art/fx/leaf.png",
  leafPink: "/art/fx/leaf-pink.png",
  rain: "/art/fx/rain.png",
  spark: "/art/fx/spark.png",
  fire: "/art/fx/fire.png",
  arrow: "/art/gear/arrow.png",
  gemRed: "/art/items/gem-red.png",
  gemGreen: "/art/items/gem-green.png",
  gemYellow: "/art/items/gem-yellow.png",
  gemPurple: "/art/items/gem-purple.png",
  keyGold: "/art/items/key-gold.png",
  chest: "/art/items/chest.png",
} as const;

export type SheetName = keyof typeof URLS;

const sheets = new Map<string, Sheet>();
let loading: Promise<void> | null = null;

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, w);
  cv.height = Math.max(1, h);
  const c = cv.getContext("2d");
  if (c) c.imageSmoothingEnabled = false;
  return cv;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${url}`));
    img.src = url;
  });
}

/** Load every sheet once. Safe to call many times. */
export function loadArt(): Promise<void> {
  if (!loading) {
    loading = Promise.all(
      Object.entries(URLS).map(async ([name, url]) => {
        const img = await loadImage(url);
        const cv = makeCanvas(img.width, img.height);
        cv.getContext("2d")!.drawImage(img, 0, 0);
        sheets.set(name, cv);
      }),
    ).then(() => undefined);
    loading.catch(() => (loading = null));
  }
  return loading;
}

export function artReady() {
  return sheets.size === Object.keys(URLS).length;
}

/** Extra images (item icons and so on) loaded lazily by URL. */
const extra = new Map<string, HTMLImageElement>();
export function icon(url: string): HTMLImageElement | null {
  let img = extra.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    extra.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

// ---------------------------------------------------------------- grading
/** A world's colour grade: hue shift (degrees), saturation and lightness multipliers, an optional tint. */
export interface Grade {
  hue: number;
  sat: number;
  light: number;
  /** Mix toward this colour (r, g, b, amount 0..1). */
  tint?: [number, number, number, number];
  /** Turn blues into glowing lava. */
  lava?: boolean;
}

export const NEUTRAL: Grade = { hue: 0, sat: 1, light: 1 };

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return [h, s, l];
}
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

export function gradeKey(g: Grade) {
  return `${g.hue}|${g.sat}|${g.light}|${g.tint?.join(",") ?? ""}|${g.lava ? 1 : 0}`;
}

/** Recolour pixels in place. */
export function gradePixels(data: Uint8ClampedArray, g: Grade) {
  const lut = new Map<number, number>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    let out = lut.get(key);
    if (out === undefined) {
      let [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
      if (g.lava && h > 170 && h < 345 && s > 0.12 && l > 0.25) {
        // water to lava: light blues become yellow-white, deep blues become red-orange
        h = 8 + (l > 0.75 ? 40 : l > 0.6 ? 26 : 12);
        s = 0.95;
        l = Math.min(0.92, l * 0.95 + 0.04);
      } else {
        h += g.hue;
        s = Math.max(0, Math.min(1, s * g.sat));
        l = Math.max(0, Math.min(1, l * g.light));
      }
      let [r, gg, b] = hslToRgb(h, s, l);
      if (g.tint) {
        const [tr, tg, tb, a] = g.tint;
        r = Math.round(r + (tr - r) * a);
        gg = Math.round(gg + (tg - gg) * a);
        b = Math.round(b + (tb - b) * a);
      }
      out = (r << 16) | (gg << 8) | b;
      lut.set(key, out);
    }
    data[i] = (out >> 16) & 255;
    data[i + 1] = (out >> 8) & 255;
    data[i + 2] = out & 255;
  }
}

const graded = new Map<string, Sheet>();

/** The sheet recoloured with a grade (cached). */
export function sheet(name: SheetName, g: Grade = NEUTRAL): Sheet {
  const base = sheets.get(name);
  if (!base) return makeCanvas(1, 1);
  if (g === NEUTRAL || (g.hue === 0 && g.sat === 1 && g.light === 1 && !g.tint && !g.lava)) return base;
  const key = `${name}#${gradeKey(g)}`;
  let cv = graded.get(key);
  if (!cv) {
    cv = makeCanvas(base.width, base.height);
    const c = cv.getContext("2d")!;
    c.drawImage(base, 0, 0);
    const img = c.getImageData(0, 0, cv.width, cv.height);
    gradePixels(img.data, g);
    c.putImageData(img, 0, 0);
    graded.set(key, cv);
  }
  return cv;
}

/** Draw a rectangle of a sheet given in 16px tile units (fractions allowed). */
export function blitTiles(c: CanvasRenderingContext2D, s: Sheet, tx: number, ty: number, tw: number, th: number, dx: number, dy: number, flip = false) {
  const sx = Math.round(tx * 16);
  const sy = Math.round(ty * 16);
  const sw = Math.round(tw * 16);
  const sh = Math.round(th * 16);
  if (!flip) c.drawImage(s, sx, sy, sw, sh, Math.round(dx), Math.round(dy), sw, sh);
  else {
    c.save();
    c.translate(Math.round(dx) + sw, Math.round(dy));
    c.scale(-1, 1);
    c.drawImage(s, sx, sy, sw, sh, 0, 0, sw, sh);
    c.restore();
  }
}

/** Draw a pixel rectangle of a sheet. */
export function blit(c: CanvasRenderingContext2D, s: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, flip = false) {
  if (!flip) c.drawImage(s, sx, sy, sw, sh, Math.round(dx), Math.round(dy), sw, sh);
  else {
    c.save();
    c.translate(Math.round(dx) + sw, Math.round(dy));
    c.scale(-1, 1);
    c.drawImage(s, sx, sy, sw, sh, 0, 0, sw, sh);
    c.restore();
  }
}
