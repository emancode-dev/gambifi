"use client";

// Friends and playing together (Supabase). Everything here needs sign-in, and Row Level Security on the
// server decides what each player can see (see supabase/migrations/20261116000000_social.sql).
// Only a display name, the avatar look and the current world are ever shared with other players.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { Look } from "@/game/assets/paperdoll";
import { getSupabase } from "@/lib/supabase/client";
import { useAuth } from "@/lib/auth";

export interface PublicProfile {
  user_id: string;
  display_name: string;
  look: Partial<Look>;
  open_to_friends: boolean;
}

export interface Friendship {
  id: string;
  requester: string;
  addressee: string;
  status: "pending" | "accepted";
}

export interface Invite {
  id: string;
  party_id: string;
  from_user: string;
  to_user: string;
  status: "pending" | "accepted" | "declined";
  created_at: string;
}

/** Someone online right now (shared over presence by players who are open to friends). */
export interface OnlinePlayer {
  user_id: string;
  name: string;
  look: Partial<Look>;
  world: string | null;
}

// ---------------------------------------------------------------- names and messages
const BLOCKED_WORDS = ["idiot", "stupid", "loser", "hate you", "kill yourself", "kys", "shut up", "dumb", "ugly"];
const CONTACT = /([\w.+-]+@[\w-]+\.[\w.]+)|(\+?\d[\d\s().-]{7,}\d)|(https?:\/\/)|(www\.)|(\b(insta|snap|discord|whatsapp|tiktok)\b)/i;

/** Kind words only, and no contact details or links. Returns a reason when the text isn't okay. */
export function checkText(body: string, max = 280): string | null {
  const t = body.trim();
  if (!t) return "Write something first.";
  if (t.length > max) return `Keep it under ${max} characters.`;
  if (CONTACT.test(t)) return "For everyone's safety, please don't share contact details, usernames or links.";
  if (BLOCKED_WORDS.some((w) => t.toLowerCase().includes(w))) return "Let's keep it kind. Try saying it another way.";
  return null;
}

export function checkName(name: string): string | null {
  const t = name.trim();
  if (t.length < 2 || t.length > 20) return "Names are 2 to 20 characters.";
  if (!/^[A-Za-z0-9 _.-]+$/.test(t)) return "Use letters, numbers, spaces, dots, dashes or underscores.";
  return checkText(t, 20);
}

/** Channel name for two friends' private room: ids sorted, so both players land in the same one. */
export function dmTopic(a: string, b: string) {
  return a < b ? `dm:${a}:${b}` : `dm:${b}:${a}`;
}

/** Keep only the parts of a look other players need to draw you. */
export function shareLook(look: Look): Partial<Look> {
  const { skin, hair, hairColor, eyes, outfitStyle, outfit, accessory, cape } = look;
  return { skin, hair, hairColor, eyes, outfitStyle, outfit, accessory, cape };
}

function errorText(e: { message: string } | null, rls = "That isn't possible right now. They may have closed their friend list."): string | null {
  if (!e) return null;
  const m = e.message.toLowerCase();
  if (m.includes("row-level security") || m.includes("violates")) return rls;
  if (m.includes("duplicate")) return "You're already connected, or a request is waiting.";
  if ((m.includes("relation") && m.includes("does not exist")) || m.includes("schema cache")) return "Friends aren't switched on for this server yet. Whoever runs it needs to apply the social migration (see the README).";
  return e.message;
}

// ---------------------------------------------------------------- my profile
export function useMyProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const sb = getSupabase();
    if (!sb || !user) return setLoading(false);
    const { data } = await sb.from("public_profiles").select("user_id, display_name, look, open_to_friends").eq("user_id", user.id).maybeSingle();
    setProfile((data as PublicProfile) ?? null);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const save = useCallback(
    async (patch: { display_name: string; look: Partial<Look>; open_to_friends: boolean }): Promise<string | null> => {
      const sb = getSupabase();
      if (!sb || !user) return "Please sign in first.";
      const bad = checkName(patch.display_name);
      if (bad) return bad;
      const row = { user_id: user.id, ...patch, display_name: patch.display_name.trim(), updated_at: new Date().toISOString() };
      const { error } = await sb.from("public_profiles").upsert(row);
      if (!error) setProfile(row);
      return errorText(error);
    },
    [user],
  );

  return { user, profile, loading, save, reload: load };
}

