-- Quest Within, initial schema.
-- Content tables (pathways, worlds, levels, support_resources) are public read-only.
-- Player tables are protected by RLS: each user can only access their own rows.

create extension if not exists "pgcrypto";

-- ───────────── Content (read-only to clients) ─────────────
create table public.pathways (
  id text primary key,                -- slug, e.g. 'social_interaction'
  order_index int not null,
  title text not null,                -- world title
  description text not null,          -- player-facing theme
  skill_focus text not null,
  content_version int not null default 1
);

create table public.worlds (
  id text primary key,
  pathway_id text not null references public.pathways(id) on delete cascade,
  title text not null,
  order_index int not null,
  content_json jsonb not null default '{}'::jsonb
);

create table public.levels (
  id text primary key,                -- e.g. 'social_interaction-3' (stable content key)
  world_id text not null references public.worlds(id) on delete cascade,
  level_number int not null check (level_number between 1 and 10),
  title text not null,
  quest_config jsonb not null default '{}'::jsonb,
  safety_flags jsonb not null default '{}'::jsonb,
  content_version int not null default 1,
  unique (world_id, level_number)
);

create table public.support_resources (
  id uuid primary key default gen_random_uuid(),
  region_code text not null,
  resource_type text not null,
  content jsonb not null,
  verified_at timestamptz,            -- only show rows with a recent verification date
  created_at timestamptz not null default now()
);

-- ───────────── Player data (RLS-protected) ─────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 24),
  avatar_config jsonb not null default '{}'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.player_pathways (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pathway_id text not null references public.pathways(id),
  status text not null default 'active' check (status in ('active', 'paused', 'archived')),
  selected_at timestamptz not null default now(),
  unique (user_id, pathway_id)
);

create table public.player_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  level_id text not null references public.levels(id),
  status text not null check (status in ('in_progress', 'completed', 'skipped')),
  checkpoint int not null default 0 check (checkpoint between 0 and 50),
  completed_at timestamptz,
  reflection_choice text check (char_length(reflection_choice) <= 80), -- a chosen option, never free text
  reflection_opt_in boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, level_id)
);

create table public.skill_unlocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  skill_key text not null check (char_length(skill_key) <= 64),
  unlocked_at timestamptz not null default now(),
  unique (user_id, skill_key)
);

-- Highly sensitive. Not synced by the prototype; kept for Release 1.2 with explicit consent + retention.
create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  dimension text not null check (dimension in ('confidence', 'avoidance', 'coping', 'functioning', 'goal')),
  response_value int not null check (response_value between 1 and 5),
  created_at timestamptz not null default now()
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  consent_type text not null,
  version text not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index on public.player_pathways (user_id);
create index on public.player_pathways (pathway_id);
create index on public.player_progress (user_id);
create index on public.skill_unlocks (user_id);
create index on public.check_ins (user_id, created_at);
create index on public.consents (user_id);
create index on public.levels (world_id);
create index on public.worlds (pathway_id);

-- ───────────── Row Level Security ─────────────
alter table public.pathways enable row level security;
alter table public.worlds enable row level security;
alter table public.levels enable row level security;
alter table public.support_resources enable row level security;
alter table public.profiles enable row level security;
alter table public.player_pathways enable row level security;
alter table public.player_progress enable row level security;
alter table public.skill_unlocks enable row level security;
alter table public.check_ins enable row level security;
alter table public.consents enable row level security;

-- Content: anyone may read; no client writes (no insert/update/delete policies).
create policy "content readable" on public.pathways for select using (true);
create policy "content readable" on public.worlds for select using (true);
create policy "content readable" on public.levels for select using (true);
create policy "verified resources readable" on public.support_resources for select using (verified_at is not null);

-- Profiles: keyed by id = auth.uid().
create policy "own profile select" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "own profile insert" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "own profile update" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "own profile delete" on public.profiles for delete to authenticated using ((select auth.uid()) = id);

-- Generic owner policies for user_id tables.
do $$
declare t text;
begin
  foreach t in array array['player_pathways', 'player_progress', 'skill_unlocks', 'check_ins', 'consents'] loop
    execute format('create policy "own rows select" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "own rows insert" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "own rows update" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "own rows delete" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- Retention helper: remove check-ins older than 12 months (schedule with pg_cron once a policy is agreed).
create or replace function public.purge_old_check_ins() returns void
language sql security definer set search_path = public as $$
  delete from public.check_ins where created_at < now() - interval '12 months';
$$;
revoke all on function public.purge_old_check_ins() from public, anon, authenticated;
