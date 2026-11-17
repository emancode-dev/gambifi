"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { Hearts } from "@/components/game/Hud";
import { HudButton } from "@/components/game/GameStage";
import { Logo } from "@/components/ui/Logo";
import { Overlay } from "@/components/game/Overlay";
import { WorldMap, type NodeState } from "@/components/game/WorldMap";
import { PATHWAYS } from "@/content/pathways";
import { levelsFor } from "@/content/catalogue";
import { BIOME_GROUND, CHAPTERS, WORLDS } from "@/content/worlds";
import { worldDone, worldUnlocked } from "@/lib/state";
import { holdPhoneGestures } from "@/lib/viewport";
import { useSocial } from "@/components/social/SocialProvider";

export default function Hub() {
  const { state, ready } = useGame();
  const social = useSocial();
  const router = useRouter();
  const [selected, setSelected] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const [cardHidden, setCardHidden] = useState(false);

  useEffect(() => {
    if (ready && !state.onboarded) router.replace("/onboarding");
    else if (ready && !state.avatar) router.replace("/character");
  }, [ready, state.onboarded, state.avatar, router]);

  // dragging the map shouldn't pinch-zoom or pull-to-refresh the page on phones
  useEffect(() => holdPhoneGestures(), []);

  const states: NodeState[] = useMemo(() => {
    const current = PATHWAYS.findIndex((p) => p.playable && worldUnlocked(state, p.id) && !worldDone(state, p.id));
    return PATHWAYS.map((p, i) => (!p.playable ? "soon" : worldDone(state, p.id) ? "done" : i === current ? "current" : worldUnlocked(state, p.id) ? "open" : "locked"));
  }, [state]);

  useEffect(() => {
    if (selected === null && ready) {
      const cur = states.indexOf("current");
      if (cur >= 0) setSelected(cur);
    }
  }, [ready, states, selected]);

  if (!ready || !state.avatar) return null;

  const done = (id: string) => levelsFor(id).filter((l) => state.progress[l.id]?.status === "completed").length;
  const sel = selected !== null ? PATHWAYS[selected] : null;
  const selState = selected !== null ? states[selected] : null;

  return (
    <div className="fixed inset-0 select-none overflow-hidden bg-[#16602a]">
      <h1 className="sr-only">World map</h1>
      <WorldMap
        states={states}
        names={PATHWAYS.map((p) => p.world)}
        selected={selected}
        avatar={state.avatar}
        still={state.settings.reducedMotion}
        onSelect={(i) => (setCardHidden(false), selected === i && states[i] !== "locked" && states[i] !== "soon" ? router.push(`/world/${PATHWAYS[i].id}`) : setSelected(i))}
      />

      {/* keyboard / screen-reader access to every world */}
      <nav className="sr-only focus-within:not-sr-only focus-within:absolute focus-within:left-2 focus-within:top-16 focus-within:z-30 focus-within:flex focus-within:flex-col focus-within:gap-1" aria-label="Worlds">
        {PATHWAYS.map((p, i) => (
          <button key={p.id} className="pixel-btn min-h-[32px] py-0 text-sm" onFocus={() => (setCardHidden(false), setSelected(i))} onClick={() => states[i] !== "locked" && states[i] !== "soon" && router.push(`/world/${p.id}`)}>
            {i + 1}. {p.world}, {states[i]}
          </button>
        ))}
      </nav>

      {/* title banner */}
      <div className="pointer-events-none absolute left-1/2 top-2 z-10 hidden -translate-x-1/2 lg:block">
        <div className="border-4 border-[#2a1e3c] bg-[#5c3014] px-1 py-1 shadow-[4px_4px_0_rgba(0,0,0,0.5)]">
          <div className="border-2 border-[#c88848] bg-[#2a1e3c] px-6 py-1 text-center">
            <p className="font-pixel text-xl tracking-widest text-[#fcc838] [text-shadow:2px_2px_0_#000]">QUEST WITHIN</p>
            <p className="font-pixel text-[10px] tracking-[0.3em] text-[#e8c088]">THE WORLD MAP</p>
          </div>
        </div>
      </div>

      {/* HUD */}
      <div className="hud-top pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2">
        {/* on narrow phones the buttons wrap onto a second row instead of running off the screen */}
        <div className="pointer-events-auto flex min-w-0 flex-wrap gap-1.5 sm:gap-2">
          <Link href="/" aria-label="Main Quest home" className="flex min-h-[40px] items-center gap-1.5 border-4 border-black bg-[#d82800] px-2 py-1 font-pixel text-white shadow-[3px_3px_0_#000] sm:px-3">
            <Logo size={22} />
            <span className="hidden sm:inline">Main Quest</span>
          </Link>
          <HudButton onClick={() => router.push("/shop")} label="Shop">🛒<span className="hidden sm:inline">&nbsp;Shop</span></HudButton>
          <HudButton onClick={() => social.openFriends()} label="Friends">👥<span className="hidden sm:inline">&nbsp;Friends</span></HudButton>
          <HudButton onClick={() => router.push("/chamber")} label="Discussion Chamber">💬<span className="hidden sm:inline">&nbsp;Chamber</span></HudButton>
          <HudButton onClick={() => router.push("/arena")} label="Training Arena">⚔<span className="hidden sm:inline">&nbsp;Arena</span></HudButton>
        </div>
        <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-1">
          <div className="flex gap-1.5 sm:gap-2">
            <span className="flex min-h-[40px] items-center border-4 border-black bg-[#fcc838] px-2 font-pixel text-sm text-black shadow-[3px_3px_0_#000]">
              <span className="text-[#a8105c]">◆</span>&nbsp;{state.rewards.crystals}
            </span>
            <HudButton onClick={() => setMenu(true)} label="Menu">☰</HudButton>
          </div>
          <Hearts halves={state.hearts} small />
        </div>
      </div>

      {/* selected world */}
      {sel && selState && !cardHidden && (
        <div className="absolute z-20 flex flex-wrap items-center gap-3 border-4 border-black bg-[#fcf0c8] p-3 text-black shadow-[5px_5px_0_#000] sm:!left-auto sm:w-[360px]" style={{ bottom: "calc(0.75rem + var(--safe-b))", left: "calc(0.75rem + var(--safe-l))", right: "calc(0.75rem + var(--safe-r))" }} aria-live="polite">
          <button
            type="button"
            onClick={() => setCardHidden(true)}
            aria-label="Close this card"
            className="absolute -right-3 -top-3 flex h-8 w-8 items-center justify-center border-4 border-black bg-[#d82800] font-pixel text-sm text-white shadow-[2px_2px_0_#000]"
          >
            ✕
          </button>
          <div className="min-w-0 flex-1">
            <p className="font-pixel text-xs uppercase text-[#a8105c]">Chapter {selected! + 1}</p>
            <p className="font-pixel text-lg leading-tight">{sel.world}</p>
            {selState !== "locked" && selState !== "soon" && <p className="my-1 text-sm italic">{CHAPTERS[selected!]}</p>}
            <p className="text-sm">
              {selState === "soon"
                ? "⏳ Coming soon. This world's quests are being rebuilt, and it will open in a future update."
                : selState === "locked"
                ? `🔒 The Gloom still covers this land. Finish ${PATHWAYS[selected! - 1]?.world ?? "the previous world"} to lift it.`
                : `${BIOME_GROUND[WORLDS[selected!].biome].name} · ${done(sel.id)}/${levelsFor(sel.id).length} quests${selState === "done" ? " · ★ complete" : ""}`}
            </p>
            {state.startPathway === sel.id && <p className="text-xs font-bold text-[#d82800]">Your starting world</p>}
          </div>
          {selState !== "locked" && selState !== "soon" && (
            <button className="pixel-btn pixel-btn-primary" onClick={() => router.push(`/world/${sel.id}`)} autoFocus>
              {selState === "done" ? "Revisit ▶" : "Enter ▶"}
            </button>
          )}
        </div>
      )}

      {menu && (
        <Overlay title="Menu" onClose={() => setMenu(false)}>
          <div className="grid gap-2">
            <Link href="/character" className="pixel-btn">Character</Link>
            <Link href="/toolkit" className="pixel-btn">Skills & plans</Link>
            <Link href="/journey" className="pixel-btn">Journey</Link>
            <Link href="/onboarding" className="pixel-btn">Change what I&apos;m working on</Link>
            <Link href="/settings" className="pixel-btn">Settings</Link>
            <Link href="/support" className="pixel-btn">Support</Link>
          </div>
        </Overlay>
      )}
    </div>
  );
}
