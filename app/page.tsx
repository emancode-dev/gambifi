"use client";

import Link from "next/link";
import { useGame } from "@/components/GameProvider";
import { PixelSprite } from "@/components/ui/PixelSprite";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { WorldThumb } from "@/components/ui/WorldThumb";
import { Logo } from "@/components/ui/Logo";
import { InstallAppButton } from "@/components/ui/InstallApp";
import { TAGLINE } from "@/components/landing/Showreel";
import { FeatureTrail, MapBackdrop, MazeScene, OrbitGlobe, type Feature } from "@/components/landing/Sections";
import { NPCS } from "@/game/assets/sprites";
import { DEFAULT_LOOK, type Look } from "@/game/assets/paperdoll";
import type { BuildingId } from "@/game/render/tiles";
import { PATHWAYS } from "@/content/pathways";
import { WORLDS } from "@/content/worlds";
import { effectiveLook, gearFrom } from "@/lib/state";
import { signOut, useAuth } from "@/lib/auth";

const LANDMARK: BuildingId[] = ["cottageA", "inn", "manor", "iglooA", "strawHut", "roundStone", "treehouse", "dome", "caveDoor", "pagoda"];

const FEATURES: Feature[] = [
  { icon: "map", title: "Ten worlds", text: "Village stories, snowy kart and horse races, a jungle-to-castle journey, stadium battles, hunting grounds, a rescue up a mountain, a dungeon escape, and your own farm." },
  { icon: "key-gold", title: "Story quests", text: "Short stories, light on talking. Every world is a different kind of game, with five levels that save as you go." },
  { icon: "gear", title: "Things to do, not tests", text: "Bake, spar, race, hunt, chase a thief, care for a puppy, build a farm. Everything has hints, can be skipped, and never punishes you." },
  { icon: "ribbon", title: "Your own hero", text: "Choose hair, skin, outfit, colours and accessories. Boots, armour, capes and hats from the shop show on your hero straight away." },
  { icon: "coin", title: "The Toolkit Shop", text: "Spend gems on gear, weapons, spells, boats and style. Try anything on in front of the shop mirror before you buy." },
  { icon: "heart", title: "Gentle adventure", text: "Swing a sword, collect gems and dodge creatures. Running out of hearts just sends you back to a campfire, never loses progress." },
  { icon: "book", title: "Skills you keep", text: "Every level wins a skill card for your Skill Library. Plans you build are pinned up there, and your Journey shows how far you've come." },
  { icon: "card", title: "Your squad", text: "Add friends, team up in stadium battles and hunts, duel in the Training Arena, and hang out in the Chamber, with filters, blocking and reporting built in." },
];

