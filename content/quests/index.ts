import type { RoomDef } from "@/game/engine/types";
import { SILENT_VILLAGE } from "@/content/scenarios/social_interaction";
import { MARKET_TOWN } from "@/content/scenarios/crowd_discomfort";
import { CASTLE } from "@/content/scenarios/enclosed_space_discomfort";
import { WAR_ERA } from "@/content/scenarios/war_era";
import { generateRooms } from "@/content/rooms/generate";
import { levelsFor } from "@/content/catalogue";

/** Hand-written story quests per world. Worlds not listed yet fall back to the catalogue generator. */
const WRITTEN: Record<string, RoomDef[]> = {
  social_interaction: SILENT_VILLAGE,
  crowd_discomfort: MARKET_TOWN,
  enclosed_space_discomfort: CASTLE,
  overthinking: WAR_ERA,
};

/** The quest rooms for a world, one per catalogue level (QUESTS_PER_WORLD). */
export function roomsFor(pathwayId: string): RoomDef[] {
  const ids = new Set(levelsFor(pathwayId).map((l) => l.id));
  return (WRITTEN[pathwayId] ?? generateRooms(pathwayId)).filter((r) => ids.has(r.levelId));
}

export function getRoom(levelId: string): RoomDef | undefined {
  const pathwayId = levelId.slice(0, levelId.lastIndexOf("-"));
  return roomsFor(pathwayId).find((r) => r.levelId === levelId);
}
