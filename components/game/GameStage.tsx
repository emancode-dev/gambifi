"use client";

import { useEffect, useRef, useState } from "react";
import type { Input } from "@/game/engine/input";
import { holdPhoneGestures, onViewportChange } from "@/lib/viewport";

/**
 * Full-screen pixel canvas. Internal resolution is ~200px on the short side and scaled up crisply.
 * `update` runs only when not frozen (dialogue/pause). Action presses always reach `onAction`.
 */
export function GameStage({
  input,
  frozen,
  update,
  draw,
  onAction,
  onPoint,
  label,
  baseH = 200,
  portraitScale = 0.78,
  cover,
}: {
  input: Input;
  frozen: boolean;
  update: (dt: number) => void;
  draw: (c: CanvasRenderingContext2D, W: number, H: number, t: number) => void;
  onAction: () => void;
  /** Click/tap at internal canvas coordinates. */
  onPoint?: (x: number, y: number) => void;
  label: string;
  /** Internal pixel height on landscape screens (smaller = more zoomed in). */
  baseH?: number;
  /** Internal width on portrait screens, as a fraction of baseH. */
  portraitScale?: number;
  /**
   * Fill the whole screen with a scene of this size (in pixels): no bars, the camera scrolls.
   * minW keeps at least that many pixels across on narrow phones.
   */
  cover?: { w: number; h: number; minW: number };
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const toInternal = (clientX: number, clientY: number) => {
    const cv = canvasRef.current!;
    const r = cv.getBoundingClientRect();
    return [((clientX - r.left) * cv.width) / r.width, ((clientY - r.top) * cv.height) / r.height] as const;
  };
  useEffect(() => {
    const tap = (e: Event) => {
      const { x, y } = (e as CustomEvent<{ x: number; y: number }>).detail;
      const [ix, iy] = toInternal(x, y);
      onPointRef.current?.(ix, iy);
    };
    window.addEventListener("qw-tap", tap);
    return () => window.removeEventListener("qw-tap", tap);
  }, []);
  const onPointRef = useRef(onPoint);
  onPointRef.current = onPoint;
  const refs = useRef({ frozen, update, draw, onAction });
  refs.current = { frozen, update, draw, onAction };

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const size = { W: 300, H: 176 };
    let lastW = 0;
    let lastH = 0;
    const resize = () => {
      // size from the box the canvas is really drawn in (on iPhones window.innerHeight can disagree
      // with the 100dvh game screen while the browser bars move, which stretched the pixel art)
      const box = (canvas.parentElement ?? canvas).getBoundingClientRect();
      const vw = Math.round(box.width) || window.innerWidth;
      const vh = Math.round(box.height) || window.innerHeight;
      if (vw === lastW && vh === lastH) return;
      lastW = vw;
      lastH = vh;
      // ~200 internal px on the short side keeps the pixel art chunky on any screen shape.
      let H = baseH;
      let W = Math.round((H * vw) / vh);
      if (cover) {
        // scale so the scene covers the screen, but never zoom so far that less than minW shows across
        let sc = Math.max(vw / cover.w, vh / cover.h);
        sc = Math.min(sc, vw / Math.min(cover.minW, cover.w));
        W = Math.round(vw / sc);
        H = Math.round(vh / sc);
      } else if (W < baseH) {
        // portrait phones: zoom in a little more so the hero and the room read well
        W = Math.round(baseH * portraitScale);
        H = Math.round((W * vh) / vw);
      }
      size.W = W;
      size.H = H;
      canvas.width = W;
      canvas.height = H;
      ctx.imageSmoothingEnabled = false;
    };
    resize();
    // turning the phone sideways (or back) re-fits the game to the new shape
    const stopFitting = onViewportChange(resize);
    const watchBox = new ResizeObserver(resize);
    if (canvas.parentElement) watchBox.observe(canvas.parentElement);
    const stopPhoneGestures = holdPhoneGestures();
    const detach = input.attach();

    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      // rAF's timestamp can be a little earlier than the performance.now() we started from, so never go backwards
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      const r = refs.current;
      if (!r.frozen) r.update(dt);
      if (input.takeAction()) r.onAction();
      r.draw(ctx, size.W, size.H, now / 1000);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      stopFitting();
      watchBox.disconnect();
      stopPhoneGestures();
      detach();
    };
  }, [input, baseH, portraitScale, cover?.w, cover?.h, cover?.minW]);

  return (
    <canvas
      ref={canvasRef}
      className={`pixelated absolute inset-0 h-full w-full ${onPoint ? "cursor-pointer" : ""}`}
      role="img"
      aria-label={label}
      onClick={(e) => {
        if (!onPoint) return;
        const [ix, iy] = toInternal(e.clientX, e.clientY);
        onPoint(ix, iy);
      }}
    />
  );
}

