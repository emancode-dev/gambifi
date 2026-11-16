// Checks every story quest: references exist, items are in the bag when needed (at every intensity),
// every prop and person the story uses can be reached from the door, and nothing overlaps.
// Run: npm run validate

import { PATHWAYS } from "@/content/pathways";
import { roomsFor } from "@/content/quests";
import { isWallProp, propFoot } from "@/game/render/props";
import { INTENSITY_RANK, type Intensity, type RoomDef } from "@/game/engine/types";

let problems = 0;
const bad = (r: RoomDef, msg: string) => {
  problems++;
  console.log(`x ${r.levelId} (${r.house}): ${msg}`);
};

function check(r: RoomDef) {
  const ids = new Set<string>();
  for (const p of r.props) {
    if (ids.has(p.id)) bad(r, `duplicate prop id ${p.id}`);
    ids.add(p.id);
  }
  const items = new Set(r.items.map((i) => i.id));
  const npcs = new Set(r.npcs.map((n) => n.key));
  const props = new Map(r.props.map((p) => [p.id, p]));

  // collision grid, the same as the room scene builds
  const W = r.cols;
  const H = r.rows;
  const solid = new Uint8Array(W * H);
  const set = (x: number, y: number) => {
    if (x >= 0 && y >= 0 && x < W && y < H) solid[y * W + x] = 1;
  };
  const isSolid = (x: number, y: number) => x < 0 || y < 0 || x >= W || y >= H || solid[y * W + x] === 1;
  for (let x = 0; x < W; x++) set(x, 0), set(x, 1), set(x, H - 1);
  for (let y = 0; y < H; y++) set(0, y), set(W - 1, y);
  const exitX = Math.floor(W / 2);
  solid[(H - 1) * W + exitX] = 0;
  const occupied = new Map<number, string>();
  for (const p of r.props) {
    if (isWallProp(p.kind) || p.ty <= 1) continue;
    const [w, h] = propFoot(p.kind);
    for (let j = p.ty; j < p.ty + Math.max(1, h); j++)
      for (let i = p.tx; i < p.tx + w; i++) {
        if (i <= 0 || j <= 1 || i >= W - 1 || j >= H - 1) bad(r, `prop ${p.id} sits in a wall at ${i},${j}`);
        const k = j * W + i;
        if (occupied.has(k)) bad(r, `props ${occupied.get(k)} and ${p.id} overlap at ${i},${j}`);
        occupied.set(k, p.id);
        set(i, j);
      }
  }
  for (const n of r.npcs) {
    const k = n.ty * W + n.tx;
    if (occupied.has(k)) bad(r, `npc ${n.key} stands on ${occupied.get(k)}`);
    set(n.tx, n.ty);
  }

  // which tiles can you walk to from the door?
  const seen = new Uint8Array(W * H);
  const q = [(H - 1) * W + exitX];
  seen[q[0]] = 1;
  for (let i = 0; i < q.length; i++) {
    const x = q[i] % W;
    const y = Math.floor(q[i] / W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (isSolid(nx, ny) || seen[ny * W + nx]) continue;
      seen[ny * W + nx] = 1;
      q.push(ny * W + nx);
    }
  }
  const reach = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && seen[y * W + x] === 1;
  const ringReachable = (x: number, y: number, w: number, h: number) => {
    for (let i = x; i < x + w; i++) if (reach(i, y - 1) || reach(i, y + h)) return true;
    for (let j = y; j < y + h; j++) if (reach(x - 1, j) || reach(x + w, j)) return true;
    return false;
  };
  const propReachable = (id: string) => {
    const p = props.get(id)!;
    const [w, h] = propFoot(p.kind);
    if (isWallProp(p.kind) || p.ty <= 1) return Array.from({ length: Math.max(1, w) }, (_, i) => reach(p.tx + i, 2)).some(Boolean);
    return ringReachable(p.tx, p.ty, w, Math.max(1, h));
  };
  const npcReachable = (key: string) => {
    const n = r.npcs.find((x) => x.key === key)!;
    return ringReachable(n.tx, n.ty, 1, 1);
  };

  for (const s of r.steps) {
    const needProp = (id?: string) => {
      if (!id) return;
      if (!props.has(id)) bad(r, `step ${s.id} uses missing prop ${id}`);
      else if (!propReachable(id)) bad(r, `step ${s.id}: prop ${id} can't be reached`);
    };
    const needItem = (id?: string) => {
      if (id && !items.has(id)) bad(r, `step ${s.id} uses missing item ${id}`);
    };
    const needNpc = (key?: string) => {
      if (!key) return;
      if (!npcs.has(key)) bad(r, `step ${s.id} talks to missing npc ${key}`);
      else if (!npcReachable(key)) bad(r, `step ${s.id}: npc ${key} can't be reached`);
    };
    if (s.kind === "find") needProp(s.at), needItem(s.gives);
    if (s.kind === "use") needProp(s.on), needItem(s.item), needItem(s.gives);
    if (s.kind === "combine") needItem(s.a), needItem(s.b), needItem(s.makes);
    if (s.kind === "talk") needNpc(s.npc), needItem(s.wants), needItem(s.gives);
    if (s.kind === "puzzle") needProp(s.at), needItem(s.gives);
    if (s.kind === "choice") needProp(s.at), needNpc(s.npc), needItem(s.gives);
    if (s.kind === "choice" && !s.at && !s.npc) bad(r, `choice ${s.id} has nowhere to happen`);
    if (s.kind === "fight") {
      needItem(s.gives);
      if (s.foes.length < 2) bad(r, `fight ${s.id} needs at least 2 opponents`);
      for (const f of s.foes) if (!reach(f.tx, f.ty)) bad(r, `fight ${s.id}: ${f.kind} at ${f.tx},${f.ty} isn't on open floor`);
    }
    if (s.kind === "chase") {
      needItem(s.gives);
      if (!reach(s.from[0], s.from[1])) bad(r, `chase ${s.id} starts somewhere you can't reach`);
    }
    if (s.kind === "puzzle" && s.puzzle.type === "sequence") {
      const p = s.puzzle;
      if (p.order.some((i) => i >= p.buttons.length)) bad(r, `sequence ${s.id} order out of range`);
    }
    if (s.kind === "puzzle" && s.puzzle.type === "dial") {
      const p = s.puzzle;
      const labels = p.labels ?? ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
      if ([...p.code].some((ch) => !labels.includes(ch))) bad(r, `dial ${s.id} code can't be typed`);
    }
  }

  // the bag must hold what each step needs, at every intensity
  for (const level of ["gentle", "standard", "challenge"] as Intensity[]) {
    const bag = new Set<string>();
    for (const s of r.steps.filter((x) => !x.minIntensity || INTENSITY_RANK[x.minIntensity] <= INTENSITY_RANK[level])) {
      if (s.kind === "use" && !bag.has(s.item)) bad(r, `[${level}] step ${s.id} needs ${s.item} before it's found`);
      if (s.kind === "combine" && (!bag.has(s.a) || !bag.has(s.b))) bad(r, `[${level}] step ${s.id} needs ${s.a} and ${s.b}`);
      if (s.kind === "talk" && s.wants && !bag.has(s.wants)) bad(r, `[${level}] step ${s.id} wants ${s.wants} before it's found`);
      if (s.kind === "find") bag.add(s.gives);
      if (s.kind === "use") {
        if (!s.keep) bag.delete(s.item);
        if (s.gives) bag.add(s.gives);
      }
      if (s.kind === "combine") bag.delete(s.a), bag.delete(s.b), bag.add(s.makes);
      if (s.kind === "talk") {
        if (s.wants) bag.delete(s.wants);
        if (s.gives) bag.add(s.gives);
      }
      if ((s.kind === "puzzle" || s.kind === "choice" || s.kind === "fight" || s.kind === "chase") && s.gives) bag.add(s.gives);
    }
  }
  if (r.steps.length < 3) bad(r, "fewer than 3 steps");
  const kinds = new Set(r.steps.map((s) => s.kind));
  if (kinds.size < 3) bad(r, `only ${kinds.size} kinds of step`);
  if (JSON.stringify(r).includes("—")) bad(r, "contains an em dash");
  if (r.dark && !r.steps.some((s) => s.kind === "find" && s.gives === r.dark!.torch)) bad(r, `dark room, but nothing gives the torch ${r.dark.torch}`);
}

