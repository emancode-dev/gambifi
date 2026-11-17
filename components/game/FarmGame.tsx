"use client";

// World 10, The Garden of Self: bring an abandoned farm back to life (game/scenes/farm.ts). Each stage is
// one of the world's levels: clear the weeds and fix the coop, sell at the market and build a barn, collect
// milk and build a pig pen, earn coins, and finally build your own house and garden.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { DialogueBox, GameStage, HudButton, TouchControls } from "@/components/game/GameStage";
import { PauseMenu } from "@/components/game/PauseMenu";
import { ArtLoading } from "@/components/game/ArtLoading";
import { QUESTS_PER_WORLD } from "@/content/catalogue";
import { MAX_HALF_HEARTS } from "@/content/shop";
import { Input } from "@/game/engine/input";
import { artReady, loadArt } from "@/game/engine/art";
import { sfx } from "@/game/engine/audio";
import { iconUrl } from "@/game/render/icons";
import { FarmSim, GOOD_NAME, PRICE, STAGES, type Good } from "@/game/scenes/farm";
import { drawFarm, paintFarm } from "@/game/render/farm-art";
import { effectiveLook, gearFrom } from "@/lib/state";

const ID = "self_care";
const PRACTICE = [
  "Name one need you've been putting off: rest, food, fresh air or a chat.",
  "Choose one small way to look after yourself today, and do just that.",
  "Pick one routine anchor for this week: a regular meal, walk or bedtime.",
  "On a busy day, try the minimum-care plan: water, a snack, a short rest.",
  "Your safe place comes with you. Plan one kind thing to do for yourself this week.",
];

