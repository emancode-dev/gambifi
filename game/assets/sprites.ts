// Village NPCs, original chibi characters built from the same parts as the player.
import type { Look } from "./chibi";

export type SpriteLook = Look;

export const NPCS: Record<string, Look & { name: string; greeting: string }> = {
  wren: { name: "Wren the Lantern-Keeper", greeting: "Welcome!", skin: 2, hair: 3, hairColor: 3, eyes: 3, outfitStyle: 1, outfit: 4, accessory: 1, cape: 0 },
  miri: { name: "Miri the Weaver", greeting: "Hello there!", skin: 4, hair: 1, hairColor: 0, eyes: 0, outfitStyle: 2, outfit: 1, accessory: 4, cape: 0 },
  odo: { name: "Odo the Baker", greeting: "Fresh bread!", skin: 1, hair: 0, hairColor: 4, eyes: 2, outfitStyle: 0, outfit: 7, accessory: 5, cape: 0 },
  pell: { name: "Pell the Tinker", greeting: "Hi hi!", skin: 3, hair: 2, hairColor: 1, eyes: 1, outfitStyle: 4, outfit: 2, accessory: 3, cape: 0 },
  tamsin: { name: "Tamsin the Gatekeeper", greeting: "Halt! ...Hi.", skin: 0, hair: 5, hairColor: 5, eyes: 4, outfitStyle: 3, outfit: 0, accessory: 0, cape: 1 },
  bram: { name: "Bram the Tea-Keeper", greeting: "Tea?", skin: 5, hair: 0, hairColor: 0, eyes: 2, outfitStyle: 1, outfit: 3, accessory: 0, cape: 0 },
  fen: { name: "Fen the Bridge-Keeper", greeting: "Steady now.", skin: 1, hair: 1, hairColor: 4, eyes: 0, outfitStyle: 0, outfit: 6, accessory: 0, cape: 2 },
  // World 2, Market Town
  theo: { name: "Theo the Map-Maker", greeting: "Mind the ink!", skin: 2, hair: 4, hairColor: 1, eyes: 1, outfitStyle: 1, outfit: 5, accessory: 2, cape: 0 },
  mags: { name: "Mags the Bell-Keeper", greeting: "Ding! Hello!", skin: 5, hair: 3, hairColor: 5, eyes: 3, outfitStyle: 2, outfit: 6, accessory: 0, cape: 0 },
  ivo: { name: "Ivo the Gardener", greeting: "Mind the petals.", skin: 4, hair: 0, hairColor: 2, eyes: 2, outfitStyle: 0, outfit: 4, accessory: 5, cape: 0 },
  juno: { name: "Juno the Post-Runner", greeting: "Post!", skin: 1, hair: 2, hairColor: 3, eyes: 4, outfitStyle: 4, outfit: 0, accessory: 1, cape: 1 },
  basil: { name: "Basil the Square-Keeper", greeting: "Morning.", skin: 0, hair: 1, hairColor: 0, eyes: 0, outfitStyle: 3, outfit: 3, accessory: 3, cape: 0 },
  rosa: { name: "Rosa the Fruit-Seller", greeting: "Fresh figs!", skin: 3, hair: 5, hairColor: 4, eyes: 3, outfitStyle: 2, outfit: 7, accessory: 4, cape: 0 },
  nell: { name: "Nell the Crossing-Keeper", greeting: "Wait for green!", skin: 2, hair: 3, hairColor: 2, eyes: 1, outfitStyle: 3, outfit: 1, accessory: 0, cape: 0 },
  otto: { name: "Otto the Festival-Maker", greeting: "Bunting!", skin: 4, hair: 4, hairColor: 5, eyes: 2, outfitStyle: 1, outfit: 2, accessory: 2, cape: 2 },
  pip: { name: "Pip the Kite-Flyer", greeting: "Have you seen Biscuit?", skin: 5, hair: 2, hairColor: 1, eyes: 4, outfitStyle: 0, outfit: 5, accessory: 0, cape: 0 },
  wynn: { name: "Wynn the Explorer", greeting: "Onward, gently!", skin: 1, hair: 0, hairColor: 3, eyes: 3, outfitStyle: 4, outfit: 6, accessory: 1, cape: 1 },
  // World 3, the Castle
  quill: { name: "Quill the Scribe", greeting: "Ah, a visitor!", skin: 0, hair: 3, hairColor: 4, eyes: 5, outfitStyle: 1, outfit: 4, accessory: 0, cape: 0 },
  garrick: { name: "Garrick the Clockmaker", greeting: "Tick, tock, hello.", skin: 3, hair: 0, hairColor: 4, eyes: 2, outfitStyle: 0, outfit: 3, accessory: 3, cape: 0 },
  tess: { name: "Tess the Door-Keeper", greeting: "Come in, or don't!", skin: 2, hair: 4, hairColor: 2, eyes: 1, outfitStyle: 2, outfit: 1, accessory: 4, cape: 0 },
  liesel: { name: "Liesel the Lamplighter", greeting: "Let there be light.", skin: 1, hair: 1, hairColor: 3, eyes: 0, outfitStyle: 2, outfit: 3, accessory: 0, cape: 5 },
  fitz: { name: "Fitz the Groundskeeper", greeting: "Lovely day for it!", skin: 4, hair: 2, hairColor: 1, eyes: 1, outfitStyle: 0, outfit: 2, accessory: 5, cape: 0 },
  iris: { name: "Iris the Steward", greeting: "Welcome to the hall.", skin: 5, hair: 5, hairColor: 0, eyes: 3, outfitStyle: 2, outfit: 0, accessory: 2, cape: 3 },
  marlo: { name: "Marlo the Puzzle-Maker", greeting: "A riddle for you!", skin: 2, hair: 2, hairColor: 9, eyes: 3, outfitStyle: 4, outfit: 4, accessory: 1, cape: 0 },
  hollis: { name: "Hollis the Lift-Keeper", greeting: "Going up?", skin: 0, hair: 0, hairColor: 1, eyes: 0, outfitStyle: 3, outfit: 1, accessory: 0, cape: 2 },
  rowan: { name: "Rowan the Gentle Knight", greeting: "Well met!", skin: 4, hair: 1, hairColor: 0, eyes: 2, outfitStyle: 3, outfit: 7, accessory: 0, cape: 1 },
  odette: { name: "Odette the Gatekeeper", greeting: "The gate is yours.", skin: 3, hair: 3, hairColor: 5, eyes: 4, outfitStyle: 1, outfit: 6, accessory: 2, cape: 6 },
};

export function npcForSpeaker(speaker: string): Look | null {
  const s = speaker.toLowerCase();
  for (const key of Object.keys(NPCS)) if (s.includes(key)) return NPCS[key];
  return null;
}
