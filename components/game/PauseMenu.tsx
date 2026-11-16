"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

export function PauseMenu({
  open,
  distress,
  exitLabel,
  onResume,
  onExit,
  onSkip,
  onDistress,
}: {
  open: boolean;
  distress: boolean;
  exitLabel: string;
  onResume: () => void;
  onExit: () => void;
  onSkip?: () => void;
  onDistress?: () => void;
}) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) first.current?.focus();
  }, [open, distress]);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="pause-title">
      <div className="pixel-panel max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto p-5">
        <h2 id="pause-title" className="font-pixel text-2xl">
          {distress ? "Let's stop here" : "Paused"}
        </h2>
        {distress && (
          <p>
            Thank you for noticing how you feel. The game has stopped and your progress is saved. There&apos;s no need to
            continue today.
          </p>
        )}
        <section className="border-l-4 border-calm pl-3">
          <h3 className="font-bold">A grounding moment (optional)</h3>
          <ul className="list-disc pl-5 text-sm">
            <li>Notice 5 things you can see around you.</li>
            <li>Notice 4 things you can feel, like your feet on the floor.</li>
            <li>Notice 3 things you can hear.</li>
            <li>Take a slow breath, as long or short as feels comfortable.</li>
          </ul>
        </section>
        {distress && (
          <p className="text-sm">
            If you feel unsafe or need urgent help, please contact local emergency services or a qualified professional.{" "}
            <Link href="/support" className="underline">
              Open support resources
            </Link>
            .
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {distress ? (
            <button ref={first} className="pixel-btn pixel-btn-primary" onClick={onExit}>
              {exitLabel}
            </button>
          ) : (
            <button ref={first} className="pixel-btn pixel-btn-primary" onClick={onResume}>
              Resume
            </button>
          )}
          {!distress && (
            <button className="pixel-btn" onClick={onExit}>
              {exitLabel}
            </button>
          )}
          {onSkip && !distress && (
            <button className="pixel-btn" onClick={onSkip}>
              Skip this house
            </button>
          )}
          <Link href="/support" className="pixel-btn">
            Support
          </Link>
          {distress && (
            <button className="pixel-btn" onClick={onResume}>
              Return to the game
            </button>
          )}
        </div>
        {onDistress && !distress && (
          <button className="text-sm underline" onClick={onDistress}>
            This is feeling like too much
          </button>
        )}
        <p className="text-xs text-muted">Esc opens and closes this menu. Your browser&apos;s back button always works too.</p>
      </div>
    </div>
  );
}
