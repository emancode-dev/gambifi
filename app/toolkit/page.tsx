"use client";

// The Skill Library: your skills as collectible pixel cards (one per level of every world), shelved in
// the library, with the cards you haven't won yet shown face down. Plans you've made are pinned up as
// scrolls.

import Link from "next/link";
import { useGame } from "@/components/GameProvider";
import { PageShell } from "@/components/ui/TopBar";
import { ItemIconImg } from "@/components/ui/ItemIconImg";
import { roomsFor } from "@/content/quests";
import { PATHWAYS } from "@/content/pathways";
import { levelsFor } from "@/content/catalogue";
import type { ItemIcon } from "@/game/engine/types";

/** A picture for each world's cards. */
const WORLD_ICON: ItemIcon[] = ["letter", "map", "key-gold", "badge", "compass", "gem-red", "seed", "feather", "key-silver", "flower"];

interface Card {
  key: string;
  world: number;
  name: string;
  text: string;
  level: string;
}

/** Every skill card in the game: house quests carry their own; races, journeys, battles, hunts and the farm use their level's. */
function allCards(): Card[] {
  return PATHWAYS.flatMap((p, w) => {
    const rooms = new Map(roomsFor(p.id).map((r) => [r.levelId, r]));
    return levelsFor(p.id).map((lv) => {
      const r = rooms.get(lv.id);
      // worlds whose levels aren't houses (or whose houses were generated) use the catalogue's skill
      const own = r && r.skill.key && !r.skill.key.startsWith(p.id + "-") ? r.skill : null;
      return { key: own?.key ?? lv.id, world: w, name: own?.name ?? lv.skill, text: own?.card ?? lv.objective, level: lv.title };
    });
  });
}

export default function Toolkit() {
  const { state, ready, update } = useGame();
  if (!ready) return null;

  const cards = allCards();
  const has = (c: Card) => !!state.skills[c.key] || !!state.skills[`${PATHWAYS[c.world].id}-${cards.filter((x) => x.world === c.world).indexOf(c) + 1}`];
  const won = cards.filter(has).length;
  const plans = Object.entries(state.plans);
  const notes = Object.entries(state.notes).filter(([k]) => k !== "companion");
  const noteLabels: Record<string, string> = {
    social_goal: "Village goal",
    meaningful_social_activity: "A social activity that matters to me",
  };

  return (
    <PageShell wide backdrop="library">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="flex items-center gap-2 border-4 border-black bg-[#3c5c7c] px-3 py-1 font-pixel text-3xl text-white shadow-[4px_4px_0_#000] sm:text-4xl">📚 Skill Library</h1>
        <p className="border-4 border-black bg-[#fcc838] px-3 py-1 font-pixel text-black shadow-[3px_3px_0_#000]">
          🃏 {won}/{cards.length} cards
        </p>
      </div>
      <p className="mt-2">Every level you finish wins a skill card. Read them again whenever they&apos;re useful.</p>

      {PATHWAYS.map((p, w) => {
        const set = cards.filter((c) => c.world === w);
        return (
          <section key={p.id} className="mt-6">
            <h2 className="flex items-center gap-2 font-pixel text-lg">
              <span className="border-2 border-black px-2 text-white" style={{ background: p.color }}>
                {w + 1}
              </span>
              {p.world}
              <span className="text-sm text-black/60">
                {set.filter(has).length}/{set.length}
              </span>
            </h2>
            {/* a library shelf of cards */}
            <ul className="mt-2 grid grid-cols-2 gap-3 border-b-8 border-[#6c4424] pb-3 shadow-[0_6px_0_#3c2414] sm:grid-cols-3 lg:grid-cols-5">
              {set.map((c) =>
                has(c) ? (
                  <li key={c.key} className="flex flex-col border-4 border-black bg-[#fff8e8] shadow-[3px_3px_0_#000]">
                    <span className="flex items-center justify-between px-2 py-1 font-pixel text-xs text-white" style={{ background: p.color }}>
                      <span className="truncate">{c.level}</span>
                      <span>★</span>
                    </span>
                    <span className="flex justify-center border-b-4 border-black bg-[linear-gradient(#fdf0c8,#f4dca0)] py-2">
                      <ItemIconImg icon={WORLD_ICON[w]} className="h-10 w-10" />
                    </span>
                    <span className="px-2 pt-1 font-pixel text-sm leading-tight">{c.name}</span>
                    <span className="px-2 pb-2 text-xs leading-snug">{c.text}</span>
                  </li>
                ) : (
                  <li key={c.key} className="flex min-h-[150px] flex-col items-center justify-center gap-1 border-4 border-black bg-[repeating-linear-gradient(45deg,#3c3a6c_0_8px,#34325c_8px_16px)] text-center shadow-[3px_3px_0_#000]" aria-label={`Card not won yet: ${c.level}`}>
                    <span className="flex h-10 w-10 items-center justify-center border-4 border-black bg-[#fcc838] font-pixel text-xl text-black">?</span>
                    <span className="px-1 font-pixel text-xs leading-tight text-white/80">{c.level}</span>
                  </li>
                ),
              )}
            </ul>
          </section>
        );
      })}

      {won === 0 && (
        <p className="mt-4">
          No cards yet. Light a lantern in{" "}
          <Link href="/world/social_interaction" className="underline">
            the Silent Village
          </Link>{" "}
          to win your first.
        </p>
      )}

      <h2 className="mt-8 font-pixel text-2xl">📜 My plans</h2>
      {plans.length === 0 ? (
        <p className="mt-2">Plans you build in quests are pinned up here.</p>
      ) : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {plans.map(([key, plan]) => (
            <li key={key} className="relative border-4 border-black bg-[#fdf0c8] px-4 py-3 shadow-[3px_3px_0_#000]">
              {/* the scroll's rolled ends */}
              <span className="absolute -top-2 left-2 right-2 h-3 rounded-full border-2 border-black bg-[#e8c890]" aria-hidden />
              <span className="absolute -bottom-2 left-2 right-2 h-3 rounded-full border-2 border-black bg-[#e8c890]" aria-hidden />
              <div className="flex items-center justify-between gap-2">
                <p className="font-pixel">{plan.title}</p>
                <button
                  className="text-sm underline"
                  onClick={() =>
                    update((s) => {
                      const { [key]: _removed, ...rest } = s.plans;
                      return { ...s, plans: rest };
                    })
                  }
                >
                  Delete
                </button>
              </div>
              {plan.items.length ? (
                <ul className="mt-2 list-disc pl-5 text-sm">
                  {plan.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm">No items chosen.</p>
              )}
            </li>
          ))}
        </ul>
      )}

      {notes.length > 0 && (
        <>
          <h2 className="mt-8 font-pixel text-2xl">🎯 Goals</h2>
          <ul className="mt-3 space-y-2">
            {notes.map(([k, v]) => (
              <li key={k} className="border-4 border-black bg-[#fff8e8] p-3 shadow-[3px_3px_0_#000]">
                <span className="font-bold">{noteLabels[k] ?? k}:</span> {v}
              </li>
            ))}
          </ul>
        </>
      )}
    </PageShell>
  );
}
