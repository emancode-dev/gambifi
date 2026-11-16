// Pathways are content profiles, never diagnoses. Keep this file free of runtime imports
// so scripts/generate-seed.ts can load it with Node's built-in type stripping.

export type PathwayId =
  | "social_interaction"
  | "crowd_discomfort"
  | "enclosed_space_discomfort"
  | "pattern_discomfort"
  | "going_out_discomfort"
  | "overthinking"
  | "low_mood"
  | "self_blame"
  | "self_doubt"
  | "self_care";

export interface Pathway {
  id: PathwayId;
  order: number;
  world: string;
  statement: string; // onboarding copy, first person
  theme: string; // player-facing theme
  skillFocus: string;
  color: string; // world tint (hex)
  playable: boolean; // has interactive quest content in this build
}

export const PATHWAYS: Pathway[] = [
  { id: "social_interaction", order: 1, world: "The Silent Village", statement: "I find it difficult to interact with people.", theme: "Social interactions feel difficult", skillFocus: "Communication, attention shifting, social confidence", color: "#e0a458", playable: true },
  { id: "crowd_discomfort", order: 2, world: "The Crowded Kingdom", statement: "Crowded places make me uncomfortable.", theme: "Crowded places feel uncomfortable", skillFocus: "Trigger awareness, coping plans, gradual public-space practice", color: "#c96f6f", playable: true },
  { id: "enclosed_space_discomfort", order: 3, world: "The Castle of Spaces", statement: "Enclosed spaces make me uncomfortable.", theme: "Enclosed spaces feel uncomfortable", skillFocus: "Understanding fear responses, choice-based gradual practice", color: "#8f8fbf", playable: true },
  { id: "pattern_discomfort", order: 4, world: "The Pattern Dimension", statement: "Certain visual patterns make me uncomfortable.", theme: "Certain visual patterns feel uncomfortable", skillFocus: "Understanding reactions, distress management, optional visual tolerance", color: "#b07cc6", playable: true },
  { id: "going_out_discomfort", order: 5, world: "The Endless Journey", statement: "I feel anxious about going out or being far from a safe place.", theme: "Going out or being far from a safe place feels difficult", skillFocus: "Panic education, travel planning, gradual independence", color: "#5fa8a0", playable: true },
  { id: "overthinking", order: 6, world: "The War Era", statement: "My mind keeps overthinking everything.", theme: "My mind keeps overthinking", skillFocus: "Thought flexibility, uncertainty tolerance, decision-making", color: "#6f8fc9", playable: true },
  { id: "low_mood", order: 7, world: "The Hunting Grounds", statement: "I often feel low, empty, or disconnected.", theme: "I often feel low or disconnected", skillFocus: "Behavioural activation, routine, connection, support-seeking", color: "#6fae6f", playable: true },
  { id: "self_doubt", order: 8, world: "The Mountain of Doubt", statement: "I constantly doubt myself and my abilities.", theme: "I doubt myself and my abilities", skillFocus: "Self-efficacy, behavioural experiments, decision confidence", color: "#9aa3ad", playable: true },
  { id: "self_blame", order: 9, world: "The Valley of Blame", statement: "I blame myself even when things are not entirely my fault.", theme: "I blame myself too often", skillFocus: "Responsibility boundaries, self-compassion, balanced reflection", color: "#c99a5f", playable: true },
  { id: "self_care", order: 10, world: "The Garden of Self", statement: "I struggle to take care of my own needs.", theme: "I struggle to care for my own needs", skillFocus: "Self-care routines, boundaries, problem-solving", color: "#d98fb0", playable: true },
];

export const EXTRA_OPTIONS = [
  { id: "not_sure", label: "I'm not sure yet" },
  { id: "something_else", label: "Something else" },
] as const;

export function getPathway(id: string): Pathway | undefined {
  return PATHWAYS.find((p) => p.id === id);
}
