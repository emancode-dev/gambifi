"use client";

// The screen for World 5's adventure chapters (content/adventure.ts, game/scenes/adventure.ts).
// Walk, swing your sword, keep your tummy full, and win your colours back.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { DialogueBox, GameStage, HudButton, TouchControls } from "@/components/game/GameStage";
import { PauseMenu } from "@/components/game/PauseMenu";
import { Hearts } from "@/components/game/Hud";
import { ArtLoading } from "@/components/game/ArtLoading";
import { QUESTS_PER_WORLD, type LevelSummary } from "@/content/catalogue";
import { MAX_HALF_HEARTS, statsFrom } from "@/content/shop";
import type { Chapter } from "@/content/adventure";
import type { Look } from "@/game/assets/paperdoll";
import { Input } from "@/game/engine/input";
import { artReady, loadArt } from "@/game/engine/art";
import { sfx } from "@/game/engine/audio";
import { iconUrl } from "@/game/render/icons";
import { AdventureSim, BAG_SIZE, FOOD, type FoodKind } from "@/game/scenes/adventure";
import { drawAdventure, paintMap } from "@/game/render/adventure-art";
import { effectiveLook, gearFrom } from "@/lib/state";

interface Dialog {
  lines: string[];
  i: number;
  then?: () => void;
}

interface Result {
  gems: number;
  seconds: number;
  breakdown: { label: string; gems: number }[];
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * `quest`: a long quest (Worlds 8 and 9): the whole world on one map. `done` levels are already finished
 * (you carry on from there), and `mate` is the companion who stands beside you at the start.
 */
export function AdventureGame({ chapter, level, party = null, quest }: { chapter: Chapter; level: LevelSummary; party?: string | null; quest?: { pathwayId: string; done: number; mate: Look } }) {
  const { state, update } = useGame();
  const router = useRouter();
  const input = useMemo(() => new Input(), []);
  const still = state.settings.reducedMotion;
  const look = effectiveLook(state);
  const gear = gearFrom(state);
  const stats = statsFrom(state.inv);
  const [replay] = useState(() => state.progress[chapter.levelId]?.status === "completed");
  const worldHref = `/world/${level.pathwayId}?at=${level.number}${party ? `&party=${party}` : ""}`;

  const sim = useMemo(
    () => {
      const s = new AdventureSim(chapter, { intensity: state.settings.intensity, maxHearts: MAX_HALF_HEARTS, speed: stats.speed, armor: stats.armor, sword: stats.swordDamage });
      if (quest) s.resumeAfter(quest.done);
      return s;
    },
    // one adventure per chapter, never rebuilt mid-play
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chapter],
  );
  const mapRef = useRef<HTMLCanvasElement | null>(null);
  const actionQ = useRef(false);
  const hudAt = useRef(0);

  const [ready, setReady] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [paused, setPaused] = useState(false);
  const [distress, setDistress] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [, tick] = useState(0);

  useEffect(() => {
    if (artReady()) setReady(true);
    else loadArt().then(() => setReady(true), () => setReady(true));
  }, []);

