"use client";

// The Discussion Chamber: cosy rooms where signed-in players walk around as their heroes and chat.
// Public rooms (Lounge, Victory Hall, Tips Corner) keep their messages so they can be moderated and
// reported. A friend's private room is live only: nothing is stored.

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { GameStage, HudButton, TouchControls } from "@/components/game/GameStage";
import { BubbleLayer } from "@/components/game/BubbleLayer";
import { ArtLoading } from "@/components/game/ArtLoading";
import { PageShell } from "@/components/ui/TopBar";
import { useSocial } from "@/components/social/SocialProvider";
import { DEFAULT_LOOK, type Look } from "@/game/assets/paperdoll";
import { Input } from "@/game/engine/input";
import { artReady, loadArt } from "@/game/engine/art";
import { RoomScene } from "@/game/scenes/room";
import { CHAMBER_ROOMS, chamberRoom, type ChamberRoomId } from "@/content/chamber";
import { effectiveLook, gearFrom } from "@/lib/state";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { checkText, dmTopic, shareLook, useFriends } from "@/lib/social";
import { useRoomNet } from "@/lib/room-net";
import { CallPanel, useCall, useVoiceNote, useVoiceNoteInbox } from "@/components/social/Call";

interface Msg {
  id: string;
  user_id: string;
  display_name: string;
  body: string;
  created_at: string;
  local?: boolean;
  /** a voice note (private rooms only, kept in memory for this visit) */
  audio?: string;
  secs?: number;
}

const RULES_KEY = "qw-chamber-rules";

export default function ChamberPage() {
  return (
    <Suspense fallback={null}>
      <Chamber />
    </Suspense>
  );
}

function Chamber() {
  const { ready } = useGame();
  const social = useSocial();
  const params = useSearchParams();
  const withId = params.get("with");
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
      <h1 className="title-outline font-pixel text-4xl">💬 Discussion Chamber</h1>
      <p className="mt-1 font-pixel text-sm text-white [text-shadow:2px_2px_0_#000]">A cosy hall where adventurers meet, walk around and chat.</p>
      <div className="pixel-panel mt-4 space-y-3 p-4">{body}</div>
    </PageShell>
  );

  if (!supabaseConfigured) return gate(<p>The Chamber needs the online server, which isn&apos;t switched on for this copy of Main Quest. Single-player adventures work without it.</p>);
  if (!social.enabled)
    return gate(
      <>
        <p className="font-bold">Log in to join the Chamber.</p>
        <p className="text-sm">So everyone stays safe, only signed-in players can come in.</p>
        <Link href="/login" className="pixel-btn pixel-btn-primary">Log in</Link>
      </>,
    );
  if (social.profileLoading) return gate(<p className="font-pixel">Loading...</p>);
  if (!social.profile)
    return gate(
      <>
        <p className="font-bold">First, pick a display name.</p>
        <p className="text-sm">Other players will see your name and your hero, nothing else.</p>
        <button className="pixel-btn pixel-btn-primary" onClick={() => social.openFriends()}>Choose a name</button>
      </>,
    );
  if (!agreed)
    return gate(
      <>
        <h2 className="font-pixel text-xl">Chamber rules</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Be kind. Everyone here is working on something.</li>
          <li>Don&apos;t share personal details: real names, addresses, schools, phone numbers, emails, usernames or links.</li>
          <li>Talk about the game, wins and tips, not anyone&apos;s private struggles.</li>
          <li>Tap anyone&apos;s name to report or block them. Three reports hide a message automatically.</li>
          <li>The Chamber isn&apos;t crisis support. If you need help now, see the <Link href="/support" className="underline">Support page</Link>.</li>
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
          I agree, enter the Chamber
        </button>
      </>,
    );

  return <ChamberRoom withId={withId} />;
}

