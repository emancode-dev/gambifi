"use client";

import { useEffect, useMemo, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { PixelSprite } from "@/components/ui/PixelSprite";
import { WeaponIcon } from "@/components/game/Hud";
import { canBuy, COSMETICS, SHOP, type Cosmetic, type ShopItem, type Weapon } from "@/content/shop";
import { effectiveLook, gearFrom, type Equipped } from "@/lib/state";
import type { Dir, Gear, Held } from "@/game/assets/chibi";
import { sfx } from "@/game/engine/audio";
import { NPCS } from "@/game/assets/sprites";

type Tab = "gear" | "weapons" | "style" | "boats" | "supplies";
const TABS: [Tab, string][] = [
  ["gear", "Gear"],
  ["weapons", "Weapons"],
  ["style", "Style"],
  ["boats", "Boats"],
  ["supplies", "Supplies"],
];
const SLOTS: Record<Exclude<Tab, "style">, ShopItem["slot"][]> = {
  gear: ["boots", "armor"],
  weapons: ["sword", "bow", "magic"],
  boats: ["boat"],
  supplies: ["potion"],
};
const DIRS: Dir[] = ["down", "right", "up", "left"];

type Trying = { kind: "item"; item: ShopItem } | { kind: "cosmetic"; c: Cosmetic } | null;

/**
 * The Toolkit Shop. Your hero stands on the left and changes as you browse: pick any item to try it
 * on, buy it with gems, and wear or take off style items whenever you like.
 */
export function ShopPanel() {
  const { state, update } = useGame();
  const [msg, setMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("gear");
  const [trying, setTrying] = useState<Trying>(null);
  const [turn, setTurn] = useState(0);
  const [step, setStep] = useState(0);
  const [swing, setSwing] = useState<number | null>(null);
  const gems = state.rewards.crystals;
  const still = state.settings.reducedMotion;

  useEffect(() => {
    if (still) return;
    const id = setInterval(() => setStep((s) => s + 1), 170);
    return () => clearInterval(id);
  }, [still]);

  // show off a weapon with a quick swing when you try it
  useEffect(() => {
    if (still || swing === null) return;
    if (swing >= 1) return setSwing(null);
    const id = setTimeout(() => setSwing((k) => (k === null ? null : k + 0.2)), 50);
    return () => clearTimeout(id);
  }, [swing, still]);

  // what the preview wears: your gear and style, plus whatever you're trying on
  const preview = useMemo(() => {
    const gear: Gear = { ...gearFrom(state) };
    let equipped: Equipped = { ...(state.equipped ?? {}) };
    let weapon: Weapon = state.weapon;
    let level = state.inv.sword ?? 1;
    if (trying?.kind === "item") {
      const it = trying.item;
      if (it.slot === "boots") gear.boots = it.level;
      if (it.slot === "armor") gear.armor = it.level;
      if (it.slot === "sword") (weapon = "sword"), (level = it.level);
      if (it.slot === "bow") weapon = "bow";
      if (it.slot === "magic") (weapon = "magic"), (level = it.level);
    } else if (trying?.kind === "cosmetic") {
      equipped = { ...equipped, [trying.c.kind]: trying.c.value };
    }
    if (weapon === "bow") level = 1;
    if (weapon === "magic" && !(trying?.kind === "item" && trying.item.slot === "magic")) level = state.inv.magic ?? 1;
    const ownsWeapon = weapon === "sword" || (weapon === "bow" && (state.inv.bow ?? 0) > 0) || (weapon === "magic" && (state.inv.magic ?? 0) > 0);
    const isTryingWeapon = trying?.kind === "item" && ["sword", "bow", "magic"].includes(trying.item.slot);
    const held: Held | null = ownsWeapon || isTryingWeapon ? { kind: weapon, level, swing } : null;
    return { look: effectiveLook(state, equipped), gear, held };
  }, [state, trying, swing]);

  const tryOn = (t: Trying) => {
    setTrying(t);
    if (t?.kind === "item" && ["sword", "bow", "magic"].includes(t.item.slot) && !still) setSwing(0);
  };

  const buy = (item: ShopItem) => {
    const ok = canBuy(item, state.inv, gems);
    if (!ok.ok) return setMsg(ok.why ?? null);
    update((s) => ({
      ...s,
      rewards: { ...s.rewards, crystals: s.rewards.crystals - item.price },
      inv: { ...s.inv, [item.slot]: item.slot === "potion" ? (s.inv.potion ?? 0) + 1 : item.level },
      weapon: item.slot === "bow" ? "bow" : item.slot === "magic" && item.level === 1 ? "magic" : item.slot === "sword" ? "sword" : s.weapon,
    }));
    setMsg(`You bought ${item.name}!`);
    sfx.coin();
  };

  const owns = (c: Cosmetic) => (state.ownedCosmetics ?? []).includes(c.id);
  const wearing = (c: Cosmetic) => state.equipped?.[c.kind] === c.value;
  const buyCosmetic = (c: Cosmetic) => {
    if (owns(c)) return;
    if (gems < c.price) return setMsg(`Need ${c.price - gems} more gems`);
    update((s) => ({
      ...s,
      rewards: { ...s.rewards, crystals: s.rewards.crystals - c.price },
      ownedCosmetics: [...(s.ownedCosmetics ?? []), c.id],
      equipped: { ...(s.equipped ?? {}), [c.kind]: c.value },
    }));
    setMsg(`You bought ${c.name}. You're wearing it now.`);
    sfx.coin();
  };
  const toggleWear = (c: Cosmetic) => {
    update((s) => {
      const eq = { ...(s.equipped ?? {}) };
      if (eq[c.kind] === c.value) delete eq[c.kind];
      else eq[c.kind] = c.value;
      return { ...s, equipped: eq };
    });
    setTrying(null);
  };

  const frame = still ? 0 : [1, 0, 2, 0][step % 4];
  const dir = DIRS[turn % 4];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-[240px_1fr]">
      {/* the hero, live, on the shop's fitting stage */}
      <div className="flex flex-col items-center gap-2 md:sticky md:top-0 md:self-start">
        <div
          className="relative flex h-[210px] w-full items-end justify-center border-4 border-black pb-2 shadow-[4px_4px_0_rgb(0_0_0/0.5)]"
          style={{
            background:
              "repeating-linear-gradient(90deg, rgba(0,0,0,0.08) 0 2px, transparent 2px 24px), linear-gradient(#e8c890 0 62%, #8c5c34 62% 64%, #b88850 64%)",
          }}
        >
          {/* a mirror on the wall and a round rug to stand on */}
          <span className="absolute left-1/2 top-3 h-20 w-14 -translate-x-1/2 border-4 border-[#6c4424] bg-[linear-gradient(135deg,#d8f0fc,#a8d4f0_60%,#e8f8fc)] shadow-[0_0_0_2px_#000]" aria-hidden />
          <span className="absolute bottom-1 left-1/2 h-6 w-36 -translate-x-1/2 rounded-[50%] border-2 border-black bg-[#c83c3c]" aria-hidden />
          <span className="relative">
            <PixelSprite look={preview.look} gear={preview.gear} held={preview.held} size={190} dir={dir} frame={frame} label="Your hero, wearing what you're browsing" />
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button className="pixel-btn min-h-[36px] px-3 py-1" onClick={() => setTurn((t) => t + 3)} aria-label="Turn left">
            ⟲
          </button>
          <button className="pixel-btn min-h-[36px] px-3 py-1" onClick={() => setTurn((t) => t + 1)} aria-label="Turn right">
            ⟳
          </button>
          {trying && (
            <button className="pixel-btn min-h-[36px] px-3 py-1 text-sm" onClick={() => setTrying(null)}>
              Stop trying on
            </button>
          )}
        </div>
        <p className="min-h-[1.5rem] text-center text-sm" aria-live="polite">
          {trying ? `Trying on: ${trying.kind === "item" ? trying.item.name : trying.c.name}` : "Pick anything to try it on."}
        </p>
        <p className="border-4 border-black bg-[#fcc838] px-3 py-1 font-pixel text-black shadow-[3px_3px_0_#000]">
          <span className="text-[#a8105c]">◆</span> {gems} gems
        </p>
      </div>

      <div className="min-w-0 space-y-3">
        {/* wooden signs for each part of the shop */}
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Shop sections">
          {TABS.map(([id, name]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              className={`min-h-[40px] border-4 border-black px-3 py-1 font-pixel text-sm shadow-[3px_3px_0_#000] ${tab === id ? "bg-[#fcc838] text-black" : "bg-[#a8743c] text-[#fff4d8]"}`}
              onClick={() => setTab(id)}
            >
              {name}
            </button>
          ))}
        </div>
        {/* the shopkeeper says what's what */}
        <p className="flex items-start gap-2" aria-live="polite">
          <span className="shrink-0 border-4 border-black bg-[#fff8e8] p-0.5" aria-hidden>
            <PixelSprite look={NPCS.odo} size={36} />
          </span>
          <span className="border-4 border-black bg-white px-3 py-1 text-sm text-black shadow-[3px_3px_0_#000]">
            <b className="font-pixel">Odo:</b> {msg ?? (tab === "style" ? "Fancy a new look? Try anything on, it's free to look!" : "Welcome in! Tap anything on the shelves to try it on.")}
          </span>
        </p>

        {/* the shelves: items stand on wooden planks, each with a paper price tag */}
        <div className="shop-shelf">
          {tab === "style" ? (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {COSMETICS.map((c) => {
                const own = owns(c);
                const on = wearing(c);
                const sel = trying?.kind === "cosmetic" && trying.c.id === c.id;
                return (
                  <li key={c.id} className={`flex flex-col items-center gap-1 border-4 p-2 text-center ${sel ? "border-[#fcc838] bg-[#fff4c0]" : "border-transparent"}`}>
                    <button className="flex flex-col items-center gap-1" onClick={() => tryOn({ kind: "cosmetic", c })} aria-label={`Try on ${c.name}`}>
                      <span className="h-11 w-11 border-4 border-black shadow-[2px_2px_0_#000]" style={{ background: c.color ?? "linear-gradient(135deg,#5cc45a,#2a2a36)" }} aria-hidden />
                      <span className="font-pixel text-sm leading-tight text-black">{c.name}</span>
                    </button>
                    {own ? (
                      <button className={`min-h-[32px] border-2 border-black px-2 font-pixel text-xs shadow-[2px_2px_0_#000] ${on ? "bg-white text-black" : "bg-[#58d854] text-black"}`} onClick={() => toggleWear(c)}>
                        {on ? "Take off" : "Wear"}
                      </button>
                    ) : (
                      <button className={`min-h-[32px] border-2 border-black px-2 font-pixel text-xs shadow-[2px_2px_0_#000] ${gems >= c.price ? "bg-[#fcc838] text-black" : "bg-[#fff8e8] text-black/60"}`} onClick={() => buyCosmetic(c)}>
                        ◆ {c.price}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SHOP.filter((i) => SLOTS[tab].includes(i.slot)).map((item) => {
                const cur = state.inv[item.slot] ?? 0;
                const owned = item.slot !== "potion" && cur >= item.level;
                const check = canBuy(item, state.inv, gems);
                const sel = trying?.kind === "item" && trying.item.id === item.id;
                const wearable = ["boots", "armor", "sword", "bow", "magic"].includes(item.slot);
                return (
                  <li key={item.id} className={`flex flex-col items-center gap-1 border-4 p-2 text-center ${sel ? "border-[#fcc838] bg-[#fff4c0]" : "border-transparent"}`}>
                    <button
                      className="flex flex-col items-center gap-1"
                      onClick={() => (wearable ? tryOn({ kind: "item", item }) : setMsg(item.desc))}
                      aria-label={wearable ? `Try ${item.name}` : item.name}
                      title={item.desc}
                    >
                      <span className="flex h-12 w-12 items-center justify-center text-3xl drop-shadow-[2px_2px_0_rgba(0,0,0,0.35)]" aria-hidden>
                        {item.slot === "sword" || item.slot === "bow" || item.slot === "magic" ? <WeaponIcon weapon={item.slot} level={item.level} size={40} /> : item.icon}
                      </span>
                      <span className="font-pixel text-sm leading-tight text-black">{item.name}</span>
                      <span className="text-[11px] leading-tight text-black/70">{item.desc}</span>
                      {item.slot === "potion" && <span className="text-[11px] text-black">You have {cur}</span>}
                    </button>
                    <button className={`min-h-[32px] border-2 border-black px-2 font-pixel text-xs shadow-[2px_2px_0_#000] disabled:opacity-80 ${owned ? "bg-[#58d854] text-black" : check.ok ? "bg-[#fcc838] text-black" : "bg-[#fff8e8] text-black/60"}`} disabled={owned} onClick={() => buy(item)}>
                      {owned ? "✓ Owned" : `◆ ${item.price}`}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <p className="text-sm">Earn gems by finishing quests, collecting them on the map, and winning races, battles and hunts. Gear shows on your hero as soon as you own it.</p>
      </div>
    </div>
  );
}
