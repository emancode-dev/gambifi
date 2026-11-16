"use client";

// World 4 is an open snowy race park, no houses: all five race tracks are laid out on one snow field,
// joined by snow paths. Walk around on foot, step onto a start line and press E to race on that track.

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { GameStage, HudButton, TouchControls } from "@/components/game/GameStage";
import { ArtLoading } from "@/components/game/ArtLoading";
import { drawChar, type Dir } from "@/game/assets/chibi";
import { Input } from "@/game/engine/input";
import { artReady, loadArt } from "@/game/engine/art";
import { sfx } from "@/game/engine/audio";
import { drawDecor, type DecorId } from "@/game/render/tiles";
import { sign } from "@/game/render/draw";
import { drawPadlock } from "@/game/render/world-art";
import { dirOf, drawFlag, drawRider, paintTerrain, type Ground } from "@/game/render/pack-art";
import { buildRaceArt, RACE_SCALE, RACE_SKIN, type RaceArt } from "@/game/render/race-art";
import { RaceSim } from "@/game/scenes/race";
import { RACES } from "@/content/races";
import { effectiveLook, isLevelOpen } from "@/lib/state";
import { statsFrom } from "@/content/shop";

const ID = "pattern_discomfort";
const TRACK_COLS = 32;
const TRACK_ROWS = 20;
/** Where each track sits in the park (tiles). */
const SPOTS: [number, number][] = [[3, 4], [39, 4], [3, 27], [39, 27], [21, 50]];
const COLS = 74;
const ROWS = 74;
const ENTRANCE: [number, number] = [37, 72];

interface Track {
  sim: RaceSim;
  art: RaceArt;
  ox: number;
  oy: number;
  /** Start line, in park pixels. */
  sx: number;
  sy: number;
  angle: number;
}

function rng(seed: number) {
  let h = seed | 0;
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Paint the whole park once: snow, every track's road and lakes, snow paths, trees. */
function buildPark(intensity: "gentle" | "standard" | "challenge") {
  const tracks: Track[] = RACES.map((def, i) => {
    const sim = new RaceSim(def, intensity, []);
    const art = buildRaceArt(sim);
    const [tx, ty] = SPOTS[i];
    const p = sim.track[0];
    return { sim, art, ox: tx * 16, oy: ty * 16, sx: tx * 16 + p.x * RACE_SCALE, sy: ty * 16 + p.y * RACE_SCALE, angle: Math.atan2(-p.nx, p.ny) };
  });
  const kinds = new Array<Ground>(COLS * ROWS).fill(0);
  // snow paths from the entrance to every start line
  const path = (ax: number, ay: number, bx: number, by: number) => {
    for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) for (const w of [0, 1]) kinds[(ay + w) * COLS + x] = 1;
    for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) for (const w of [0, 1]) kinds[y * COLS + bx + w] = 1;
  };
  tracks.forEach((t) => path(ENTRANCE[0], ENTRANCE[1] - 1, Math.floor(t.sx / 16), Math.floor(t.sy / 16) + 2));
  // the tracks themselves
  tracks.forEach((t, i) => {
    const [tx, ty] = SPOTS[i];
    for (let y = 0; y < TRACK_ROWS; y++) for (let x = 0; x < TRACK_COLS; x++) if (t.art.kinds[y * TRACK_COLS + x]) kinds[(ty + y) * COLS + tx + x] = t.art.kinds[y * TRACK_COLS + x];
  });
  const ground = paintTerrain(COLS, ROWS, (x, y) => kinds[y * COLS + x], RACE_SKIN);
  // trees and snowy bits between the tracks
  const inTrack = (x: number, y: number) => SPOTS.some(([tx, ty]) => x >= tx - 1 && x < tx + TRACK_COLS + 1 && y >= ty - 1 && y < ty + TRACK_ROWS + 1);
  const rand = rng(404);
  const decor: { id: DecorId; x: number; y: number; flip: boolean }[] = [];
  const trees: DecorId[] = ["tSnowPine", "tSnowPine2", "tSnowRound"];
  const small: DecorId[] = ["snowball", "frostGrass", "crystal", "rockTeal"];
  for (let y = 1; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      if (inTrack(x, y) || kinds[y * COLS + x] !== 0) continue;
      const r = rand();
      // a light scattering between the tracks, with room to walk
      const px = x * 16 + 8;
      const py = y * 16 + 14;
      const roomy = !decor.some((d) => Math.abs(d.x - px) < 56 && Math.abs(d.y - py) < 48);
      if (r < 0.04 && roomy) decor.push({ id: trees[Math.floor(rand() * trees.length)], x: px, y: py, flip: rand() < 0.5 });
      else if (r < 0.07 && roomy) decor.push({ id: small[Math.floor(rand() * small.length)], x: px, y: py, flip: false });
    }
  tracks.forEach((t) => t.art.decor.forEach((d) => decor.push({ ...d, x: d.x + t.ox, y: d.y + t.oy })));
  return { tracks, kinds, ground, decor };
}

