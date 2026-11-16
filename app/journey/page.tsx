"use client";

import Link from "next/link";
import { useState } from "react";
import { useGame } from "@/components/GameProvider";
import { PageShell } from "@/components/ui/TopBar";
import { PATHWAYS } from "@/content/pathways";
import { levelsFor } from "@/content/catalogue";
import type { CheckIn } from "@/lib/state";
import { WorldThumb } from "@/components/ui/WorldThumb";
import { ItemIconImg } from "@/components/ui/ItemIconImg";
import { WORLDS } from "@/content/worlds";
import type { ItemIcon } from "@/game/engine/types";
import type { BuildingId } from "@/game/render/tiles";

const LANDMARK: BuildingId[] = ["cottageA", "inn", "manor", "iglooA", "strawHut", "roundStone", "treehouse", "dome", "caveDoor", "pagoda"];

const DIMENSIONS: { id: CheckIn["dimension"]; q: string; low: string; high: string }[] = [
  { id: "confidence", q: "How confident do you feel approaching situations you're working on?", low: "Not at all", high: "Very" },
  { id: "avoidance", q: "How often do you avoid activities because they feel difficult?", low: "Rarely", high: "Very often" },
  { id: "coping", q: "How often did you use a skill when you needed it?", low: "Never", high: "Often" },
  { id: "functioning", q: "How manageable do everyday activities feel?", low: "Very hard", high: "Very manageable" },
  { id: "goal", q: "How close do you feel to your own chosen goal?", low: "Far", high: "Close" },
];

export default function Journey() {
  const { state, ready, update } = useGame();
  const [answers, setAnswers] = useState<Partial<Record<CheckIn["dimension"], number>>>({});
  const [saved, setSaved] = useState(false);
  if (!ready) return null;

  const active = PATHWAYS.filter((p) => state.activePathways.includes(p.id));

  const saveCheckIn = () => {
    const at = new Date().toISOString();
    const entries = Object.entries(answers).map(([dimension, value]) => ({ dimension, value, at }) as CheckIn);
    update((s) => ({ ...s, checkIns: [...s.checkIns, ...entries] }));
    setAnswers({});
    setSaved(true);
  };

  const history = (d: CheckIn["dimension"]) => state.checkIns.filter((c) => c.dimension === d).slice(-8);

  return (
    <PageShell wide>
      <h1 className="flex w-fit items-center gap-2 border-4 border-black bg-[#46ad55] px-3 py-1 font-pixel text-3xl text-white shadow-[4px_4px_0_#000] sm:text-4xl">🧭 Your journey</h1>
      <p className="text-muted">What you&apos;ve practised so far. Completing quests marks practice, it isn&apos;t a measure of recovery.</p>

      <section className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
        <Stat label="Gems" value={state.rewards.crystals} icon="gem-purple" />
        <Stat label="World keys" value={state.rewards.keys} icon="key-gold" />
        <Stat label="Skills practised" value={Object.keys(state.skills).length} icon="book" />
      </section>

      <h2 className="mt-8 font-pixel text-2xl">🗺️ Worlds</h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {(active.length ? active : PATHWAYS).map((p) => {
          const i = PATHWAYS.indexOf(p);
          const lv = levelsFor(p.id);
          const done = lv.filter((l) => state.progress[l.id]?.status === "completed").length;
          const skipped = lv.filter((l) => state.progress[l.id]?.status === "skipped").length;
          return (
            <li key={p.id} className="flex gap-3 border-4 border-black bg-[#fff8e8] p-2 shadow-[3px_3px_0_#000]">
              <div className="w-28 shrink-0">
                <WorldThumb biome={WORLDS[i].biome} building={LANDMARK[i]} label={p.world} />
              </div>
              <div className="min-w-0 flex-1">
                <Link href={`/world/${p.id}`} className="font-pixel leading-tight underline">
                  {i + 1}. {p.world}
                </Link>
                {/* a star for every level: gold when done, pale when skipped for now */}
                <p className="mt-1 flex gap-0.5 text-xl leading-none" aria-label={`${done} of ${lv.length} levels done`}>
                  {lv.map((l) => {
                    const st = state.progress[l.id]?.status;
                    return (
                      <span key={l.id} className={st === "completed" ? "text-[#fcc838] [text-shadow:1px_1px_0_#000]" : st === "skipped" ? "text-[#c8d6e8]" : "text-black/20"} aria-hidden>
                        ★
                      </span>
                    );
                  })}
                </p>
                <p className="mt-1 text-xs">
                  {done} practised{skipped ? ` · ${skipped} skipped for now` : ""}
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      <h2 className="mt-8 font-pixel text-2xl">📝 Optional check-in</h2>
      {!state.consents.checkIns ? (
        <div className="pixel-panel mt-3 space-y-2 p-4">
          <p>
            Check-ins are short self-reported questions you can answer from time to time to see your own trends. They are
            optional, stay on this device unless you turn on cloud sync, and can be deleted in Settings.
          </p>
          <p className="text-sm text-muted">They are not a test or diagnosis, and they never lock or unlock content.</p>
          <button className="pixel-btn pixel-btn-calm" onClick={() => update((s) => ({ ...s, consents: { ...s.consents, checkIns: true } }))}>
            Turn on check-ins
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          {DIMENSIONS.map((d) => {
            const h = history(d.id);
            return (
              <fieldset key={d.id} className="pixel-panel p-4">
                <legend className="px-1 font-bold">{d.q}</legend>
                <div className="mt-2 flex flex-wrap items-center gap-2" role="radiogroup" aria-label={d.q}>
                  <span className="text-xs text-muted">{d.low}</span>
                  {[1, 2, 3, 4, 5].map((v) => (
                    <button key={v} role="radio" aria-checked={answers[d.id] === v} className="chip w-11 text-center" onClick={() => setAnswers((a) => ({ ...a, [d.id]: v }))}>
                      {v}
                    </button>
                  ))}
                  <span className="text-xs text-muted">{d.high}</span>
                </div>
                {h.length > 0 && (
                  <p className="mt-2 text-sm text-muted">
                    Your recent answers: {h.map((c) => c.value).join(" → ")} <span className="sr-only">(oldest to newest, self-reported)</span>
                  </p>
                )}
              </fieldset>
            );
          })}
          <div className="flex flex-wrap items-center gap-3">
            <button className="pixel-btn pixel-btn-primary" disabled={!Object.keys(answers).length} onClick={saveCheckIn}>
              Save check-in
            </button>
            {saved && <span aria-live="polite">Saved. Skip any question you like next time.</span>}
          </div>
          <p className="text-sm text-muted">These are your own self-reported answers, shown as they are, not scores.</p>
        </div>
      )}
    </PageShell>
  );
}

/** A treasure counter: the item's picture, the number, and what it is. */
function Stat({ label, value, icon }: { label: string; value: number; icon: ItemIcon }) {
  return (
    // three side by side on phones (picture over number), a row each on bigger screens
    <div className="flex flex-col items-center gap-1 border-4 border-black bg-[linear-gradient(#fdf0c8,#f4dca0)] p-2 text-center shadow-[3px_3px_0_#000] sm:flex-row sm:gap-3 sm:p-3 sm:text-left">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center border-4 border-black bg-[#a8743c] sm:h-12 sm:w-12">
        <ItemIconImg icon={icon} className="h-6 w-6 sm:h-8 sm:w-8" />
      </span>
      <span className="min-w-0">
        <span className="block font-pixel text-2xl leading-none sm:text-3xl">{value}</span>
        <span className="block text-xs leading-tight sm:text-sm">{label}</span>
      </span>
    </div>
  );
}
