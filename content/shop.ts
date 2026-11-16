// The Toolkit Shop: spend gems on gear, weapons, spells, boats, potions and style.
import { ACCESSORIES, CAPE_COLORS, HAIR_COLORS, OUTFIT_COLORS, PREMIUM_CAPES, PREMIUM_HAIR_COLORS, PREMIUM_HATS, PREMIUM_OUTFIT_COLORS } from "@/game/assets/paperdoll";

export type Slot = "boots" | "armor" | "sword" | "bow" | "magic" | "boat" | "potion";

export interface ShopItem {
  id: string;
  slot: Slot;
  level: number; // the slot level this purchase grants (potions: +1 count)
  name: string;
  icon: string;
  price: number;
  desc: string;
  requires?: number; // required current level in the same slot
}

export const SHOP: ShopItem[] = [
  { id: "boots1", slot: "boots", level: 1, name: "Swift Boots", icon: "👟", price: 30, desc: "Walk 20% faster." },
  { id: "boots2", slot: "boots", level: 2, name: "Wind Boots", icon: "💨", price: 70, desc: "Walk 40% faster.", requires: 1 },
  { id: "armor1", slot: "armor", level: 1, name: "Leather Armor", icon: "🦺", price: 40, desc: "Enemies hurt half a heart less." },
  { id: "armor2", slot: "armor", level: 2, name: "Knight Armor", icon: "🛡️", price: 90, desc: "Enemies hurt a whole heart less.", requires: 1 },
  { id: "sword2", slot: "sword", level: 2, name: "Iron Sword", icon: "⚔️", price: 35, desc: "Your sword hits twice as hard." },
  { id: "bow", slot: "bow", level: 1, name: "Bow & Arrows", icon: "🏹", price: 45, desc: "Shoot from a distance, great against dragons." },
  { id: "magic1", slot: "magic", level: 1, name: "Spark Spell", icon: "✨", price: 40, desc: "Throw sparks of magic." },
  { id: "magic2", slot: "magic", level: 2, name: "Fireball Tome", icon: "🔥", price: 80, desc: "Upgrade to big fireballs.", requires: 1 },
  { id: "magic3", slot: "magic", level: 3, name: "Lightning Tome", icon: "⚡", price: 140, desc: "Fast lightning bolts.", requires: 2 },
  { id: "boat1", slot: "boat", level: 1, name: "Rowboat", icon: "🛶", price: 60, desc: "Paddle faster than the free raft." },
  { id: "boat2", slot: "boat", level: 2, name: "Sailboat", icon: "⛵", price: 110, desc: "Faster on water, sharks bite less.", requires: 1 },
  { id: "boat3", slot: "boat", level: 3, name: "Armored Ship", icon: "🚢", price: 170, desc: "Shrugs off sharks and pirate cannonballs.", requires: 2 },
  { id: "potion", slot: "potion", level: 1, name: "Heart Potion", icon: "🧪", price: 10, desc: "Restores 4 hearts. Press H to drink." },
];

export type Weapon = "sword" | "bow" | "magic";

/** Wearable style items. They change how the hero looks and never change stats. */
export interface Cosmetic {
  id: string;
  kind: "outfit" | "hairColor" | "cape" | "accessory";
  value: number;
  name: string;
  price: number;
  desc: string;
  color?: string;
}

export const COSMETICS: Cosmetic[] = [
  ...PREMIUM_OUTFIT_COLORS.map(([name, color], i): Cosmetic => ({ id: `dye-${i}`, kind: "outfit", value: OUTFIT_COLORS.length + i, name: `${name} Dye`, price: 25, desc: "Recolours your outfit.", color })),
  ...PREMIUM_HAIR_COLORS.map(([name, color], i): Cosmetic => ({ id: `hair-${i}`, kind: "hairColor", value: HAIR_COLORS.length + i, name: `${name} Hair Tint`, price: 20, desc: "A new hair colour.", color })),
  ...PREMIUM_CAPES.map(([name, color], i): Cosmetic => ({ id: `cape-${i}`, kind: "cape", value: CAPE_COLORS.length + i, name: `${name} Cape`, price: 45, desc: "A flowing cape.", color })),
  ...PREMIUM_HATS.map((name, i): Cosmetic => ({ id: `hat-${i}`, kind: "accessory", value: ACCESSORIES.length + i, name, price: 35, desc: "Something special for your head." })),
];

export const MAX_HALF_HEARTS = 16; // 8 hearts

export interface Stats {
  speed: number;
  armor: number;
  swordDamage: number;
  hasBow: boolean;
  magic: number;
  boat: number;
}

export function statsFrom(inv: Partial<Record<Slot, number>>): Stats {
  return {
    speed: 1 + 0.2 * (inv.boots ?? 0),
    armor: inv.armor ?? 0,
    swordDamage: inv.sword ?? 1,
    hasBow: (inv.bow ?? 0) > 0,
    magic: inv.magic ?? 0,
    boat: inv.boat ?? 0,
  };
}

export function canBuy(item: ShopItem, inv: Partial<Record<Slot, number>>, gems: number): { ok: boolean; why?: string } {
  const cur = inv[item.slot] ?? 0;
  if (item.slot !== "potion" && cur >= item.level) return { ok: false, why: "Owned" };
  if (item.requires && cur < item.requires) return { ok: false, why: "Buy the previous one first" };
  if (gems < item.price) return { ok: false, why: `Need ${item.price - gems} more gems` };
  return { ok: true };
}
