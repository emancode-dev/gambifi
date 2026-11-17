"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { PageShell } from "@/components/ui/TopBar";
import { PixelSprite } from "@/components/ui/PixelSprite";
import { SettingsForm } from "@/components/SettingsForm";
import {
  ACCESSORIES,
  CAPE_COLORS,
  CAPE_NAMES,
  DEFAULT_LOOK,
  EYE_COLORS,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFIT_COLORS,
  OUTFIT_STYLES,
  SKIN,
  type Dir,
} from "@/game/assets/chibi";
import type { Avatar } from "@/lib/state";

const DEFAULT_AVATAR: Avatar = { name: "", pronouns: "", ...DEFAULT_LOOK };
const DIRS: Dir[] = ["down", "right", "up", "left"];

function Swatches({ label, colors, value, onChange }: { label: string; colors: string[]; value: number; onChange: (i: number) => void }) {
  return (
    <fieldset>
      <legend className="mb-1 font-pixel">{label}</legend>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {colors.map((c, i) => (
          <button
            key={`${c}${i}`}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={`${label} option ${i + 1}`}
            onClick={() => onChange(i)}
            className={`h-10 w-10 border-4 ${value === i ? "border-[#fcc838] shadow-[0_0_0_2px_#000]" : "border-black"}`}
            style={{ background: c || "repeating-linear-gradient(45deg,#fff 0 4px,#ddd 4px 8px)" }}
          />
        ))}
      </div>
    </fieldset>
  );
}

function Choices({ label, options, value, onChange }: { label: string; options: string[]; value: number; onChange: (i: number) => void }) {
  return (
    <fieldset>
      <legend className="mb-1 font-pixel">{label}</legend>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {options.map((o, i) => (
          <button key={o} type="button" role="radio" aria-checked={value === i} onClick={() => onChange(i)} className="chip py-1">
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function Character() {
  const { state, ready, update } = useGame();
  const router = useRouter();
  const [a, setA] = useState<Avatar>(DEFAULT_AVATAR);
  const [turn, setTurn] = useState(0);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (ready && state.avatar) setA({ ...DEFAULT_AVATAR, ...state.avatar });
  }, [ready, state.avatar]);

  // Preview walks in place and slowly turns around (still when reduced motion is on).
  useEffect(() => {
    if (state.settings.reducedMotion) return;
    const id = setInterval(() => setStep((s) => s + 1), 180);
    return () => clearInterval(id);
  }, [state.settings.reducedMotion]);

  const set = <K extends keyof Avatar>(k: K, v: Avatar[K]) => setA((x) => ({ ...x, [k]: v }));
  const randomize = () =>
    setA((x) => ({
      ...x,
      skin: Math.floor(Math.random() * SKIN.length),
      hair: Math.floor(Math.random() * HAIR_STYLES.length),
      hairColor: Math.floor(Math.random() * HAIR_COLORS.length),
      eyes: Math.floor(Math.random() * EYE_COLORS.length),
      outfitStyle: Math.floor(Math.random() * OUTFIT_STYLES.length),
      outfit: Math.floor(Math.random() * OUTFIT_COLORS.length),
      accessory: Math.floor(Math.random() * ACCESSORIES.length),
      cape: Math.floor(Math.random() * CAPE_COLORS.length),
    }));

  const save = () => {
    update((s) => ({ ...s, avatar: { ...a, name: a.name.trim().slice(0, 24) || "Traveller", pronouns: a.pronouns.trim().slice(0, 24) } }));
    router.push("/hub");
  };

  const frame = state.settings.reducedMotion ? 0 : [1, 0, 2, 0][step % 4];

  return (
    <PageShell wide>
      <h1 className="title-outline font-pixel text-4xl">Create your hero</h1>
      <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-[260px_1fr]">
        <div className="pixel-panel flex flex-col items-center gap-3 p-4 md:sticky md:top-4 md:self-start">
          <div className="flex h-[200px] w-full items-end justify-center border-4 border-black bg-[linear-gradient(#8cd0fc_0_60%,#78cc50_60%)]">
            <PixelSprite look={a} size={180} dir={DIRS[turn]} frame={frame} label="Your character preview" />
          </div>
          <div className="flex gap-2">
            <button className="pixel-btn min-h-[36px] px-3 py-1" onClick={() => setTurn((t) => (t + 3) % 4)} aria-label="Turn left">
              ⟲
            </button>
            <button className="pixel-btn pixel-btn-gold min-h-[36px] px-3 py-1" onClick={randomize}>
              🎲 Random
            </button>
            <button className="pixel-btn min-h-[36px] px-3 py-1" onClick={() => setTurn((t) => (t + 1) % 4)} aria-label="Turn right">
              ⟳
            </button>
          </div>
          <p className="font-pixel text-lg">{a.name.trim() || "Traveller"}</p>
          {a.pronouns.trim() && <p className="text-sm text-muted">{a.pronouns}</p>}
          <div className="flex gap-1">
            {DIRS.map((d) => (
              <PixelSprite key={d} look={a} size={44} dir={d} />
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <div className="pixel-panel grid gap-4 p-4 sm:grid-cols-2">
            <label className="block">
              <span className="font-pixel">Name</span>
              <span className="block text-sm text-muted">Any name you like, no need for your real one.</span>
              <input className="mt-1 w-full border-4 border-line bg-panel px-3 py-2" value={a.name} maxLength={24} onChange={(e) => set("name", e.target.value)} placeholder="Traveller" />
            </label>
            <label className="block">
              <span className="font-pixel">Pronouns (optional)</span>
              <span className="block text-sm text-muted">Shown only to you.</span>
              <input className="mt-1 w-full border-4 border-line bg-panel px-3 py-2" value={a.pronouns} maxLength={24} onChange={(e) => set("pronouns", e.target.value)} placeholder="e.g. they/them" />
            </label>
          </div>

          <div className="pixel-panel space-y-4 p-4">
            <h2 className="font-pixel text-xl">Look</h2>
            <Swatches label="Skin tone" colors={SKIN.map((s) => s[0])} value={a.skin} onChange={(i) => set("skin", i)} />
            <Choices label="Hairstyle" options={HAIR_STYLES} value={a.hair} onChange={(i) => set("hair", i)} />
            <Swatches label="Hair colour" colors={HAIR_COLORS} value={a.hairColor} onChange={(i) => set("hairColor", i)} />
            <Swatches label="Eye colour" colors={EYE_COLORS} value={a.eyes} onChange={(i) => set("eyes", i)} />
          </div>

          <div className="pixel-panel space-y-4 p-4">
            <h2 className="font-pixel text-xl">Outfit</h2>
            <Choices label="Outfit style" options={OUTFIT_STYLES} value={a.outfitStyle} onChange={(i) => set("outfitStyle", i)} />
            <Swatches label="Outfit colour" colors={OUTFIT_COLORS} value={a.outfit} onChange={(i) => set("outfit", i)} />
            <Choices label="Accessory" options={ACCESSORIES} value={a.accessory} onChange={(i) => set("accessory", i)} />
            <Choices label="Cape" options={CAPE_NAMES} value={a.cape} onChange={(i) => set("cape", i)} />
          </div>

          <section className="pixel-panel p-4">
            <h2 className="mb-3 font-pixel text-xl">Comfort & accessibility</h2>
            <SettingsForm />
          </section>

          <button className="pixel-btn pixel-btn-primary" onClick={save}>
            Start the adventure ▶
          </button>
        </div>
      </div>
    </PageShell>
  );
}
