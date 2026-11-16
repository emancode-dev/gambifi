"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { PageShell } from "@/components/ui/TopBar";
import { PATHWAYS } from "@/content/pathways";

export default function Results() {
  const { state, ready, update } = useGame();
  const router = useRouter();

  const chosen = useMemo(() => PATHWAYS.filter((p) => state.selections.includes(p.id)), [state.selections]);
  const unsure = state.selections.length === 0 || chosen.length === 0;
  // With nothing chosen, offer the Silent Village as a gentle, general starting point the player can change.
  const candidates = unsure ? PATHWAYS : chosen;
  const [start, setStart] = useState<string>("social_interaction");

  useEffect(() => {
    if (!ready) return;
    const playable = candidates.find((p) => p.playable);
    setStart(state.startPathway && candidates.some((c) => c.id === state.startPathway) ? state.startPathway : (playable ?? candidates[0]).id);
  }, [ready, candidates, state.startPathway]);

  const confirm = () => {
    update((s) => ({
      ...s,
      onboarded: true,
      startPathway: start,
      activePathways: Array.from(new Set([start, ...chosen.map((c) => c.id)])),
    }));
    router.push(state.avatar ? "/hub" : "/character");
  };

  return (
    <PageShell>
      <h1 className="title-outline font-pixel text-4xl">Your journey</h1>
      {unsure ? (
        <p className="mt-3">
          That&apos;s completely fine. You can explore any world. Many players start in the Silent Village because it
          introduces skills used across the whole game.
        </p>
      ) : (
        <p className="mt-3">
          Based on what you chose, these worlds might be useful. This is a suggestion, not a label, you can change it
          whenever you like.
        </p>
      )}

      <fieldset className="mt-5">
        <legend className="mb-2 font-bold">Where would you like to start?</legend>
        <p className="mb-3 text-sm text-muted">Starting with one world keeps things manageable. You can add others later.</p>
        <div className="grid gap-2" role="radiogroup">
          {candidates.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={start === p.id}
              onClick={() => setStart(p.id)}
              className="chip pixel-panel flex items-start gap-3"
            >
              <span aria-hidden className="mt-1 inline-block h-4 w-4 shrink-0 border-2 border-line" style={{ background: p.color }} />
              <span>
                <span className="block font-bold">{p.world}</span>
                <span className="block text-sm">Practise: {p.skillFocus}</span>
                {!p.playable && <span className="block text-xs italic">Preview only in this early build, quests coming soon.</span>}
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 flex flex-wrap gap-3">
        <button className="pixel-btn pixel-btn-primary" onClick={confirm}>
          Start here
        </button>
        <Link href="/onboarding" className="pixel-btn">
          Edit my choices
        </Link>
      </div>
    </PageShell>
  );
}
