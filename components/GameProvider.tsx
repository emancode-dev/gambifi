"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { INITIAL_STATE, loadState, saveState, clearState, type GameState } from "@/lib/state";
import { getSupabase } from "@/lib/supabase/client";
import { pullState, pushState } from "@/lib/supabase/sync";
import { sfx } from "@/game/engine/audio";

interface Ctx {
  state: GameState;
  ready: boolean;
  update: (fn: (s: GameState) => GameState) => void;
  reset: () => void;
  syncError: string | null;
}

const GameContext = createContext<Ctx | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GameState>(INITIAL_STATE);
  const [ready, setReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const pushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const local = loadState();
    setState(local);
    setReady(true);
    const sb = getSupabase();
    if (sb && local.consents.cloudSync) {
      pullState(sb, local).then(setState).catch(() => setSyncError("Could not load cloud progress."));
    }
  }, []);

  // Persist locally on every change; debounce cloud sync (opt-in only).
  useEffect(() => {
    if (!ready) return;
    saveState(state);
    const sb = getSupabase();
    if (!sb || !state.consents.cloudSync) return;
    if (pushTimer.current) clearTimeout(pushTimer.current);
    pushTimer.current = setTimeout(() => {
      pushState(sb, state).then(setSyncError).catch(() => setSyncError("Cloud sync failed; progress is still saved on this device."));
    }, 1500);
  }, [state, ready]);

  // Apply accessibility settings to the document root.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.reducedMotion = String(state.settings.reducedMotion);
    root.dataset.contrast = state.settings.highContrast ? "high" : "normal";
    root.style.fontSize = `${state.settings.textScale * 100}%`;
    sfx.setEnabled(state.settings.sound);
  }, [state.settings]);

  const update = useCallback((fn: (s: GameState) => GameState) => setState((s) => fn(s)), []);
  const reset = useCallback(() => {
    clearState();
    setState(INITIAL_STATE);
  }, []);

  return <GameContext.Provider value={{ state, ready, update, reset, syncError }}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used inside GameProvider");
  return ctx;
}
