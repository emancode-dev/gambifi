"use client";

/**
 * Call `fit` whenever the screen changes shape: a window resize, the on-screen keyboard or browser bars
 * (visual viewport), or the phone being turned sideways or back. Phones (iPhones especially) can report
 * the new size a moment after the rotation event, so it fits again shortly after too.
 * Returns a function that stops listening.
 */
export function onViewportChange(fit: () => void): () => void {
  const timers: number[] = [];
  const rotated = () => {
    fit();
    for (const ms of [120, 350, 800]) timers.push(window.setTimeout(fit, ms));
  };
  window.addEventListener("resize", fit);
  window.visualViewport?.addEventListener("resize", fit);
  window.addEventListener("orientationchange", rotated);
  screen.orientation?.addEventListener?.("change", rotated);
  return () => {
    timers.forEach((t) => clearTimeout(t));
    window.removeEventListener("resize", fit);
    window.visualViewport?.removeEventListener("resize", fit);
    window.removeEventListener("orientationchange", rotated);
    screen.orientation?.removeEventListener?.("change", rotated);
  };
}