  // the story starts: the guide's welcome, then (World 5 chapter 1) the shadow takes your colours, or
  // (long quests) the companion scene. Carrying on a long quest skips straight to where you left off.
  const resumed = !!quest && quest.done > 0;
  const scene = !resumed && (chapter.stealColour || !!chapter.companion);
  useEffect(() => {
    const next = chapter.milestones?.[quest?.done ?? 0];
    setDialog({
      lines: resumed ? [`Welcome back! You're carrying on from level ${quest!.done + 1}: ${next?.title ?? ""}.`, sim.goal?.text ?? ""] : chapter.intro,
      i: 0,
      then: () => (scene ? sim.beginSteal() : sim.begin()),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter, sim]);

  // long quests: each stage you finish is one of the world's levels, saved straight away
  const saved = useRef(new Set<number>());
  const saveMilestones = () => {
    if (!quest || !chapter.milestones) return;
    chapter.milestones.forEach((m, i) => {
      const id = `${quest.pathwayId}-${i + 1}`;
      if (i < quest.done || saved.current.has(i) || !sim.goalDone(chapter.goals[m.goal])) return;
      saved.current.add(i);
      const first = state.progress[id]?.status !== "completed";
      const gems = first ? Math.round(chapter.reward / chapter.milestones!.length) + 2 : 0;
      const now = new Date().toISOString();
      update((s) => ({
        ...s,
        progress: { ...s.progress, [id]: { status: "completed", step: 0, updatedAt: now, completedAt: s.progress[id]?.completedAt ?? now } },
        skills: { ...s.skills, [id]: s.skills[id] ?? now },
        rewards: { ...s.rewards, crystals: s.rewards.crystals + gems, keys: s.rewards.keys + (first ? 1 : 0) },
      }));
      sfx.win();
      setToast(`⭐ Level ${i + 1} complete: ${m.title}!${gems ? ` +${gems} ◆` : ""}`);
    });
  };

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setPaused((p) => !p);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(id);
  }, [toast]);

  const frozen = !!dialog || paused || !!result || sim.phase === "fainted";

  const advance = () => {
    if (!dialog) return;
    if (dialog.i + 1 < dialog.lines.length) setDialog({ ...dialog, i: dialog.i + 1 });
    else {
      setDialog(null);
      input.clear();
      dialog.then?.();
    }
  };

  const finish = () => {
    if (quest) {
      // a long quest's diamonds came level by level; this is the finale
      saveMilestones();
      sfx.win();
      setResult({ gems: 0, seconds: sim.t, breakdown: [] });
      return;
    }
    const breakdown = [{ label: "Chapter reward", gems: chapter.reward }];
    const z = Math.min(6, sim.defeated.zombie);
    if (z) breakdown.push({ label: `Zombies sent to sleep (${sim.defeated.zombie})`, gems: z });
    if (sim.defeated.knight) breakdown.push({ label: `Knights who bowed (${sim.defeated.knight})`, gems: sim.defeated.knight });
    if (!sim.starved) breakdown.push({ label: "Never went hungry", gems: 3 });
    const gems = replay ? 0 : breakdown.reduce((n, b) => n + b.gems, 0);
    const now = new Date().toISOString();
    update((s) => ({
      ...s,
      hearts: MAX_HALF_HEARTS,
      progress: { ...s.progress, [chapter.levelId]: { status: "completed", step: 0, updatedAt: now, completedAt: s.progress[chapter.levelId]?.completedAt ?? now } },
      skills: { ...s.skills, [chapter.levelId]: s.skills[chapter.levelId] ?? now },
      rewards: { ...s.rewards, crystals: s.rewards.crystals + gems, keys: s.rewards.keys + (replay ? 0 : 1) },
    }));
    sfx.win();
    setResult({ gems, seconds: sim.t, breakdown });
  };

  const step = (dt: number) => {
    const mv = input.move;
    sim.step(dt, { mx: mv.x, my: mv.y, attack: input.takeAttack() || input.attackHeld, action: actionQ.current });
    actionQ.current = false;
    for (const e of sim.events.splice(0)) {
      if (e.type === "toast") setToast(e.text);
      else if (e.type === "swing") sfx.swing();
      else if (e.type === "hit") sfx.hit();
      else if (e.type === "clang") sfx.ring();
      else if (e.type === "hurt") sfx.hurt();
      else if (e.type === "eat" || e.type === "pickup") sfx.coin();
      else if (e.type === "open") sfx.fixed();
      else if (e.type === "goal") {
        sfx.clue();
        if (e.text) setToast(`✨ Next: ${e.text}`);
        saveMilestones();
      } else if (e.type === "faint") {
        sfx.faint();
        tick((n) => n + 1);
      } else if (e.type === "stolen") setDialog({ lines: chapter.afterSteal ?? chapter.afterCompanion ?? [], i: 0, then: () => sim.begin() });
      else if (e.type === "freed") sfx.win();
      else if (e.type === "complete") {
        sfx.fixed();
        setDialog({ lines: chapter.outro, i: 0, then: finish });
      }
    }
    hudAt.current += dt;
    if (hudAt.current > 0.1) {
      hudAt.current = 0;
      tick((n) => n + 1);
    }
  };

