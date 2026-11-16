"use client";

// Duels in the Training Arena (supabase/migrations/20261118000000_arena.sql). Only friends can duel and
// both agree the stake. Only the player who lost can concede, so nobody can claim a win they didn't earn.

import { getSupabase } from "@/lib/supabase/client";

export interface DuelRow {
  id: string;
  challenger: string;
  opponent: string;
  stake: number;
  status: "pending" | "accepted" | "declined" | "finished" | "cancelled";
  winner: string | null;
  claimed: boolean;
}

const COLS = "id, challenger, opponent, stake, status, winner, claimed";

function nice(message: string) {
  const m = message.toLowerCase();
  if (m.includes("row-level security") || m.includes("violates")) return "You can only duel friends who haven't blocked you.";
  if (m.includes("lot of duels")) return "That's a lot of duels! Take a break and try again later.";
  if ((m.includes("relation") && m.includes("does not exist")) || m.includes("schema cache") || m.includes("function")) return "Duels aren't switched on for this server yet. The arena migration needs applying.";
  return message;
}

export async function challengeDuel(opponent: string, stake: number): Promise<{ id?: string; error?: string }> {
  const sb = getSupabase();
  if (!sb) return { error: "Please sign in first." };
  const { data, error } = await sb.from("duels").insert({ opponent, stake }).select("id").single();
  if (error || !data) return { error: nice(error?.message ?? "Couldn't send the challenge.") };
  return { id: (data as { id: string }).id };
}

export async function getDuel(id: string): Promise<DuelRow | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.from("duels").select(COLS).eq("id", id).maybeSingle();
  return (data as DuelRow) ?? null;
}

export async function respondDuel(id: string, accept: boolean): Promise<string> {
  const sb = getSupabase();
  if (!sb) return "error";
  const { data, error } = await sb.rpc("respond_duel", { duel: id, accept });
  return error ? nice(error.message) : String(data);
}

/** I lost: give the duel to the other player. Returns the diamonds I owe. */
export async function concedeDuel(id: string): Promise<number> {
  const sb = getSupabase();
  if (!sb) return 0;
  const { data } = await sb.rpc("concede_duel", { duel: id });
  return Number(data) || 0;
}

/** I won: collect the prize (only once). Returns the diamonds won. */
export async function claimDuel(id: string): Promise<number> {
  const sb = getSupabase();
  if (!sb) return 0;
  const { data } = await sb.rpc("claim_duel", { duel: id });
  return Number(data) || 0;
}

export async function cancelDuel(id: string) {
  await getSupabase()?.rpc("cancel_duel", { duel: id });
}

/** Prizes from duels you won but haven't collected yet (e.g. the other player conceded after you left). */
export async function claimAllWins(me: string): Promise<number> {
  const sb = getSupabase();
  if (!sb) return 0;
  const { data } = await sb.from("duels").select("id").eq("winner", me).eq("status", "finished").eq("claimed", false);
  let total = 0;
  for (const d of (data as { id: string }[]) ?? []) total += await claimDuel(d.id);
  return total;
}
