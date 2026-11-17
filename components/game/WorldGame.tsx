"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { GameStage, HudButton, TouchControls } from "@/components/game/GameStage";
import { Hearts, WeaponBar, WeaponIcon } from "@/components/game/Hud";
import { Overlay } from "@/components/game/Overlay";
import { ShopPanel } from "@/components/game/ShopPanel";
import { Input } from "@/game/engine/input";
import { WorldScene, type Near, type WorldHouse } from "@/game/scenes/world";
import { roomsFor } from "@/content/quests";
import { worldFor } from "@/content/worlds";
import { getPathway } from "@/content/pathways";
import { MAX_HALF_HEARTS, statsFrom, type Weapon } from "@/content/shop";
import { effectiveLook, gearFrom, isLevelOpen } from "@/lib/state";
import { sfx } from "@/game/engine/audio";
import { artReady, loadArt } from "@/game/engine/art";
import { ArtLoading } from "@/components/game/ArtLoading";
import { useSocial } from "@/components/social/SocialProvider";
import { BubbleLayer } from "@/components/game/BubbleLayer";
import { useRoomNet } from "@/lib/room-net";
import { checkText, shareLook } from "@/lib/social";
import { getRace } from "@/content/races";
import { getChapter } from "@/content/adventure";
import type { RoomDef } from "@/game/engine/types";

/** Racing arenas, adventure chapters and War Era stadiums get a gate on the map instead of a house. */
function gateFor(levelId: string, room?: RoomDef): WorldHouse["gate"] {
  if (room?.stadium) {
    // the boss of the last wave waits in the gateway
    const last = [...room.steps].reverse().find((s) => s.kind === "fight");
    const boss = last?.kind === "fight" ? (last.foes.find((f) => f.boss) ?? last.foes[0]) : undefined;
    return { kind: "battle", show: "flag", mob: boss && boss.kind !== "dummy" ? boss.kind : "knight" };
  }
  const race = getRace(levelId);
  if (race) {
    const rally = new Set(race.zones.map((z) => z.vehicle)).size > 1;
    return { kind: "race", show: rally ? "rally" : race.obstacles.length ? "flag" : race.vehicle };
  }
  const ch = getChapter(levelId);
  if (!ch) return undefined;
  const has = (k: string) => ch.goals.some((g) => g.kind === k);
  return { kind: "trail", show: has("free") ? "soul" : has("dragon") ? "dragon" : has("gate") ? "knight" : has("chest") ? "chest" : "zombie" };
}