  const draw = (c: CanvasRenderingContext2D, W: number, H: number, t: number) => {
    if (!ready) return;
    if (!mapRef.current) mapRef.current = paintMap(sim);
    drawAdventure(c, sim, mapRef.current, W, H, t, look, gear, stats.swordDamage, still, quest?.mate ?? null);
  };

  // World 5 has no map of houses: the journey carries straight on to the next chapter (a long quest is
  // the whole world, so when it's done you go back to the world map)
  const nextHref = !quest && level.number < QUESTS_PER_WORLD ?`${worldHref.split("?")[0]}?at=${level.number + 1}${party ? `&party=${party}` : ""}` : "/hub";
  const leave = () => router.push(nextHref);
  const exit = () => router.push("/hub");
  const skip = () => {
    if (!replay) update((s) => ({ ...s, progress: { ...s.progress, [chapter.levelId]: { status: "skipped", step: 0, updatedAt: new Date().toISOString() } } }));
    router.push(nextHref);
  };

  const playing = sim.phase === "play" && !dialog;
  const goal = sim.goal;
  const label = dialog ? "Next" : sim.actionLabel();
  const bagCounts = sim.bag.reduce<Partial<Record<FoodKind, number>>>((m, k) => ((m[k] = (m[k] ?? 0) + 1), m), {});
  const hungerCol = sim.hunger < 25 ? "#f04040" : sim.hunger < 50 ? "#f0b030" : "#58d854";

  if (!ready) return <ArtLoading label={chapter.title} />;

