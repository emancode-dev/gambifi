import { DEFAULT_LOOK, type Gear, type Look } from "@/game/assets/paperdoll";
import type { Intensity } from "@/game/engine/types";
import { MAX_HALF_HEARTS, type Slot, type Weapon } from "@/content/shop";
import { PATHWAYS } from "@/content/pathways";
import { QUESTS_PER_WORLD } from "@/content/catalogue";

export type LevelStatus = "in_progress" | "completed" | "skipped";

export interface LevelProgress {
  status: LevelStatus;
  step: number; // checkpoint: index of the current story step in the quest
  /** Saved story state so a half-finished quest resumes exactly where it was left. */
  scenario?: ScenarioSave;
  updatedAt: string;
  completedAt?: string;
  reflection?: string; // chosen option only; no free text is collected
}

export interface ScenarioSave {
  step: number;
  items: string[];
  props: Record<string, string>;
  done: string[];
}

/** Shop cosmetics that are worn on top of the character's own look. */
export type Equipped = Partial<Pick<Look, "outfit" | "hairColor" | "cape" | "accessory" | "outfitStyle">>;

export interface Avatar extends Look {
  name: string;
  pronouns: string;
}

export interface FarmSave {
  coins: number;
  /** Coins earned at the market, ever. */
  earned: number;
  built: string[];
  weeds: number[];
  carry: Record<string, number>;
  collected: Record<string, number>;
}

export interface Settings {
  intensity: Intensity;
  reducedMotion: boolean;
  highContrast: boolean;
  textScale: 0.8 | 0.9 | 1 | 1.15 | 1.3;
  sound: boolean;
}

export interface CheckIn {
  dimension: "confidence" | "avoidance" | "coping" | "functioning" | "goal";
  value: number; // 1–5, self-reported
  at: string;
}

export interface GameState {
  version: 1;
  /** Quest content revision the progress was saved against (see CONTENT_REV). */
  contentRev?: number;
  onboarded: boolean;
  safetyAcknowledged: boolean;
  selections: string[]; // pathway ids plus "not_sure" / "something_else"
  activePathways: string[];
  startPathway: string | null;
  avatar: Avatar | null;
  settings: Settings;
  progress: Record<string, LevelProgress>;
  skills: Record<string, string>; // skillKey -> unlockedAt
  rewards: { crystals: number; courage: number; keys: number };
  plans: Record<string, { title: string; items: string[] }>;
  notes: Record<string, string>; // saved goals, chosen from options (never free text)
  consents: { checkIns: boolean; cloudSync: boolean };
  checkIns: CheckIn[];
  collected: string[]; // map gems already collected (each counts once)
  hearts: number; // health in half-hearts (max 16 = 8 hearts)
  inv: Partial<Record<Slot, number>>; // owned gear levels and potion count
  weapon: Weapon;
  /** Cosmetic shop item ids the player owns. */
  ownedCosmetics: string[];
  /** Cosmetics currently worn (they override the base look). */
  equipped: Equipped;
  /** World 10's farm: coins, what's built, and what you're carrying. */
  farm?: FarmSave;
}

export const DEFAULT_SETTINGS: Settings = {
  intensity: "gentle",
  reducedMotion: false,
  highContrast: false,
  textScale: 1,
  sound: false,
};

export const INITIAL_STATE: GameState = {
  version: 1,
  contentRev: 2,
  onboarded: false,
  safetyAcknowledged: false,
  selections: [],
  activePathways: [],
  startPathway: null,
  avatar: null,
  settings: DEFAULT_SETTINGS,
  progress: {},
  skills: {},
  rewards: { crystals: 0, courage: 0, keys: 0 },
  plans: {},
  notes: {},
  consents: { checkIns: false, cloudSync: false },
  checkIns: [],
  collected: [],
  hearts: MAX_HALF_HEARTS,
  inv: { sword: 1 },
  weapon: "sword",
  ownedCosmetics: [],
  equipped: {},
};

const KEY = "quest-within:v1";

/** Bumped whenever quest stories are rewritten, so a half-done old quest can't resume into a new one. */
export const CONTENT_REV = 2;

function freshProgress(parsed: Partial<GameState>): GameState["progress"] {
  const progress = parsed.progress ?? {};
  if (parsed.contentRev === CONTENT_REV) return progress;
  const out: GameState["progress"] = {};
  for (const [id, p] of Object.entries(progress)) {
    const { scenario: _old, ...rest } = p;
    out[id] = rest;
  }
  return out;
}

export function loadState(): GameState {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    return {
      ...INITIAL_STATE,
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      rewards: { ...INITIAL_STATE.rewards, ...parsed.rewards },
      consents: { ...INITIAL_STATE.consents, ...parsed.consents },
      // older saves predate the extra customization options
      avatar: parsed.avatar ? { ...DEFAULT_LOOK, ...parsed.avatar } : null,
      collected: parsed.collected ?? [],
      hearts: parsed.hearts ?? MAX_HALF_HEARTS,
      inv: { sword: 1, ...parsed.inv },
      weapon: parsed.weapon ?? "sword",
      ownedCosmetics: parsed.ownedCosmetics ?? [],
      equipped: parsed.equipped ?? {},
      progress: freshProgress(parsed),
      contentRev: CONTENT_REV,
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function saveState(state: GameState) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable (private mode etc.), game still works for this session */
  }
}

export function clearState() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/**
 * TEMPORARY, for testing: opens every world and every level. Set back to false before release.
 * Progress is still saved as normal; only the locks are skipped.
 */
export const TEST_UNLOCK_ALL = true;

/** A level is open if it's the first, or the previous one was completed or skipped. Skipping never blocks progress. */
export function isLevelOpen(state: GameState, pathwayId: string, n: number): boolean {
  if (TEST_UNLOCK_ALL || n <= 1) return true;
  const prev = state.progress[`${pathwayId}-${n - 1}`];
  return prev?.status === "completed" || prev?.status === "skipped";
}

/** A world is complete when every house is completed or skipped. */
export function worldDone(state: GameState, pathwayId: string): boolean {
  for (let n = 1; n <= QUESTS_PER_WORLD; n++) {
    const st = state.progress[`${pathwayId}-${n}`]?.status;
    if (st !== "completed" && st !== "skipped") return false;
  }
  return true;
}

/** Worlds unlock in order: world 1, the world chosen at onboarding, and each world after a finished one. */
export function worldUnlocked(state: GameState, pathwayId: string): boolean {
  const order = PATHWAYS.map((p) => p.id as string);
  const i = order.indexOf(pathwayId);
  if (TEST_UNLOCK_ALL) return i >= 0;
  if (i <= 0) return i === 0;
  if (state.startPathway === pathwayId) return true;
  return worldDone(state, order[i - 1]);
}

/** The look the hero actually shows: their own choices with any worn shop cosmetics on top. */
export function effectiveLook(state: Pick<GameState, "avatar" | "equipped">, equipped: Equipped = state.equipped ?? {}): Look {
  const base = state.avatar ?? DEFAULT_LOOK;
  const look: Look = { ...DEFAULT_LOOK, ...base };
  for (const [k, v] of Object.entries(equipped)) if (typeof v === "number") (look as unknown as Record<string, number>)[k] = v;
  return look;
}

/** Gear that shows on the hero's body. */
export function gearFrom(state: Pick<GameState, "inv">): Gear {
  return { boots: state.inv.boots ?? 0, armor: state.inv.armor ?? 0 };
}
