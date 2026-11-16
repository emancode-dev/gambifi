"use client";

// Worlds 8 and 9 are one long quest each (content/longquests.ts). This sets up the companion: a boy if your
// hero is a girl, a girl if your hero is a boy (from the pronouns on your character page). If your pronouns
// don't say, you choose once, and the same companion appears in both worlds.

import Link from "next/link";
import { useMemo } from "react";
import { useGame } from "@/components/GameProvider";
import { AdventureGame } from "@/components/game/AdventureGame";
import { PageShell } from "@/components/ui/TopBar";
import { PixelSprite } from "@/components/ui/PixelSprite";
import type { Look } from "@/game/assets/paperdoll";
import type { Chapter } from "@/content/adventure";
import { getLongQuest } from "@/content/longquests";
import { getLevel, QUESTS_PER_WORLD } from "@/content/catalogue";

const MATES: Record<"boy" | "girl", { name: string; look: Look }> = {
  boy: { name: "Leo", look: { skin: 2, hair: 2, hairColor: 0, eyes: 2, outfitStyle: 0, outfit: 1, accessory: 3, cape: 0 } },
  girl: { name: "Mia", look: { skin: 1, hair: 4, hairColor: 6, eyes: 3, outfitStyle: 2, outfit: 5, accessory: 4, cape: 0 } },
};

/** Your hero's pronouns decide the companion: she/her travels with Leo, he/him with Mia. */
function mateFor(pronouns: string, chosen: string | undefined): "boy" | "girl" | null {
  if (chosen === "boy" || chosen === "girl") return chosen;
  const p = pronouns.toLowerCase();
  if (/\b(she|her|hers)\b/.test(p)) return "boy";
  if (/\b(he|him|his)\b/.test(p)) return "girl";
  return null;
}

export function LongQuest({ pathwayId, party }: { pathwayId: string; party: string | null }) {
  const { state, update } = useGame();
  const quest = getLongQuest(pathwayId);
  const kind = mateFor(state.avatar?.pronouns ?? "", state.notes?.companion);
  const mate = kind ? MATES[kind] : null;

  // with the name filled in everywhere ({mate} in the lines and goals)
  const chapter = useMemo((): Chapter | null => {
    if (!quest || !mate) return null;
    const fill = (s: string) => s.replaceAll("{mate}", mate.name);
    return { ...quest, intro: quest.intro.map(fill), afterCompanion: quest.afterCompanion?.map(fill), outro: quest.outro.map(fill), goals: quest.goals.map((g) => ({ ...g, text: fill(g.text) })) };
  }, [quest, mate]);

  if (!quest) return null;
  if (!mate || !chapter)
    return (
      <PageShell>
        <h1 className="title-outline font-pixel text-4xl">
          {quest.icon} {quest.title}
        </h1>
        <div className="pixel-panel mt-3 space-y-3 p-4">
          <p className="font-bold">Who travels with you?</p>
          <p className="text-sm">A friend will join you on the mountain. Choose who it is (you only choose once).</p>
          <div className="flex flex-wrap gap-3">
            {(["boy", "girl"] as const).map((k) => (
              <button key={k} className="pixel-btn flex-col gap-1 py-2" onClick={() => update((s) => ({ ...s, notes: { ...s.notes, companion: k } }))}>
                <PixelSprite look={MATES[k].look} size={64} />
                <span className="font-pixel">{MATES[k].name}</span>
              </button>
            ))}
          </div>
          <Link href="/hub" className="text-sm underline">
            Back to the world map
          </Link>
        </div>
      </PageShell>
    );

  // carry on from the first level you haven't finished (finished everything: play it again from the start)
  let done = 0;
  while (done < QUESTS_PER_WORLD && ["completed", "skipped"].includes(state.progress[`${pathwayId}-${done + 1}`]?.status ?? "")) done++;
  if (done >= QUESTS_PER_WORLD) done = 0;
  const level = getLevel(`${pathwayId}-${done + 1}`);
  if (!level) return null;
  return <AdventureGame key={`${pathwayId}-${done}`} chapter={chapter} level={level} party={party} quest={{ pathwayId, done, mate: mate.look }} />;
}
