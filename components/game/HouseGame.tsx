"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { DialogueBox, GameStage, HudButton, TouchControls } from "@/components/game/GameStage";
import { PauseMenu } from "@/components/game/PauseMenu";
import { Hearts } from "@/components/game/Hud";
import { Overlay } from "@/components/game/Overlay";
import { ChoiceView, PuzzleView } from "@/components/game/Puzzles";
import { ArtLoading } from "@/components/game/ArtLoading";
import { PixelSprite } from "@/components/ui/PixelSprite";
import { NPCS } from "@/game/assets/sprites";
import { Input } from "@/game/engine/input";
import { artReady, loadArt } from "@/game/engine/art";
import type { Item, RoomDef, Step } from "@/game/engine/types";
import { RoomScene, type Outcome, type RoomEvent, type Target } from "@/game/scenes/room";
import { drawStadium } from "@/game/render/arena-art";
import { iconUrl } from "@/game/render/icons";
import { QUESTS_PER_WORLD, type LevelSummary } from "@/content/catalogue";
import { MAX_HALF_HEARTS } from "@/content/shop";
import { effectiveLook, gearFrom } from "@/lib/state";
import { sfx } from "@/game/engine/audio";
import { BubbleLayer } from "@/components/game/BubbleLayer";
import { useSocial } from "@/components/social/SocialProvider";
import { useRoomNet } from "@/lib/room-net";
import { shareLook } from "@/lib/social";
import type { RoomSnapshot } from "@/game/scenes/room";
import type { Dir } from "@/game/assets/paperdoll";

interface Dialog {
  speaker?: string;
  title?: string;
  lines: string[];
  i: number;
  then?: () => void;
}
type Mode = "timer" | "relaxed";
interface Result {
  score: number;
  gems: number;
  breakdown: { label: string; gems: number }[];
  seconds: number;
}

