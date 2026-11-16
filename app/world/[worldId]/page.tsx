"use client";

import Link from "next/link";
import { notFound, useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { useGame } from "@/components/GameProvider";
import { PageShell } from "@/components/ui/TopBar";
import { WorldGame } from "@/components/game/WorldGame";
import { getPathway, PATHWAYS } from "@/content/pathways";
import { isLevelOpen, worldUnlocked } from "@/lib/state";
import { AdventureGame } from "@/components/game/AdventureGame";
import { RacePark } from "@/components/game/RacePark";
import { getChapter } from "@/content/adventure";
import { getHunt } from "@/content/hunts";
import { HuntGame } from "@/components/game/HuntGame";
import { StadiumRun } from "@/components/game/StadiumRun";
import { LongQuest } from "@/components/game/LongQuest";
import { FarmGame } from "@/components/game/FarmGame";
import { getLevel, QUESTS_PER_WORLD } from "@/content/catalogue";

export default function WorldPage() {
  return (
    <Suspense fallback={null}>
      <World />
    </Suspense>
  );
}

function World() {
  const { worldId } = useParams<{ worldId: string }>();
  const party = useSearchParams().get("party");
  const pathway = getPathway(worldId);
  const { state, ready } = useGame();
  const router = useRouter();

  useEffect(() => {
    if (ready && !state.avatar) router.replace("/character");
  }, [ready, state.avatar, router]);

  if (!pathway) notFound();
  if (!ready || !state.avatar) return null;

  if (!pathway.playable) {
    return (
      <PageShell>
        <h1 className="title-outline font-pixel text-4xl">{pathway.world}</h1>
        <p className="pixel-panel mt-3 p-4">⏳ Coming soon. This world&apos;s quests are being rebuilt, and it will open in a future update.</p>
        <Link href="/hub" className="pixel-btn mt-4">World map</Link>
      </PageShell>
    );
  }

  // a friend's invite lets you visit their world even if you haven't reached it yet
  if (!party && !worldUnlocked(state, worldId)) {
    const prev = PATHWAYS[pathway.order - 2];
    return (
      <PageShell>
        <h1 className="title-outline font-pixel text-4xl">{pathway.world}</h1>
        <p className="pixel-panel mt-3 p-4">🔒 This world opens once you finish every house in {prev?.world ?? "the previous world"}.</p>
        <Link href="/hub" className="pixel-btn mt-4">World map</Link>
      </PageShell>
    );
  }

  // open worlds with no houses: World 4 is a race park, World 5 is one long journey
  if (worldId === "pattern_discomfort") return <RacePark key={`park-${party ?? ""}`} party={party} />;
  if (worldId === "going_out_discomfort") return <Journey party={party} />;
  if (worldId === "low_mood") return <Hunting party={party} />;
  // World 6: straight into the stadiums, one arena after another
  if (worldId === "overthinking") return <StadiumRun party={party} />;
  // Worlds 8 and 9: one long quest across the whole map
  if (worldId === "self_doubt" || worldId === "self_blame") return <LongQuest pathwayId={worldId} party={party} />;
  // World 10: the farm
  if (worldId === "self_care") return <FarmGame />;
  return <WorldGame key={`${worldId}-${party ?? ""}`} pathwayId={worldId} party={party} />;
}

/** World 7: the hunting grounds, no houses. You're dropped into the hunt you're up to. */
function Hunting({ party }: { party: string | null }) {
  const { state } = useGame();
  const params = useSearchParams();
  const at = Number(params.get("at"));
  const again = params.get("r") ?? "";
  const id = "low_mood";
  const done = (n: number) => ["completed", "skipped"].includes(state.progress[`${id}-${n}`]?.status ?? "");
  let n = Number.isInteger(at) && at >= 1 && at <= QUESTS_PER_WORLD && isLevelOpen(state, id, at) ? at : 0;
  if (!n) n = Array.from({ length: QUESTS_PER_WORLD }, (_, i) => i + 1).find((k) => !done(k)) ?? 1;
  const hunt = getHunt(`${id}-${n}`);
  const level = getLevel(`${id}-${n}`);
  if (!hunt || !level) return null;
  return <HuntGame key={`${hunt.levelId}-${again}`} hunt={hunt} level={level} party={party} />;
}

/** World 5: you're dropped straight into the chapter you're up to (or the one you picked to replay). */
function Journey({ party }: { party: string | null }) {
  const { state } = useGame();
  const at = Number(useSearchParams().get("at"));
  const id = "going_out_discomfort";
  const done = (n: number) => ["completed", "skipped"].includes(state.progress[`${id}-${n}`]?.status ?? "");
  let n = Number.isInteger(at) && at >= 1 && at <= QUESTS_PER_WORLD && isLevelOpen(state, id, at) ? at : 0;
  if (!n) n = Array.from({ length: QUESTS_PER_WORLD }, (_, i) => i + 1).find((k) => !done(k)) ?? 1;
  const chapter = getChapter(`${id}-${n}`);
  const level = getLevel(`${id}-${n}`);
  if (!chapter || !level) return null;
  return <AdventureGame key={chapter.levelId} chapter={chapter} level={level} party={party} />;
}
