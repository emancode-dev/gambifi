"use client";

// The Training Arena: a stadium where friends train together. Tap the training dummies, spar with friends
// (a friendly tap, nobody gets hurt), or challenge a friend to a duel. Both agree the stake first; the
// winner takes the loser's stake in diamonds. Every arena belongs to a host, and their friends can join.

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { GameStage, HudButton, TouchControls } from "@/components/game/GameStage";
import { BubbleLayer } from "@/components/game/BubbleLayer";
import { ArtLoading } from "@/components/game/ArtLoading";
import { PageShell } from "@/components/ui/TopBar";
import { useSocial } from "@/components/social/SocialProvider";
import { DEFAULT_LOOK, type Dir, type Look } from "@/game/assets/paperdoll";
import { Input } from "@/game/engine/input";
import { artReady, loadArt } from "@/game/engine/art";
import { sfx } from "@/game/engine/audio";
import { RoomScene } from "@/game/scenes/room";
import { drawStadium } from "@/game/render/arena-art";
import { arenaRoom, DUEL_HP, DUEL_STAKES, RING } from "@/content/arena";
import { effectiveLook, gearFrom } from "@/lib/state";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { shareLook, useFriends } from "@/lib/social";
import { useRoomNet } from "@/lib/room-net";
import { cancelDuel, challengeDuel, claimAllWins, claimDuel, concedeDuel, getDuel, respondDuel, type DuelRow } from "@/lib/duels";

const RULES_KEY = "qw-arena-rules";
const VEC: Record<Dir, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
/** A duel ends in a draw (nobody pays) after this long. */
const DUEL_MS = 120_000;

interface Duel {
  id: string;
  opp: string;
  oppName: string;
  stake: number;
  mine: "challenger" | "opponent";
  phase: "asking" | "invited" | "count" | "fight" | "won" | "lost" | "off";
  myHp: number;
  oppHp: number;
  at: number;
  note?: string;
  prize?: number;
}

export default function ArenaPage() {
  return (
    <Suspense fallback={null}>
      <Arena />
    </Suspense>
  );
}

function Arena() {
  const { ready } = useGame();
  const social = useSocial();
  const [agreed, setAgreed] = useState(false);
  useEffect(() => {
    try {
      setAgreed(window.localStorage.getItem(RULES_KEY) === "1");
    } catch {
      /* ignore */
    }
  }, []);
  if (!ready) return null;

  const gate = (body: React.ReactNode) => (
    <PageShell wide>
      <h1 className="title-outline font-pixel text-4xl">⚔ Training Arena</h1>
      <p className="mt-1 font-pixel text-sm text-white [text-shadow:2px_2px_0_#000]">A stadium where friends train, spar and duel.</p>
      <div className="pixel-panel mt-4 space-y-3 p-4">{body}</div>
    </PageShell>
  );

  if (!supabaseConfigured) return gate(<p>The arena needs the online server, which isn&apos;t switched on for this copy of Main Quest.</p>);
  if (!social.enabled)
    return gate(
      <>
        <p className="font-bold">Log in to enter the arena.</p>
        <Link href="/login" className="pixel-btn pixel-btn-primary">Log in</Link>
      </>,
    );
  if (social.profileLoading) return gate(<p className="font-pixel">Loading...</p>);
  if (!social.profile)
    return gate(
      <>
        <p className="font-bold">First, pick a display name.</p>
        <button className="pixel-btn pixel-btn-primary" onClick={() => social.openFriends()}>Choose a name</button>
      </>,
    );
  if (!agreed)
    return gate(
      <>
        <h2 className="font-pixel text-xl">Arena rules</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Training and sparring are just for fun. A tap from a friend never costs you anything.</li>
          <li>You can only duel friends, and you both agree the stake before it starts.</li>
          <li>The winner of a duel takes the stake in diamonds from the loser. A friendly duel has no stake.</li>
          <li>Win or lose, be a good sport. A bow at the end is the arena&apos;s rule.</li>
          <li>Tap anyone&apos;s name to report or block them.</li>
        </ul>
        <button
          className="pixel-btn pixel-btn-primary"
          onClick={() => {
            setAgreed(true);
            try {
              window.localStorage.setItem(RULES_KEY, "1");
            } catch {
              /* ignore */
            }
          }}
        >
          I agree, enter the arena
        </button>
      </>,
    );
  return <ArenaRoom />;
}

