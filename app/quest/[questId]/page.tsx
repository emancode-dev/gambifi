"use client";

import Link from "next/link";
import { notFound, useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { useGame } from "@/components/GameProvider";
import { HouseGame } from "@/components/game/HouseGame";
import { PageShell } from "@/components/ui/TopBar";
import { getLevel } from "@/content/catalogue";
import { getRoom } from "@/content/quests";
import { getRace } from "@/content/races";
import { RaceGame } from "@/components/game/RaceGame";
import { getChapter } from "@/content/adventure";
import { AdventureGame } from "@/components/game/AdventureGame";
import { getHunt } from "@/content/hunts";
import { HuntGame } from "@/components/game/HuntGame";
import { getPathway } from "@/content/pathways";
import { isLevelOpen } from "@/lib/state";

export default function QuestPage() {
  return (
    <Suspense fallback={null}>
      <Quest />
    </Suspense>
  );
}

function Quest() {
  const { questId } = useParams<{ questId: string }>();
  const params = useSearchParams();
  const party = params.get("party");
  const follow = params.get("follow") === "1";
  const { state, ready } = useGame();
  const router = useRouter();
  const level = getLevel(questId);

  useEffect(() => {
    if (ready && !state.avatar) router.replace("/character");
  }, [ready, state.avatar, router]);

  if (!level) notFound();
  if (!ready || !state.avatar) return null;

  const room = getRoom(questId);
  const race = getRace(questId);
  const chapter = getChapter(questId);
  const hunt = getHunt(questId);
  const back = `/world/${level.pathwayId}`;

  if ((!room && !race && !chapter && !hunt) || !getPathway(level.pathwayId)?.playable) {
    return (
      <PageShell>
        <h1 className="title-outline font-pixel text-4xl">{level.title}</h1>
        <p className="pixel-panel mt-3 p-4">⏳ Coming soon. This world&apos;s quests are being rebuilt, and they will open in a future update.</p>
        <Link href={back} className="pixel-btn mt-4">
          Back
        </Link>
      </PageShell>
    );
  }

  // joining a friend's quest skips the "finish the house before" rule: you're their guest
  if (!follow && !isLevelOpen(state, level.pathwayId, level.number) && state.progress[level.id]?.status !== "completed") {
    return (
      <PageShell>
        <h1 className="title-outline font-pixel text-4xl">{chapter?.title ?? race?.arena ?? room?.house}</h1>
        <p className="pixel-panel mt-3 p-4">This door opens after house {level.number - 1}. You can finish or skip that one first, both count.</p>
        <Link href={`/quest/${level.pathwayId}-${level.number - 1}`} className="pixel-btn pixel-btn-primary mt-4">
          Go to house {level.number - 1}
        </Link>
      </PageShell>
    );
  }

  // racing arenas are played solo; a friend's party link still brings you back to their world afterwards
  if (race) return <RaceGame key={questId} race={race} level={level} party={party} />;
  // World 5's adventure chapters are solo too
  if (chapter) return <AdventureGame key={questId} chapter={chapter} level={level} party={party} />;
  // World 7's hunts (friends in the party hunt alongside)
  if (hunt) return <HuntGame key={questId} hunt={hunt} level={level} party={party} />;
  return <HouseGame key={`${questId}-${party ?? ""}-${follow}`} room={room!} level={level} party={party} follow={follow} />;
}
