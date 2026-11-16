"use client";

// Little puzzles that live inside story steps. All are keyboard and tap friendly, untimed, and kind:
// a wrong try just says "not quite" and lets you try again. Every puzzle can be skipped.

import { useEffect, useMemo, useState } from "react";
import type { Puzzle } from "@/game/engine/types";
import { Care, Cook, Fib, Heal, Jigsaw, Seek } from "@/components/game/Activities";

function shuffle<T>(a: T[], seed: number): T[] {
  const out = a.slice();
  let s = seed;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  // never leave it already solved
  if (out.length > 1 && out.every((x, i) => x === a[i])) out.push(out.shift()!);
  return out;
}

const COLOR: Record<string, string> = { red: "#e04a3c", blue: "#3a6ad8", yellow: "#f0c43c", green: "#46ad55", pink: "#f27fb4", white: "#eef0f6", orange: "#ff8a3c", purple: "#8f5ad6" };

/** The bigger hands-on activities get a wider panel. */
const ACTIVITY = new Set<Puzzle["type"]>(["cook", "jigsaw", "seek", "care", "heal", "fib"]);

export function PuzzleView({ puzzle, title, hint, still, onSolved, onSkip }: { puzzle: Puzzle; title: string; hint: string; still: boolean; onSolved: () => void; onSkip: () => void }) {
  const [showHint, setShowHint] = useState(false);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" role="dialog" aria-modal="true" aria-labelledby="puzzle-title">
      <div className={`pixel-panel max-h-[94dvh] w-full overflow-y-auto p-4 ${ACTIVITY.has(puzzle.type) ? "max-w-2xl" : "max-w-lg"}`}>
        <h2 id="puzzle-title" className="font-pixel text-xl">{title}</h2>
        <div className="mt-3">
          {puzzle.type === "wires" && <Wires p={puzzle} onSolved={onSolved} />}
          {puzzle.type === "dial" && <Dial p={puzzle} onSolved={onSolved} />}
          {puzzle.type === "sequence" && <Sequence p={puzzle} onSolved={onSolved} />}
          {puzzle.type === "sort" && <Sort p={puzzle} onSolved={onSolved} />}
          {puzzle.type === "match" && <Match p={puzzle} onSolved={onSolved} />}
          {puzzle.type === "breathe" && <Breathe p={puzzle} still={still} onSolved={onSolved} />}
          {puzzle.type === "order" && <Order p={puzzle} onSolved={onSolved} />}
          {puzzle.type === "cook" && <Cook p={puzzle} still={still} onSolved={onSolved} />}
          {puzzle.type === "jigsaw" && <Jigsaw p={puzzle} still={still} onSolved={onSolved} />}
          {puzzle.type === "seek" && <Seek p={puzzle} still={still} onSolved={onSolved} />}
          {puzzle.type === "care" && <Care p={puzzle} still={still} onSolved={onSolved} />}
          {puzzle.type === "heal" && <Heal p={puzzle} still={still} onSolved={onSolved} />}
          {puzzle.type === "fib" && <Fib p={puzzle} still={still} onSolved={onSolved} />}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button className="pixel-btn min-h-[40px] py-1 text-sm" onClick={() => setShowHint(true)}>
            💡 Hint
          </button>
          <button className="pixel-btn min-h-[40px] py-1 text-sm" onClick={onSkip}>
            {ACTIVITY.has(puzzle.type) ? "Skip this part" : "Skip this puzzle"}
          </button>
        </div>
        {showHint && <p className="mt-2 border-4 border-black bg-white p-2 text-sm text-black" aria-live="polite">{hint}</p>}
      </div>
    </div>
  );
}

function Feedback({ text }: { text: string | null }) {
  return (
    <p className="mt-2 min-h-[1.5rem] text-sm" aria-live="polite">
      {text}
    </p>
  );
}

