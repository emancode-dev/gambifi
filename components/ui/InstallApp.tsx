"use client";

// Installing Main Quest as an app.
//  - PwaSetup (in the root layout) registers the service worker and catches the browser's install offer.
//  - InstallAppButton shows "Install app" where it's useful: on Android and desktop Chrome or Edge it opens
//    the browser's own install prompt; on iPhone and iPad (which never offer one) it explains
//    Share, then Add to Home Screen. It hides itself once the game is installed.

import { useEffect, useState } from "react";

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// the browser offers the install once, early, so keep it here for any button to use later
let offer: InstallPrompt | null = null;
let installed = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

function standalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function PwaSetup() {
  useEffect(() => {
    // the service worker only in production builds (in development it would get in the way of hot reload)
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    const onOffer = (e: Event) => {
      e.preventDefault();
      offer = e as InstallPrompt;
      changed();
    };
    const onInstalled = () => {
      installed = true;
      offer = null;
      changed();
    };
    window.addEventListener("beforeinstallprompt", onOffer);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onOffer);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}

function useInstall() {
  const [, tick] = useState(0);
  const [env, setEnv] = useState({ ios: false, standalone: false });
  useEffect(() => {
    const l = () => tick((n) => n + 1);
    listeners.add(l);
    const ua = navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setEnv({ ios, standalone: standalone() });
    return () => {
      listeners.delete(l);
    };
  }, []);
  return { offer, installed: installed || env.standalone, ios: env.ios };
}

export function InstallAppButton({ className = "pixel-btn justify-center py-3" }: { className?: string }) {
  const { offer: prompt, installed: done, ios } = useInstall();
  const [help, setHelp] = useState(false);
  if (done || (!prompt && !ios)) return null;

  const install = async () => {
    if (prompt) {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") {
        installed = true;
        changed();
      }
      offer = null;
      changed();
    } else setHelp(true);
  };

  return (
    <>
      <button className={className} onClick={install}>
        📲 Install app
      </button>
      {help && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60 p-3 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="install-title" onClick={() => setHelp(false)}>
          <div className="pixel-panel w-full max-w-sm space-y-3 p-5 text-left" onClick={(e) => e.stopPropagation()}>
            <h2 id="install-title" className="font-pixel text-2xl">
              📲 Add Main Quest to your Home Screen
            </h2>
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                Tap the <b>Share</b> button <span aria-hidden>(the square with an arrow ⬆)</span> at the bottom of Safari (or the top on iPad).
              </li>
              <li>
                Scroll down and tap <b>Add to Home Screen</b>.
              </li>
              <li>
                Tap <b>Add</b>. Main Quest opens full screen, like an app.
              </li>
            </ol>
            <p className="text-sm">Using Chrome on iPhone? Tap the Share button in the address bar, then Add to Home Screen.</p>
            <button className="pixel-btn pixel-btn-primary w-full justify-center" onClick={() => setHelp(false)} autoFocus>
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