/** The thing a quest is mostly about, so no two quests in a world feel the same. */
function mechanic(r: RoomDef): string {
  if (r.dark) return "dark room";
  for (const s of r.steps) if (s.kind === "fight" || s.kind === "chase") return s.kind;
  for (const s of r.steps) if (s.kind === "puzzle" && ["cook", "jigsaw", "seek", "care", "heal", "fib"].includes(s.puzzle.type)) return s.puzzle.type;
  return "repair";
}

/** Hand-written worlds keep the chatting short and every quest different. */
function checkWorld(rooms: RoomDef[]) {
  const seen = new Map<string, string>();
  for (const r of rooms) {
    const m = mechanic(r);
    if (seen.has(m)) bad(r, `plays like ${seen.get(m)} (both are "${m}")`);
    seen.set(m, r.levelId);
    if (r.intro.length > 2) bad(r, `intro has ${r.intro.length} lines (keep it to 2)`);
    for (const s of r.steps) if (s.kind === "talk" && s.lines.length > 2) bad(r, `talk ${s.id} has ${s.lines.length} lines (keep it to 2)`);
  }
}

let rooms = 0;
for (const p of PATHWAYS) {
  const list = roomsFor(p.id);
  for (const r of list) {
    check(r);
    rooms++;
  }
  if (p.playable) checkWorld(list);
}
console.log(problems ? `\n${problems} problem(s) in ${rooms} quests.` : `All ${rooms} quests look good.`);
process.exit(problems ? 1 : 0);