// ---------------------------------------------------------------- wires
function Wires({ p, onSolved }: { p: Extract<Puzzle, { type: "wires" }>; onSolved: () => void }) {
  const right = useMemo(() => shuffle(p.colors, p.colors.length * 7 + 3), [p]);
  const [pick, setPick] = useState<number | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<string | null>("Tap a wire on the left, then the same colour on the right.");
  useEffect(() => {
    if (done.size === p.colors.length) {
      const id = setTimeout(onSolved, 500);
      return () => clearTimeout(id);
    }
  }, [done, p.colors.length, onSolved]);
  const tryRight = (j: number) => {
    if (pick === null) return setMsg("Pick a wire on the left first.");
    if (p.colors[pick] === right[j]) {
      setDone((d) => new Set(d).add(p.colors[pick]));
      setMsg("Click! Connected.");
    } else setMsg("Not that one. Match the colours.");
    setPick(null);
  };
  const H = p.colors.length * 44;
  return (
    <div>
      <div className="relative flex justify-between" style={{ height: H }}>
        <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          {[...done].map((col) => {
            const i = p.colors.indexOf(col);
            const j = right.indexOf(col);
            return <line key={col} x1="18%" y1={i * 44 + 22} x2="82%" y2={j * 44 + 22} stroke={COLOR[col] ?? col} strokeWidth="6" strokeLinecap="round" />;
          })}
        </svg>
        <div className="flex flex-col">
          {p.colors.map((col, i) => (
            <button
              key={col}
              className={`m-1 h-9 w-16 border-4 ${pick === i ? "border-[#fcc838]" : "border-black"}`}
              style={{ background: COLOR[col] ?? col }}
              aria-label={`${col} wire on the left${done.has(col) ? ", connected" : ""}`}
              aria-pressed={pick === i}
              disabled={done.has(col)}
              onClick={() => setPick(i)}
            />
          ))}
        </div>
        <div className="flex flex-col">
          {right.map((col, j) => (
            <button key={col} className="m-1 h-9 w-16 border-4 border-black" style={{ background: COLOR[col] ?? col }} aria-label={`${col} socket on the right`} disabled={done.has(col)} onClick={() => tryRight(j)} />
          ))}
        </div>
      </div>
      <Feedback text={msg} />
    </div>
  );
}