// ---------------------------------------------------------------- friends, requests, blocks
export function useFriends() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Friendship[]>([]);
  const [people, setPeople] = useState<Record<string, PublicProfile>>({});
  const [hidden, setHidden] = useState<string[]>([]);

  const load = useCallback(async () => {
    const sb = getSupabase();
    if (!sb || !user) return;
    const [{ data: f }, { data: h }] = await Promise.all([
      sb.from("friendships").select("id, requester, addressee, status"),
      sb.rpc("hidden_users"),
    ]);
    const list = (f as Friendship[]) ?? [];
    setRows(list);
    setHidden(((h as string[]) ?? []).map(String));
    const ids = [...new Set(list.flatMap((r) => [r.requester, r.addressee]).filter((id) => id !== user.id))];
    if (ids.length) {
      const { data: p } = await sb.from("public_profiles").select("user_id, display_name, look, open_to_friends").in("user_id", ids);
      setPeople(Object.fromEntries(((p as PublicProfile[]) ?? []).map((x) => [x.user_id, x])));
    }
  }, [user]);

  useEffect(() => {
    load();
    const sb = getSupabase();
    if (!sb || !user) return;
    // live updates when someone asks, accepts or unfriends
    const ch = sb
      .channel(`friendships:${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "friendships" }, () => load())
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [load, user]);

  const me = user?.id;
  const friends = rows.filter((r) => r.status === "accepted").map((r) => ({ row: r, other: r.requester === me ? r.addressee : r.requester }));
  const incoming = rows.filter((r) => r.status === "pending" && r.addressee === me);
  const outgoing = rows.filter((r) => r.status === "pending" && r.requester === me);

  const relation = (id: string): "self" | "friend" | "incoming" | "outgoing" | "none" => {
    if (id === me) return "self";
    const r = rows.find((x) => x.requester === id || x.addressee === id);
    if (!r) return "none";
    if (r.status === "accepted") return "friend";
    return r.requester === me ? "outgoing" : "incoming";
  };

  const act = async (fn: () => PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await fn();
    await load();
    return errorText(error);
  };
  const sb = getSupabase();
  return {
    me,
    friends,
    incoming,
    outgoing,
    people,
    hidden,
    relation,
    reload: load,
    request: (to: string) => act(() => sb!.from("friendships").insert({ requester: me, addressee: to })),
    accept: (id: string) => act(() => sb!.from("friendships").update({ status: "accepted" }).eq("id", id)),
    remove: (id: string) => act(() => sb!.from("friendships").delete().eq("id", id)),
    block: (id: string) => act(() => sb!.from("blocks").insert({ blocker: me, blocked: id })),
    report: (id: string, context: "chamber" | "party" | "dm" | "profile", reason: string, message?: string) =>
      act(() => sb!.from("player_reports").insert({ reported: id, context, reason: reason.slice(0, 200), message: message?.slice(0, 300) ?? null })),
  };
}

// ---------------------------------------------------------------- who's online
/** Players who are open to friends and online now. If `share` is given, you appear in the list too. */
export function useOnline(share: OnlinePlayer | null) {
  const { user } = useAuth();
  const [list, setList] = useState<OnlinePlayer[]>([]);
  const chRef = useRef<RealtimeChannel | null>(null);
  const shareKey = share ? JSON.stringify(share) : "";

  useEffect(() => {
    const sb = getSupabase();
    if (!sb || !user) return;
    const ch = sb.channel("online", { config: { private: true, presence: { key: user.id } } });
    chRef.current = ch;
    ch.on("presence", { event: "sync" }, () => {
      const state = ch.presenceState<OnlinePlayer>();
      const seen = new Map<string, OnlinePlayer>();
      for (const metas of Object.values(state)) for (const m of metas) if (m.user_id) seen.set(m.user_id, { user_id: m.user_id, name: m.name, look: m.look, world: m.world });
      setList([...seen.values()]);
    }).subscribe(async (status) => {
      if (status === "SUBSCRIBED" && shareKey) await ch.track(JSON.parse(shareKey));
    });
    return () => {
      sb.removeChannel(ch);
      chRef.current = null;
    };
  }, [user, shareKey]);

  return list;
}

// ---------------------------------------------------------------- inviting a friend to play
export function useInvites() {
  const { user } = useAuth();
  const [invites, setInvites] = useState<Invite[]>([]);

  const load = useCallback(async () => {
    const sb = getSupabase();
    if (!sb || !user) return;
    const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { data } = await sb.from("party_invites").select("id, party_id, from_user, to_user, status, created_at").eq("to_user", user.id).eq("status", "pending").gte("created_at", since);
    setInvites((data as Invite[]) ?? []);
  }, [user]);

  useEffect(() => {
    load();
    const sb = getSupabase();
    if (!sb || !user) return;
    const ch = sb
      .channel(`invites:${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "party_invites", filter: `to_user=eq.${user.id}` }, () => load())
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [load, user]);

  return { invites, reload: load };
}

