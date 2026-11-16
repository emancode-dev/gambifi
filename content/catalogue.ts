// The quest catalogue from the GDD, stored as structured content. Each world has QUESTS_PER_WORLD quests:
// worlds 1-3 are rewritten for this build, worlds 4-10 keep their first rows until they are rewritten too.
// These are product/content milestones pending clinical review, not a clinical protocol.
// No runtime imports here (see pathways.ts).

import type { PathwayId } from "./pathways.ts";

export interface LevelSummary {
  id: string; // `${pathwayId}-${n}`
  pathwayId: PathwayId;
  number: number;
  title: string;
  objective: string;
  activity: string;
  practice: string;
  skill: string;
}

/** Quests in every world. */
export const QUESTS_PER_WORLD = 5;

type Row = [title: string, objective: string, activity: string, practice: string, skill: string];

const RAW: Record<PathwayId, Row[]> = {
  social_interaction: [
    ["The Silent Phone Booth", "Notice which social moments feel tricky.", "Repair the village phone booth: rejoin the wires, restore the power, and answer the call.", "Name one situation you would like to approach more comfortably.", "Self-awareness"],
    ["Odo's Honey Cake", "Notice guesses about what other people think.", "Bake a honey cake with Odo at the kitchen table, then sort his worried guesses from facts.", "Write one common prediction and one alternative explanation.", "Cognitive awareness"],
    ["Game Night Mystery", "Practise paying attention to other people.", "Listen to everyone at game night and work out whose story doesn't fit the clues.", "In a low-pressure chat, notice one detail about the other person.", "Attention flexibility"],
    ["Tamsin's Puppy", "Try a small, kind social step.", "Look after Tamsin's puppy, then help Tamsin say hello to a new neighbour.", "Optional: greet someone familiar or send a short message.", "Behavioural practice"],
    ["The Lantern Festival", "Build a personal plan for a bigger social event.", "Piece together the festival poster and choose your plan for the party.", "Choose a real-life social activity that matters to you.", "Planning"],
  ],
  crowd_discomfort: [
    ["The Market Stall Jumble", "Identify which public places feel difficult.", "Find everything on Theo's list in a jumbled market stall, then mark the calm and busy places.", "Name one public place you would like to feel more comfortable in.", "Trigger awareness"],
    ["The Pause Pavilion", "Practise grounding and calming skills.", "Help an overwhelmed visitor in the Pause Pavilion with water, shade and slow breathing.", "Practise noticing five neutral details in a safe setting.", "Grounding"],
    ["Rosa's Fig Thief", "Respond to busy, changing moments without rushing.", "Chase the cheeky fox who stole Rosa's figs, then plan a calm way home.", "Plan a short outing with a comfortable option to change plans.", "Flexibility"],
    ["The Bell Tower Cellar", "Build coping confidence one step at a time.", "Clear the mischievous slimes from the bell tower cellar, taking breaks whenever you like.", "Reflect on what helped when things felt busy.", "Coping confidence"],
    ["The Night Market", "Prepare for a busier event at your own pace.", "Find a torch, light the lanterns of the night market, and choose your festival plan.", "Choose whether a small event is personally meaningful.", "Preparation"],
  ],
  enclosed_space_discomfort: [
    ["The Torn Floor Plan", "Identify specific enclosed settings and concerns.", "Piece together the castle's torn floor plan and mark the roomy and snug spaces.", "Name one setting you would like to understand better.", "Awareness"],
    ["Garrick's Startled Owl", "Learn about the body's alarm response.", "Calm and care for Garrick's startled owl, and learn what each alarm signal really means.", "Notice how your body responds to stress without forcing exposure.", "Psychoeducation"],
    ["The Knights' Yard", "Practise in open, low-intensity spaces first.", "Spar with the training dummies in the wide, sunny knights' yard.", "Optional: spend a few minutes somewhere open and bright.", "Gradual practice"],
    ["Thoughts Behind the Door", "Notice predictions about being trapped or unable to cope.", "Work out which door sign isn't telling the truth, and write a balanced one.", "Write a balanced response to one feared prediction.", "Cognitive flexibility"],
    ["The Jackdaw and the Gate Key", "Build a long-term plan that you control.", "Chase the jackdaw who stole the gate key, then open the outer gate with your plan.", "Choose a next step, with professional support if fear limits your life a lot.", "Maintenance"],
  ],
  pattern_discomfort: [
    // quests 1-5 are racing arenas (content/races.ts)
    ["The Crystal Speedway", "Notice how your body reacts when things move fast, and choose where to look.", "Race a kart around the Crystal Speedway, keeping your eyes on the road just ahead.", "Next time something feels busy to look at, rest your eyes on one calm spot for a few breaths.", "Awareness"],
    ["The Shimmer Lake Regatta", "Notice which sights feel busy, and find a steady thing to look at.", "Sail a boat around Shimmer Lake, following the steady orange buoys.", "Pick a steady thing to look at in a place that feels busy.", "Trigger awareness"],
    ["The Prism Derby", "Use a steady rhythm to help your body settle.", "Ride a horse around the Prism Derby track, slowing down whenever you like.", "Try breathing to a slow, steady count when your body feels wound up.", "Regulation"],
    ["The Crystal Grand Prix", "Separate a jolt of surprise from real danger.", "Race a figure-eight kart track: steer around crystal rocks, hit boost pads and pick up gems.", "When something startles you, name it: \"that was a surprise, not a danger\".", "Cognitive flexibility"],
    ["The Rainbow Rally", "Stay in control when things keep changing.", "Race road, lake and meadow in one rally, switching from kart to boat to horse.", "Pick one change in your day and choose how you want to meet it.", "Agency"],
    ["Abstract Shapes", "Explore low-intensity abstract visuals only if chosen.", "Solve a shape puzzle using adjustable, non-photographic patterns.", "Stop or switch to a non-visual task at any time.", "Optional practice"],
    ["The Visual Toolkit", "Build a personal response plan.", "Collect tools such as look-away, neutral focus, breathing, and exit.", "Save a plan for unexpected encounters.", "Coping skills"],
    ["Everyday Encounters", "Practise a response to an unexpected, mild visual cue.", "Choose a response in a simulated everyday scene with a skip option.", "Reflect on which response felt useful.", "Application"],
    ["Personal Boundaries", "Recognize that avoiding unnecessary distress is a valid choice.", "Design a comfortable visual environment for the avatar.", "Set boundaries around media or images that feel distressing.", "Self-advocacy"],
    ["A Comfortable View", "Review what has been learned and choose future goals.", "Unlock a calm landscape scene; no exposure requirement.", "Choose a maintenance strategy and support option.", "Maintenance"],
  ],
  going_out_discomfort: [
    // quests 1-5 are one adventure in five chapters (content/adventure.ts)
    ["The Grey Jungle", "Notice what feels hard about being far from home.", "A shadow steals your colours. Hunt for food, fight sleepy zombies and escape the jungle maze.", "Name one place that feels far from your safe place, and one thing that would make it feel closer.", "Awareness"],
    ["The Buried Chest", "Plan a long way with rest stops.", "Cross a bigger jungle maze, rest at campfires and find the chest holding the castle key.", "Plan a short trip with one rest stop and one way back.", "Planning"],
    ["The Castle Gate", "Take it one step at a time.", "Unlock the castle gate and get past the shield knights, one at a time.", "Choose one small step towards a place you've been avoiding.", "Gradual practice"],
    ["The Dragon's Keep", "Learn that big feelings rise, peak and pass.", "Dodge the dragon's fire and calm it while it rests.", "Next time a big feeling rises, notice it peak and count slowly while it passes.", "Psychoeducation"],
    ["The Soul of Freedom", "Bring your confidence home.", "Break the chain crystals, free your Soul of Freedom and get your colours back.", "Plan one place you'd like to go as a small adventure, with snacks and a way home.", "Confidence"],
    ["The Familiar Street", "Practise a short, familiar route.", "Navigate a short map with optional pause points.", "Optional: take a brief familiar journey.", "Confidence"],
    ["The Next Stop", "Build confidence with a slightly different destination.", "Choose transport or walking options in a simulation.", "Optional: plan a manageable trip to a nearby place.", "Flexibility"],
    ["Independent Route", "Practise making choices without relying on one rigid plan.", "Solve a route-change puzzle with several valid solutions.", "Choose whether to try a self-directed outing.", "Independence"],
    ["Unexpected Detour", "Practise responding to a change in the simulated journey.", "Select pause, reroute, support, or return options.", "Create a backup plan for a real journey.", "Resilience"],
    ["More Places, More Choices", "Create a values-based plan for future activities.", "Unlock the wider map and save meaningful destinations.", "Set a gradual next step and identify professional support if needed.", "Maintenance"],
  ],
  overthinking: [
    // quests 1-5 are War Era stadium battles (content/scenarios/war_era.ts)
    ["The Bronze Colosseum", "Notice a worry before it grows, and face it one at a time.", "Open the weapon chest, then fight slimes, skeletons and the Skeleton Captain.", "Write one worry down. Seeing it on paper often makes it smaller.", "Awareness"],
    ["The Sand Pit", "Separate what you know from what you're guessing.", "Grab the Iron Sword and beat the snakes, lizards and the Gladiator Champion.", "Sort one worry into what you know and what you're guessing.", "Cognitive awareness"],
    ["The Iron Ring", "Break a big problem into small moves.", "Put on the Knight Armor and get past the knights and the Knight Commander.", "Rewrite one heavy thought in a kinder, more balanced way.", "Cognitive restructuring"],
    ["The Shadow Coliseum", "Keep going without knowing every answer.", "With Swift Boots, beat the spiders, bats and the Zombie King.", "Let one small question stay unanswered today.", "Uncertainty tolerance"],
    ["The Dragon Stadium", "Choose with enough information, and move forward.", "Beat the flames, the elite guard and the Great Dragon.", "Make one small decision today without checking it twice.", "Decision-making"],
    ["Decision Garden", "Make a small decision using enough, not endless, information.", "Choose tools for a low-stakes game decision and move forward.", "Make one small everyday decision without repeated review.", "Decision-making"],
    ["Attention Lantern", "Shift attention to the current task.", "Complete a short focus quest with optional pauses.", "Spend a few minutes engaged in a chosen activity.", "Attention flexibility"],
    ["The Present Path", "Practise mindfulness and present-moment awareness.", "Collect environmental details in a calm scene.", "Try a brief grounding or mindfulness practice.", "Present focus"],
    ["Trust the Compass", "Build confidence in personal judgment.", "Choose a route and review the reasoning afterward without perfection scoring.", "Record one decision and what you learned.", "Self-trust"],
    ["Clearer Horizons", "Create a plan for future worry episodes.", "Unlock a calm map and save preferred tools.", "Choose a repeatable strategy for managing thought loops.", "Maintenance"],
  ],
  low_mood: [
    // quests 1-5 are hunting rounds in the open hunting grounds (content/hunts.ts)
    ["The Meadow Hunt", "Notice your energy and start small.", "Hunt chickens in the meadow maze against rival hunters.", "Choose one small, enjoyable activity and do just the first step.", "Behavioural activation"],
    ["The Boar Woods", "Build momentum, one step at a time.", "Track down quick wild boars in the woods. Hunt the most to win.", "Do one small task, then notice how you feel afterwards.", "Momentum"],
    ["The Fox Thicket", "Keep a steady rhythm through the day.", "Outsmart the sly foxes in a twisting thicket.", "Pick one routine anchor (a walk, a meal, a bedtime) to keep this week.", "Routine"],
    ["The Wolf Hills", "Stay connected when things feel hard.", "Hunt the swift wolves with friends or against the rivals.", "Send a short message to someone you trust.", "Connection"],
    ["The Legend Grounds", "Celebrate what you can do.", "The final hunt: the fastest animals of all.", "Write down one thing you did well this week.", "Mastery"],
    ["Energy Management", "Balance effort and rest.", "Plan a day using energy tokens without overloading the avatar.", "Identify one manageable activity and one restorative break.", "Pacing"],
    ["The Thought Garden", "Notice hopeless or self-critical thoughts.", "Help an NPC find a more balanced response.", "Practise a compassionate alternative to one harsh thought.", "Cognitive flexibility"],
    ["Ask for Support", "Recognize when support is needed.", "Choose among trusted person, clinician, or urgent support options in a scenario.", "Identify a support contact or professional option.", "Help-seeking"],
    ["Meaningful Missions", "Reconnect actions with personal values.", "Choose quests related to relationships, creativity, learning, or care.", "Select one values-based activity.", "Purpose"],
    ["The Living Forest", "Create a maintenance and support plan.", "Restore the forest gradually; no requirement for a perfect or fully restored world.", "Save early warning signs, helpful actions, and support options.", "Relapse planning"],
  ],
  self_blame: [
    // quests 1-5 are the stages of one long quest on one map (content/longquests.ts)
    ["Locked In", "Notice that someone else's choice isn't your fault.", "Find the key in your cell and open the door.", "Think of a time someone else's choice affected you. Whose choice was it?", "Attribution"],
    ["The Guard Halls", "Keep going even when it hurts.", "Get past the skeleton guards in the dungeon halls.", "Write one kind sentence to yourself, as you would to a friend.", "Self-compassion"],
    ["The Iron Door", "Find a way forward, one step at a time.", "Find the deep key and open the iron door.", "Choose one small step that moves you forward today.", "Problem-solving"],
    ["The Warden", "Face the blame, and put down what isn't yours.", "Beat the Warden in the great hall.", "Write what was yours to carry and what wasn't.", "Responsibility boundaries"],
    ["Daylight", "Let go of blame, and keep the lesson.", "Climb out of the dungeon into the daylight.", "Choose one response to use when self-blame comes back.", "Maintenance"],
    ["Boundaries Gate", "Recognize where responsibility ends.", "Solve a puzzle about what belongs to the player and what belongs to others.", "Practise one boundary statement.", "Boundaries"],
    ["Repair Without Punishment", "Distinguish making amends from endless self-criticism.", "Choose a proportionate repair action in a fictional scenario.", "If appropriate, identify a constructive repair step.", "Accountability"],
    ["Release the Weight", "Practise letting go of unproductive rumination.", "Trade unnecessary blame stones for practical action tokens.", "Choose one way to interrupt repetitive self-blame.", "Emotional flexibility"],
    ["Balanced Self-View", "Recognize strengths and imperfections together.", "Complete a character profile with both strengths and growth areas.", "Record one strength and one realistic growth goal.", "Self-acceptance"],
    ["The Open Valley", "Build a sustainable self-compassion plan.", "Unlock a bridge and save supportive reminders.", "Choose a response to use when self-blame returns.", "Maintenance"],
  ],
  self_doubt: [
    // quests 1-5 are the stages of one long quest on one map (content/longquests.ts)
    ["The Whispering Jungle", "Notice the doubt, and take the first step anyway.", "Your companion is taken! Fight through the jungle zombies.", "Name one thing you doubt you can do, and one small first step.", "Awareness"],
    ["The Long River", "Keep going on a long road.", "Sail a little boat along the long river.", "Break one big goal into small steps.", "Goal-setting"],
    ["The Snowfall", "Use your strengths when things get hard.", "Cross the snowfield past the frost knights.", "Use one personal strength in an everyday task.", "Competence"],
    ["The Frost Dragon", "Face the biggest doubt.", "Calm the frost dragon.", "Try one manageable challenge and notice what happened.", "Experimentation"],
    ["Together Again", "Celebrate what you did.", "Free your companion from the cage.", "Write down one hard thing you did. It's evidence you can.", "Self-efficacy"],
    ["Feedback Forge", "Practise receiving feedback without equating it with worth.", "Sort feedback into useful, unclear, and unhelpful categories.", "Identify one piece of feedback you can use constructively.", "Feedback skills"],
    ["Decision Trail", "Practise making choices with reasonable information.", "Choose a route and review the decision process.", "Make one low-stakes decision independently.", "Decision confidence"],
    ["Strengths in Action", "Apply a strength to a new challenge.", "Use unlocked skills to solve a multi-step quest.", "Use one personal strength in an everyday task.", "Competence"],
    ["The Summit Test", "Approach a meaningful challenge with a flexible mindset.", "Complete a chosen challenge with hints available and no failure penalty.", "Reflect on effort, learning, and next steps.", "Confidence"],
    ["A Mountain of Possibility", "Create a plan for continued skill-building.", "Unlock new routes and save future goals.", "Choose one opportunity to pursue at your own pace.", "Maintenance"],
  ],
  self_care: [
    // quests 1-5 are the stages of the farm (game/scenes/farm.ts)
    ["Clear the Old Farm", "Notice what needs looking after.", "Clear the weeds, fix the chicken coop and collect eggs.", "Name one need you've been putting off.", "Awareness"],
    ["Market Day", "Small steps add up.", "Sell your eggs at the market and build a cow barn.", "Choose one small way to look after yourself today.", "Basic care"],
    ["Fresh Milk", "Build a gentle routine.", "Collect milk and build a pig pen.", "Pick one routine anchor for this week.", "Routine-building"],
    ["Busy Farmer", "Balance work and rest.", "Earn 100 coins at the market.", "Plan a minimum-care day for when you're busy or tired.", "Pacing"],
    ["Home Sweet Home", "Make a safe place of your own.", "Build your house and plant your garden.", "Plan one kind thing to do for yourself this week.", "Maintenance"],
    ["Ask for Help", "Recognize that care can include support from others.", "Find support characters and choose what to ask for.", "Identify one person or service that could help.", "Help-seeking"],
    ["The Rest Stop", "Recognize rest as a valid need.", "Balance activity and recovery in a day-planning puzzle.", "Schedule a realistic rest period.", "Pacing"],
    ["The Interest Patch", "Reconnect with personally meaningful activities.", "Plant seeds for hobbies, relationships, learning, or creativity.", "Choose one enjoyable or meaningful activity.", "Meaning"],
    ["Keep the Garden Growing", "Plan for difficult days and interruptions.", "Build a flexible backup routine for low-energy days.", "Identify a minimum-care plan for hard days.", "Resilience"],
    ["A Garden of Your Own", "Create a sustainable self-care plan.", "Unlock a personalized garden and save preferred routines.", "Set a review date and choose support options.", "Maintenance"],
  ],
};

export const CATALOGUE: LevelSummary[] = (Object.keys(RAW) as PathwayId[]).flatMap((pathwayId) =>
  RAW[pathwayId].slice(0, QUESTS_PER_WORLD).map(([title, objective, activity, practice, skill], i) => ({
    id: `${pathwayId}-${i + 1}`,
    pathwayId,
    number: i + 1,
    title,
    objective,
    activity,
    practice,
    skill,
  })),
);

export function levelsFor(pathwayId: string): LevelSummary[] {
  return CATALOGUE.filter((l) => l.pathwayId === pathwayId);
}

export function getLevel(id: string): LevelSummary | undefined {
  return CATALOGUE.find((l) => l.id === id);
}