export default function Landing() {
  const { state, ready } = useGame();
  const { user, configured } = useAuth();
  const returning = ready && state.onboarded && !!state.avatar;
  const hero: Look = ready && state.avatar ? effectiveLook(state) : { ...DEFAULT_LOOK, outfit: 1, cape: 1 };
  const gear = ready ? gearFrom(state) : { boots: 1, armor: 1 };
  const playHref = returning ? "/hub" : "/onboarding";

  return (
    <>
      <SiteHeader sections />
      <main id="main">
        {/* ---------------------------------------------------------------- hero */}
        <section className="relative overflow-hidden border-b-4 border-black bg-[linear-gradient(#5cb8f0_0%,#9fdcf8_55%,#8cc85a_55%)]">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-6 px-4 py-8 sm:py-12 md:grid-cols-[1.1fr_1fr]">
            <div className="space-y-4">
              <h1 className="flex items-center gap-3">
                <Logo size={56} />
                <span className="title-outline font-pixel text-4xl leading-tight sm:text-6xl">Main Quest</span>
              </h1>
              <p className="max-w-xl text-lg font-semibold text-[#1a1620] sm:text-xl">Your main character era starts here. A cosy pixel adventure where you level up everyday wellbeing skills, one small quest at a time.</p>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <Link href={playHref} className="pixel-btn pixel-btn-primary justify-center py-3 text-lg">
                  {returning ? "Continue your journey ▶" : "Start your adventure ▶"}
                </Link>
                {configured && !user && (
                  <Link href="/login" className="pixel-btn justify-center py-3">
                    Log in
                  </Link>
                )}
                {configured && !user && (
                  <Link href="/login?mode=signup" className="pixel-btn pixel-btn-gold justify-center py-3">
                    Create a free account
                  </Link>
                )}
                {/* only shows where the game can be installed (and isn't already) */}
                <InstallAppButton />
              </div>
              {configured && user && (
                <p className="text-sm text-[#1a1620]">
                  Signed in as <b className="break-all">{user.email}</b> ·{" "}
                  <button className="underline" onClick={() => signOut()}>
                    Log out
                  </button>
                </p>
              )}
              <p className="text-sm text-[#1a1620]/80">Free to play. No account needed: progress saves on your device, and cloud saves are optional.</p>
            </div>
            <div className="pixel-panel bg-[#fcf0c8] p-3">
              <WorldThumb biome="meadow" building="cottageA" hero={hero} label="Your hero outside a cottage in the Silent Village" />
              <div className="mt-3 flex flex-wrap items-end justify-around gap-y-2" aria-hidden>
                <PixelSprite look={hero} gear={gear} held={{ kind: "sword", level: 1, swing: null }} size={80} />
                <PixelSprite look={NPCS.wren} size={64} />
                <PixelSprite look={NPCS.odo} size={64} dir="left" />
                <PixelSprite look={NPCS.miri} size={64} />
              </div>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- what's inside: a little world with everything in it circling round */}
        <section id="features" className="scroll-mt-20 overflow-hidden border-b-4 border-black bg-[radial-gradient(ellipse_at_center,#2c2450,#141024_70%)] py-12 text-white">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 px-4 md:grid-cols-[1fr_1.1fr]">
            <div className="space-y-3">
              <h2 className="title-outline font-pixel text-3xl sm:text-5xl">What&apos;s inside</h2>
              <p className="text-lg text-white/90">A whole little world. Keys and gems, swords and shields, eggs, milk and honey, maps and scrolls, and the friends you meet along the way.</p>
              <p className="text-white/75">Everything circling the planet is something you can find, win, buy or meet in the game.</p>
              {/* twinkling stars */}
              <p className="font-pixel text-sm text-[#fcc838]">✦ ✧ ✦ Scroll down to follow the trail ↓</p>
            </div>
            <OrbitGlobe />
          </div>
        </section>

        {/* ---------------------------------------------------------------- the feature trail */}
        <section className="border-b-4 border-black bg-[#8cc85a] bg-[radial-gradient(#7cb84c_1px,transparent_1px)] bg-[length:14px_14px] py-12">
          <div className="mx-auto max-w-5xl px-4">
            <h2 className="title-outline text-center font-pixel text-3xl sm:text-4xl">Follow the trail</h2>
            <p className="mx-auto mt-2 max-w-xl text-center font-semibold text-[#1a1620]">Eight stops along the road, from your first quest to your own little farm.</p>
            <FeatureTrail features={FEATURES} />
          </div>
        </section>

        {/* ---------------------------------------------------------------- worlds */}
        <section id="worlds" className="scroll-mt-20 border-b-4 border-black bg-[#241c34] py-10">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="title-outline font-pixel text-3xl sm:text-4xl">Ten worlds, ten whole vibes</h2>
            <p className="mt-2 max-w-2xl text-white/85">Each world is a different kind of game, and each one practises a different skill. All ten are open.</p>
            <ol className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {PATHWAYS.map((p, i) => (
                <li key={p.id} className="flex flex-col gap-1">
                  <WorldThumb biome={WORLDS[i].biome} building={LANDMARK[i]} label={`${p.world}: ${TAGLINE[p.id]}`} />
                  <span className="font-pixel text-sm leading-tight text-[#fcc838]">
                    {i + 1}. {p.world}
                  </span>
                  <span className="text-xs text-white/80">{TAGLINE[p.id]}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ---------------------------------------------------------------- safety */}
        <section id="safety" className="scroll-mt-20 border-y-4 border-black bg-[#e8f4e0] py-10 text-[#1a1620]">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-6 px-4 md:grid-cols-[1fr_280px]">
            <div className="space-y-4">
              <div className="space-y-2">
                <h2 className="font-pixel text-3xl">You&apos;re in control</h2>
                <ul className="list-disc space-y-1 pl-5">
                  <li>Pause, skip or leave any quest at any time. Skipping never blocks you.</li>
                  <li>No streaks, no lost progress, no penalties for taking a break.</li>
                  <li>A &quot;This is feeling like too much&quot; button is always one tap away in the pause menu.</li>
                  <li>Reduced motion, high contrast, bigger text, and full keyboard and screen-reader support.</li>
                  <li>Your progress stays on your device unless you choose cloud saves. You can export or delete it all.</li>
                </ul>
              </div>
              <div className="border-4 border-black bg-white p-4 shadow-[4px_4px_0_#000]">
                <p className="font-pixel text-lg">Important</p>
                <p className="mt-1">
                  Main Quest is a self-guided skill-practice game. It is <b>not</b> a diagnosis, a medical device, or a substitute for professional care.
                </p>
                <p className="mt-2">
                  If you are in crisis or feel unsafe, please contact your local emergency services, or see the{" "}
                  <Link href="/support" className="underline">
                    Support page
                  </Link>
                  .
                </p>
              </div>
            </div>
            {/* your hero, calm and ready, in a little hedge maze: you choose every step */}
            <figure className="space-y-2">
              <MazeScene hero={hero} />
              <figcaption className="text-center font-pixel text-sm">You choose every step.</figcaption>
            </figure>
          </div>
        </section>

        {/* ---------------------------------------------------------------- final call, over the world map */}
        <div className="relative overflow-hidden">
          <MapBackdrop hero={hero} />
          <section className="relative mx-auto max-w-6xl px-4 py-16 text-center">
            <h2 className="title-outline font-pixel text-4xl sm:text-5xl">Ready when you are</h2>
            <p className="mx-auto mt-2 max-w-md font-semibold text-white [text-shadow:2px_2px_0_#000]">Ten worlds are waiting on the map. Your main quest starts with one step.</p>
            <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
              <Link href={playHref} className="pixel-btn pixel-btn-primary justify-center py-3 text-lg">
                {returning ? "Continue your journey ▶" : "Start your adventure ▶"}
              </Link>
              {returning && (
                <Link href="/onboarding" className="pixel-btn justify-center py-3">
                  Change what I&apos;m working on
                </Link>
              )}
              {configured && !user && (
                <Link href="/login" className="pixel-btn justify-center py-3">
                  Log in
                </Link>
              )}
            </div>
          </section>
          <footer className="relative border-t-4 border-black bg-[#1a1620]/80 px-4 py-6 text-sm text-white/85 backdrop-blur-[2px]" style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}>
            <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-2">
                <Logo size={22} /> Main Quest · a prototype, content pending clinical review.
              </p>
              <nav aria-label="Footer" className="flex flex-wrap gap-3">
                <Link href="/support" className="underline">Support</Link>
                <Link href="/settings" className="underline">Settings & privacy</Link>
                {configured && (user ? <button className="underline" onClick={() => signOut()}>Log out</button> : <Link href="/login" className="underline">Log in</Link>)}
              </nav>
            </div>
            <p className="mx-auto mt-2 max-w-6xl text-xs text-white/60">Art: Ninja Adventure Asset Pack by Pixel-boy and AAA (CC0), recoloured, plus original hero and machine art.</p>
          </footer>
        </div>
      </main>
    </>
  );
}
