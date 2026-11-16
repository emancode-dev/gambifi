"use client";

// The screen for racing-arena quests (content/races.ts). The race itself lives in game/scenes/race.ts.
// Every finish completes the quest; a better place and picked-up gems just earn a few more gems.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { PauseMenu } from "@/components/game/PauseMenu";
import { HudButton } from "@/components/game/GameStage";
import { QUESTS_PER_WORLD, type LevelSummary } from "@/content/catalogue";
import { MAX_HALF_HEARTS } from "@/content/shop";
import { worldFor } from "@/content/worlds";
import type { RaceDef, Vehicle } from "@/content/races";
import { RaceSim } from "@/game/scenes/race";
import { buildRaceArt, drawRaceWorld, type RaceArt } from "@/game/render/race-art";
import { GameStage, TouchControls } from "@/components/game/GameStage";
import { ArtLoading } from "@/components/game/ArtLoading";
import { Input } from "@/game/engine/input";
import { artReady, loadArt } from "@/game/engine/art";
import { effectiveLook } from "@/lib/state";
import { sfx } from "@/game/engine/audio";

const PLACE_GEMS = [5, 4, 3, 2, 1, 1];
const ORDINAL = ["1st", "2nd", "3rd", "4th", "5th", "6th"];
const ICON: Record<Vehicle, string> = { car: "🏎️", boat: "⛵", horse: "🐎" };
const NOUN: Record<Vehicle, string> = { car: "kart", boat: "boat", horse: "horse" };
const SWITCH: Record<Vehicle, string> = { car: "Onto the road: kart time! 🏎️", boat: "Into the lake: boat time! ⛵", horse: "Onto the trail: horse time! 🐎" };

interface Hud {
  phase: RaceSim["phase"];
  count: number;
  lap: number;
  place: number;
  time: number;
  gems: number;
  vehicle: Vehicle;
}

interface Result {
  place: number;
  seconds: number;
  gems: number;
  breakdown: { label: string; gems: number }[];
  standings: { name: string; player: boolean; time: number | null }[];
}

const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

