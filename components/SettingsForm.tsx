"use client";

import { useGame } from "@/components/GameProvider";
import type { Intensity } from "@/game/engine/types";
import type { Settings } from "@/lib/state";

const INTENSITIES: { id: Intensity; label: string; desc: string }[] = [
  { id: "gentle", label: "Gentle", desc: "Fewer clues to find in each house." },
  { id: "standard", label: "Standard", desc: "A few more clues per house." },
  { id: "challenge", label: "Challenge", desc: "The fullest version of each puzzle." },
];

export function SettingsForm() {
  const { state, update } = useGame();
  const s = state.settings;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => update((st) => ({ ...st, settings: { ...st.settings, [k]: v } }));

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="font-bold">Challenge level</legend>
        <p className="mb-2 text-sm text-muted">Changes puzzle complexity only. Change it any time.</p>
        <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Challenge level">
          {INTENSITIES.map((i) => (
            <button key={i.id} type="button" role="radio" aria-checked={s.intensity === i.id} onClick={() => set("intensity", i.id)} className="chip">
              <span className="block font-bold">{i.label}</span>
              <span className="block text-xs">{i.desc}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <Toggle label="Reduced motion" desc="Turns off glowing and walking animations." checked={s.reducedMotion} onChange={(v) => set("reducedMotion", v)} />
      <Toggle label="Sound & music" desc="Soft chiptune sounds and a gentle tune. Off by default." checked={s.sound} onChange={(v) => set("sound", v)} />
      <Toggle label="High contrast" desc="Black-on-white colours." checked={s.highContrast} onChange={(v) => set("highContrast", v)} />

      <fieldset>
        <legend className="font-bold">Size of everything</legend>
        <p className="mb-2 text-sm text-muted">Makes text, buttons, cards and menus smaller or bigger. Smaller fits more on a phone screen.</p>
        <div className="mt-1 flex flex-wrap gap-2" role="radiogroup" aria-label="Size of everything">
          {([0.8, 0.9, 1, 1.15, 1.3] as const).map((v, i) => (
            <button key={v} type="button" role="radio" aria-checked={s.textScale === v} onClick={() => set("textScale", v)} className="chip">
              {["Smallest", "Small", "Normal", "Large", "Larger"][i]}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

function Toggle({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="font-bold">{label}</p>
        <p className="text-sm text-muted">{desc}</p>
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className="chip min-w-20 font-pixel">
        {checked ? "On" : "Off"}
      </button>
    </div>
  );
}
