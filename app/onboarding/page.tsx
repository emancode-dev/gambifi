"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { PageShell } from "@/components/ui/TopBar";
import { EXTRA_OPTIONS, PATHWAYS } from "@/content/pathways";

export default function Onboarding() {
  const { state, ready, update } = useGame();
  const router = useRouter();
  const [ack, setAck] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    if (ready) {
      setAck(state.safetyAcknowledged);
      setPicked(state.selections);
    }
  }, [ready, state.safetyAcknowledged, state.selections]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const save = (selections: string[]) => {
    update((s) => ({ ...s, selections, safetyAcknowledged: true }));
    router.push("/onboarding/results");
  };

  if (!ack) {
    return (
      <PageShell>
        <h1 className="title-outline font-pixel text-4xl">Before we begin</h1>
        <section className="pixel-panel mt-4 space-y-3 p-5" aria-labelledby="safety">
          <h2 id="safety" className="text-lg font-bold">
            A quick safety note
          </h2>
          <p>This game is for reflection and skill practice. It isn&apos;t crisis support, and it can&apos;t diagnose or treat anything.</p>
          <p>
            If you feel unsafe, are at risk of harming yourself or someone else, or need urgent help, please contact your
            local emergency services or a qualified professional now.
          </p>
          <p className="text-sm text-muted">
            You can reach the <Link href="/support" className="underline">Support page</Link> from the top of every screen.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button className="pixel-btn pixel-btn-primary" onClick={() => setAck(true)}>
              I understand, continue
            </button>
            <Link href="/support" className="pixel-btn">
              Show support resources
            </Link>
          </div>
        </section>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <h1 className="title-outline font-pixel text-4xl">What would you like to work on?</h1>
      <p className="mt-3">
        Everyone has something they find difficult. Choose the experiences you would like to work on. There are no right
        or wrong answers, and you can change your choices at any time.
      </p>

      <fieldset className="mt-5">
        <legend className="sr-only">Experiences</legend>
        <div className="grid gap-2">
          {PATHWAYS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="checkbox"
              aria-checked={picked.includes(p.id)}
              onClick={() => toggle(p.id)}
              className="chip pixel-panel flex items-center gap-3"
            >
              <span aria-hidden className="font-pixel text-lg">
                {picked.includes(p.id) ? "■" : "□"}
              </span>
              {p.statement}
            </button>
          ))}
          {EXTRA_OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              role="checkbox"
              aria-checked={picked.includes(o.id)}
              onClick={() => toggle(o.id)}
              className="chip flex items-center gap-3 border-dashed"
            >
              <span aria-hidden className="font-pixel text-lg">
                {picked.includes(o.id) ? "■" : "□"}
              </span>
              {o.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 flex flex-wrap gap-3">
        <button className="pixel-btn pixel-btn-primary" onClick={() => save(picked)}>
          Continue{picked.length ? ` (${picked.length} chosen)` : ""}
        </button>
        <button className="pixel-btn" onClick={() => save([])}>
          Skip for now
        </button>
      </div>
    </PageShell>
  );
}
