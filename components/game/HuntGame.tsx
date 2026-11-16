"use client";

// World 7's screen: a timed hunt in the open forest maze (content/hunts.ts, game/scenes/hunt.ts).
// Beat the computer hunters to win the round and move on to the next grounds. Friends in your party hunt
// alongside you and show up on the live scoreboard.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { GameStage, HudButton, TouchControls } from "@/components/game/GameStage";
import { PauseMenu } from "@/components/game/PauseMenu";
import { ArtLoading } from "@/components/game/ArtLoading";
import { useSocial } from "@/components/social/SocialProvider";
import { QUESTS_PER_WORLD, type LevelSummary } from "@/content/catalogue";
import { MAX_HALF_HEARTS } from "@/content/shop";
import type { HuntDef } from "@/content/hunts";
import { Input } from "@/game/engine/input";
import { artReady, loadArt } from "@/game/engine/art";
import { sfx } from "@/game/engine/audio";
import { HuntSim } from "@/game/scenes/hunt";
import { drawHunt, paintHuntMap } from "@/game/render/hunt-art";
import { effectiveLook } from "@/lib/state";
import { shareLook } from "@/lib/social";
import { useRoomNet, type NetScene } from "@/lib/room-net";

const clock = (s: number) => {
  const k = Math.ceil(s);
  return `${Math.floor(k / 60)}:${String(k % 60).padStart(2, "0")}`;
};