function ArenaRoom() {
  const { state, update } = useGame();
  const social = useSocial();
  const friends = useFriends();
  const router = useRouter();
  const params = useSearchParams();
  const input = useMemo(() => new Input(), []);
  const me = social.userId!;
  const profile = social.profile!;
  const look: Look = state.avatar ? effectiveLook(state) : DEFAULT_LOOK;
  const still = state.settings.reducedMotion;
  const want = params.get("host");
  const host = want && want !== me && friends.relation(want) === "friend" ? want : me;
  const hostName = host === me ? "Your" : `${friends.people[host]?.display_name ?? "Your friend"}'s`;
  const crystals = state.rewards.crystals;

  const [art, setArt] = useState(artReady());
  const [menu, setMenu] = useState<string | null>(null);
  const [staking, setStaking] = useState<string | null>(null);
  const [arenas, setArenas] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [taps, setTaps] = useState(0);
  const [rounds, setRounds] = useState(0);
  const [duel, setDuelState] = useState<Duel | null>(null);
  const duelRef = useRef<Duel | null>(null);
  const setDuel = useCallback((d: Duel | null) => {
    duelRef.current = d;
    setDuelState(d);
  }, []);
  const attackQ = useRef(false);
  const hitCd = useRef(0);
  const [, tick] = useState(0);

  useEffect(() => {
    if (!art) loadArt().then(() => setArt(true), () => setArt(true));
  }, [art]);

  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), 3500);
    return () => clearTimeout(id);
  }, [note]);

  const scene = useMemo(() => {
    const s = new RoomScene({ def: arenaRoom(), look, gear: gearFrom(state), still, intensity: "standard", swordLevel: state.inv.sword ?? 1, onTarget: () => undefined });
    s.myId = me;
    s.myName = profile.display_name;
    s.px = RING.cx * 16 + 8;
    s.py = 14 * 16 + 10;
    s.underlay = (c, cx, cy, t) => drawStadium(c, cx, cy, t, still, duelRef.current?.phase === "fight");
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  // the training dummies stand back up once you've tapped them all
  useEffect(() => {
    scene.onEvent = (e) => {
      if (e.type !== "cleared") return;
      setRounds((n) => n + 1);
      setNote("All the dummies are down! They'll stand back up in a moment.");
      sfx.fixed();
      setTimeout(() => scene.resetFight(), 1800);
    };
  }, [scene]);

  // prizes from duels you won while you were away
  useEffect(() => {
    claimAllWins(me).then((n) => {
      if (!n) return;
      update((s) => ({ ...s, rewards: { ...s.rewards, crystals: s.rewards.crystals + n } }));
      setNote(`You collected ${n} ◆ from duels you won!`);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  const nameOf = useCallback((id: string) => scene.remotes.get(id)?.name ?? friends.people[id]?.display_name ?? "your friend", [scene, friends.people]);
  const addCrystals = useCallback((n: number) => update((s) => ({ ...s, rewards: { ...s.rewards, crystals: Math.max(0, s.rewards.crystals + n) } })), [update]);

  // ---------------------------------------------------------------- duels
  const begin = (d: Duel) => {
    // challenger on the red side of the ring, opponent on the blue side, facing each other
    const left = d.mine === "challenger";
    scene.px = (RING.cx + (left ? -5 : 5)) * 16 + 8;
    scene.py = RING.cy * 16 + 10;
    scene.dir = left ? "right" : "left";
    setDuel({ ...d, phase: "count", at: Date.now(), myHp: DUEL_HP, oppHp: DUEL_HP });
    sfx.clue();
  };

  const win = async (d: Duel) => {
    setDuel({ ...d, oppHp: 0, phase: "won" });
    sfx.win();
    const got = await claimDuel(d.id);
    if (got) addCrystals(got);
    setDuel({ ...d, oppHp: 0, phase: "won", prize: got });
  };

  const lose = async (d: Duel) => {
    setDuel({ ...d, myHp: 0, phase: "lost" });
    sfx.faint();
    const owe = await concedeDuel(d.id);
    net.emit("duel-ko", { id: d.id });
    if (owe) addCrystals(-owe);
    setDuel({ ...d, myHp: 0, phase: "lost", prize: owe });
  };

  const callOff = (d: Duel, why: string) => {
    cancelDuel(d.id);
    net.emit("duel-cancel", { id: d.id });
    setDuel({ ...d, phase: "off", note: why });
  };

  const takeHit = (d: Duel, dx: number, dy: number, dist: number) => {
    const now = Date.now();
    if (now < hitCd.current) return;
    hitCd.current = now + 400;
    const hp = d.myHp - 1;
    scene.nudge((dx / (dist || 1)) * 14, (dy / (dist || 1)) * 14);
    sfx.hurt();
    net.emit("duel-hp", { id: d.id, hp });
    if (hp <= 0) lose({ ...d, myHp: 0 });
    else setDuel({ ...d, myHp: hp });
  };

  const onRow = (r: DuelRow) => {
    const d = duelRef.current;
    if (d && r.id === d.id) {
      if (r.status === "accepted" && d.phase === "asking") begin(d);
      else if (r.status === "declined" && d.phase === "asking") setDuel({ ...d, phase: "off", note: `${d.oppName} said no thanks this time.` });
      else if (r.status === "finished" && r.winner === me && d.phase === "fight") win(d);
      else if (r.status === "cancelled" && (d.phase === "asking" || d.phase === "invited" || d.phase === "count" || d.phase === "fight")) setDuel({ ...d, phase: "off", note: "The duel was called off. Nobody pays." });
      return;
    }
    if (r.status === "pending" && r.opponent === me && !busy()) offered(r);
  };

  const busy = () => {
    const p = duelRef.current?.phase;
    return p === "asking" || p === "invited" || p === "count" || p === "fight";
  };

  const offered = (r: DuelRow) => {
    sfx.ring();
    setDuel({ id: r.id, opp: r.challenger, oppName: nameOf(r.challenger), stake: r.stake, mine: "opponent", phase: "invited", myHp: DUEL_HP, oppHp: DUEL_HP, at: Date.now() });
  };

  // events from the other players in the arena
  const handle = (ev: string, data: Record<string, unknown>, from: string) => {
    const d = duelRef.current;
    if (ev === "swing") {
      scene.remoteSwing(from);
      const x = Number(data.x);
      const y = Number(data.y);
      const [fx, fy] = VEC[(data.dir as Dir) in VEC ? (data.dir as Dir) : "down"];
      const dx = scene.px - x;
      const dy = scene.py - y;
      const dist = Math.hypot(dx, dy);
      if (!(dist < 24 && dx * fx + dy * fy > -6)) return;
      if (d && d.phase === "fight" && d.opp === from) return takeHit(d, dx, dy, dist);
      if (d && (d.phase === "count" || d.phase === "fight")) return; // nobody else can interfere with a duel
      // sparring: a friendly tap and a little shove, nothing more
      scene.nudge((dx / (dist || 1)) * 8, (dy / (dist || 1)) * 8);
      net.emit("tapped", { by: from });
    } else if (ev === "tapped" && data.by === me) {
      setTaps((n) => n + 1);
      sfx.hit();
    } else if (ev === "duel-offer" && data.to === me) {
      if (busy()) return void respondDuel(String(data.id), false).then(() => net.emit("duel-decline", { id: data.id }));
      // check the challenge really exists before showing it
      getDuel(String(data.id)).then((r) => r && r.opponent === me && r.challenger === from && r.status === "pending" && !busy() && offered(r));
    } else if (!d || data.id !== d.id) return;
    else if (ev === "duel-accept" && d.phase === "asking") begin(d);
    else if (ev === "duel-decline" && d.phase === "asking") setDuel({ ...d, phase: "off", note: `${d.oppName} said no thanks this time.` });
    else if (ev === "duel-hp" && d.phase === "fight") setDuel({ ...d, oppHp: Math.max(0, Number(data.hp) || 0) });
    else if (ev === "duel-ko" && d.phase === "fight") win(d);
    else if (ev === "duel-cancel" && busy()) setDuel({ ...d, phase: "off", note: "The duel was called off. Nobody pays." });
  };
  const handleRef = useRef(handle);
  handleRef.current = handle;
  const rowRef = useRef(onRow);
  rowRef.current = onRow;

  const net = useRoomNet({
    topic: `arena:${host}`,
    scene,
    me: { id: me, name: profile.display_name, look: shareLook(look) },
    look,
    hidden: friends.hidden,
    onEvent: (ev, data, from) => handleRef.current(ev, data, from),
  });

  // challenges and results also arrive from the server, in case a message was missed
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    const ch = sb
      .channel(`duels:${me}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "duels", filter: `opponent=eq.${me}` }, (p) => rowRef.current(p.new as DuelRow))
      .on("postgres_changes", { event: "*", schema: "public", table: "duels", filter: `challenger=eq.${me}` }, (p) => rowRef.current(p.new as DuelRow))
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [me]);

  // if the other player leaves mid-duel, it's off and nobody pays
  useEffect(() => {
    const d = duelRef.current;
    if (!d || !busy() || d.phase === "invited") return;
    if (net.status === "live" && !net.peers.some((p) => p.id === d.opp) && Date.now() - d.at > 1500) callOff(d, `${d.oppName} left the arena. The duel is off, nobody pays.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [net.peers, net.status]);

  const challenge = async (opp: string, stake: number) => {
    setStaking(null);
    setMenu(null);
    if (busy()) return setNote("Finish your current duel first.");
    const r = await challengeDuel(opp, stake);
    if (r.error || !r.id) return setNote(r.error ?? "Couldn't send the challenge.");
    setDuel({ id: r.id, opp, oppName: nameOf(opp), stake, mine: "challenger", phase: "asking", myHp: DUEL_HP, oppHp: DUEL_HP, at: Date.now() });
    net.emit("duel-offer", { id: r.id, to: opp, stake });
  };

  const answer = async (yes: boolean) => {
    const d = duelRef.current;
    if (!d) return;
    if (yes && crystals < d.stake) return setNote(`You need ${d.stake} ◆ to accept this duel.`);
    const res = await respondDuel(d.id, yes);
    if (yes && res === "accepted") {
      net.emit("duel-accept", { id: d.id });
      begin(d);
    } else {
      net.emit("duel-decline", { id: d.id });
      setDuel(null);
      if (yes) setNote(res === "not_pending" ? "That challenge isn't open any more." : res);
    }
  };

  // ---------------------------------------------------------------- the loop
  const step = (dt: number) => {
    const d = duelRef.current;
    const frozen = d?.phase === "count";
    scene.update(dt, frozen ? { x: 0, y: 0 } : input.move);
    const swing = input.takeAttack() || attackQ.current;
    attackQ.current = false;
    if (swing && !frozen && scene.attack()) net.emit("swing", { x: Math.round(scene.px), y: Math.round(scene.py), dir: scene.dir });
    if (d?.phase === "count" && Date.now() - d.at > 3000) {
      setDuel({ ...d, phase: "fight", at: Date.now() });
      sfx.gem();
    } else if (d?.phase === "fight" && Date.now() - d.at > DUEL_MS && d.mine === "challenger") callOff(d, "Time's up! It's a draw, so nobody pays. Great duel!");
    tick((n) => (n + 1) % 1000);
  };

  if (!art) return <ArtLoading label="The Training Arena" />;

  const here = net.peers.length + 1;
  const menuName = menu ? nameOf(menu) : "";
  const rel = menu ? friends.relation(menu) : "none";
  const inArena = social.online.filter((o) => o.world === "arena" && friends.relation(o.user_id) === "friend");
  const countdown = duel?.phase === "count" ? Math.max(1, 3 - Math.floor((Date.now() - duel.at) / 1000)) : 0;
  const fightJustStarted = duel?.phase === "fight" && Date.now() - duel.at < 900;
  const chip = "flex min-h-[40px] items-center border-4 border-black px-2 font-pixel text-sm text-black shadow-[3px_3px_0_#000]";
  const bar = (hp: number, col: string) => (
    <span className="h-3 w-24 border-2 border-black bg-[#5c4c64]">
      <span className="block h-full" style={{ width: `${(100 * hp) / DUEL_HP}%`, background: col }} />
    </span>
  );

  return (
    <div className="fixed inset-0 select-none overflow-hidden bg-[#2a1810]" style={{ touchAction: "none", height: "100dvh" }}>
      <h1 className="sr-only">Training Arena, {hostName.toLowerCase()} arena</h1>
      <GameStage
        input={input}
        frozen={!!menu || !!staking}
        update={step}
        draw={(c, W, H, t) => scene.draw(c, W, H, t)}
        onAction={() => (attackQ.current = true)}
        onPoint={(x, y) => {
          const who = scene.remoteAt(x, y);
          if (who) setMenu(who);
        }}
        cover={{ w: scene.def.cols * 16, h: scene.def.rows * 16, minW: 200 }}
        label={`The Training Arena. ${here} ${here === 1 ? "person" : "people"} here. Walk with the arrow keys, swing with Space.`}
      />
      <BubbleLayer scene={scene} onTap={(id) => setMenu(id)} />

      {/* top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-2" style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}>
        <div className="pointer-events-auto flex flex-wrap gap-2">
          <HudButton onClick={() => router.push("/hub")} label="Back to the map">◀</HudButton>
          <span className={`${chip} bg-[#fcc838]`}>⚔ {hostName} arena</span>
          <HudButton onClick={() => setArenas(true)}>Arenas</HudButton>
        </div>
        <div className="pointer-events-auto flex flex-wrap gap-2">
          <span className={`${chip} bg-white`} aria-label={`${crystals} diamonds`}>
            <span className="text-[#a8105c]">◆</span>&nbsp;{crystals}
          </span>
          <span className={`${chip} bg-white`} title="Friendly taps you landed, and dummy rounds cleared">
            🤝 {taps} · 🎯 {rounds}
          </span>
          <span className={`${chip} bg-white`}>
            {net.status === "live" ? "🟢" : net.status === "error" ? "🔴" : "⚪"} {here}
          </span>
          <HudButton onClick={() => social.openFriends()} label="Friends">👥</HudButton>
        </div>
      </div>
      {net.status === "error" && <p className="absolute inset-x-0 top-16 z-20 mx-auto w-fit border-4 border-black bg-white px-3 py-1 text-sm text-black">Couldn&apos;t connect to the arena. The server may need the arena update.</p>}

      {/* the duel scoreboard */}
      {duel && (duel.phase === "count" || duel.phase === "fight") && (
        <div className="pointer-events-none absolute inset-x-0 top-16 z-20 mx-auto flex w-fit items-center gap-3 border-4 border-black bg-[#fcf0c8] px-3 py-1 text-black shadow-[3px_3px_0_#000]" aria-live="polite">
          <span className="font-pixel text-sm">You</span>
          {bar(duel.myHp, "#f04060")}
          <span className="font-pixel text-sm">{duel.stake ? `${duel.stake} ◆` : "friendly"}</span>
          {bar(duel.oppHp, "#3c7cf0")}
          <span className="font-pixel text-sm">{duel.oppName}</span>
        </div>
      )}
      {countdown > 0 && <p className="title-outline pointer-events-none absolute inset-0 z-20 flex items-center justify-center font-pixel text-8xl">{countdown}</p>}
      {fightJustStarted && <p className="title-outline pointer-events-none absolute inset-0 z-20 flex items-center justify-center font-pixel text-7xl">FIGHT!</p>}
      {duel?.phase === "asking" && (
        <p className="absolute inset-x-0 top-16 z-20 mx-auto flex w-fit items-center gap-2 border-4 border-black bg-white px-3 py-1 text-sm text-black shadow-[3px_3px_0_#000]">
          Waiting for {duel.oppName} to answer...
          <button className="underline" onClick={() => callOff(duel, "You withdrew the challenge.")}>withdraw</button>
        </p>
      )}

      {note && <p className="absolute inset-x-0 bottom-28 z-30 mx-auto w-fit max-w-[90%] border-4 border-black bg-white px-3 py-1 text-center text-sm text-black shadow-[3px_3px_0_#000]" aria-live="polite">{note}</p>}

      <TouchControls input={input} actionLabel="⚔" />

      {/* an incoming challenge */}
      {duel?.phase === "invited" && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-3" role="alertdialog" aria-modal="true" aria-label="A duel challenge">
          <div className="pixel-panel w-full max-w-sm space-y-3 p-4 text-center">
            <p className="font-pixel text-2xl">⚔ A challenge!</p>
            <p>
              <b>{duel.oppName}</b> challenges you to a duel {duel.stake ? <>for <b>{duel.stake} ◆</b>. The winner takes it.</> : <>, just for fun (no diamonds).</>}
            </p>
            {duel.stake > crystals && <p className="text-sm text-[#a8105c]">You have {crystals} ◆, so you can&apos;t accept this one.</p>}
            <div className="flex justify-center gap-2">
              <button className="pixel-btn pixel-btn-primary" disabled={duel.stake > crystals} onClick={() => answer(true)} autoFocus>Accept</button>
              <button className="pixel-btn" onClick={() => answer(false)}>No thanks</button>
            </div>
          </div>
        </div>
      )}

      {/* the result */}
      {duel && (duel.phase === "won" || duel.phase === "lost" || duel.phase === "off") && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label="Duel result">
          <div className="pixel-panel w-full max-w-sm space-y-3 p-4 text-center">
            {duel.phase === "won" && (
              <>
                <p className="title-outline font-pixel text-4xl">🏆 You won!</p>
                <p>{duel.prize ? <>You won <b>{duel.prize} ◆</b> from {duel.oppName}.</> : `A friendly win against ${duel.oppName}.`} Give them a bow, it was a good duel!</p>
              </>
            )}
            {duel.phase === "lost" && (
              <>
                <p className="title-outline font-pixel text-4xl">Good duel!</p>
                <p>{duel.oppName} won this one{duel.prize ? <>, so <b>{duel.prize} ◆</b> went to them</> : ""}. Every duel is practice. Try again any time!</p>
              </>
            )}
            {duel.phase === "off" && <p>{duel.note}</p>}
            <button className="pixel-btn pixel-btn-primary" autoFocus onClick={() => setDuel(null)}>OK</button>
          </div>
        </div>
      )}

      {/* someone's options */}
      {menu && !staking && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label={`Options for ${menuName}`}>
          <div className="pixel-panel w-full max-w-sm space-y-2 p-4">
            <p className="font-pixel text-lg">{menuName}</p>
            {rel === "friend" ? (
              <button className="pixel-btn pixel-btn-gold w-full justify-center" disabled={busy()} onClick={() => setStaking(menu)}>
                ⚔ Challenge to a duel
              </button>
            ) : rel === "none" ? (
              <button className="pixel-btn pixel-btn-gold w-full justify-center" onClick={async () => (setNote((await friends.request(menu)) ?? `Friend request sent to ${menuName}.`), setMenu(null))}>
                Add friend
              </button>
            ) : (
              <p className="text-sm">You can duel once you&apos;re friends.</p>
            )}
            <button className="pixel-btn w-full justify-center" onClick={async () => (setNote((await friends.report(menu, "chamber", "Reported from the Training Arena")) ?? "Thanks. Your report was sent."), setMenu(null))}>
              🚩 Report
            </button>
            <button className="pixel-btn w-full justify-center" onClick={async () => (scene.removeRemote(menu), setNote((await friends.block(menu)) ?? `${menuName} is blocked.`), setMenu(null))}>
              ⛔ Block
            </button>
            <button className="w-full text-sm underline" onClick={() => setMenu(null)}>Cancel</button>
          </div>
        </div>
      )}

      {/* choosing the stake */}
      {staking && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label="Choose the stake">
          <div className="pixel-panel w-full max-w-sm space-y-2 p-4">
            <p className="font-pixel text-lg">Duel {nameOf(staking)}</p>
            <p className="text-sm">The winner takes the stake from the loser. {nameOf(staking)} has to agree first. You have {crystals} ◆.</p>
            {DUEL_STAKES.map((s) => (
              <button key={s} className={`pixel-btn w-full justify-center ${s === 0 ? "pixel-btn-primary" : ""}`} disabled={s > crystals} onClick={() => challenge(staking, s)}>
                {s === 0 ? "🤝 Friendly duel (no diamonds)" : `◆ ${s} diamonds`}
              </button>
            ))}
            <button className="w-full text-sm underline" onClick={() => (setStaking(null), setMenu(null))}>Cancel</button>
          </div>
        </div>
      )}

      {/* pick an arena: yours, or a friend's who's training now */}
      {arenas && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label="Arenas">
          <div className="pixel-panel w-full max-w-sm space-y-2 p-4">
            <p className="font-pixel text-lg">Arenas</p>
            <button className="pixel-btn w-full justify-center" onClick={() => (setArenas(false), router.push("/arena"))}>
              🏟 Your arena
            </button>
            {inArena.length === 0 && <p className="text-sm">No friends are in an arena right now. Invite one from 👥 Friends with &quot;Train together&quot;.</p>}
            {inArena.map((o) => (
              <button key={o.user_id} className="pixel-btn w-full justify-center" onClick={() => (setArenas(false), router.push(`/arena?host=${o.user_id}`))}>
                ⚔ {o.name}&apos;s arena
              </button>
            ))}
            <button className="w-full text-sm underline" onClick={() => setArenas(false)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