/** Start a party in a world and invite a friend. Returns the party id. */
export async function inviteToPlay(friendId: string, world: string): Promise<{ party?: string; error?: string }> {
  const sb = getSupabase();
  const { data: auth } = (await sb?.auth.getUser()) ?? { data: { user: null } };
  if (!sb || !auth.user) return { error: "Please sign in first." };
  // Make the id here instead of reading it back: the leader can't SELECT the party until they're a member,
  // so insert(...).select() would fail Row Level Security.
  const p = { id: crypto.randomUUID() };
  const { error: e1 } = await sb.from("parties").insert({ id: p.id, leader: auth.user.id, world });
  if (e1) return { error: errorText(e1, "Couldn't start a party (server permissions).") ?? "Couldn't start a party." };
  const { error: e2 } = await sb.from("party_members").insert({ party_id: p.id, user_id: auth.user.id });
  if (e2) return { error: errorText(e2, "Couldn't join your own party. The server needs the party_leader_fix migration (see the README).") ?? "Couldn't join the party." };
  const { error: e3 } = await sb.from("party_invites").insert({ party_id: p.id, to_user: friendId });
  if (e3) return { error: errorText(e3, "Couldn't send the invite. You need to be friends, and neither of you can have blocked the other.") ?? "Couldn't send the invite." };
  return { party: p.id };
}

export async function answerInvite(inv: Invite, yes: boolean): Promise<{ world?: string; error?: string }> {
  const sb = getSupabase();
  if (!sb) return { error: "Please sign in first." };
  const { error } = await sb.from("party_invites").update({ status: yes ? "accepted" : "declined" }).eq("id", inv.id);
  if (error) return { error: errorText(error) ?? "Couldn't answer the invite." };
  if (!yes) return {};
  const { data: auth } = await sb.auth.getUser();
  const { error: e2 } = await sb.from("party_members").insert({ party_id: inv.party_id, user_id: auth.user!.id });
  if (e2 && !e2.message.toLowerCase().includes("duplicate")) return { error: errorText(e2) ?? "Couldn't join." };
  const { data: p } = await sb.from("parties").select("world").eq("id", inv.party_id).single();
  return { world: (p as { world: string } | null)?.world };
}

/** Profiles for a list of user ids (only the ones RLS lets you see). */
export function useProfiles(ids: string[]) {
  const [map, setMap] = useState<Record<string, PublicProfile>>({});
  const key = useMemo(() => [...new Set(ids)].sort().join(","), [ids]);
  useEffect(() => {
    const sb = getSupabase();
    if (!sb || !key) return;
    sb.from("public_profiles")
      .select("user_id, display_name, look, open_to_friends")
      .in("user_id", key.split(","))
      .then(({ data }) => setMap(Object.fromEntries(((data as PublicProfile[]) ?? []).map((x) => [x.user_id, x]))));
  }, [key]);
  return map;
}