export function HuntGame({ hunt, level, party = null }: { hunt: HuntDef; level: LevelSummary; party?: string | null }) {
  const { state, update } = useGame();
  const social = useSocial();
  const router = useRouter();
  const input = useMemo(() => new Input(), []);
  const look = effectiveLook(state);
  const still = state.settings.reducedMotion;
  const sword = state.inv.sword ?? 1;
  const [replay] = useState(() => state.progress[hunt.levelId]?.status === "completed");
  const sim = useMemo(
    () => new HuntSim(hunt, state.settings.intensity),
    // a new hunt per level, never rebuilt mid-round
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hunt],
  );
  const mapRef = useRef<HTMLCanvasElement | null>(null);
  const attackQ = useRef(false);
  const [art, setArt] = useState(artReady());
  const [phase, setPhase] = useState<HuntSim["phase"]>("ready");
  const [paused, setPaused] = useState(false);
  const [distress, setDistress] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [result, setResult] = useState<{ won: boolean; gems: number } | null>(null);
  // focus Start without scrolling the intro card (on a sideways phone the card is taller than the screen)
  const startBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    startBtn.current?.focus({ preventScroll: true });
  }, [art]);
  const [, tick] = useState(0);
  const myName = social.profile?.display_name ?? "You";
  const base = `/world/${level.pathwayId}`;

  useEffect(() => {
    if (!art) loadArt().then(() => setArt(true), () => setArt(true));
  }, [art]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setPaused((p) => !p);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2000);
    return () => clearTimeout(id);
  }, [toast]);

  // hunting with friends: everyone in the party sees each other and each other's trophies
  const coop = !!party && !!social.userId && !!social.profile;
  const net = useRoomNet({
    topic: coop ? `party:${party}` : null,
    scene: coop ? (sim as unknown as NetScene) : null,
    me: coop ? { id: social.userId!, name: myName, look: shareLook(look) } : null,
    look,
    onEvent: (ev, data, from) => ev === "score" && sim.setScore(from, Number(data.n) || 0),
  });

  const finish = () => {
    const won = sim.won();
    let gems = 0;
    if (won && !replay) gems = hunt.reward + sim.score;
    if (won) {
      const now = new Date().toISOString();
      update((s) => ({
        ...s,
        hearts: MAX_HALF_HEARTS,
        progress: { ...s.progress, [hunt.levelId]: { status: "completed", step: 0, updatedAt: now, completedAt: s.progress[hunt.levelId]?.completedAt ?? now } },
        skills: { ...s.skills, [hunt.levelId]: s.skills[hunt.levelId] ?? now },
        rewards: { ...s.rewards, crystals: s.rewards.crystals + gems, keys: s.rewards.keys + (replay ? 0 : 1) },
      }));
      sfx.win();
    } else sfx.faint();
    setResult({ won, gems });
  };

  const step = (dt: number) => {
    if (paused) return;
    const mv = input.move;
    const attack = input.takeAttack() || input.attackHeld || attackQ.current;
    attackQ.current = false;
    sim.step(dt, { mx: mv.x, my: mv.y, attack });
    for (const e of sim.events.splice(0)) {
      if (e.type === "swing") sfx.swing();
      else if (e.type === "tap") sfx.hit();
      else if (e.type === "catch") {
        if (e.mine) {
          sfx.gem();
          if (coop) net.emit("score", { n: sim.score });
        } else setToast(`${e.who} caught one!`);
      } else if (e.type === "end") {
        setPhase("done");
        finish();
      }
    }
    tick((n) => (n + 1) % 1000);
  };

  const draw = (c: CanvasRenderingContext2D, W: number, H: number, t: number) => {
    if (!art) return;
    if (!mapRef.current) mapRef.current = paintHuntMap(sim);
    drawHunt(c, sim, mapRef.current, W, H, t, look, myName, sword, still);
  };

  const start = () => {
    sim.start();
    setPhase("play");
    sfx.clue();
  };
  const skip = () => {
    if (!replay) update((s) => ({ ...s, progress: { ...s.progress, [hunt.levelId]: { status: "skipped", step: 0, updatedAt: new Date().toISOString() } } }));
    router.push(level.number < QUESTS_PER_WORLD ? `${base}?at=${level.number + 1}` : "/hub");
  };
  const again = () => router.push(`${base}?at=${level.number}&r=${Date.now()}${party ? `&party=${party}` : ""}`);
  const next = () => router.push(level.number < QUESTS_PER_WORLD ? `${base}?at=${level.number + 1}${party ? `&party=${party}` : ""}` : "/hub");

  if (!art) return <ArtLoading label={hunt.title} />;
  const board = sim.standings(myName);
  const chip = "flex min-h-[40px] items-center border-4 border-black px-2 font-pixel text-sm text-black shadow-[3px_3px_0_#000]";

  return (
    <div className="fixed inset-0 overflow-hidden bg-black" style={{ touchAction: "none", height: "100dvh" }}>
      <GameStage input={input} frozen={paused || phase !== "play"} update={step} draw={draw} onAction={() => (attackQ.current = true)} label={`${hunt.title}: a forest maze full of ${hunt.animals}.`} />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-2" style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}>
        <div className="pointer-events-auto flex flex-wrap gap-2">
          <span className={`${chip} bg-[#c8f0b0]`}>
            {hunt.icon} {hunt.title} · {level.number}/{QUESTS_PER_WORLD}
          </span>
          <span className={`${chip} ${sim.timeLeft < 15 ? "bg-[#f04040] text-white" : "bg-white"}`} role="timer">
            ⏱ {clock(sim.timeLeft)}
          </span>
          <span className={`${chip} bg-[#fcc838]`}>🏆 {sim.score}</span>
        </div>
        <div className="pointer-events-auto flex items-start gap-2">
          <ol className="border-4 border-black bg-[#fcf0c8] px-2 py-1 text-xs text-black shadow-[3px_3px_0_#000]" aria-label="Scoreboard">
            {board.slice(0, 5).map((r, i) => (
              <li key={r.name + i} className={r.me ? "font-bold" : ""}>
                {i === 0 && r.score > 0 ? "👑 " : `${i + 1}. `}
                {r.me ? "You" : r.name}
                {r.friend ? " 👥" : ""}: {r.score}
              </li>
            ))}
          </ol>
          <HudButton onClick={() => setPaused(true)} label="Pause">
            ❚❚
          </HudButton>
        </div>
      </div>

      {toast && phase === "play" && <p className="pointer-events-none absolute inset-x-0 bottom-28 z-10 mx-auto w-fit border-4 border-black bg-white px-3 py-1 text-sm text-black shadow-[3px_3px_0_#000]">{toast}</p>}

      <TouchControls input={input} actionLabel={phase === "play" ? "⚔" : null} />

      {phase === "ready" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="hunt-title">
          <div className="pixel-panel max-h-[92dvh] w-full max-w-lg space-y-3 overflow-y-auto p-5">
            <h2 id="hunt-title" className="title-outline text-center font-pixel text-3xl">
              {hunt.icon} {hunt.title}
            </h2>
            {hunt.intro.map((l) => (
              <p key={l}>{l}</p>
            ))}
            <div className="border-l-4 border-calm pl-3 text-sm">
              <p className="font-bold">How to hunt</p>
              <p>
                Walk with the arrow keys or WASD (on a phone, drag on the left). Face an animal and swing with Space (or ⚔). {hunt.hp > 1 ? `Each one takes ${hunt.hp} taps. ` : ""}
                You have {clock(sim.timeLeft)}. Match or beat every rival hunter to win!
              </p>
              {!coop && <p className="mt-1">Want company? Invite a friend from 👥 Friends (&quot;Invite to play&quot;, The Hunting Grounds) to hunt side by side.</p>}
              {coop && <p className="mt-1">👥 You&apos;re hunting with friends: their trophies show on the scoreboard.</p>}
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button ref={startBtn} className="pixel-btn pixel-btn-primary" onClick={start}>
                Start the hunt ▶
              </button>
              <Link href="/hub" className="pixel-btn">
                Back to the world map
              </Link>
            </div>
          </div>
        </div>
      )}

      {result && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="hunt-result">
          <div className="pixel-panel max-h-[92dvh] w-full max-w-md space-y-3 overflow-y-auto p-5 text-center">
            <h2 id="hunt-result" className="title-outline font-pixel text-4xl">
              {result.won ? "🏆 You won the hunt!" : "So close!"}
            </h2>
            <p className="text-sm">{result.won ? `You collected ${sim.score} trophies. The ${hunt.animals} are back in the bushes, safe and sound.` : "A rival hunter got a few more this time. Every hunt is practice, so try again!"}</p>
            <ol className="mx-auto max-w-xs text-left text-sm">
              {board.map((r, i) => (
                <li key={r.name + i} className={`flex justify-between border-b border-dashed border-line/40 py-0.5 ${r.me ? "font-bold" : ""}`}>
                  <span>
                    {i + 1}. {r.me ? "You" : r.name}
                    {r.friend ? " 👥" : ""}
                  </span>
                  <span className="font-pixel">{r.score} 🏆</span>
                </li>
              ))}
            </ol>
            {result.won && !replay && (
              <p className="font-pixel text-xl">
                <span className="text-[#a8105c]">◆</span> +{result.gems}
              </p>
            )}
            {result.won && (
              <div className="border-4 border-black bg-[#58d854] p-3 text-left text-black shadow-[4px_4px_0_#000]">
                <p className="font-pixel text-sm">⬆ Personality upgrade!</p>
                <p className="font-pixel text-xl">{hunt.skill.name}</p>
                <p>{hunt.skill.upgrade}</p>
              </div>
            )}
            {result.won && (
              <div className="border-l-4 border-calm pl-3 text-left text-sm">
                <p className="font-bold">Try it in real life? (optional)</p>
                <p>{hunt.practiceTip}</p>
              </div>
            )}
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {result.won ? (
                <button className="pixel-btn pixel-btn-primary" onClick={next} autoFocus>
                  {level.number < QUESTS_PER_WORLD ? `Next grounds: level ${level.number + 1} ▶` : "Back to the world map"}
                </button>
              ) : (
                <button className="pixel-btn pixel-btn-primary" onClick={again} autoFocus>
                  Hunt again ▶
                </button>
              )}
              {result.won && (
                <button className="pixel-btn" onClick={again}>
                  Hunt again
                </button>
              )}
              <Link href="/hub" className="pixel-btn">
                World map
              </Link>
            </div>
          </div>
        </div>
      )}

      <PauseMenu
        open={paused}
        distress={distress}
        exitLabel="Exit to the world map"
        onResume={() => (setPaused(false), setDistress(false))}
        onExit={() => router.push("/hub")}
        onSkip={replay ? undefined : skip}
        onDistress={() => setDistress(true)}
      />
    </div>
  );
}
