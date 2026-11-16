"use client";

// World 6, The War Era: no map. You walk straight into the stadium you're up to, and each win carries you
// into the next arena. In a party, whoever started the party leads: friends follow them from stadium to
// stadium and fight the same monsters as a team.

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { HouseGame } from "@/components/game/HouseGame";
import { PageShell } from "@/components/ui/TopBar";
import { useSocial } from "@/components/social/SocialProvider";
import { getRoom } from "@/content/quests";
import { getLevel, QUESTS_PER_WORLD } from "@/content/catalogue";
import { isLevelOpen } from "@/lib/state";
import { getSupabase } from "@/lib/supabase/client";

const ID = "overthinking";

/** The stadium you're up to (or the one in the link). */
function myStadium(state: ReturnType<typeof useGame>["state"], at: number) {
  const done = (n: number) => ["completed", "skipped"].includes(state.progress[`${ID}-${n}`]?.status ?? "");
  if (Number.isInteger(at) && at >= 1 && at <= QUESTS_PER_WORLD && isLevelOpen(state, ID, at)) return at;
  return Array.from({ length: QUESTS_PER_WORLD }, (_, i) => i + 1).find((k) => !done(k)) ?? 1;
}

export function StadiumRun({ party }: { party: string | null }) {
  const { state } = useGame();
  const social = useSocial();
  const at = Number(useSearchParams().get("at"));
  const mine = myStadium(state, at);
  const coop = !!party && !!social.userId;
  const [leader, setLeader] = useState<string | null>(null);
  const [theirs, setTheirs] = useState<number | null>(null);
  const isLeader = !coop || leader === social.userId;

  // who leads this party?
  useEffect(() => {
    if (!coop) return;
    getSupabase()
      ?.from("parties")
      .select("leader")
      .eq("id", party!)
      .maybeSingle()
      .then(({ data }) => setLeader((data as { leader: string } | null)?.leader ?? social.userId));
  }, [coop, party, social.userId]);

  // the leader tells everyone which stadium they're in; followers go there too
  useEffect(() => {
    const sb = getSupabase();
    if (!coop || !leader || !sb) return;
    const ch = sb.channel(`party:${party}:stadium`, { config: { private: true, broadcast: { self: false } } });
    ch.on("broadcast", { event: "stadium" }, ({ payload }) => {
      const n = Number((payload as { n: number }).n);
      if (!isLeader && n >= 1 && n <= QUESTS_PER_WORLD) setTheirs(n);
    }).subscribe();
    const id = isLeader ? setInterval(() => ch.state === "joined" && ch.send({ type: "broadcast", event: "stadium", payload: { n: mine } }), 1500) : undefined;
    return () => {
      if (id) clearInterval(id);
      sb.removeChannel(ch);
    };
  }, [coop, leader, isLeader, party, mine]);

  if (coop && !leader) return null;
  const n = isLeader ? mine : theirs;
  if (!n)
    return (
      <PageShell>
        <h1 className="title-outline font-pixel text-4xl">⚔ The War Era</h1>
        <p className="pixel-panel mt-3 p-4">Waiting for your friend to enter their stadium... You&apos;ll join them as soon as they do.</p>
        <Link href="/hub" className="pixel-btn mt-4">World map</Link>
      </PageShell>
    );
  const room = getRoom(`${ID}-${n}`);
  const level = getLevel(`${ID}-${n}`);
  if (!room || !level) return null;
  return <HouseGame key={`${room.levelId}-${party ?? ""}-${isLeader}`} room={room} level={level} party={party} follow={!isLeader} run />;
}