function ChamberRoom({ withId }: { withId: string | null }) {
  const { state } = useGame();
  const social = useSocial();
  const friends = useFriends();
  const router = useRouter();
  const input = useMemo(() => new Input(), []);
  const [room, setRoom] = useState<Exclude<ChamberRoomId, "private">>("lobby");
  const [art, setArt] = useState(artReady());
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const me = social.userId!;
  const profile = social.profile!;
  const look: Look = state.avatar ? effectiveLook(state) : DEFAULT_LOOK;
  const isPrivate = !!withId && friends.relation(withId) === "friend";
  const friendName = withId ? friends.people[withId]?.display_name ?? "your friend" : "";
  const roomId: ChamberRoomId = isPrivate ? "private" : room;
  const topic = isPrivate ? dmTopic(me, withId!) : `chamber:${room}`;
  const hidden = friends.hidden;

  useEffect(() => {
    if (!art) loadArt().then(() => setArt(true), () => setArt(true));
  }, [art]);

  const scene = useMemo(() => {
    const s = new RoomScene({ def: chamberRoom(roomId), look, gear: gearFrom(state), still: state.settings.reducedMotion, intensity: "standard", onTarget: () => undefined });
    s.myId = me;
    s.myName = profile.display_name;
    s.py = (s.def.rows - 2) * 16 + 10;
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, me]);

  const net = useRoomNet({
    topic,
    scene,
    me: { id: me, name: profile.display_name, look: shareLook(look) },
    look,
    hidden,
    onSay: (from, text) => {
      if (!isPrivate) return;
      setMsgs((m) => [...m.slice(-59), { id: `${Date.now()}-${from}`, user_id: from, display_name: friendName, body: text, created_at: new Date().toISOString(), local: true }]);
    },
    onEvent: (event, data, from) => {
      // calls and voice notes only ever come from the friend whose private room this is
      if (!isPrivate || from !== withId) return;
      if (event.startsWith("call-")) call.onSignal(event, data);
      else if (event === "vn") voiceInbox(data, from);
    },
  });

  const call = useCall(net.emit, setNote);
  const addVoiceNote = (url: string, secs: number, from: string, name: string) =>
    setMsgs((m) => [...m.slice(-59), { id: `${Date.now()}-vn-${from}`, user_id: from, display_name: name, body: "🎤 Voice note", audio: url, secs, created_at: new Date().toISOString(), local: true }]);
  const voice = useVoiceNote(net.emit, (url, secs) => addVoiceNote(url, secs, me, profile.display_name), setNote);
  const voiceInbox = useVoiceNoteInbox((url, secs, from) => {
    addVoiceNote(url, secs, from, friendName);
    scene.say(from, "🎤 sent a voice note");
    setLogOpen(true);
  });
  const friendHere = isPrivate && net.peers.some((p) => p.id === withId);

  // public rooms: stored messages, live
  useEffect(() => {
    setMsgs([]);
    if (isPrivate) return;
    const sb = getSupabase();
    if (!sb) return;
    let alive = true;
    sb.from("chamber_messages")
      .select("id,user_id,display_name,body,created_at")
      .eq("room", room)
      .order("created_at", { ascending: false })
      .limit(40)
      .then(({ data }) => alive && setMsgs(((data as Msg[]) ?? []).reverse()));
    const ch = sb
      .channel(`chamber-msgs-${room}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chamber_messages", filter: `room=eq.${room}` }, (p) => {
        const m = p.new as Msg;
        if (hidden.includes(m.user_id)) return;
        scene.say(m.user_id, m.body);
        setMsgs((list) => (list.some((x) => x.id === m.id) ? list : [...list.slice(-59), m]));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "chamber_messages" }, (p) => setMsgs((list) => list.filter((x) => x.id !== (p.old as Msg).id)))
      .subscribe();
    return () => {
      alive = false;
      sb.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, isPrivate, scene]);

  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), 3500);
    return () => clearTimeout(id);
  }, [note]);

  const send = async () => {
    const problem = checkText(draft);
    if (problem) return setNote(problem);
    const text = draft.trim();
    setDraft("");
    if (isPrivate) {
      net.say(text);
      setMsgs((m) => [...m.slice(-59), { id: `${Date.now()}-me`, user_id: me, display_name: profile.display_name, body: text, created_at: new Date().toISOString(), local: true }]);
      return;
    }
    scene.say(me, text);
    const { error } = await getSupabase()!.from("chamber_messages").insert({ user_id: me, display_name: profile.display_name, room, body: text });
    if (error) setNote(error.message.includes("wait") ? "Please wait a moment before sending another message." : error.message);
  };

  const reportMsg = async (m: Msg) => {
    const sb = getSupabase()!;
    if (m.local) {
      const err = await friends.report(m.user_id, "dm", "Reported from a private room", m.body);
      return setNote(err ?? "Thanks, that message was reported. You can also block them.");
    }
    const { error } = await sb.from("chamber_reports").insert({ message_id: m.id, reporter_id: me, reason: "Reported from the Chamber" });
    setNote(error ? "You've already reported that message." : "Thanks, the message was reported. Moderators will take a look.");
  };

  if (!art) return <ArtLoading label="The Chamber" />;

  const here = net.peers.length + 1;
  const menuName = menu ? scene.remotes.get(menu)?.name ?? "Player" : "";
  const rel = menu ? friends.relation(menu) : "none";

  return (
    <div className="fixed inset-0 select-none overflow-hidden bg-[#2a1810]" style={{ touchAction: "none", height: "100dvh" }}>
      <h1 className="sr-only">Discussion Chamber, {isPrivate ? `private room with ${friendName}` : CHAMBER_ROOMS.find((r) => r.id === room)?.label}</h1>
      <GameStage
        input={input}
        frozen={!!menu}
        update={(dt) => scene.update(dt, input.move)}
        draw={(c, W, H, t) => scene.draw(c, W, H, t)}
        onAction={() => undefined}
        onPoint={(x, y) => {
          const who = scene.remoteAt(x, y);
          if (who) setMenu(who);
          else scene.clickAt(x, y, (tg) => tg.type === "exit" && router.push("/hub"));
        }}
        cover={{ w: scene.def.cols * 16, h: scene.def.rows * 16, minW: 180 }}
        label={`The ${isPrivate ? "private room" : "Chamber"}. ${here} ${here === 1 ? "person" : "people"} here. Walk with the arrow keys; chat with the box at the bottom.`}
      />
      <BubbleLayer scene={scene} onTap={(id) => setMenu(id)} />

      {/* top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-2" style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}>
        <div className="pointer-events-auto flex flex-wrap gap-2">
          <HudButton onClick={() => router.push("/hub")} label="Back to the map">◀</HudButton>
          {isPrivate ? (
            <>
              <span className="flex min-h-[40px] items-center border-4 border-black bg-[#f4d8e4] px-2 font-pixel text-sm text-black shadow-[3px_3px_0_#000]">🔒 Private room with {friendName}</span>
              <HudButton onClick={() => (friendHere ? call.start(false) : setNote(`${friendName} needs to be in this room to call.`))} label={`Voice call ${friendName}`} disabled={call.phase !== "idle"}>
                📞<span className="hidden sm:inline">&nbsp;Call</span>
              </HudButton>
              <HudButton onClick={() => (friendHere ? call.start(true) : setNote(`${friendName} needs to be in this room to video call.`))} label={`Video call ${friendName}`} disabled={call.phase !== "idle"}>
                📹<span className="hidden sm:inline">&nbsp;Video</span>
              </HudButton>
              <HudButton onClick={() => router.push("/chamber")}>Lounge</HudButton>
            </>
          ) : (
            CHAMBER_ROOMS.map((r) => (
              <button key={r.id} onClick={() => setRoom(r.id)} aria-pressed={room === r.id} title={r.desc} className={`min-h-[40px] border-4 border-black px-2 font-pixel text-sm shadow-[3px_3px_0_#000] ${room === r.id ? "bg-[#fcc838] text-black" : "bg-white text-black"}`}>
                {r.label}
              </button>
            ))
          )}
        </div>
        <div className="pointer-events-auto flex gap-2">
          <span className="flex min-h-[40px] items-center border-4 border-black bg-white px-2 font-pixel text-sm text-black shadow-[3px_3px_0_#000]" aria-label={`${here} here`}>
            {net.status === "live" ? "🟢" : net.status === "error" ? "🔴" : "⚪"} {here}
          </span>
          <HudButton onClick={() => social.openFriends()} label="Friends">👥</HudButton>
          <HudButton onClick={() => setLogOpen((o) => !o)} label="Chat log">📜</HudButton>
        </div>
      </div>
      {net.status === "error" && <p className="absolute inset-x-0 top-16 z-20 mx-auto w-fit border-4 border-black bg-white px-3 py-1 text-sm text-black">Couldn&apos;t connect to the room. The server may need the latest update.</p>}

      {/* chat log (also what screen readers follow) */}
      <aside className={`absolute bottom-20 right-2 top-16 z-30 w-[min(92vw,340px)] flex-col border-4 border-black bg-[#fcf0c8] p-2 text-black shadow-[4px_4px_0_#000] ${logOpen ? "flex" : "sr-only"}`} aria-label="Chat log">
        <div className="flex items-center justify-between">
          <p className="font-pixel">📜 Chat</p>
          <button className="font-pixel" onClick={() => setLogOpen(false)} aria-label="Close the chat log">✕</button>
        </div>
        <ul className="mt-1 flex-1 space-y-1 overflow-y-auto text-sm" aria-live="polite">
          {msgs.length === 0 && <li className="text-black/60">No messages yet. Say hello!</li>}
          {msgs.map((m) => (
            <li key={m.id} className="border-2 border-black bg-white p-1">
              <span className="font-bold">{m.display_name}</span>: <span className="break-words">{m.body}</span>
              {m.audio && (
                <span className="mt-1 flex items-center gap-1">
                  <audio controls src={m.audio} preload="metadata" className="h-8 min-w-0 flex-1" aria-label={`Voice note from ${m.display_name}, ${m.secs ?? 0} seconds`} />
                  <span className="text-xs text-black/70">{m.secs ?? 0}s</span>
                </span>
              )}
              <span className="ml-1 text-xs">
                {m.user_id === me ? (
                  !m.local && <button className="underline" onClick={() => getSupabase()?.from("chamber_messages").delete().eq("id", m.id)}>delete</button>
                ) : (
                  <button className="underline" onClick={() => reportMsg(m)}>report</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      </aside>

      {note && <p className="absolute inset-x-0 bottom-20 z-30 mx-auto w-fit max-w-[90%] border-4 border-black bg-white px-3 py-1 text-center text-sm text-black shadow-[3px_3px_0_#000]" aria-live="polite">{note}</p>}

      {/* chat bar */}
      <form
        className="absolute inset-x-2 z-30 mx-auto flex max-w-xl gap-2"
        style={{ bottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {voice.recording ? (
          <>
            <p className="flex min-w-0 flex-1 items-center gap-2 border-4 border-black bg-white px-3 py-2 text-base text-black shadow-[3px_3px_0_#000]" aria-live="polite">
              <span className="animate-pulse text-[#d82800]" aria-hidden>●</span> Recording {voice.secs}s / {voice.max}s
            </p>
            <button type="button" className="pixel-btn" onClick={voice.cancel} aria-label="Cancel the voice note">✕</button>
            <button type="button" className="pixel-btn pixel-btn-primary" onClick={voice.send}>Send 🎤</button>
          </>
        ) : (
          <>
        <label className="sr-only" htmlFor="chat">Message</label>
        <input id="chat" className="min-w-0 flex-1 border-4 border-black bg-white px-3 py-2 text-base text-black shadow-[3px_3px_0_#000]" value={draft} maxLength={280} onChange={(e) => setDraft(e.target.value)} placeholder={isPrivate ? `Say something to ${friendName}...` : "Say something kind..."} autoComplete="off" />
        {isPrivate && (
          <button type="button" className="pixel-btn" onClick={() => (friendHere ? voice.start() : setNote(`${friendName} needs to be in this room to get a voice note.`))} aria-label="Record a voice note" title="Voice note">
            🎤
          </button>
        )}
        <button className="pixel-btn pixel-btn-primary" type="submit">Send</button>
          </>
        )}
      </form>

      {isPrivate && <CallPanel call={call} friendName={friendName} />}

      <TouchControls input={input} actionLabel={null} />

      {menu && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label={`Options for ${menuName}`}>
          <div className="pixel-panel w-full max-w-sm space-y-2 p-4">
            <p className="font-pixel text-lg">{menuName}</p>
            {rel === "none" && (
              <button className="pixel-btn pixel-btn-gold w-full justify-center" onClick={async () => (setNote((await friends.request(menu)) ?? `Friend request sent to ${menuName}.`), setMenu(null))}>
                Add friend
              </button>
            )}
            {rel === "outgoing" && <p className="text-sm">Friend request sent.</p>}
            {rel === "incoming" && <p className="text-sm">{menuName} wants to be friends. Answer in 👥 Friends.</p>}
            {rel === "friend" && (
              <Link href={`/chamber?with=${menu}`} className="pixel-btn w-full justify-center" onClick={() => setMenu(null)}>
                🔒 Private room
              </Link>
            )}
            <button className="pixel-btn w-full justify-center" onClick={async () => (setNote((await friends.report(menu, "chamber", "Reported from the Chamber")) ?? "Thanks. Your report was sent."), setMenu(null))}>
              🚩 Report
            </button>
            <button className="pixel-btn w-full justify-center" onClick={async () => (scene.removeRemote(menu), setNote((await friends.block(menu)) ?? `${menuName} is blocked. You won't see each other any more.`), setMenu(null))}>
              ⛔ Block
            </button>
            <button className="w-full text-sm underline" onClick={() => setMenu(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
