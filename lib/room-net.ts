"use client";

// Live rooms: everyone in the same private Realtime channel sees each other walk around and talk.
// Used by the Chamber rooms and by friends playing together. Only a name, look and position are sent.

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { Dir, Look } from "@/game/assets/paperdoll";
import type { RoomScene } from "@/game/scenes/room";
import { getSupabase } from "@/lib/supabase/client";

export interface NetMe {
  id: string;
  name: string;
  look: Partial<Look>;
}

interface PosMsg {
  id: string;
  name: string;
  look: Look;
  x: number;
  y: number;
  dir: Dir;
}

export type NetStatus = "off" | "joining" | "live" | "error";

/** Anything that can host other players: has a position, and takes theirs. */
export interface NetScene {
  px: number;
  py: number;
  dir: Dir;
  remotes: Map<string, unknown>;
  setRemote: RoomScene["setRemote"];
  removeRemote: RoomScene["removeRemote"];
  say: RoomScene["say"];
}

export function useRoomNet(opts: {
  topic: string | null;
  scene: NetScene | null;
  me: NetMe | null;
  look: Look;
  hidden?: string[];
  onSay?: (from: string, text: string) => void;
  onEvent?: (event: string, payload: Record<string, unknown>, from: string) => void;
}) {
  const { topic, scene, me } = opts;
  const [status, setStatus] = useState<NetStatus>("off");
  const [peers, setPeers] = useState<{ id: string; name: string; look: Partial<Look> }[]>([]);
  const chRef = useRef<RealtimeChannel | null>(null);
  const cb = useRef(opts);
  cb.current = opts;

  useEffect(() => {
    const sb = getSupabase();
    if (!sb || !topic || !scene || !me) return setStatus("off");
    setStatus("joining");
    const ch = sb.channel(topic, { config: { private: true, presence: { key: me.id }, broadcast: { self: false } } });
    chRef.current = ch;
    const hidden = () => cb.current.hidden ?? [];

    ch.on("presence", { event: "sync" }, () => {
      const st = ch.presenceState<{ id: string; name: string; look: Partial<Look> }>();
      const list = Object.values(st)
        .flat()
        .filter((p) => p.id && p.id !== me.id && !hidden().includes(p.id));
      const ids = new Set(list.map((p) => p.id));
      // anyone who left disappears from the room
      for (const r of [...scene.remotes.keys()]) if (!ids.has(r)) scene.removeRemote(r);
      setPeers(list.map((p) => ({ id: p.id, name: p.name, look: p.look })));
    })
      .on("broadcast", { event: "pos" }, ({ payload }) => {
        const p = payload as PosMsg;
        if (!p?.id || p.id === me.id || hidden().includes(p.id)) return;
        scene.setRemote({ id: p.id, name: String(p.name).slice(0, 20), look: p.look, x: Number(p.x), y: Number(p.y), dir: p.dir });
      })
      .on("broadcast", { event: "say" }, ({ payload }) => {
        const p = payload as { id: string; text: string };
        if (!p?.id || hidden().includes(p.id)) return;
        const text = String(p.text).slice(0, 280);
        scene.say(p.id, text);
        cb.current.onSay?.(p.id, text);
      })
      .on("broadcast", { event: "ev" }, ({ payload }) => {
        const p = payload as { id: string; event: string; data: Record<string, unknown> };
        if (!p?.id || hidden().includes(p.id)) return;
        cb.current.onEvent?.(p.event, p.data ?? {}, p.id);
      })
      .subscribe(async (s) => {
        if (s === "SUBSCRIBED") {
          setStatus("live");
          await ch.track({ id: me.id, name: me.name, look: me.look });
        } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") setStatus("error");
      });

    // send my position about 8 times a second while moving, and every 2 seconds when still
    let last = { x: -1, y: -1, dir: "", at: 0 };
    const tick = setInterval(() => {
      if (ch.state !== "joined") return;
      const now = Date.now();
      const moved = Math.abs(scene.px - last.x) > 0.5 || Math.abs(scene.py - last.y) > 0.5 || scene.dir !== last.dir;
      if (!moved && now - last.at < 2000) return;
      last = { x: scene.px, y: scene.py, dir: scene.dir, at: now };
      ch.send({ type: "broadcast", event: "pos", payload: { id: me.id, name: me.name, look: cb.current.look, x: Math.round(scene.px), y: Math.round(scene.py), dir: scene.dir } });
    }, 125);

    return () => {
      clearInterval(tick);
      sb.removeChannel(ch);
      chRef.current = null;
      setStatus("off");
      setPeers([]);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic, scene, me?.id, me?.name]);

  /** A chat message that isn't stored (private rooms and parties). */
  const say = useCallback(
    (text: string) => {
      if (!me) return;
      scene?.say(me.id, text);
      chRef.current?.send({ type: "broadcast", event: "say", payload: { id: me.id, text } });
    },
    [me, scene],
  );

  /** A game event for the other players (party play). */
  const emit = useCallback(
    (event: string, data: Record<string, unknown>) => {
      if (!me) return;
      chRef.current?.send({ type: "broadcast", event: "ev", payload: { id: me.id, event, data } });
    },
    [me],
  );

  return { status, peers, say, emit };
}
