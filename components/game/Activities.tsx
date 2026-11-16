"use client";

// Hands-on activities inside story steps: cooking, a jigsaw, a hidden-object box, pet care, healing
// someone, and spotting whose story doesn't fit. Everything works by tap, mouse and keyboard, has no
// timer, and a wrong try just explains kindly and lets you try again.

import { useEffect, useMemo, useRef, useState } from "react";
import { PixelSprite } from "@/components/ui/PixelSprite";
import { NPCS } from "@/game/assets/sprites";
import { iconUrl } from "@/game/render/icons";
import { paintPicture } from "@/game/render/pictures";
import type { ItemIcon, Puzzle, Thing } from "@/game/engine/types";

type P<K extends Puzzle["type"]> = Extract<Puzzle, { type: K }>;

/** A small seeded random generator, so jumbles look the same every time. */
function seeded(text: string) {
  let s = 0;
  for (const ch of text) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  return () => {
    s = (s * 1103515245 + 12345) >>> 0;
    return s / 4294967296;
  };
}
function mix<T>(a: T[], seed: string): T[] {
  const r = seeded(seed);
  const out = a.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function Pic({ icon, size = 32, className = "" }: { icon: ItemIcon; size?: number; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => setSrc(iconUrl(icon)), [icon]);
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={size} height={size} draggable={false} className={`pixelated ${className}`} style={{ width: size, height: size, objectFit: "contain" }} />
  ) : (
    <span style={{ width: size, height: size }} className="inline-block" />
  );
}

function Say({ text }: { text: string | null }) {
  return (
    <p className="mt-2 min-h-[1.5rem] text-sm" aria-live="polite">
      {text}
    </p>
  );
}

const done = (fn: () => void, still: boolean) => setTimeout(fn, still ? 300 : 900);