export function WorldGame({ pathwayId, party = null }: { pathwayId: string; party?: string | null }) {
  const { state, update } = useGame();
  const social = useSocial();
  const coop = !!party && !!social.userId && !!social.profile;
  const [joinOffer, setJoinOffer] = useState<{ levelId: string; house: string; name: string } | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const router = useRouter();
  const input = useMemo(() => new Input(), []);
  const world = worldFor(pathwayId)!;
  const pathway = getPathway(pathwayId)!;
  const rooms = useMemo(() => roomsFor(pathwayId), [pathwayId]);
  const stats = useMemo(() => statsFrom(state.inv), [state.inv]);
  const [near, setNear] = useState<Near>(null);
  // a card the player closed stays closed until they walk up to something else
  const [closedCard, setClosedCard] = useState<string | null>(null);
  const nearKey = near ? `${near.type}-${"i" in near ? near.i : ""}` : null;
  const [menu, setMenu] = useState<"none" | "menu" | "houses" | "shop">("none");
  const [fainted, setFainted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [touch, setTouch] = useState(false);
  // the top buttons wrap onto a second row on narrow phones, so cards below them follow its real height
  const hudRef = useRef<HTMLDivElement>(null);
  const [hudH, setHudH] = useState(56);
  useEffect(() => {
    const el = hudRef.current;
    if (!el) return;
    const fit = () => setHudH(Math.round(el.getBoundingClientRect().height));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [tipSeen, setTipSeen] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (artReady()) setReady(true);
    else loadArt().then(() => setReady(true), () => setToast("Some pictures failed to load. Try refreshing."));
  }, []);

  const houses: WorldHouse[] = useMemo(
    () =>
      rooms.map((r, i) => {
        const p = state.progress[r.levelId];
        const st: WorldHouse["state"] =
          p?.status === "completed" ? "completed" : p?.status === "skipped" ? "skipped" : isLevelOpen(state, pathwayId, i + 1) ? "open" : "locked";
        return { levelId: r.levelId, number: i + 1, name: r.house, roof: r.roof, wall: r.houseWall, state: st, host: r.host, gate: gateFor(r.levelId, r) };
      }),
    [rooms, state, pathwayId],
  );

  const sceneRef = useRef<WorldScene | null>(null);
  if (!sceneRef.current && state.avatar) {
    const at = typeof window !== "undefined" ? Number(new URLSearchParams(window.location.search).get("at")) : NaN;
    sceneRef.current = new WorldScene({
      world,
      houses,
      look: effectiveLook(state),
      still: state.settings.reducedMotion,
      intensity: state.settings.intensity,
      collected: state.collected ?? [],
      stats,
      hearts: state.hearts,
      startHouse: at >= 1 && at <= houses.length ? at - 1 : undefined,
      cb: {
        onNear: setNear,
        onGem: (id) =>
          update((s) =>
            id && (s.collected ?? []).includes(id)
              ? s
              : { ...s, collected: id ? [...(s.collected ?? []), id] : s.collected, rewards: { ...s.rewards, crystals: s.rewards.crystals + 1 } },
          ),
        onHearts: (h) => update((s) => ({ ...s, hearts: h })),
        onFaint: () => setFainted(true),
        onSteal: (n) => {
          update((s) => ({ ...s, rewards: { ...s.rewards, crystals: Math.max(0, s.rewards.crystals - n) } }));
          setToast("A thief grabbed some gems! Defeat them to get them back.");
        },
        onToast: setToast,
      },
    });
  }
  const scene = sceneRef.current;
  if (scene) {
    scene.myId = social.userId ?? "me";
    scene.myName = coop ? social.profile!.display_name : "";
  }
  const myLook = effectiveLook(state);
  const net = useRoomNet({
    topic: coop ? `party:${party}` : null,
    scene,
    me: coop ? { id: social.userId!, name: social.profile!.display_name, look: shareLook(myLook) } : null,
    look: myLook,
    onEvent: (ev, data, from) => {
      if (ev !== "enter") return;
      const name = net.peers.find((p) => p.id === from)?.name ?? "Your friend";
      setJoinOffer({ levelId: String(data.levelId), house: String(data.house), name });
    },
  });
  const sendChat = (text: string) => {
    const bad = checkText(text, 120);
    if (bad) return setToast(bad);
    net.say(text.trim());
    setDraft("");
  };

  const owned: Record<Weapon, boolean> = { sword: true, bow: stats.hasBow, magic: stats.magic > 0 };
  const weapon: Weapon = owned[state.weapon] ? state.weapon : "sword";

  useEffect(() => {
    if (!scene) return;
    scene.houses = houses;
    scene.stats = stats;
    scene.still = state.settings.reducedMotion;
    scene.gear = gearFrom(state);
    scene.weapon = weapon;
    if (state.avatar) scene.look = effectiveLook(state);
  }, [scene, houses, stats, state, weapon]);

  useEffect(() => {
    setTouch(window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu((m) => (m === "none" ? "menu" : "none"));
    window.addEventListener("keydown", esc);
    const seen = setTimeout(() => setTipSeen(true), 9000);
    const music = () => sfx.startMusic();
    window.addEventListener("pointerdown", music, { once: true });
    window.addEventListener("keydown", music, { once: true });
    return () => {
      window.removeEventListener("keydown", esc);
      window.removeEventListener("pointerdown", music);
      window.removeEventListener("keydown", music);
      sfx.stopMusic();
      clearTimeout(seen);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  const setWeapon = (w: Weapon) => {
    if (scene) scene.weapon = w;
    update((s) => ({ ...s, weapon: w }));
  };
  const cycleWeapon = () => {
    const order: Weapon[] = ["sword", "bow", "magic"];
    let i = order.indexOf(weapon);
    for (let k = 0; k < 3; k++) {
      i = (i + 1) % 3;
      if (owned[order[i]]) return setWeapon(order[i]);
    }
  };
  const drink = () => {
    if (!scene) return;
    if ((state.inv.potion ?? 0) <= 0) return setToast("No potions, buy Heart Potions at the shop.");
    if (scene.hearts >= MAX_HALF_HEARTS) return setToast("Your hearts are already full!");
    scene.heal(8);
    update((s) => ({ ...s, inv: { ...s.inv, potion: Math.max(0, (s.inv.potion ?? 0) - 1) } }));
    setToast("🧪 +4 hearts!");
  };

  const enter = useCallback(
    (i: number) => {
      const h = houses[i];
      if (!h || h.state === "locked") return setToast(`Quest ${i + 1} is locked, finish quest ${i} first.`);
      if (coop) {
        // you lead this one: your friend gets a "join them" card
        net.emit("enter", { levelId: h.levelId, house: h.name });
        return router.push(`/quest/${h.levelId}?party=${party}`);
      }
      router.push(`/quest/${h.levelId}`);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [houses, router, coop, party, net.emit],
  );

  if (!scene) return null;
  if (!ready) return <ArtLoading label={pathway.world} />;
  const nh = near?.type === "house" ? houses[near.i] : null;
  const room = near?.type === "house" ? rooms[near.i] : null;
  const actionLabel = near?.type === "house" && nh?.state !== "locked" ? (nh?.gate ? (nh.gate.kind === "race" ? "Race" : nh.gate.kind === "battle" ? "Fight" : "Go") : "Enter") : near?.type === "shop" ? "Shop" : near?.type === "npc" ? "Talk" : null;
  const lit = houses.filter((h) => h.state === "completed").length;
  const frozen = menu !== "none" || fainted;

  return (
    <div className="fixed inset-0 select-none overflow-hidden" style={{ touchAction: "none", background: "#5cb43c" }}>
      <GameStage
        input={input}
        frozen={frozen}
        update={(dt) => {
          scene.update(dt, input.move);
          if (input.takeAttack()) scene.attack(weapon);
          if (input.takeSwitch()) cycleWeapon();
          if (input.takePotion()) drink();
        }}
        draw={(c, W, H, t) => scene.draw(c, W, H, t)}
        onAction={() => {
          if (frozen || !near) return;
          if (near.type === "house") enter(near.i);
          else if (near.type === "shop") setMenu("shop");
          else if (near.type === "npc") setToast(`"${world.tips[Math.floor(Math.random() * Math.max(1, world.tips.length))] ?? near.text}"`);
        }}
        onPoint={(x, y) => !frozen && scene.clickAt(x, y, enter, () => setMenu("shop"))}
        baseH={216}
        label={`${pathway.world}, seen from above. ${scene.travel} Collect gems, and fight or dodge creatures. Each place holds a story quest. The Quests button lists them all.`}
      />

      {coop && <BubbleLayer scene={scene} />}

      {/* playing with a friend */}
      {coop && (
        <div className="pointer-events-auto absolute left-1/2 z-20 flex w-max max-w-[calc(100%-1rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-1" style={{ top: hudH }}>
          <span className="border-4 border-black bg-[#f4d8e4] px-2 py-1 font-pixel text-xs text-black shadow-[3px_3px_0_#000]">
            👥 {net.status !== "live" ? "Connecting..." : net.peers.length ? `With ${net.peers.map((p) => p.name).join(", ")}` : "Waiting for your friend..."}
          </span>
          {["👋", "❤️", "😄", "⭐"].map((e) => (
            <button key={e} className="h-9 w-9 border-4 border-black bg-white text-base shadow-[2px_2px_0_#000]" onClick={() => net.say(e)} aria-label={`Send ${e}`}>
              {e}
            </button>
          ))}
          <button className="h-9 border-4 border-black bg-white px-2 font-pixel text-xs text-black shadow-[2px_2px_0_#000]" onClick={() => setChatOpen((o) => !o)} aria-expanded={chatOpen}>
            💬 Chat
          </button>
          <button className="h-9 border-4 border-black bg-white px-2 font-pixel text-xs text-black shadow-[2px_2px_0_#000]" onClick={() => router.push(`/world/${pathwayId}`)}>
            Leave party
          </button>
          {chatOpen && (
            <form
              className="flex w-full gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                sendChat(draft);
              }}
            >
              <input className="min-w-0 flex-1 border-4 border-black bg-white px-2 py-1 text-sm text-black" value={draft} maxLength={120} onChange={(e) => setDraft(e.target.value)} placeholder="Say something kind..." aria-label="Message to your friend" autoFocus />
              <button className="border-4 border-black bg-[#fcc838] px-2 font-pixel text-xs text-black" type="submit">
                Send
              </button>
            </form>
          )}
        </div>
      )}
      {joinOffer && (
        <div style={{ top: `calc(${hudH}px + ${coop ? "3.5rem" : "0.75rem"})` }} className="absolute inset-x-3 z-30 mx-auto flex max-w-sm flex-col gap-2 border-4 border-black bg-[#fcf0c8] p-3 text-black shadow-[4px_4px_0_#000]" role="alertdialog" aria-label="Join your friend">
          <p className="text-sm">
            <b>{joinOffer.name}</b> went into <b>{joinOffer.house}</b>. Join them?
          </p>
          <div className="flex gap-2">
            <button className="pixel-btn pixel-btn-primary min-h-[36px] flex-1 justify-center py-1" onClick={() => router.push(`/quest/${joinOffer.levelId}?party=${party}&follow=1`)}>
              Join ▶
            </button>
            <button className="pixel-btn min-h-[36px] flex-1 justify-center py-1" onClick={() => setJoinOffer(null)}>
              Not now
            </button>
          </div>
        </div>
      )}

      {/* HUD */}
      <div ref={hudRef} className="hud-top pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2">
        <div className="pointer-events-auto flex min-w-0 flex-wrap gap-1.5 sm:gap-2">
          <HudButton onClick={() => router.push("/hub")} label="World map">🗺 Map</HudButton>
          <HudButton onClick={() => setMenu("houses")}>Quests</HudButton>
          <HudButton onClick={() => setMenu("shop")} label="Shop">🛒<span className="hidden sm:inline">&nbsp;Shop</span></HudButton>
          <HudButton onClick={() => social.openFriends()} label="Friends">👥<span className="hidden sm:inline">&nbsp;Friends</span></HudButton>
        </div>
        <div className="hidden border-4 border-black bg-[#d82800] px-3 py-1 font-pixel text-white shadow-[3px_3px_0_#000] lg:block">{pathway.world}</div>
        <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-1">
          <div className="flex gap-1.5 sm:gap-2">
            <span className="flex min-h-[40px] items-center gap-1 border-4 border-black bg-[#fcc838] px-2 font-pixel text-sm text-black shadow-[3px_3px_0_#000]" aria-label={`${state.rewards.crystals} gems, ${lit} of ${houses.length} quests done`}>
              <span className="text-[#a8105c]">◆</span> {state.rewards.crystals}
              <span className="hidden sm:inline">· ☀ {lit}/{houses.length}</span>
            </span>
            <HudButton onClick={() => setMenu("menu")} label="Menu">☰</HudButton>
          </div>
          <Hearts halves={scene.hearts} small={touch} />
        </div>
      </div>

      {/* weapons + potion */}
      <div className="pointer-events-auto absolute z-20 flex items-center gap-2" style={{ bottom: `calc(${touch ? "7rem" : "0.75rem"} + var(--safe-b))`, right: "calc(0.75rem + var(--safe-r))" }}>
        <WeaponBar weapon={weapon} owned={owned} onPick={setWeapon} />
        <button onClick={drink} className="h-10 border-4 border-black bg-white px-2 font-pixel text-sm shadow-[2px_2px_0_#000]" aria-label={`Drink a heart potion (${state.inv.potion ?? 0} left)`}>
          🧪{state.inv.potion ?? 0}
        </button>
      </div>
      {touch && (
        <button
          aria-label="Attack"
          style={{ bottom: "calc(1.5rem + var(--safe-b))", right: "calc(7rem + var(--safe-r))" }}
          className="absolute z-20 h-16 w-16 touch-none rounded-full border-4 border-black bg-[#3c8cf8] text-2xl shadow-[0_4px_0_#000] active:translate-y-1"
          onPointerDown={(e) => {
            e.preventDefault();
            input.pressAttack();
          }}
        >
          <span className="flex items-center justify-center">
            <WeaponIcon weapon={weapon} level={weapon === "sword" ? stats.swordDamage : weapon === "magic" ? stats.magic : 1} size={30} />
          </span>
        </button>
      )}

      {near?.type === "house" && nh && room && menu === "none" && closedCard !== nearKey && (
        <div style={{ top: `calc(${hudH}px + ${coop ? "3.5rem" : "0.75rem"})` }} className="absolute inset-x-3 z-20 mx-auto max-w-md border-4 border-black bg-[#fcf0c8] p-3 shadow-[4px_4px_0_#000]" aria-live="polite">
          <button type="button" onClick={() => setClosedCard(nearKey)} aria-label="Close this card" className="absolute -right-3 -top-3 flex h-8 w-8 items-center justify-center border-4 border-black bg-[#d82800] font-pixel text-sm text-white shadow-[2px_2px_0_#000]">
            ✕
          </button>
          <p className="font-pixel text-lg leading-tight text-black">
            {nh.number}. {nh.name}
          </p>
          {nh.state === "locked" ? (
            <p className="text-sm text-black">Locked, finish {nh.gate ? "level" : "house"} {nh.number - 1} first (or skip it from its pause menu).</p>
          ) : (
            <>
              <p className="text-sm text-black">{room.summary}</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-xs text-black/70">About {room.minutes} min · a story quest</span>
                <button className="pixel-btn pixel-btn-primary min-h-[36px] py-1" onClick={() => enter(near.i)}>
                  {nh.state === "completed" ? "Play again" : "Enter"} <span className="hidden text-xs sm:inline">(E)</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}
      {near?.type === "shop" && menu === "none" && closedCard !== nearKey && (
        <div style={{ top: `calc(${hudH}px + ${coop ? "3.5rem" : "0.75rem"})` }} className="absolute inset-x-3 z-20 mx-auto flex max-w-sm items-center justify-between gap-2 border-4 border-black bg-[#fcf0c8] p-3 shadow-[4px_4px_0_#000]">
          <button type="button" onClick={() => setClosedCard(nearKey)} aria-label="Close this card" className="absolute -right-3 -top-3 flex h-8 w-8 items-center justify-center border-4 border-black bg-[#d82800] font-pixel text-sm text-white shadow-[2px_2px_0_#000]">
            ✕
          </button>
          <p className="font-pixel text-black">🛒 Toolkit Shop</p>
          <button className="pixel-btn pixel-btn-gold min-h-[36px] py-1" onClick={() => setMenu("shop")}>
            Open (E)
          </button>
        </div>
      )}

      {toast && (
        <p className="pointer-events-none absolute left-1/2 top-[28%] z-20 max-w-[90%] -translate-x-1/2 border-4 border-black bg-white px-3 py-1 text-center font-pixel text-sm text-black shadow-[3px_3px_0_#000]" aria-live="polite">
          {toast}
        </p>
      )}
      {!near && menu === "none" && !tipSeen && !touch && (
        <p className="pointer-events-none absolute inset-x-0 bottom-16 z-10 text-center font-pixel text-sm text-white [text-shadow:2px_2px_0_#000]">
          WASD / arrows to walk · Space or F to attack · Q to switch weapon · H for a potion · E to enter
        </p>
      )}

      <TouchControls input={input} actionLabel={actionLabel} />

      {fainted && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-labelledby="faint-title">
          <div className="pixel-panel w-full max-w-sm space-y-3 p-5 text-center">
            <h2 id="faint-title" className="title-outline font-pixel text-4xl">You fainted!</h2>
            <Hearts halves={0} />
            <p>You ran out of hearts. Your quests, gems and gear are all safe, you&apos;ll start again at the world entrance with full hearts.</p>
            <p className="text-sm text-muted">Tip: Leather Armor and Heart Potions in the shop help a lot.</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                className="pixel-btn pixel-btn-primary"
                autoFocus
                onClick={() => {
                  scene.reset();
                  setFainted(false);
                }}
              >
                Try again
              </button>
              <button className="pixel-btn" onClick={() => (update((s) => ({ ...s, hearts: MAX_HALF_HEARTS })), router.push("/hub"))}>
                World map
              </button>
            </div>
          </div>
        </div>
      )}

      {menu === "shop" && (
        <Overlay title="🛒 Toolkit Shop" onClose={() => setMenu("none")} wide>
          <ShopPanel />
        </Overlay>
      )}
      {menu === "menu" && (
        <Overlay title="Menu" onClose={() => setMenu("none")}>
          <div className="grid gap-2">
            <button className="pixel-btn pixel-btn-primary" onClick={() => setMenu("none")} autoFocus>Resume</button>
            <Link href="/hub" className="pixel-btn">World map</Link>
            <Link href="/character" className="pixel-btn">Character</Link>
            <Link href="/chamber" className="pixel-btn">💬 Discussion Chamber</Link>
            <Link href="/toolkit" className="pixel-btn">Skills & plans</Link>
            <Link href="/settings" className="pixel-btn">Settings</Link>
            <Link href="/support" className="pixel-btn">Support</Link>
          </div>
        </Overlay>
      )}
      {menu === "houses" && (
        <Overlay title="Quests" onClose={() => setMenu("none")}>
          <p className="mb-2 text-sm text-muted">{scene.travel} You can also jump straight into any open quest here.</p>
          <ol className="grid gap-2">
            {houses.map((h, i) => (
              <li key={h.levelId} className="flex items-center justify-between gap-2 border-2 border-line p-2">
                <span>
                  <span className="font-bold">
                    {h.number}. {h.name}
                  </span>
                  <span className="block text-xs text-muted">
                    {h.state === "completed" ? "Fixed ✓" : h.state === "skipped" ? "Skipped for now" : h.state === "locked" ? `Opens after house ${h.number - 1}` : "Open"}
                  </span>
                </span>
                {h.state !== "locked" && (
                  <button className="pixel-btn min-h-[36px] py-1" onClick={() => enter(i)}>
                    {h.state === "completed" ? "Replay" : "Enter"}
                  </button>
                )}
              </li>
            ))}
          </ol>
        </Overlay>
      )}
    </div>
  );
}
