import type { SupabaseClient } from "@supabase/supabase-js";
import type { GameState, LevelProgress } from "@/lib/state";

/**
 * Push local state to Supabase for the signed-in user. user_id always comes from the
 * authenticated session, and RLS enforces auth.uid() = user_id on every table.
 * Check-ins are only synced when the player has opted in.
 */
export async function pushState(sb: SupabaseClient, state: GameState): Promise<string | null> {
  const { data: auth } = await sb.auth.getUser();
  const user = auth.user;
  if (!user) return "Not signed in";
  const uid = user.id;

  const ops = [
    sb.from("profiles").upsert({
      id: uid,
      display_name: state.avatar?.name ?? null,
      avatar_config: state.avatar ?? {},
      settings: state.settings,
      updated_at: new Date().toISOString(),
    }),
  ];

  if (state.activePathways.length) {
    ops.push(
      sb.from("player_pathways").upsert(
        state.activePathways.map((pathway_id) => ({ user_id: uid, pathway_id, status: "active" })),
        { onConflict: "user_id,pathway_id" },
      ),
    );
  }

  const progressRows = Object.entries(state.progress).map(([level_id, p]) => ({
    user_id: uid,
    level_id,
    status: p.status,
    checkpoint: p.step,
    completed_at: p.completedAt ?? null,
    reflection_choice: p.reflection ?? null,
    updated_at: p.updatedAt,
  }));
  if (progressRows.length) {
    ops.push(sb.from("player_progress").upsert(progressRows, { onConflict: "user_id,level_id" }));
  }

  const skillRows = Object.entries(state.skills).map(([skill_key, unlocked_at]) => ({ user_id: uid, skill_key, unlocked_at }));
  if (skillRows.length) {
    ops.push(sb.from("skill_unlocks").upsert(skillRows, { onConflict: "user_id,skill_key" }));
  }

  const results = await Promise.all(ops);
  const err = results.find((r) => r.error)?.error;
  return err ? err.message : null;
}

/** Merge server progress into local state (server wins only where it is newer). */
export async function pullState(sb: SupabaseClient, state: GameState): Promise<GameState> {
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return state;

  const [{ data: progress }, { data: skills }] = await Promise.all([
    sb.from("player_progress").select("level_id,status,checkpoint,completed_at,reflection_choice,updated_at"),
    sb.from("skill_unlocks").select("skill_key,unlocked_at"),
  ]);

  const merged: Record<string, LevelProgress> = { ...state.progress };
  for (const row of progress ?? []) {
    const local = merged[row.level_id];
    if (!local || new Date(row.updated_at) > new Date(local.updatedAt)) {
      merged[row.level_id] = {
        status: row.status,
        step: row.checkpoint ?? 0,
        updatedAt: row.updated_at,
        completedAt: row.completed_at ?? undefined,
        reflection: row.reflection_choice ?? undefined,
      };
    }
  }
  const mergedSkills = { ...state.skills };
  for (const s of skills ?? []) mergedSkills[s.skill_key] ??= s.unlocked_at;

  return { ...state, progress: merged, skills: mergedSkills };
}

/** Delete all of the user's rows. Account removal itself needs a trusted server task (see README). */
export async function deleteRemoteData(sb: SupabaseClient): Promise<string | null> {
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return null;
  const tables = ["check_ins", "skill_unlocks", "player_progress", "player_pathways", "consents", "profiles"];
  for (const t of tables) {
    const q = t === "profiles" ? sb.from(t).delete().eq("id", auth.user.id) : sb.from(t).delete().eq("user_id", auth.user.id);
    const { error } = await q;
    if (error) return error.message;
  }
  return null;
}