export function RaceGame({ race, level, party = null }: { race: RaceDef; level: LevelSummary; party?: string | null }) {
  const { state, update } = useGame();
  const router = useRouter();
  const still = state.settings.reducedMotion;
  const [replay] = useState(() => state.progress[race.levelId]?.status === "completed");
  const worldHref = `/world/${level.pathwayId}?at=${level.number}${party ? `&party=${party}` : ""}`;
  const rally = new Set(race.zones.map((z) => z.vehicle)).size > 1;

  const sim = useMemo(() => {
    const names = (worldFor(level.pathwayId)?.villagers ?? []).filter((x) => x !== race.host);
    return new RaceSim(race, state.settings.intensity, names);
    // a new race only when the arena changes, never mid-race
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [race]);

  const input = useMemo(() => new Input(), []);
  const look = effectiveLook(state);
  const [art, setArt] = useState(artReady());
  const artRef = useRef<RaceArt | null>(null);
  const keys = useRef({ l: false, r: false, u: false, d: false });
  const [autoGas, setAutoGas] = useState(true);
  const autoRef = useRef(autoGas);
  autoRef.current = autoGas;
  const [paused, setPaused] = useState(false);
  const [distress, setDistress] = useState(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const [hud, setHud] = useState<Hud>({ phase: "ready", count: 3, lap: 1, place: 1, time: 0, gems: 0, vehicle: race.zones[0].vehicle });
  const [toast, setToast] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  // focus Start without scrolling the intro card (on a sideways phone the card is taller than the screen)
  const startBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    startBtn.current?.focus({ preventScroll: true });
  }, [art]);

  // keyboard
  useEffect(() => {
    // directions come from the shared Input (arrows, WASD, thumbstick); Space slows down
    const map: Record<string, "d"> = { " ": "d" };
    const field = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
    };
    const down = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setPaused((p) => !p);
      if (field(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = map[e.key];
      if (!k) return;
      if (sim.phase !== "ready") e.preventDefault();
      keys.current[k] = true;
    };
    const up = (e: KeyboardEvent) => {
      const k = map[e.key];
      if (k) keys.current[k] = false;
    };
    const blur = () => (keys.current = { l: false, r: false, u: false, d: false });
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [sim]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(id);
  }, [toast]);

  const finish = useCallback(() => {
    const place = sim.place();
    const breakdown = [
      { label: "Race reward", gems: race.reward },
      { label: `Finished ${ORDINAL[place - 1]}`, gems: PLACE_GEMS[place - 1] ?? 1 },
    ];
    if (sim.gemsTaken) breakdown.push({ label: `Gems picked up (${sim.gemsTaken}/${sim.gems.length})`, gems: sim.gemsTaken });
    const gems = replay ? 0 : breakdown.reduce((n, b) => n + b.gems, 0);
    const now = new Date().toISOString();
    update((s) => ({
      ...s,
      hearts: MAX_HALF_HEARTS,
      progress: { ...s.progress, [race.levelId]: { status: "completed", step: 0, updatedAt: now, completedAt: s.progress[race.levelId]?.completedAt ?? now } },
      skills: { ...s.skills, [race.levelId]: s.skills[race.levelId] ?? now },
      rewards: { ...s.rewards, crystals: s.rewards.crystals + gems, keys: s.rewards.keys + (replay ? 0 : 1) },
    }));
    sfx.win();
    setResult({
      place,
      seconds: sim.me.finishTime,
      gems,
      breakdown,
      standings: sim.standings().map((r) => ({ name: r.name, player: r.player, time: r.done ? r.finishTime : null })),
    });
  }, [sim, race, replay, update]);
  // the loop calls finish through a ref, so a re-render never restarts the race
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => {
    if (!art) loadArt().then(() => setArt(true), () => setArt(true));
  }, [art]);

  // the race runs inside the game's pixel stage (like the world maps)
  const loop = useRef({ hudAt: 0, doneAt: 0, bumpedAt: -10, clock: 0 });
  const stepRace = (dt: number) => {
    const L = loop.current;
    L.clock += dt;
    if (!pausedRef.current) {
      // keyboard and thumbstick (through the shared Input), plus the on-screen buttons
      const mv = input.move;
      const k = keys.current;
      const beat = sim.step(dt, { mx: mv.x, my: mv.y, brake: k.d, auto: autoRef.current });
      if (beat !== null) beat > 0 ? sfx.coin() : sfx.gem();
    }
    for (const e of sim.events.splice(0)) {
      if (e.type === "gem") sfx.gem();
      else if (e.type === "boost") (sfx.coin(), setToast("Boost! 💨"));
      else if (e.type === "zone") (sfx.clue(), setToast(SWITCH[e.vehicle]));
      else if (e.type === "bump" && sim.time - L.bumpedAt > 4) {
        // a kind word now and then, not on every bump
        L.bumpedAt = sim.time;
        sfx.hit();
        setToast("Bump! Just a surprise, not a danger. Keep going.");
      } else if (e.type === "finish") L.doneAt = L.clock;
    }
    if (L.clock - L.hudAt > 0.1) {
      L.hudAt = L.clock;
      setHud({ phase: sim.phase, count: Math.max(1, Math.ceil(sim.count)), lap: sim.lap(), place: sim.place(), time: sim.time, gems: sim.gemsTaken, vehicle: sim.me.vehicle });
    }
    if (L.doneAt && L.clock - L.doneAt > 1.2) {
      L.doneAt = 0;
      finishRef.current();
    }
  };
  const draw = (c: CanvasRenderingContext2D, W: number, H: number, t: number) => {
    if (!art) return;
    if (!artRef.current) artRef.current = buildRaceArt(sim);
    drawRaceWorld(c, sim, artRef.current, W, H, t, still, look);
  };

  const start = () => {
    sim.start();
    sfx.coin();
    setHud((h) => ({ ...h, phase: "count", count: 3 }));
  };

  const leave = () => router.push(worldHref);
  const skip = () => {
    if (!replay) update((s) => ({ ...s, progress: { ...s.progress, [race.levelId]: { status: "skipped", step: 0, updatedAt: new Date().toISOString() } } }));
    router.push(worldHref);
  };
  const hold = (k: "l" | "r" | "u" | "d") => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      keys.current[k] = true;
    },
    onPointerUp: () => (keys.current[k] = false),
    onPointerLeave: () => (keys.current[k] = false),
    onPointerCancel: () => (keys.current[k] = false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  const chip = "border-4 border-black px-2 py-1 font-pixel text-sm text-black shadow-[3px_3px_0_#000]";
  if (!art) return <ArtLoading label={race.arena} />;

  return (
    <div className="fixed inset-0 z-20 overflow-hidden bg-black" style={{ touchAction: "none", height: "100dvh" }}>
      <GameStage input={input} frozen={false} update={stepRace} draw={draw} onAction={() => undefined} label={`${race.arena}: a race track in the village`} />

      {/* top bar */}
      <div className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-2 p-2" style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}>
        <h1 className="font-pixel text-lg text-white [text-shadow:2px_2px_0_#000] sm:text-2xl">
          {race.icon} {race.arena}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          {rally && <span className={`${chip} bg-white`} aria-label={`Riding a ${NOUN[hud.vehicle]}`}>{ICON[hud.vehicle]}</span>}
          <span className={`${chip} bg-white`}>
            Lap {hud.lap}/{sim.laps}
          </span>
          <span className={`${chip} bg-[#fcc838]`}>
            {ORDINAL[hud.place - 1]}/{sim.racers.length}
          </span>
          {sim.gems.length > 0 && (
            <span className={`${chip} bg-[#f0c8f8]`}>
              <span className="text-[#a8105c]">◆</span> {hud.gems}/{sim.gems.length}
            </span>
          )}
          <span className={`${chip} hidden bg-white sm:inline`} role="timer">
            ⏱ {clock(hud.time)}
          </span>
          <HudButton onClick={() => setPaused(true)} label="Pause">
            ❚❚
          </HudButton>
        </div>
      </div>

      {/* arena */}
      <div className="pointer-events-none absolute inset-0 z-[5]">
        {hud.phase === "count" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="title-outline font-pixel text-8xl">{hud.count}</span>
          </div>
        )}
        {hud.phase === "race" && hud.time < 1 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="title-outline font-pixel text-7xl">GO!</span>
          </div>
        )}
        {hud.phase === "done" && !result && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="title-outline font-pixel text-6xl">Finished!</span>
          </div>
        )}
        {toast && hud.phase === "race" && (
          <p className="pointer-events-none absolute inset-x-0 bottom-24 mx-auto w-fit max-w-[90%] border-4 border-black bg-white px-3 py-1 text-center font-pixel text-sm text-black shadow-[3px_3px_0_#000]" role="status">
            {toast}
          </p>
        )}
      </div>

      {/* controls: point where you want to go (keys or the thumbstick); Slow eases off */}
      <TouchControls input={input} actionLabel={null} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex select-none items-end justify-end gap-2 p-2" style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}>
        <label className="pointer-events-auto mr-auto hidden items-center gap-2 font-pixel text-sm text-white [text-shadow:1px_1px_0_#000] md:flex">
          <input type="checkbox" checked={autoGas} onChange={(e) => setAutoGas(e.target.checked)} /> Easy drive (keeps going by itself)
        </label>
        <button className="pixel-btn pointer-events-auto mb-28 min-h-[56px] min-w-[64px] touch-none md:mb-0" aria-label="Slow down" {...hold("d")}>
          Slow
        </button>
      </div>

      {/* intro */}
      {hud.phase === "ready" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="race-title">
          <div className="pixel-panel max-h-[92dvh] w-full max-w-lg space-y-3 overflow-y-auto p-5">
            <h2 id="race-title" className="title-outline text-center font-pixel text-3xl">
              {race.icon} {race.arena}
            </h2>
            <div className="space-y-2">
              <p className="font-pixel">{race.host}:</p>
              {race.intro.map((l) => (
                <p key={l}>{l}</p>
              ))}
            </div>
            <div className="border-l-4 border-calm pl-3 text-sm">
              <p className="font-bold">How to ride</p>
              <p>
                Hold the direction you want to go, just like walking on the map: arrow keys or WASD (on a phone, drag on the left side of the screen). Your {NOUN[race.vehicle]} turns that way. Hold Space or Slow to ease off. {sim.laps} laps, {sim.racers.length - 1} rivals. Press Esc any time to pause.
              </p>
              {(sim.obstacles.length > 0 || sim.boosts.length > 0) && (
                <p className="mt-1">
                  <span className="inline-block h-3 w-4 border-2 border-black bg-[#58d8f0] align-middle" /> boost pads speed you up.{" "}
                  <span className="text-[#a8105c]">◆</span> gems are worth 1 each. Bumping an obstacle only slows you for a moment.
                </p>
              )}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={autoGas} onChange={(e) => setAutoGas(e.target.checked)} />
              Easy drive: keep going on your own when you let go of the keys
            </label>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button ref={startBtn} className="pixel-btn pixel-btn-primary" onClick={start}>
                Start the race ▶
              </button>
              <button className="pixel-btn" onClick={leave}>
                Back to the map
              </button>
            </div>
          </div>
        </div>
      )}

      {/* results */}
      {result && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="race-result">
          <div className="pixel-panel max-h-[92dvh] w-full max-w-md space-y-3 overflow-y-auto p-5 text-center">
            <h2 id="race-result" className="title-outline font-pixel text-4xl">
              {result.place === 1 ? "You won!" : `You finished ${ORDINAL[result.place - 1]}!`}
            </h2>
            <p className="text-sm">Every finish counts. You crossed the line, and that&apos;s what matters.</p>
            <div className="flex items-stretch justify-center gap-2">
              <div className="border-4 border-black bg-white px-3 py-2 text-black shadow-[3px_3px_0_#000]">
                <p className="text-xs uppercase">Time</p>
                <p className="font-pixel text-2xl">{clock(result.seconds)}</p>
              </div>
              <div className="border-4 border-black bg-[#fcc838] px-3 py-2 text-black shadow-[3px_3px_0_#000]">
                <p className="text-xs uppercase">Gems</p>
                <p className="font-pixel text-2xl">
                  <span className="text-[#a8105c]">◆</span> +{result.gems}
                </p>
              </div>
              <div className="border-4 border-black bg-[#fc80c0] px-3 py-2 text-black shadow-[3px_3px_0_#000]">
                <p className="text-xs uppercase">Hearts</p>
                <p className="font-pixel text-2xl">❤ Full</p>
              </div>
            </div>
            <ol className="mx-auto max-w-xs text-left text-sm">
              {result.standings.map((s, i) => (
                <li key={s.name + i} className={`flex justify-between border-b border-dashed border-line/40 py-0.5 ${s.player ? "font-bold" : ""}`}>
                  <span>
                    {ORDINAL[i]} {s.player ? "You" : s.name}
                  </span>
                  <span className="font-pixel">{s.time === null ? "still racing" : clock(s.time)}</span>
                </li>
              ))}
            </ol>
            {replay ? (
              <p className="text-sm">Replay run, great practice!</p>
            ) : (
              <ul className="mx-auto max-w-xs text-left text-sm">
                {result.breakdown.map((b) => (
                  <li key={b.label} className="flex justify-between border-b border-dashed border-line/40 py-0.5">
                    <span>{b.label}</span>
                    <span className="font-pixel">+{b.gems} ◆</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-4 border-black bg-[#58d854] p-3 text-left text-black shadow-[4px_4px_0_#000]">
              <p className="font-pixel text-sm">⬆ Personality upgrade!</p>
              <p className="font-pixel text-xl">{race.skill.name}</p>
              <p>{race.skill.upgrade}</p>
            </div>
            <div className="border-l-4 border-calm pl-3 text-left text-sm">
              <p className="font-bold">Try it in real life? (optional)</p>
              <p>{race.practiceTip}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button className="pixel-btn pixel-btn-primary" onClick={leave} autoFocus>
                {level.number < QUESTS_PER_WORLD ? `Onward to quest ${level.number + 1} ▶` : "Back to the map"}
              </button>
              <Link href="/shop" className="pixel-btn">
                🛒 Shop
              </Link>
            </div>
          </div>
        </div>
      )}

      <PauseMenu
        open={paused}
        distress={distress}
        exitLabel="Exit to the map"
        onResume={() => (setPaused(false), setDistress(false))}
        onExit={leave}
        onSkip={replay ? undefined : skip}
        onDistress={() => setDistress(true)}
      />
    </div>
  );
}