const TIME_LIMIT = { gentle: 300, standard: 240, challenge: 180 } as const;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function ItemPicture({ item, size = 28 }: { item: Item; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={iconUrl(item.icon)} alt="" width={size} height={size} className="pixelated" style={{ width: size, height: size, objectFit: "contain" }} />;
}

/**
 * `run`: the War Era's stadium run. There's no map: beating a stadium carries you straight into the next
 * one (a friend following you comes along, since they follow the leader's stadium).
 */
export function HouseGame({ room, level, party = null, follow = false, run = false }: { room: RoomDef; level: LevelSummary; party?: string | null; follow?: boolean; run?: boolean }) {
  const { state, update } = useGame();
  const social = useSocial();
  // playing with a friend: the leader's room is the real one, the follower mirrors it and sends their moves
  const coop = !!party && !!social.userId && !!social.profile;
  const leader = coop && !follow;
  const follower = coop && follow;
  const router = useRouter();
  const input = useMemo(() => new Input(), []);
  const existing = state.progress[room.levelId];
  const [replay] = useState(() => existing?.status === "completed");
  const limit = TIME_LIMIT[state.settings.intensity];
  const still = state.settings.reducedMotion;

  const [ready, setReady] = useState(false);
  const [target, setTarget] = useState<Target | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [puzzle, setPuzzle] = useState<Extract<Step, { kind: "puzzle" }> | null>(null);
  const [choice, setChoice] = useState<Extract<Step, { kind: "choice" }> | null>(null);
  const [keyShown, setKeyShown] = useState(false);
  const [mode, setMode] = useState<Mode | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(limit);
  const [elapsed, setElapsed] = useState(0);
  const [hints, setHints] = useState(0);
  const [paused, setPaused] = useState(false);
  const [distress, setDistress] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [, force] = useState(0);
  const timeUpShown = useRef(false);
  // a stadium run moves on to the next arena by itself a few seconds after you win
  const [autoIn, setAutoIn] = useState(0);

  useEffect(() => {
    if (artReady()) setReady(true);
    else loadArt().then(() => setReady(true), () => setReady(true));
  }, []);

  const sceneRef = useRef<RoomScene | null>(null);
  if (!sceneRef.current && state.avatar) {
    sceneRef.current = new RoomScene({
      def: room,
      look: effectiveLook(state),
      gear: gearFrom(state),
      still,
      intensity: state.settings.intensity,
      swordLevel: state.inv.sword ?? 1,
      save: !replay && existing?.status === "in_progress" ? existing.scenario : undefined,
      onTarget: setTarget,
    });
  }
  const scene = sceneRef.current!;
  // War Era stadiums: crowd stands and a ring, cheering while a fight is on
  if (room.stadium && !scene.underlay) {
    const ring = room.stadium.ring;
    scene.underlay = (c, cx, cy, t) => drawStadium(c, cx, cy, t, state.settings.reducedMotion, scene.fighting, room.cols, ring);
  }
  // automated play-tests read the room through this (only when the test flag is set)
  useEffect(() => {
    try {
      if (window.localStorage.getItem("qw-test") === "1") (window as unknown as { __qwRoom?: RoomScene }).__qwRoom = scene;
    } catch {
      /* storage blocked */
    }
  }, [scene]);
  scene.follower = follower;
  scene.myId = social.userId ?? "me";
  scene.myName = coop ? social.profile!.display_name : "";
  const worldHref = `/world/${level.pathwayId}?at=${level.number}${party ? `&party=${party}` : ""}`;
  const playing = mode !== null && !result;
  const frozen = !!dialog || paused || !!result || listOpen || choosing || !!puzzle || !!choice || keyShown;
  const step = scene.current;

  useEffect(() => {
    setDialog({ speaker: room.host, lines: room.intro, i: 0, then: () => (follow && party ? start("relaxed") : setChoosing(true)) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  useEffect(() => {
    if (!playing || frozen) return;
    const id = setInterval(() => {
      setElapsed((e) => e + 0.25);
      if (mode === "timer") setTimeLeft((t) => Math.max(0, t - 0.25));
    }, 250);
    return () => clearInterval(id);
  }, [playing, frozen, mode]);

  useEffect(() => {
    if (mode === "timer" && timeLeft <= 0 && !timeUpShown.current && !result) {
      timeUpShown.current = true;
      setToast("Time's up! No worries, keep going. You'll still get your reward.");
    }
  }, [timeLeft, mode, result]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setPaused((p) => !p);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(id);
  }, [toast]);

  const last = level.number >= QUESTS_PER_WORLD;
  const nextHref = run ? (last ? "/hub" : `/world/${level.pathwayId}?at=${level.number + 1}${party ? `&party=${party}` : ""}`) : worldHref;
  const exitHref = run ? "/hub" : worldHref;
  const leave = useCallback(() => router.push(exitHref), [router, exitHref]);
  // onward: the next stadium (in a run) or back to the map
  const onward = useCallback(() => router.push(nextHref), [router, nextHref]);
  const skip = () => {
    if (!replay) update((s) => ({ ...s, progress: { ...s.progress, [room.levelId]: { status: "skipped", step: 0, updatedAt: new Date().toISOString() } } }));
    router.push(nextHref);
  };
  const won = !!result;
  useEffect(() => {
    if (!won || !run || last || follower) return;
    setAutoIn(10);
    const id = setInterval(() => setAutoIn((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(id);
  }, [won, run, last, follower]);
  useEffect(() => {
    if (won && run && !last && !follower && autoIn === 0 && !paused) {
      const id = setTimeout(onward, 1100);
      return () => clearTimeout(id);
    }
  }, [autoIn, won, run, last, follower, paused, onward]);

  const say = (d: Omit<Dialog, "i">) => {
    setDialog({ ...d, i: 0 });
    if (leader) net.emit("lines", { speaker: d.speaker ?? null, title: d.title ?? null, lines: d.lines });
  };
  const sync = () => leader && net.emit("snap", scene.snapshot() as unknown as Record<string, unknown>);
  const advance = () => {
    if (!dialog) return;
    if (dialog.i + 1 < dialog.lines.length) setDialog({ ...dialog, i: dialog.i + 1 });
    else {
      setDialog(null);
      input.clear();
      dialog.then?.();
    }
  };

  const showGoal = () => {
    const s = scene.current;
    if (s) say({ title: `Step ${scene.stepIndex + 1} of ${scene.steps.length}`, lines: [s.goal] });
  };

  const saveProgress = () => {
    if (replay || follower) return;
    update((s) => ({ ...s, progress: { ...s.progress, [room.levelId]: { status: "in_progress", step: scene.stepIndex, scenario: scene.save(), updatedAt: new Date().toISOString() } } }));
  };

  const finish = () => {
    const inTime = mode === "timer" && timeLeft > 0;
    const breakdown: Result["breakdown"] = [{ label: "Quest reward", gems: room.gems }];
    if (inTime) breakdown.push({ label: "Speed bonus", gems: Math.min(4, 1 + Math.floor(timeLeft / 40)) });
    if (hints === 0) breakdown.push({ label: "No hints used", gems: 2 });
    const gems = replay ? 0 : breakdown.reduce((n, b) => n + b.gems, 0);
    const score = 1000 + (inTime ? Math.round(timeLeft) * 10 : 0) + (hints === 0 ? 500 : 0) + (mode === "timer" ? 250 : 0);
    const now = new Date().toISOString();
    update((s) => ({
      ...s,
      hearts: MAX_HALF_HEARTS,
      plans: room.saveAs ? { ...s.plans, [room.saveAs.key]: { title: room.saveAs.title, items: room.saveAs.items } } : s.plans,
      progress: { ...s.progress, [room.levelId]: { status: "completed", step: 0, updatedAt: now, completedAt: s.progress[room.levelId]?.completedAt ?? now } },
      skills: { ...s.skills, [room.skill.key]: s.skills[room.skill.key] ?? now },
      rewards: { ...s.rewards, crystals: s.rewards.crystals + gems, keys: s.rewards.keys + (replay ? 0 : 1) },
    }));
    setResult({ score, gems, breakdown, seconds: elapsed });
    sfx.win();
    if (leader) net.emit("finish", {});
  };

  /** A step is done: tell its story, then show what's next (or the finale). */
  const completeStep = (extra: string[] = [], speaker?: string) => {
    const doneStep = scene.current;
    const lines = scene.complete();
    // a weapon chest (War Era stadiums): the gear is yours and equipped straight away
    const up = room.upgrade;
    if (up && doneStep?.id === up.step && !follower) {
      const inv = { ...state.inv, [up.slot]: Math.max(state.inv[up.slot] ?? 0, up.level) };
      update((s) => ({ ...s, inv: { ...s.inv, [up.slot]: Math.max(s.inv[up.slot] ?? 0, up.level) } }));
      scene.equip({ boots: inv.boots ?? 0, armor: inv.armor ?? 0 }, inv.sword ?? 1);
      extra = [`⚔ New gear: ${up.name}! It's equipped now.`, ...extra];
    }
    sync();
    setSelected(null);
    force((n) => n + 1);
    sfx.clue();
    saveProgress();
    const all = [...extra, ...lines].filter(Boolean);
    const next = () => {
      if (scene.finished) {
        sfx.fixed();
        say({ speaker: room.host, lines: room.finale.lines, then: () => setTimeout(() => setKeyShown(true), 200) });
      } else showGoal();
    };
    if (all.length) say({ speaker, title: "✨ Done!", lines: all, then: next });
    else next();
  };

  const handle = (o: Outcome) => {
    force((n) => n + 1);
    if (o.kind === "lines") {
      if (o.complete) return completeStep([]);
      return say({ speaker: o.speaker, lines: o.lines });
    }
    if (o.kind === "puzzle") return (setPuzzle(o.step), leader && net.emit("open", { step: o.step.id }));
    if (o.kind === "choice") return (setChoice(o.step), leader && net.emit("open", { step: o.step.id }));
    if (o.kind === "talk") return say({ speaker: o.step.npc, lines: o.step.lines, then: () => completeStep([], o.step.npc) });
    if (o.text) setToast(o.text);
  };

  const act = (tg: Target | null) => {
    if (!tg || !playing) return;
    if (tg.type === "exit") return leave();
    if (follower) {
      net.emit("interact", { type: tg.type, id: tg.type === "prop" ? tg.id : null, key: tg.type === "npc" ? tg.key : null, using: selected });
      setSelected(null);
      return;
    }
    handle(scene.interact(tg, selected));
  };

  const pickItem = (id: string) => {
    if (!playing) return;
    if (selected === id) return setSelected(null);
    if (selected) {
      if (follower) {
        net.emit("combine", { a: selected, b: id });
        return setSelected(null);
      }
      const o = scene.combine(selected, id);
      setSelected(null);
      return handle(o);
    }
    setSelected(id);
    const it = scene.item(id);
    setToast(`${it?.name ?? "Item"} in hand. Walk to something and use it, or tap another item to combine.`);
  };

  const onAction = () => {
    if (paused || result || listOpen || choosing || puzzle || choice || keyShown) return;
    if (dialog) advance();
    else if (scene.fighting && playing) swing();
    else act(scene.target);
  };

  const swing = () => {
    scene.attack();
    if (follower) net.emit("attack", { x: Math.round(scene.px), y: Math.round(scene.py), dir: scene.dir });
  };

  // ---------------------------------------------------------------- playing with a friend
  const live = useRef({ puzzle, choice });
  live.current = { puzzle, choice };
  const gotSnap = useRef(false);
  const onNet = (ev: string, data: Record<string, unknown>) => {
    if (leader) {
      if (ev === "hello") sync();
      else if (ev === "interact") {
        const spot = scene.spots().find((s) => s.target.type === data.type && (s.target.type !== "prop" || s.target.id === data.id) && (s.target.type !== "npc" || s.target.key === data.key));
        if (!spot) return;
        const o = scene.interact(spot.target, (data.using as string) ?? null);
        if (o.kind === "need" || o.kind === "nothing") return o.text && net.emit("toast", { text: o.text });
        handle(o);
      } else if (ev === "combine") handle(scene.combine(String(data.a), String(data.b)));
      else if (ev === "attack") scene.attackFrom(Number(data.x), Number(data.y), data.dir as Dir);
      else if ((ev === "solved" || ev === "skipped") && live.current.puzzle?.id === data.step) {
        setPuzzle(null);
        net.emit("close", {});
        completeStep(ev === "skipped" ? ["Your friend skipped that part. The story carries on."] : ["Your friend solved it!"]);
      } else if (ev === "chose" && live.current.choice?.id === data.step) {
        const c = live.current.choice;
        setChoice(null);
        net.emit("close", {});
        completeStep([], c?.npc);
      }
      return;
    }
    if (!follower) return;
    if (ev === "snap") {
      gotSnap.current = true;
      scene.applySnapshot(data as unknown as RoomSnapshot);
      force((n) => n + 1);
    } else if (ev === "lines" && !live.current.puzzle && !live.current.choice) setDialog({ speaker: (data.speaker as string) ?? undefined, title: (data.title as string) ?? undefined, lines: data.lines as string[], i: 0 });
    else if (ev === "open") {
      const st = scene.steps.find((s) => s.id === data.step);
      if (st?.kind === "puzzle") setPuzzle(st);
      if (st?.kind === "choice") setChoice(st);
    } else if (ev === "close") (setPuzzle(null), setChoice(null));
    else if (ev === "toast") setToast(String(data.text));
    else if (ev === "finish") finish();
  };
  const onNetRef = useRef(onNet);
  onNetRef.current = onNet;
  const look = effectiveLook(state);
  const net = useRoomNet({
    topic: coop ? `party:${party}:${room.levelId}` : null,
    scene,
    me: coop ? { id: social.userId!, name: social.profile!.display_name, look: shareLook(look) } : null,
    look,
    onEvent: (ev, data) => onNetRef.current(ev, data),
  });
  // the follower asks for the story so far until it arrives; the leader shares fights and chases as they happen
  useEffect(() => {
    if (!coop || net.status !== "live") return;
    const id = setInterval(() => {
      if (follower && !gotSnap.current) net.emit("hello", {});
      if (leader && (scene.fighting || scene.chasing)) sync();
    }, follower ? 1000 : 150);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coop, net.status, follower, leader]);

  // fights and chases report back from the room in real time
  scene.onEvent = (e: RoomEvent) => {
    force((n) => n + 1);
    if (follower) return;
    if (e.type === "cleared") completeStep(["Every opponent is down. Well fought!"]);
    else if (e.type === "caught") completeStep();
    else if (e.type === "tag") setToast(`Got it! ${e.n} of ${e.need}. It's slowing down...`);
    else if (e.type === "breather") say({ title: "Take a breather", lines: ["Phew! Let's catch our breath and start the fight again. Nothing is lost.", "Tip: hit, then step back. Opponents pause for a moment after bumping you."] });
  };

  const start = (m: Mode) => {
    setMode(m);
    setChoosing(false);
    setTimeLeft(limit);
    setTimeout(showGoal, 200);
  };

  if (!ready) return <ArtLoading label={room.house} />;

  const speakerLook = dialog?.speaker ? NPCS[dialog.speaker] ?? (dialog.speaker === room.host ? room.hostLook : undefined) : null;
  const actionLabel = dialog ? "Next" : scene.fighting ? "⚔ Swing" : target ? (target.type === "exit" ? "Leave" : target.type === "npc" ? "Talk" : selected ? "Use" : "Look") : null;
  const bag = scene.bag;
  const nextHouse = level.number < QUESTS_PER_WORLD ? `quest ${level.number + 1}` : "the next world";
  const keyItem = room.finale.key;

  return (
    <div className="fixed inset-0 select-none overflow-hidden bg-[#2a1810]" style={{ touchAction: "none", height: "100dvh" }}>
      <GameStage
        input={input}
        frozen={frozen}
        update={(dt) => {
          scene.update(dt, playing ? input.move : { x: 0, y: 0 });
          if (input.takeAttack() && playing) swing();
        }}
        draw={(c, W, H, t) => scene.draw(c, W, H, t)}
        onAction={onAction}
        onPoint={(x, y) => !frozen && playing && scene.clickAt(x, y, act)}
        cover={{ w: room.cols * 16, h: room.rows * 16, minW: 150 }}
        label={`${room.house}, a story room. ${step ? `Now: ${step.goal}` : "The story is done."} The Objects button lists everything you can use.`}
      />

      {coop && <BubbleLayer scene={scene} />}
      {coop && (
        <p className="pointer-events-none absolute left-1/2 top-14 z-20 -translate-x-1/2 border-4 border-black bg-[#f4d8e4] px-2 py-0.5 font-pixel text-xs text-black shadow-[3px_3px_0_#000]">
          👥 {net.peers.length ? `With ${net.peers.map((p) => p.name).join(", ")}` : "Waiting for your friend..."} · {leader ? "you lead" : "following"}
        </p>
      )}

      {/* top HUD (kept clear of notches) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-2" style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))", paddingLeft: "max(0.5rem, env(safe-area-inset-left))", paddingRight: "max(0.5rem, env(safe-area-inset-right))" }}>
        <div className="flex items-start justify-between gap-2">
          <div className="pointer-events-auto flex gap-2">
            <HudButton onClick={leave} label="Exit to the map">◀</HudButton>
            <HudButton onClick={() => !frozen && setListOpen(true)}>Objects</HudButton>
          </div>
          {playing && step && (
            <div className="pointer-events-auto hidden min-w-0 max-w-[50%] items-center gap-2 md:flex">
              <GoalChip step={step} index={scene.stepIndex} total={scene.steps.length} onClick={showGoal} />
            </div>
          )}
          <div className="pointer-events-auto flex items-start gap-2">
            {playing && step && (
              <button aria-label="Hint" onClick={() => (setHints((h) => h + 1), setToast(`💡 ${step.hint}`))} className="min-h-[40px] border-4 border-black bg-[#3c8cf8] px-2 py-1 font-pixel text-sm text-white shadow-[3px_3px_0_#000]">
                💡
              </button>
            )}
            {mode === "timer" && (
              <span className={`flex min-h-[40px] items-center border-4 border-black px-2 font-pixel text-sm shadow-[3px_3px_0_#000] ${timeLeft <= 20 ? "bg-[#f04040] text-white" : "bg-white text-black"}`} role="timer">
                ⏱ {clock(timeLeft)}
              </span>
            )}
            <div className="flex flex-col items-end gap-1">
              <HudButton onClick={() => setPaused(true)} label="Pause">❚❚</HudButton>
              <span className={scene.fighting ? "block" : "hidden sm:block"}>
                <Hearts halves={scene.fighting ? scene.hp : state.hearts} small />
              </span>
            </div>
          </div>
        </div>
        {playing && step && (
          <div className="pointer-events-auto mt-2 flex justify-center md:hidden">
            <GoalChip step={step} index={scene.stepIndex} total={scene.steps.length} onClick={showGoal} />
          </div>
        )}
      </div>

      {/* bag (inventory) */}
      {playing && (
        <div className="pointer-events-auto absolute left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 border-4 border-black bg-[#3a2a20]/90 p-1 shadow-[3px_3px_0_#000] sm:left-3 sm:translate-x-0" style={{ bottom: "max(0.5rem, env(safe-area-inset-bottom))" }} role="toolbar" aria-label="Your bag">
          <span className="px-1 font-pixel text-xs text-white">🎒</span>
          {bag.length === 0 && <span className="px-1 text-xs text-white/70">empty</span>}
          {bag.map((it) => (
            <button
              key={it.id}
              onClick={() => pickItem(it.id)}
              aria-pressed={selected === it.id}
              aria-label={`${it.name}${selected === it.id ? ", in hand" : ""}`}
              title={it.name}
              className={`flex h-11 w-11 items-center justify-center border-4 ${selected === it.id ? "border-[#fcc838] bg-[#fff4c0]" : "border-black bg-[#f4e4c4]"}`}
            >
              <ItemPicture item={it} size={28} />
            </button>
          ))}
        </div>
      )}

      {playing && !dialog && (
        <div className="pointer-events-none absolute inset-x-0 z-10 mx-auto flex max-w-[70%] flex-col-reverse items-center gap-2 px-3" style={{ bottom: "calc(max(0.5rem, env(safe-area-inset-bottom)) + 4.5rem)" }}>
          {target && (
            <p className={`border-4 border-black px-3 py-1 font-pixel text-sm text-black shadow-[3px_3px_0_#000] ${"active" in target && target.active ? "bg-[#fcc838]" : "bg-white"}`}>
              {selected && target.type === "prop" ? `Use ${scene.item(selected)?.name} here` : target.label} <span className="hidden sm:inline">· E</span>
            </p>
          )}
          {toast && <p className="border-4 border-black bg-white px-3 py-1 text-center text-sm text-black shadow-[3px_3px_0_#000]">{toast}</p>}
        </div>
      )}

      {dialog && (
        <DialogueBox
          speaker={speakerLook ? <PixelSprite look={speakerLook} size={56} /> : <span className="font-pixel text-3xl text-[#fcc838] [text-shadow:2px_2px_0_#000]">✦</span>}
          name={speakerLook?.name ?? dialog.title}
          text={dialog.lines[dialog.i]}
          more={dialog.i + 1 < dialog.lines.length}
          onNext={advance}
        />
      )}

      <TouchControls input={input} actionLabel={dialog ? "Next" : actionLabel} />

      {choosing && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="mode-title">
          <div className="pixel-panel w-full max-w-lg space-y-3 p-5 text-center">
            <h2 id="mode-title" className="title-outline font-pixel text-3xl">Choose your mode</h2>
            <p className="text-sm">{room.summary}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <button className="border-4 border-black bg-[#fcc838] p-4 text-left text-black shadow-[4px_4px_0_#000]" onClick={() => start("timer")} autoFocus>
                <span className="block font-pixel text-xl">⏱ Timer mode</span>
                <span className="block text-sm">Beat {clock(limit)} for bonus gems. Running out costs nothing.</span>
              </button>
              <button className="border-4 border-black bg-[#58d854] p-4 text-left text-black shadow-[4px_4px_0_#000]" onClick={() => start("relaxed")}>
                <span className="block font-pixel text-xl">🌿 Relaxed mode</span>
                <span className="block text-sm">No timer. Take all the time you like.</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {puzzle && (
        <PuzzleView
          puzzle={puzzle.puzzle}
          title={puzzle.goal}
          hint={puzzle.hint}
          still={still}
          onSolved={() => {
            setPuzzle(null);
            if (follower) return net.emit("solved", { step: puzzle.id });
            if (leader) net.emit("close", {});
            completeStep();
          }}
          onSkip={() => {
            setPuzzle(null);
            setHints((h) => h + 1);
            if (follower) return net.emit("skipped", { step: puzzle.id });
            if (leader) net.emit("close", {});
            completeStep(["You skipped the puzzle. That's fine, the story carries on."]);
          }}
        />
      )}

      {choice && (
        <ChoiceView
          prompt={choice.prompt}
          options={choice.options}
          onDone={() => {
            setChoice(null);
            if (follower) return net.emit("chose", { step: choice.id });
            if (leader) net.emit("close", {});
            completeStep([], choice.npc);
          }}
        />
      )}

      {keyShown && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="key-title">
          <div className="pixel-panel w-full max-w-sm space-y-3 p-5 text-center">
            <div className={`mx-auto flex h-24 w-24 items-center justify-center border-4 border-black bg-[#fff4c0] ${still ? "" : "animate-bounce"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={iconUrl("key-gold")} alt="" className="pixelated h-14 w-14 object-contain" />
            </div>
            <h2 id="key-title" className="title-outline font-pixel text-3xl">You got a key!</h2>
            <p>
              <b>{keyItem}</b>. It opens {nextHouse}.
            </p>
            <button
              className="pixel-btn pixel-btn-primary"
              autoFocus
              onClick={() => {
                setKeyShown(false);
                if (room.outro.length) say({ speaker: room.host, lines: room.outro, then: finish });
                else finish();
              }}
            >
              Wonderful!
            </button>
          </div>
        </div>
      )}

      {listOpen && (
        <Overlay title="Objects" onClose={() => setListOpen(false)}>
          {step && <p className="mb-2 border-l-4 border-accent pl-2 text-sm">Now: {step.goal}</p>}
          <ul className="grid gap-2">
            {scene.spots().map((sp) => {
              const tg = sp.target;
              if (tg.type === "exit") return null;
              const active = "active" in tg && tg.active;
              return (
                <li key={tg.type === "prop" ? tg.id : tg.key}>
                  <button
                    className={`pixel-btn w-full justify-start ${active ? "pixel-btn-gold" : ""}`}
                    disabled={!playing}
                    onClick={() => {
                      setListOpen(false);
                      scene.walkTo(tg, act);
                    }}
                  >
                    {active ? "★ " : ""}
                    {tg.label}
                  </button>
                </li>
              );
            })}
          </ul>
          {bag.length > 1 && step?.kind === "combine" && (
            <button
              className="pixel-btn pixel-btn-gold mt-3 w-full"
              onClick={() => {
                setListOpen(false);
                handle(scene.combine(step.a, step.b));
              }}
            >
              Put {scene.item(step.a)?.name} and {scene.item(step.b)?.name} together
            </button>
          )}
        </Overlay>
      )}

      {result && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="reward-title">
          <div className="pixel-panel max-h-[92dvh] w-full max-w-md space-y-3 overflow-y-auto p-5 text-center">
            <h2 id="reward-title" className="title-outline font-pixel text-4xl">Quest complete!</h2>
            <div className="flex items-stretch justify-center gap-2">
              <div className="border-4 border-black bg-white px-3 py-2 text-black shadow-[3px_3px_0_#000]">
                <p className="text-xs uppercase">Score</p>
                <p className="font-pixel text-2xl">{result.score.toLocaleString()}</p>
              </div>
              <div className="border-4 border-black bg-[#fcc838] px-3 py-2 text-black shadow-[3px_3px_0_#000]">
                <p className="text-xs uppercase">Gems</p>
                <p className="font-pixel text-2xl">
                  <span className="text-[#a8105c]">◆</span> +{result.gems}
                </p>
              </div>
              <div className="border-4 border-black bg-[#fc80c0] px-3 py-2 text-black shadow-[3px_3px_0_#000]">
                <p className="text-xs uppercase">Hearts</p>
                <p className="font-pixel text-2xl">❤ Full</p>
              </div>
            </div>
            {replay ? (
              <p className="text-sm">Replay run, great practice!</p>
            ) : (
              <ul className="mx-auto max-w-xs text-left text-sm">
                {result.breakdown.map((b) => (
                  <li key={b.label} className="flex justify-between border-b border-dashed border-line/40 py-0.5">
                    <span>{b.label}</span>
                    <span className="font-pixel">+{b.gems} ◆</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-4 border-black bg-[#58d854] p-3 text-left text-black shadow-[4px_4px_0_#000]">
              <p className="font-pixel text-sm">⬆ Personality upgrade!</p>
              <p className="font-pixel text-xl">{room.skill.name}</p>
              <p>{room.skill.upgrade}</p>
            </div>
            <div className="border-l-4 border-calm pl-3 text-left text-sm">
              <p className="font-bold">Try it in real life? (optional)</p>
              <p>{room.practiceTip}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {run && follower ? (
                <p className="w-full text-sm">Your friend leads the way: you&apos;ll follow them into the next stadium.</p>
              ) : (
                <button className="pixel-btn pixel-btn-primary" onClick={onward} autoFocus>
                  {run ? (last ? "Champion! Back to the world map" : `Next arena: stadium ${level.number + 1} ▶${autoIn > 0 ? ` (${autoIn})` : ""}`) : last ? "Back to the map" : `Onward to quest ${level.number + 1} ▶`}
                </button>
              )}
              <Link href="/shop" className="pixel-btn">
                🛒 Shop
              </Link>
            </div>
          </div>
        </div>
      )}

      <PauseMenu
        open={paused}
        distress={distress}
        exitLabel="Exit to the map"
        onResume={() => (setPaused(false), setDistress(false))}
        onExit={leave}
        onSkip={replay ? undefined : skip}
        onDistress={() => setDistress(true)}
      />
    </div>
  );
}

function GoalChip({ step, index, total, onClick }: { step: Step; index: number; total: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="max-w-full truncate border-4 border-black bg-[#fcf0c8] px-3 py-1 text-left font-pixel text-sm text-black shadow-[3px_3px_0_#000]" aria-label={`Step ${index + 1} of ${total}: ${step.goal}`}>
      <span className="mr-1 text-[#a8105c]">{index + 1}/{total}</span> {step.goal}
    </button>
  );
}