  return (
    <div className="fixed inset-0 z-20 overflow-hidden bg-black">
      <GameStage
        input={input}
        frozen={frozen}
        update={step}
        draw={draw}
        onAction={() => (dialog ? advance() : (actionQ.current = true))}
        label={`${chapter.title}: an adventure map`}
      />

      {/* top HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 hud-top">
        <div className="flex items-start justify-between gap-2">
          <div className="pointer-events-auto flex flex-col gap-1">
            <Hearts halves={sim.hearts} small />
            <div className="flex items-center gap-1" role="meter" aria-label="Hunger" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(sim.hunger)}>
              <span className="font-pixel text-xs text-white [text-shadow:1px_1px_0_#000]">🍖</span>
              <span className="h-3 w-28 border-2 border-black bg-[#5c4c64]">
                <span className="block h-full" style={{ width: `${sim.hunger}%`, background: hungerCol }} />
              </span>
            </div>
          </div>
          {goal && playing && (
            <p className="hidden max-w-[45%] border-4 border-black bg-[#fcf0c8] px-3 py-1 font-pixel text-sm text-black shadow-[3px_3px_0_#000] md:block">
              <span className="mr-1 text-[#a8105c]">
                {sim.goalIndex() + 1}/{chapter.goals.length}
              </span>
              {goal.text}
            </p>
          )}
          <div className="pointer-events-auto flex items-start gap-2">
            {sim.hasKey && <span className="border-4 border-black bg-[#fcc838] px-2 py-1 font-pixel text-sm text-black shadow-[3px_3px_0_#000]" aria-label="You have the castle key">🗝️</span>}
            <HudButton onClick={() => setPaused(true)} label="Pause">
              ❚❚
            </HudButton>
          </div>
        </div>
        {goal && playing && (
          <p className="mx-auto mt-2 w-fit max-w-[92%] border-4 border-black bg-[#fcf0c8] px-3 py-1 text-center font-pixel text-xs text-black shadow-[3px_3px_0_#000] md:hidden">
            {goal.text}
          </p>
        )}
      </div>

      {/* food bag */}
      {sim.phase === "play" && (
        <div className="pointer-events-auto absolute left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 border-4 border-black bg-[#3a2a20]/90 p-1 shadow-[3px_3px_0_#000]" style={{ bottom: "max(0.5rem, env(safe-area-inset-bottom))" }} role="toolbar" aria-label="Food bag">
          <span className="px-1 font-pixel text-xs text-white">
            🎒 {sim.bag.length}/{BAG_SIZE}
          </span>
          {(Object.keys(bagCounts) as FoodKind[]).map((k) => (
            <span key={k} className="flex h-9 items-center gap-0.5 border-2 border-black bg-[#f4e4c4] px-1" title={FOOD[k].name}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={iconUrl(FOOD[k].icon)} alt={FOOD[k].name} width={20} height={20} className="pixelated" />
              <span className="font-pixel text-xs text-black">×{bagCounts[k]}</span>
            </span>
          ))}
          <button className="min-h-[36px] border-2 border-black bg-[#58d854] px-2 font-pixel text-sm text-black disabled:opacity-50" onClick={() => sim.eat()} disabled={!sim.bag.length}>
            Eat <span className="hidden sm:inline">(E)</span>
          </button>
        </div>
      )}

      {toast && !dialog && (
        <p className="pointer-events-none absolute inset-x-0 z-10 mx-auto w-fit max-w-[80%] border-4 border-black bg-white px-3 py-1 text-center text-sm text-black shadow-[3px_3px_0_#000]" style={{ bottom: "calc(max(0.5rem, env(safe-area-inset-bottom)) + 3.5rem)" }} role="status">
          {toast}
        </p>
      )}

      {/* a sword button for touch screens (keyboard: Space, F or J) */}
      {playing && (
        <button
          aria-label="Swing sword"
          style={{ bottom: "calc(7rem + var(--safe-b))", right: "calc(1.5rem + var(--safe-r))" }}
          className="absolute z-10 h-16 w-16 touch-none rounded-full border-4 border-black bg-[#3c8cf8] font-pixel text-2xl text-white shadow-[0_4px_0_#000] active:translate-y-1 active:shadow-none [@media(pointer:fine)]:hidden"
          onPointerDown={(e) => {
            e.preventDefault();
            input.pressAttack();
          }}
        >
          ⚔
        </button>
      )}

      <TouchControls input={input} actionLabel={label} />

      {dialog && (
        <DialogueBox
          speaker={<span className="font-pixel text-3xl [text-shadow:2px_2px_0_#000]">🧭</span>}
          name={chapter.guide}
          text={dialog.lines[dialog.i]}
          more={dialog.i + 1 < dialog.lines.length}
          onNext={advance}
        />
      )}

      {sim.phase === "fainted" && !paused && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="rest-title">
          <div className="pixel-panel w-full max-w-sm space-y-3 p-5 text-center">
            <h2 id="rest-title" className="title-outline font-pixel text-3xl">
              Time for a rest
            </h2>
            <p>You ran out of hearts, and that's okay. You'll wake up by the last campfire with full hearts. Everything you've done is still done.</p>
            <button className="pixel-btn pixel-btn-primary" autoFocus onClick={() => (sim.revive(), tick((n) => n + 1))}>
              Get back up ▶
            </button>
          </div>
        </div>
      )}

      {result && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="adv-result">
          <div className="pixel-panel max-h-[92dvh] w-full max-w-md space-y-3 overflow-y-auto p-5 text-center">
            <h2 id="adv-result" className="title-outline font-pixel text-4xl">
              {chapter.icon} {quest ? "Quest complete!" : "Chapter complete!"}
            </h2>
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
              <p className="font-pixel text-xl">{chapter.skill.name}</p>
              <p>{chapter.skill.upgrade}</p>
            </div>
            <div className="border-l-4 border-calm pl-3 text-left text-sm">
              <p className="font-bold">Try it in real life? (optional)</p>
              <p>{chapter.practiceTip}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button className="pixel-btn pixel-btn-primary" onClick={leave} autoFocus>
                {!quest && level.number < QUESTS_PER_WORLD ? `Onward to chapter ${level.number + 1} ▶` : "Back to the world map"}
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
        onExit={exit}
        onSkip={replay ? undefined : skip}
        onDistress={() => setDistress(true)}
      />
    </div>
  );
}