export function FarmGame() {
  const { state, update } = useGame();
  const router = useRouter();
  const input = useMemo(() => new Input(), []);
  const look = effectiveLook(state);
  const gear = gearFrom(state);
  const still = state.settings.reducedMotion;
  const sword = state.inv.sword ?? 1;
  const stagesDone = useMemo(() => {
    let n = 0;
    while (n < QUESTS_PER_WORLD && state.progress[`${ID}-${n + 1}`]?.status === "completed") n++;
    return n;
    // counted once when the farm opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const sim = useMemo(
    () => new FarmSim(state.farm, stagesDone),
    // one farm per visit
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const groundRef = useRef<HTMLCanvasElement | null>(null);
  const actionQ = useRef(false);
  const [art, setArt] = useState(artReady());
  const [dialog, setDialog] = useState<{ lines: string[]; i: number; then?: () => void } | null>(null);
  const [paused, setPaused] = useState(false);
  const [distress, setDistress] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [finale, setFinale] = useState(false);
  const [, tick] = useState(0);

  useEffect(() => {
    if (!art) loadArt().then(() => setArt(true), () => setArt(true));
  }, [art]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setPaused((p) => !p);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  useEffect(() => {
    const first = !state.farm;
    setDialog({
      lines: first
        ? [
            "Welcome to the Garden of Self. This little farm has been empty for a long time.",
            "Just like a farm, you need looking after too: rest, food, kindness, a safe place to come home to.",
            "Let's bring it back to life, one small job at a time. Swing your sword (Space) to clear the weeds first.",
          ]
        : [stagesDone >= QUESTS_PER_WORLD ? "Welcome home! Your farm is thriving. Keep collecting and selling as long as you like." : `Welcome back to your farm! Next: ${STAGES[stagesDone].goal(sim.save)}.`],
      i: 0,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finishStage = (n: number) => {
    const id = `${ID}-${n}`;
    const first = state.progress[id]?.status !== "completed";
    const gems = first ? 6 + n * 2 : 0;
    const now = new Date().toISOString();
    update((s) => ({
      ...s,
      hearts: MAX_HALF_HEARTS,
      progress: { ...s.progress, [id]: { status: "completed", step: 0, updatedAt: now, completedAt: s.progress[id]?.completedAt ?? now } },
      skills: { ...s.skills, [id]: s.skills[id] ?? now },
      rewards: { ...s.rewards, crystals: s.rewards.crystals + gems, keys: s.rewards.keys + (first ? 1 : 0) },
    }));
    sfx.win();
    setToast(`⭐ Level ${n} complete: ${STAGES[n - 1].title}!${gems ? ` +${gems} ◆` : ""} Tip: ${PRACTICE[n - 1]}`);
    if (n === QUESTS_PER_WORLD)
      setTimeout(
        () =>
          setDialog({
            lines: ["Look at it: your own little house, a garden full of flowers, hens, cows and pigs.", "You built all this one small step at a time. Looking after yourself works the same way.", "This is your safe place. It comes with you, wherever you go."],
            i: 0,
            then: () => setFinale(true),
          }),
        1500,
      );
  };

  const step = (dt: number) => {
    const mv = input.move;
    sim.step(dt, { mx: mv.x, my: mv.y, attack: input.takeAttack() || input.attackHeld, action: actionQ.current });
    actionQ.current = false;
    let save = false;
    for (const e of sim.events.splice(0)) {
      if (e.type === "toast") setToast(e.text);
      else if (e.type === "swing") sfx.swing();
      else if (e.type === "clear") sfx.hit();
      else if (e.type === "pickup") sfx.coin();
      else if (e.type === "sold") sfx.gem();
      else if (e.type === "built") sfx.fixed();
      else if (e.type === "stage") finishStage(e.n);
      else if (e.type === "save") save = true;
    }
    if (save) update((s) => ({ ...s, farm: { ...sim.save, carry: { ...sim.save.carry }, collected: { ...sim.save.collected }, built: [...sim.save.built], weeds: [...sim.save.weeds] } }));
    tick((n) => (n + 1) % 1000);
  };

  const draw = (c: CanvasRenderingContext2D, W: number, H: number, t: number) => {
    if (!art) return;
    if (!groundRef.current) groundRef.current = paintFarm();
    drawFarm(c, sim, groundRef.current, W, H, t, look, gear, sword, still);
  };

  const advance = () => {
    if (!dialog) return;
    if (dialog.i + 1 < dialog.lines.length) setDialog({ ...dialog, i: dialog.i + 1 });
    else {
      setDialog(null);
      input.clear();
      dialog.then?.();
    }
  };

  if (!art) return <ArtLoading label="The Garden of Self" />;
  const stage = sim.currentStage();
  const chip = "flex min-h-[40px] items-center border-4 border-black px-2 font-pixel text-sm text-black shadow-[3px_3px_0_#000]";

  return (
    <div className="fixed inset-0 overflow-hidden bg-black" style={{ touchAction: "none", height: "100dvh" }}>
      <GameStage input={input} frozen={!!dialog || paused || finale} update={step} draw={draw} onAction={() => (dialog ? advance() : sim.actionLabel() ? (actionQ.current = true) : input.pressAttack())} label="Your farm in the Garden of Self." />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 hud-top">
        <div className="pointer-events-auto flex flex-wrap gap-2">
          <HudButton onClick={() => router.push("/hub")} label="Back to the world map">◀</HudButton>
          <span className={`${chip} bg-[#c8f0b0]`}>🌻 Garden of Self · {Math.min(sim.stage + 1, QUESTS_PER_WORLD)}/{QUESTS_PER_WORLD}</span>
          <span className={`${chip} bg-[#fcc838]`}>🪙 {sim.save.coins}</span>
          <span className={`${chip} bg-white`} title="Your basket (sell it at the market)">
            {(["egg", "milk", "meat"] as Good[]).map((g) => (
              <span key={g} className="mr-1 flex items-center gap-0.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={iconUrl(g)} alt={GOOD_NAME[g]} width={16} height={16} className="pixelated" />×{sim.save.carry[g] ?? 0}
              </span>
            ))}
          </span>
        </div>
        <HudButton onClick={() => setPaused(true)} label="Pause">❚❚</HudButton>
        {/* the goal sits in the HUD's own flow, so it stays below the buttons however many rows they wrap onto */}
        {stage && !dialog && (
          <div className="flex basis-full justify-center">
            <p className="w-fit max-w-full border-4 border-black bg-[#fcf0c8] px-3 py-1 text-center font-pixel text-sm text-black shadow-[3px_3px_0_#000] sm:max-w-[92%]">
              {stage.title}: {stage.goal(sim.save)}
            </p>
          </div>
        )}
      </div>
      {toast && !dialog && <p className="pointer-events-none absolute inset-x-0 bottom-28 z-10 mx-auto w-fit max-w-[90%] border-4 border-black bg-white px-3 py-1 text-center text-sm text-black shadow-[3px_3px_0_#000]">{toast}</p>}
      <p className="pointer-events-none absolute bottom-2 left-2 z-10 hidden border-2 border-black bg-white/90 px-2 py-0.5 text-xs text-black md:block">
        Space: swing · E: build / sell · Prices: egg {PRICE.egg}, milk {PRICE.milk}, meat {PRICE.meat}
      </p>

      <TouchControls input={input} actionLabel={dialog ? "Next" : sim.actionLabel() ?? "⚔"} />

      {dialog && <DialogueBox speaker={<span className="font-pixel text-3xl">🌻</span>} name="The Garden of Self" text={dialog.lines[dialog.i]} more={dialog.i + 1 < dialog.lines.length} onNext={advance} />}

      {finale && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="farm-done">
          <div className="pixel-panel w-full max-w-md space-y-3 p-5 text-center">
            <h2 id="farm-done" className="title-outline font-pixel text-4xl">🏡 Home sweet home!</h2>
            <p>You finished the Garden of Self, and every world in Main Quest. Your farm stays here for you: come back any time to collect, sell and potter about.</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button className="pixel-btn pixel-btn-primary" onClick={() => setFinale(false)} autoFocus>Keep farming</button>
              <Link href="/hub" className="pixel-btn">World map</Link>
            </div>
          </div>
        </div>
      )}

      <PauseMenu open={paused} distress={distress} exitLabel="Exit to the world map" onResume={() => (setPaused(false), setDistress(false))} onExit={() => router.push("/hub")} onDistress={() => setDistress(true)} />
    </div>
  );
}