/** Thumbstick controls: drag anywhere on the left half to walk in any direction; a big Action button on the right. */
export function TouchControls({ input, actionLabel }: { input: Input; actionLabel: string | null }) {
  const [touch, setTouch] = useState(false);
  const [stick, setStick] = useState<{ ox: number; oy: number; dx: number; dy: number } | null>(null);
  const pid = useRef<number | null>(null);
  const downAt = useRef(0);

  useEffect(() => {
    setTouch(window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window);
  }, []);

  if (!touch) return null;

  const RANGE = 46;
  const end = (e: React.PointerEvent) => {
    // A quick tap that barely moved counts as a tap on the scene (walk there / search that).
    if (stick && Math.hypot(stick.dx, stick.dy) < 8 && performance.now() - downAt.current < 250) {
      window.dispatchEvent(new CustomEvent("qw-tap", { detail: { x: e.clientX, y: e.clientY } }));
    }
    pid.current = null;
    input.touch = { x: 0, y: 0 };
    setStick(null);
  };

  return (
    <>
      <div
        className="absolute bottom-0 left-0 z-10 h-[75%] w-1/2 touch-none"
        aria-hidden
        onPointerDown={(e) => {
          if (pid.current !== null) return;
          pid.current = e.pointerId;
          downAt.current = performance.now();
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          setStick({ ox: e.clientX, oy: e.clientY, dx: 0, dy: 0 });
        }}
        onPointerMove={(e) => {
          if (e.pointerId !== pid.current || !stick) return;
          let dx = e.clientX - stick.ox;
          let dy = e.clientY - stick.oy;
          const d = Math.hypot(dx, dy);
          if (d > RANGE) (dx = (dx / d) * RANGE), (dy = (dy / d) * RANGE);
          input.touch = d < 8 ? { x: 0, y: 0 } : { x: dx / RANGE, y: dy / RANGE };
          setStick({ ...stick, dx, dy });
        }}
        onPointerUp={end}
        onPointerCancel={end}
      >
        {stick ? (
          <>
            <span className="pointer-events-none absolute h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white/70 bg-black/20" style={{ left: stick.ox, top: stick.oy }} />
            <span
              className="pointer-events-none absolute h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-black bg-white/90"
              style={{ left: stick.ox + stick.dx, top: stick.oy + stick.dy }}
            />
          </>
        ) : (
          <span
            className="pointer-events-none absolute flex h-24 w-24 items-center justify-center rounded-full border-4 border-dashed border-white/70 bg-black/15 text-center font-pixel text-xs leading-tight text-white"
            style={{ bottom: "calc(2rem + var(--safe-b))", left: "calc(2rem + var(--safe-l))" }}
          >
            drag
            <br />
            to walk
          </span>
        )}
      </div>
      <div className="absolute z-10" style={{ bottom: "calc(1.5rem + var(--safe-b))", right: "calc(1.25rem + var(--safe-r))" }}>
        <button
          aria-label={actionLabel ?? "Action"}
          className={`h-20 w-20 touch-none rounded-full border-4 border-black font-pixel text-sm leading-tight text-white shadow-[0_4px_0_#000] active:translate-y-1 active:shadow-none ${actionLabel ? "bg-[#f04040]" : "bg-[#7c7c7c]"}`}
          onPointerDown={(e) => {
            e.preventDefault();
            input.pressAction();
          }}
        >
          {actionLabel ?? "•"}
        </button>
      </div>
    </>
  );
}

export function DialogueBox({ speaker, name, text, more, onNext }: { speaker?: React.ReactNode; name?: string; text: string; more: boolean; onNext: () => void }) {
  return (
    <button
      onClick={onNext}
      className="absolute z-20 mx-auto flex max-w-3xl items-start gap-3 border-4 border-black bg-[#fcf0c8] p-3 text-left shadow-[4px_4px_0_#000] sm:p-4"
      style={{ bottom: "calc(0.75rem + var(--safe-b))", left: "calc(0.75rem + var(--safe-l))", right: "calc(0.75rem + var(--safe-r))" }}
      aria-live="polite"
    >
      {speaker && <span className="shrink-0">{speaker}</span>}
      <span className="min-w-0 flex-1">
        {name && <span className="block font-pixel text-sm text-[#d82800] sm:text-base">{name}</span>}
        <span className="block text-base leading-snug text-black sm:text-lg">{text}</span>
        <span className="mt-1 block text-right font-pixel text-xs text-black/70">{more ? "▼ next" : "▼ close"} · tap / E</span>
      </span>
    </button>
  );
}

export function HudButton({ children, onClick, label, disabled }: { children: React.ReactNode; onClick: () => void; label?: string; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      disabled={disabled}
      className="disabled:opacity-50 min-h-[40px] border-4 border-black bg-white px-3 py-1 font-pixel text-sm text-black shadow-[3px_3px_0_#000] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
    >
      {children}
    </button>
  );
}