export function RacePark({ party = null }: { party?: string | null }) {
  const { state } = useGame();
  const router = useRouter();
  const input = useMemo(() => new Input(), []);
  const look = effectiveLook(state);
  const still = state.settings.reducedMotion;
  const speed = 76 * statsFrom(state.inv).speed;
  const [art, setArt] = useState(artReady());
  const park = useRef<ReturnType<typeof buildPark> | null>(null);
  const me = useRef({ x: ENTRANCE[0] * 16 + 8, y: (ENTRANCE[1] - 2) * 16, dir: "up" as Dir, walk: 0, moving: false });
  const [near, setNear] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!art) loadArt().then(() => setArt(true), () => setArt(true));
  }, [art]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(id);
  }, [toast]);

  const status = (n: number) => {
    const p = state.progress[`${ID}-${n}`]?.status;
    return p === "completed" ? "completed" : p === "skipped" ? "skipped" : isLevelOpen(state, ID, n) ? "open" : "locked";
  };

  const ensure = () => {
    if (park.current) return park.current;
    park.current = buildPark(state.settings.intensity);
    // coming back from a race: stand just behind that start line
    const at = Number(new URLSearchParams(window.location.search).get("at"));
    const t = park.current.tracks[at - 1];
    if (t) {
      me.current.x = t.sx - Math.cos(t.angle) * 26;
      me.current.y = t.sy - Math.sin(t.angle) * 26 + 6;
      me.current.dir = dirOf(t.angle);
    }
    return park.current;
  };

  const go = (i: number) => {
    const n = i + 1;
    if (status(n) === "locked") {
      sfx.hurt();
      return setToast(`Locked: finish race ${n - 1} first (or skip it from its pause menu).`);
    }
    sfx.clue();
    router.push(`/quest/${ID}-${n}${party ? `?party=${party}` : ""}`);
  };

  const update = (dt: number) => {
    const P = ensure();
    const m = me.current;
    const mv = input.move;
    const nx = Math.max(8, Math.min(COLS * 16 - 8, m.x + mv.x * speed * dt));
    const ny = Math.max(16, Math.min(ROWS * 16 - 4, m.y + mv.y * speed * dt));
    // you can walk anywhere on the snow, but not into the lakes
    const wet = (x: number, y: number) => P.kinds[Math.floor(y / 16) * COLS + Math.floor(x / 16)] === 2;
    if (!wet(nx, m.y)) m.x = nx;
    if (!wet(m.x, ny)) m.y = ny;
    m.moving = Math.hypot(mv.x, mv.y) > 0.1;
    if (m.moving) {
      m.walk += dt;
      m.dir = Math.abs(mv.x) > Math.abs(mv.y) ? (mv.x > 0 ? "right" : "left") : mv.y > 0 ? "down" : "up";
    }
    let best: number | null = null;
    P.tracks.forEach((t, i) => {
      if (Math.hypot(t.sx - m.x, t.sy - m.y) < 26) best = i;
    });
    if (best !== near) setNear(best);
  };

  const draw = (c: CanvasRenderingContext2D, W: number, H: number, t: number) => {
    if (!art) return;
    const P = ensure();
    const m = me.current;
    const MW = COLS * 16;
    const MH = ROWS * 16;
    const cx = Math.round(Math.max(0, Math.min(MW - W, m.x - W / 2)));
    const cy = Math.round(Math.max(0, Math.min(MH - H, m.y - H / 2)));
    c.fillStyle = RACE_SKIN.bg;
    c.fillRect(0, 0, W, H);
    c.drawImage(P.ground, -cx, -cy);
    const vis = (x: number, y: number) => x - cx > -40 && x - cx < W + 40 && y - cy > -20 && y - cy < H + 50;

    type D = { y: number; draw: () => void };
    const list: D[] = [];
    for (const d of P.decor) if (vis(d.x, d.y)) list.push({ y: d.y, draw: () => drawDecor(c, RACE_SKIN, d.id, d.x - cx, d.y - cy, d.flip) });
    P.tracks.forEach((tr, i) => {
      const n = i + 1;
      const st = status(n);
      // the gold start line across the track
      const p = tr.sim.track[0];
      c.fillStyle = "#fcc838";
      const half = Math.ceil(tr.sim.half * RACE_SCALE);
      for (let k = -half; k <= half; k++) c.fillRect(Math.round(tr.sx + p.nx * k - cx) - 1, Math.round(tr.sy + p.ny * k - cy) - 1, 3, 3);
      // the rivals wait on the grid, and villagers watch
      tr.sim.racers.forEach((r, j) => {
        if (r.player) return;
        const x = tr.ox + r.x * RACE_SCALE;
        const y = tr.oy + r.y * RACE_SCALE;
        if (vis(x, y)) list.push({ y, draw: () => drawRider(c, r.vehicle, tr.art.rivals[(j - 1) % tr.art.rivals.length], x - cx, y - cy, dirOf(r.angle), 0, t, still, r.color) });
      });
      for (const f of tr.art.fans) {
        const x = f.x + tr.ox;
        const y = f.y + tr.oy;
        if (vis(x, y)) list.push({ y, draw: () => drawChar(c, f.look, x - cx, y - cy, f.dir, 0) });
      }
      // flags, the race's name, and a padlock or a star
      for (const side of [-1, 1]) {
        const fx = tr.sx + p.nx * (tr.sim.half * RACE_SCALE + 8) * side;
        const fy = tr.sy + p.ny * (tr.sim.half * RACE_SCALE + 8) * side;
        list.push({ y: fy, draw: () => drawFlag(c, fx - cx, fy - cy, side < 0 ? "red" : "yellow", t, still) });
      }
      list.push({
        y: 1e9,
        draw: () => {
          const label = `${n}. ${tr.sim.def.arena.replace(/^The /, "").toUpperCase()}${st === "completed" ? " ★" : ""}`;
          sign(c, label, tr.sx - cx, tr.sy - 40 - cy, st === "locked" ? "#dcdcdc" : st === "completed" ? "#fcc838" : "#fcf0c8");
          if (st === "locked") drawPadlock(c, tr.sx - cx, tr.sy - 14 - cy);
        },
      });
    });
    const frame = m.moving && !still ? [1, 0, 2, 0][Math.floor(m.walk * 8) % 4] : 0;
    list.push({ y: m.y, draw: () => drawChar(c, look, m.x - cx, m.y - cy, m.dir, frame) });
    list.sort((a, b) => a.y - b.y);
    for (const d of list) d.draw();
    if (near !== null) {
      const tr = P.tracks[near];
      const st = status(near + 1);
      sign(c, st === "locked" ? "LOCKED" : st === "completed" ? "RACE AGAIN (E)" : "RACE! (E)", tr.sx - cx, tr.sy + 14 - cy, st === "locked" ? "#dcdcdc" : "#fcf0c8");
    }
  };

  if (!art) return <ArtLoading label="The Frost Peaks Race Park" />;
  const done = RACES.filter((_, i) => status(i + 1) === "completed").length;
  return (
    <div className="fixed inset-0 overflow-hidden bg-black" style={{ touchAction: "none", height: "100dvh" }}>
      <GameStage input={input} frozen={false} update={update} draw={draw} onAction={() => near !== null && go(near)} label="The Frost Peaks Race Park: five snowy race tracks. Walk onto a start line and press E to race." />
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-2" style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}>
        <div className="pointer-events-auto flex flex-wrap gap-2">
          <HudButton onClick={() => router.push("/hub")} label="Back to the world map">◀</HudButton>
          <span className="flex min-h-[40px] items-center border-4 border-black bg-[#e8f4fc] px-2 font-pixel text-sm text-black shadow-[3px_3px_0_#000]">🏁 Frost Peaks Race Park · {done}/{RACES.length}</span>
        </div>
        <span className="pointer-events-auto flex min-h-[40px] items-center border-4 border-black bg-[#fcc838] px-2 font-pixel text-sm text-black shadow-[3px_3px_0_#000]">
          <span className="text-[#a8105c]">◆</span>&nbsp;{state.rewards.crystals}
        </span>
      </div>
      {/* on phones the hint sits above the thumbstick and the action button, not under them */}
      <p className="pointer-events-none absolute inset-x-0 bottom-32 z-10 mx-auto w-fit max-w-[90%] border-4 border-black bg-white px-3 py-1 text-center text-sm text-black shadow-[3px_3px_0_#000] md:bottom-4">
        {toast ?? (near !== null ? `${RACES[near].arena}: press E (or tap Race) to race!` : "Walk onto a start line, then press E (or tap Race).")}
      </p>
      <TouchControls input={input} actionLabel={near !== null ? "Race" : null} />
    </div>
  );
}

