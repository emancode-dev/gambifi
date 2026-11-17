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

/**
 * While a game is on screen: stop pinch-zoom (iPhones ignore touch-action for it, and a zoomed page
 * leaves the controls off screen), pull-to-refresh, and long-press text selection (see .qw-playing).
 * Counted, so two stages at once (or a quick remount) don't undo each other.
 */
let playing = 0;
export function holdPhoneGestures(): () => void {
  const block = (e: Event) => e.preventDefault();
  const pinch = (e: TouchEvent) => e.touches.length > 1 && e.preventDefault();
  playing++;
  document.documentElement.classList.add("qw-playing");
  document.addEventListener("gesturestart", block);
  document.addEventListener("touchmove", pinch, { passive: false });
  return () => {
    document.removeEventListener("gesturestart", block);
    document.removeEventListener("touchmove", pinch);
    if (--playing === 0) document.documentElement.classList.remove("qw-playing");
  };
}