// ---------------------------------------------------------------- dial
function Dial({ p, onSolved }: { p: Extract<Puzzle, { type: "dial" }>; onSolved: () => void }) {
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const labels = p.labels ?? ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
  const enter = () => {
    if (code === p.code) {
      setMsg("That's it!");
      setTimeout(onSolved, 400);
    } else {
      setMsg("Not quite. Check the clue again.");
      setCode("");
    }
  };
  return (
    <div>
      <p className="border-4 border-black bg-[#fff4a0] p-2 text-black">📜 {p.clue}</p>
      <p className="mt-3 border-4 border-black bg-[#1a1620] p-2 text-center font-pixel text-2xl tracking-[0.4em] text-[#5cff7a]" aria-live="polite" aria-label={`Entered ${code.split("").join(" ") || "nothing yet"}`}>
        {code.padEnd(p.code.length, "·")}
      </p>
      <div className="mt-3 grid grid-cols-5 gap-2">
        {labels.map((d) => (
          <button key={d} className="pixel-btn min-h-[44px] px-1 py-1" onClick={() => code.length < p.code.length && setCode(code + d)}>
            {d}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <button className="pixel-btn min-h-[40px] flex-1 py-1" onClick={() => setCode("")}>
          Clear
        </button>
        <button className="pixel-btn pixel-btn-primary min-h-[40px] flex-1 py-1" disabled={code.length < p.code.length} onClick={enter}>
          Enter
        </button>
      </div>
      <Feedback text={msg} />
    </div>
  );
}

// ---------------------------------------------------------------- sequence
function Sequence({ p, onSolved }: { p: Extract<Puzzle, { type: "sequence" }>; onSolved: () => void }) {
  const [n, setN] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const press = (i: number) => {
    if (p.order[n] === i) {
      const next = n + 1;
      setN(next);
      setMsg(next === p.order.length ? "Perfect order!" : `${next} of ${p.order.length}…`);
      if (next === p.order.length) setTimeout(onSolved, 450);
    } else {
      setN(0);
      setMsg("Oops, start again from the first one. No rush.");
    }
  };
  return (
    <div>
      <p className="border-4 border-black bg-[#fff4a0] p-2 text-black">📜 {p.clue}</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {p.buttons.map((b, i) => (
          <button key={b} className="pixel-btn min-h-[48px] py-1" onClick={() => press(i)}>
            {b}
          </button>
        ))}
      </div>
      <Feedback text={msg} />
    </div>
  );
}

// ---------------------------------------------------------------- sort
function Sort({ p, onSolved }: { p: Extract<Puzzle, { type: "sort" }>; onSolved: () => void }) {
  const cards = useMemo(() => shuffle(p.cards, p.cards.length * 11 + 1), [p]);
  const [i, setI] = useState(0);
  const [placed, setPlaced] = useState<[string[], string[]]>([[], []]);
  const [msg, setMsg] = useState<string | null>(null);
  const card = cards[i];
  const put = (bin: 0 | 1) => {
    if (!card) return;
    if (card.bin === bin) {
      const next: [string[], string[]] = [placed[0].slice(), placed[1].slice()];
      next[bin].push(card.text);
      setPlaced(next);
      setMsg("Yes!");
      if (i + 1 >= cards.length) setTimeout(onSolved, 450);
      setI(i + 1);
    } else setMsg(`Hmm, look again. Is it really "${p.bins[bin]}"?`);
  };
  return (
    <div>
      {card ? (
        <p className="border-4 border-black bg-white p-3 text-center text-lg text-black" aria-live="polite">
          “{card.text}”
        </p>
      ) : (
        <p className="p-3 text-center font-pixel">All sorted!</p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        {p.bins.map((b, k) => (
          <div key={b} className="flex flex-col gap-1">
            <button className="pixel-btn pixel-btn-gold min-h-[48px] py-1" disabled={!card} onClick={() => put(k as 0 | 1)}>
              {b}
            </button>
            <ul className="space-y-1 text-xs">
              {placed[k].map((t) => (
                <li key={t} className="border-2 border-line bg-panel p-1">
                  {t}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <Feedback text={msg} />
    </div>
  );
}

// ---------------------------------------------------------------- match
function Match({ p, onSolved }: { p: Extract<Puzzle, { type: "match" }>; onSolved: () => void }) {
  const right = useMemo(() => shuffle(p.pairs.map((x) => x[1]), p.pairs.length * 5 + 2), [p]);
  const [pick, setPick] = useState<number | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [msg, setMsg] = useState<string | null>("Tap one on the left, then its partner on the right.");
  const tryRight = (r: string) => {
    if (pick === null) return setMsg("Pick one on the left first.");
    if (p.pairs[pick][1] === r) {
      const d = new Set(done).add(pick);
      setDone(d);
      setMsg("A match!");
      if (d.size === p.pairs.length) setTimeout(onSolved, 450);
    } else setMsg("Not those two. Try another partner.");
    setPick(null);
  };
  const usedRight = new Set([...done].map((i) => p.pairs[i][1]));
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-2">
          {p.pairs.map(([l], i) => (
            <button key={l} className={`pixel-btn min-h-[44px] py-1 text-sm ${pick === i ? "pixel-btn-gold" : ""} ${done.has(i) ? "opacity-50" : ""}`} disabled={done.has(i)} aria-pressed={pick === i} onClick={() => setPick(i)}>
              {l}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          {right.map((r) => (
            <button key={r} className={`pixel-btn min-h-[44px] py-1 text-sm ${usedRight.has(r) ? "opacity-50" : ""}`} disabled={usedRight.has(r)} onClick={() => tryRight(r)}>
              {r}
            </button>
          ))}
        </div>
      </div>
      <Feedback text={msg} />
    </div>
  );
}

// ---------------------------------------------------------------- order
function Order({ p, onSolved }: { p: Extract<Puzzle, { type: "order" }>; onSolved: () => void }) {
  const pool = useMemo(() => shuffle(p.items, p.items.length * 13 + 5), [p]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>("Tap them in the order they should happen.");
  const tap = (s: string) => {
    const want = p.items[chosen.length];
    if (s === want) {
      const next = [...chosen, s];
      setChosen(next);
      setMsg(next.length === p.items.length ? "That's a plan!" : "Good, what comes next?");
      if (next.length === p.items.length) setTimeout(onSolved, 450);
    } else setMsg("Hmm, something else comes first.");
  };
  return (
    <div>
      <ol className="mb-3 min-h-[2rem] list-decimal space-y-1 pl-6">
        {chosen.map((c) => (
          <li key={c} className="text-sm">
            {c}
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-2">
        {pool
          .filter((s) => !chosen.includes(s))
          .map((s) => (
            <button key={s} className="pixel-btn min-h-[44px] py-1 text-left text-sm" onClick={() => tap(s)}>
              {s}
            </button>
          ))}
      </div>
      <Feedback text={msg} />
    </div>
  );
}

// ---------------------------------------------------------------- breathe
function Breathe({ p, still, onSolved }: { p: Extract<Puzzle, { type: "breathe" }>; still: boolean; onSolved: () => void }) {
  const [phase, setPhase] = useState(0); // even = in, odd = out
  const total = p.rounds * 2;
  const [inWord, outWord] = p.words ?? ["Breathe in…", "…and slowly out"];
  useEffect(() => {
    if (phase >= total) return;
    const id = setTimeout(() => setPhase((n) => n + 1), phase % 2 === 0 ? 4000 : 5000);
    return () => clearTimeout(id);
  }, [phase, total]);
  const done = phase >= total;
  const big = phase % 2 === 0;
  return (
    <div className="flex flex-col items-center gap-3 py-2">
      <div className="flex h-44 w-44 items-center justify-center">
        <div
          className="rounded-full border-4 border-black bg-[#9fdcf8]"
          style={{ width: done ? 120 : big ? 160 : 70, height: done ? 120 : big ? 160 : 70, transition: still ? "none" : `all ${big ? 4 : 5}s ease-in-out` }}
          aria-hidden
        />
      </div>
      <p className="font-pixel text-lg" aria-live="polite">
        {done ? "Nicely done." : big ? inWord : outWord}
      </p>
      <p className="text-sm text-muted">{done ? "" : `Breath ${Math.floor(phase / 2) + 1} of ${p.rounds}`}</p>
      <button className={`pixel-btn min-h-[44px] py-1 ${done ? "pixel-btn-primary" : ""}`} onClick={onSolved}>
        {done ? "Continue" : "I'm ready to go on"}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- choice
export function ChoiceView({ prompt, options, onDone }: { prompt: string; options: { text: string; reply: string }[]; onDone: (i: number) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="choice-title">
      <div className="pixel-panel w-full max-w-lg p-4">
        <p id="choice-title" className="text-lg">
          {prompt}
        </p>
        {picked === null ? (
          <div className="mt-3 grid gap-2">
            {options.map((o, i) => (
              <button key={o.text} className="pixel-btn min-h-[44px] py-1 text-left" onClick={() => setPicked(i)} autoFocus={i === 0}>
                {o.text}
              </button>
            ))}
          </div>
        ) : (
          <>
            <p className="mt-3 border-4 border-black bg-white p-3 text-black" aria-live="polite">
              {options[picked].reply}
            </p>
            <button className="pixel-btn pixel-btn-primary mt-3 min-h-[44px] w-full py-1" onClick={() => onDone(picked)} autoFocus>
              Continue
            </button>
          </>
        )}
      </div>
    </div>
  );
}