// ---------------------------------------------------------------- cooking
export function Cook({ p, still, onSolved }: { p: P<"cook">; still: boolean; onSolved: () => void }) {
  const boxes = useMemo(() => mix([...p.ingredients, ...p.decoys], p.dish), [p]);
  const [picked, setPicked] = useState<string[]>([]);
  const [inBowl, setInBowl] = useState<string[]>([]);
  const [stirs, setStirs] = useState(0);
  const [msg, setMsg] = useState<string | null>("Tap the boxes on the table to collect what the recipe needs.");
  const phase = picked.length < p.ingredients.length ? "pick" : inBowl.length < p.ingredients.length ? "mix" : "whisk";

  const pick = (t: Thing) => {
    if (picked.includes(t.name)) return setMsg(`You already have the ${t.name}.`);
    if (!p.ingredients.some((i) => i.name === t.name)) return setMsg(`The ${t.name} isn't in this recipe. Leave it for another day.`);
    const next = [...picked, t.name];
    setPicked(next);
    setMsg(next.length === p.ingredients.length ? "Everything's here! Now add them to the bowl, in the recipe's order." : `${t.name[0].toUpperCase()}${t.name.slice(1)} in the basket!`);
  };
  const add = (t: Thing) => {
    const want = p.ingredients[inBowl.length];
    if (t.name !== want.name) return setMsg(`The recipe says ${want.name} goes in next.`);
    const next = [...inBowl, t.name];
    setInBowl(next);
    setMsg(next.length === p.ingredients.length ? "All in! Now give it a good whisk." : `Plop! In goes the ${t.name}.`);
  };
  const stir = () => {
    const n = stirs + 1;
    setStirs(n);
    if (n >= 3) {
      setMsg(`Smooth and ready: ${p.dish}!`);
      done(onSolved, still);
    } else setMsg(n === 1 ? "Swish..." : "Swish, swish...");
  };

  return (
    <div>
      <div className="border-4 border-black bg-[#fff8e0] p-2 text-black">
        <p className="font-pixel text-sm">📜 Recipe: {p.dish}</p>
        <ol className="mt-1 flex flex-wrap gap-2">
          {p.ingredients.map((t, i) => {
            const got = picked.includes(t.name);
            const inside = inBowl.includes(t.name);
            return (
              <li key={t.name} className={`flex items-center gap-1 border-2 border-black px-1 text-xs ${inside ? "bg-[#c8f0c0]" : got ? "bg-white" : "bg-[#eee2c4] opacity-60"}`}>
                <span className="font-pixel">{i + 1}.</span>
                <Pic icon={t.icon} size={18} />
                {t.name} {inside ? "✓" : ""}
              </li>
            );
          })}
        </ol>
      </div>

      {phase === "pick" && (
        <div className="mt-3 grid grid-cols-3 gap-2 border-4 border-black bg-[#b07838] p-2 sm:grid-cols-4" aria-label="Kitchen table">
          {boxes.map((t) => {
            const got = picked.includes(t.name);
            return (
              <button key={t.name} onClick={() => pick(t)} disabled={got} aria-label={got ? `${t.name}, collected` : t.name} className={`flex flex-col items-center gap-1 border-4 border-black p-1 text-xs text-black shadow-[2px_2px_0_#000] ${got ? "bg-[#d8c8a0] opacity-40" : "bg-[#f4dca0] hover:bg-[#fff0c0]"}`}>
                <Pic icon={t.icon} size={32} />
                <span className="leading-tight">{t.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {phase !== "pick" && (
        <div className="mt-3 flex flex-col items-center gap-2">
          <div className="relative flex h-24 w-40 items-end justify-center rounded-b-[60px] border-4 border-black bg-[#e8a060]" aria-label={`Mixing bowl with ${inBowl.length} of ${p.ingredients.length} ingredients`}>
            <div className="absolute inset-x-3 bottom-2 rounded-b-[50px] bg-[#fff4d8] transition-all" style={{ height: `${(inBowl.length / p.ingredients.length) * 70}%` }} />
            <span className={`relative mb-2 font-pixel text-2xl ${stirs && !still ? "animate-spin" : ""}`} style={{ animationIterationCount: 1 }}>
              {phase === "whisk" ? "🥄" : ""}
            </span>
          </div>
          {phase === "mix" && (
            <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Your basket">
              {p.ingredients
                .filter((t) => !inBowl.includes(t.name))
                .map((t) => (
                  <button key={t.name} onClick={() => add(t)} className="flex items-center gap-1 border-4 border-black bg-[#f4e4c4] px-2 py-1 text-sm text-black shadow-[2px_2px_0_#000]">
                    <Pic icon={t.icon} size={24} /> {t.name}
                  </button>
                ))}
            </div>
          )}
          {phase === "whisk" && stirs < 3 && (
            <button className="pixel-btn pixel-btn-gold" onClick={stir} autoFocus>
              <Pic icon="whisk" size={22} /> Whisk ({3 - stirs} more)
            </button>
          )}
        </div>
      )}
      <Say text={msg} />
    </div>
  );
}

// ---------------------------------------------------------------- jigsaw
export function Jigsaw({ p, still, onSolved }: { p: P<"jigsaw">; still: boolean; onSolved: () => void }) {
  const n = p.cols * p.rows;
  const [url, setUrl] = useState<string | null>(null);
  const [placed, setPlaced] = useState<boolean[]>(() => Array(n).fill(false));
  const [sel, setSel] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>("Drag a piece onto the board, or tap a piece and then tap where it goes.");
  const [drag, setDrag] = useState<{ i: number; x: number; y: number } | null>(null);
  const tray = useMemo(() => mix(Array.from({ length: n }, (_, i) => i), p.caption), [n, p.caption]);

  useEffect(() => setUrl(paintPicture(p.picture).toDataURL()), [p.picture]);

  const bgFor = (i: number) => ({
    backgroundImage: url ? `url(${url})` : undefined,
    backgroundSize: `${p.cols * 100}% ${p.rows * 100}%`,
    backgroundPosition: `${p.cols > 1 ? ((i % p.cols) / (p.cols - 1)) * 100 : 0}% ${p.rows > 1 ? (Math.floor(i / p.cols) / (p.rows - 1)) * 100 : 0}%`,
    imageRendering: "pixelated" as const,
  });

  const place = (piece: number, slot: number) => {
    if (placed[slot]) return;
    if (piece !== slot) {
      setMsg("Not quite there. Look at the edges and colours, and try another spot.");
      return;
    }
    const next = placed.slice();
    next[slot] = true;
    setPlaced(next);
    setSel(null);
    const left = next.filter((x) => !x).length;
    if (left === 0) {
      setMsg(`Finished: ${p.caption}!`);
      done(onSolved, still);
    } else setMsg(left === 1 ? "Click! One piece to go." : `Click! ${left} pieces to go.`);
  };

  const endDrag = (e: React.PointerEvent) => {
    if (!drag) return;
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const slot = el?.closest("[data-slot]")?.getAttribute("data-slot");
    if (slot != null) place(drag.i, Number(slot));
    setDrag(null);
  };

  return (
    <div onPointerMove={(e) => drag && setDrag({ ...drag, x: e.clientX, y: e.clientY })} onPointerUp={endDrag}>
      <p className="mb-2 text-sm">🖼 {p.caption}</p>
      <div className="relative mx-auto w-full max-w-[440px] border-4 border-black bg-[#3a2e48]" style={{ aspectRatio: "160 / 96" }}>
        {url && <div className="absolute inset-0 opacity-15" style={{ backgroundImage: `url(${url})`, backgroundSize: "100% 100%", imageRendering: "pixelated" }} aria-hidden />}
        <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${p.cols}, 1fr)`, gridTemplateRows: `repeat(${p.rows}, 1fr)` }}>
          {placed.map((ok, i) => (
            <button
              key={i}
              data-slot={i}
              aria-label={ok ? `Spot ${i + 1}, filled` : `Spot ${i + 1}, empty`}
              onClick={() => sel !== null && place(sel, i)}
              className={`border border-dashed ${ok ? "border-transparent" : sel !== null ? "border-[#fcc838]" : "border-white/30"}`}
              style={ok ? bgFor(i) : undefined}
            />
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap justify-center gap-2" role="group" aria-label="Puzzle pieces">
        {tray
          .filter((i) => !placed[i])
          .map((i) => (
            <button
              key={i}
              aria-label={`Piece ${i + 1}${sel === i ? ", picked up" : ""}`}
              aria-pressed={sel === i}
              onClick={() => setSel(sel === i ? null : i)}
              onPointerDown={(e) => {
                if (e.pointerType === "mouse" && e.button !== 0) return;
                setSel(i);
                setDrag({ i, x: e.clientX, y: e.clientY });
              }}
              className={`h-14 w-[86px] touch-none border-4 shadow-[2px_2px_0_#000] ${sel === i ? "border-[#fcc838]" : "border-black"}`}
              style={bgFor(i)}
            />
          ))}
      </div>
      {drag && <div className="pointer-events-none fixed z-[60] h-14 w-[86px] -translate-x-1/2 -translate-y-1/2 border-4 border-[#fcc838] opacity-90 shadow-[4px_4px_0_#000]" style={{ left: drag.x, top: drag.y, ...bgFor(drag.i) }} />}
      <Say text={msg} />
    </div>
  );
}

// ---------------------------------------------------------------- hidden objects
export function Seek({ p, still, onSolved }: { p: P<"seek">; still: boolean; onSolved: () => void }) {
  const [found, setFound] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>("Find everything on the list. Tap it in the box when you spot it.");
  const [shake, setShake] = useState<number | null>(null);
  const layout = useMemo(() => {
    const r = seeded(p.box);
    const things: { key: string; icon: ItemIcon; target: string | null }[] = [
      ...p.clutter.map((icon, i) => ({ key: `c${i}`, icon, target: null })),
      ...p.targets.map((t) => ({ key: `t-${t.name}`, icon: t.icon, target: t.name })),
    ];
    return mix(things, p.box + "!").map((x) => ({ ...x, left: 3 + r() * 84, top: 4 + r() * 80, rot: Math.round((r() - 0.5) * 70), size: 9 + r() * 4 }));
  }, [p]);

  const tap = (t: (typeof layout)[number], i: number) => {
    if (!t.target) {
      setShake(i);
      setTimeout(() => setShake(null), 300);
      return setMsg("That's not on the list. Keep looking!");
    }
    if (found.includes(t.target)) return;
    const next = [...found, t.target];
    setFound(next);
    if (next.length === p.targets.length) {
      setMsg("You found everything!");
      done(onSolved, still);
    } else setMsg(`Found the ${t.target}! ${p.targets.length - next.length} to go.`);
  };

  return (
    <div>
      <ul className="flex flex-wrap gap-2" aria-label="Things to find">
        {p.targets.map((t) => {
          const ok = found.includes(t.name);
          return (
            <li key={t.name} className={`flex items-center gap-1 border-2 border-black px-1 text-xs ${ok ? "bg-[#c8f0c0] line-through" : "bg-white text-black"}`}>
              <Pic icon={t.icon} size={20} /> {t.name} {ok ? "✓" : ""}
            </li>
          );
        })}
      </ul>
      <div className="relative mt-3 w-full overflow-hidden border-4 border-black bg-[repeating-linear-gradient(90deg,#b07838_0_22px,#a06c30_22px_24px)]" style={{ aspectRatio: "4 / 3" }} aria-label={p.box}>
        {layout.map((t, i) => {
          const gone = t.target && found.includes(t.target);
          return (
            <button
              key={t.key}
              onClick={() => tap(t, i)}
              aria-label={t.target ?? "something else"}
              className={`absolute flex items-center justify-center ${gone ? "pointer-events-none opacity-0 transition-opacity" : ""}`}
              style={{ left: `${t.left}%`, top: `${t.top}%`, width: `${t.size}%`, aspectRatio: "1", transform: `rotate(${t.rot}deg) translateX(${shake === i && !still ? 3 : 0}px)` }}
            >
              <Pic icon={t.icon} size={64} className="h-full w-full drop-shadow-[2px_2px_0_rgba(0,0,0,0.35)]" />
            </button>
          );
        })}
      </div>
      <Say text={msg} />
    </div>
  );
}

// ---------------------------------------------------------------- pet care
export function Care({ p, still, onSolved }: { p: P<"care">; still: boolean; onSolved: () => void }) {
  const [step, setStep] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [happy, setHappy] = useState(false);
  const items = useMemo(() => mix([...p.needs.map((n) => n.give), ...p.extras], p.name), [p]);
  const need = p.needs[step];

  const give = (t: Thing) => {
    if (!need) return;
    if (t.name !== need.give.name) return setMsg(`${p.name} sniffs the ${t.name}, then looks at you. That's not what ${p.name} needs right now.`);
    setHappy(true);
    setTimeout(() => setHappy(false), 700);
    const n = step + 1;
    setStep(n);
    if (n >= p.needs.length) {
      setMsg(`${p.name} is happy and calm. Look at that tail!`);
      done(onSolved, still);
    } else setMsg(`${p.name} loves it!`);
  };

  return (
    <div>
      <div className="flex items-center gap-3">
        <div className={`relative shrink-0 border-4 border-black bg-[#fff4d8] p-1 ${happy && !still ? "-translate-y-2 transition-transform" : "transition-transform"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/art/faces/${p.pet}.png`} alt={p.name} width={114} height={114} className="pixelated" />
          {happy && <span className="absolute -right-2 -top-3 font-pixel text-2xl text-[#f04848]">♥</span>}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-pixel text-lg">{p.name}</p>
          {need ? (
            <p className="mt-1 border-4 border-black bg-white p-2 text-sm text-black" aria-live="polite">
              💭 {need.need}
            </p>
          ) : (
            <p className="mt-1 text-sm">All better!</p>
          )}
          <div className="mt-2 flex gap-1" aria-label={`${step} of ${p.needs.length} needs met`}>
            {p.needs.map((_, i) => (
              <span key={i} className={`h-3 flex-1 border-2 border-black ${i < step ? "bg-[#f27fb4]" : "bg-[#eee2c4]"}`} />
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="Things you can give">
        {items.map((t) => (
          <button key={t.name} onClick={() => give(t)} disabled={!need} className="flex flex-col items-center gap-1 border-4 border-black bg-[#f4e4c4] p-1 text-xs text-black shadow-[2px_2px_0_#000]">
            <Pic icon={t.icon} size={30} />
            {t.name}
          </button>
        ))}
      </div>
      <Say text={msg} />
    </div>
  );
}

// ---------------------------------------------------------------- healing
export function Heal({ p, still, onSolved }: { p: P<"heal">; still: boolean; onSolved: () => void }) {
  const look = NPCS[p.patient];
  const remedies = useMemo(() => mix(p.spots.map((s) => s.remedy), p.patient), [p]);
  const [using, setUsing] = useState<string | null>(null);
  const [helped, setHelped] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>("Pick something from the kit, then tap where it would help.");

  const tryOn = (spot: (typeof p.spots)[number]) => {
    if (helped.includes(spot.spot)) return;
    if (!using) return setMsg(`${spot.feels}. Pick something from the kit that would help.`);
    if (using !== spot.remedy.name) {
      setMsg(`The ${using} won't help with that, but it might help somewhere else.`);
      return;
    }
    const next = [...helped, spot.spot];
    setHelped(next);
    setUsing(null);
    if (next.length === p.spots.length) {
      setMsg(`${look?.name.split(" ")[0] ?? "They"} smiles. "Thank you. I feel so much better."`);
      done(onSolved, still);
    } else setMsg(`That helps! ${p.spots.length - next.length} more to go.`);
  };

  return (
    <div>
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
        <div className="shrink-0 border-4 border-black bg-[#e8f4ff] p-2">{look && <PixelSprite look={look} size={96} />}</div>
        <ul className="grid w-full gap-2" aria-label="How they feel">
          {p.spots.map((s) => {
            const ok = helped.includes(s.spot);
            return (
              <li key={s.spot}>
                <button onClick={() => tryOn(s)} className={`w-full border-4 border-black p-2 text-left text-sm text-black shadow-[2px_2px_0_#000] ${ok ? "bg-[#c8f0c0]" : using ? "bg-[#fff4c0]" : "bg-white"}`}>
                  <span className="font-bold">{s.spot}:</span> {ok ? "feels better ✓" : s.feels}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="mt-3 font-pixel text-sm">🧰 Care kit</p>
      <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Care kit">
        {remedies.map((t) => {
          const used = p.spots.some((s) => s.remedy.name === t.name && helped.includes(s.spot));
          return (
            <button key={t.name} disabled={used} onClick={() => setUsing(using === t.name ? null : t.name)} aria-pressed={using === t.name} className={`flex items-center gap-1 border-4 p-1 text-xs text-black shadow-[2px_2px_0_#000] ${used ? "border-black bg-[#d8d0c0] opacity-40" : using === t.name ? "border-[#fcc838] bg-[#fff4c0]" : "border-black bg-[#f4e4c4]"}`}>
              <Pic icon={t.icon} size={24} /> {t.name}
            </button>
          );
        })}
      </div>
      <Say text={msg} />
    </div>
  );
}

// ---------------------------------------------------------------- whose story doesn't fit?
export function Fib({ p, still, onSolved }: { p: P<"fib">; still: boolean; onSolved: () => void }) {
  const [tried, setTried] = useState<number[]>([]);
  const [solved, setSolved] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const live = useRef<HTMLParagraphElement>(null);

  const pick = (i: number) => {
    if (solved || tried.includes(i)) return;
    const person = p.people[i];
    if (i === p.answer) {
      setSolved(true);
      setMsg(person.why);
      done(onSolved, still);
    } else {
      setTried([...tried, i]);
      setMsg(person.why);
    }
  };

  return (
    <div>
      <p className="font-bold">{p.question}</p>
      <div className="mt-2 border-4 border-black bg-[#fff8e0] p-2 text-sm text-black">
        <p className="font-pixel text-xs">🔎 Clues</p>
        <ul className="mt-1 list-disc pl-5">
          {p.clues.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </div>
      <ul className="mt-3 grid gap-2">
        {p.people.map((person, i) => {
          const look = NPCS[person.npc];
          const out = tried.includes(i);
          const win = solved && i === p.answer;
          return (
            <li key={person.npc}>
              <button onClick={() => pick(i)} disabled={out || solved} className={`flex w-full items-center gap-2 border-4 border-black p-2 text-left text-sm text-black shadow-[2px_2px_0_#000] ${win ? "bg-[#fcc838]" : out ? "bg-[#e0dcd4] opacity-60" : "bg-white"}`}>
                <span className="shrink-0">{look && <PixelSprite look={look} size={44} />}</span>
                <span>
                  <span className="block font-bold">{look?.name.split(" ")[0] ?? person.npc}</span>
                  &ldquo;{person.says}&rdquo;
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p ref={live} className="mt-2 min-h-[1.5rem] text-sm" aria-live="polite">
        {msg ?? "Who's mixed up? Tap the person whose story doesn't fit the clues."}
      </p>
    </div>
  );
}
