-- Friends, playing together, and safety.
--
-- Privacy model:
--  * public_profiles holds only what other players may see: a display name, the avatar look, and whether
--    the player is "open to friends". It is separate from profiles (which holds private settings).
--  * A profile is visible to someone else only if it is open to friends, or the two are already friends,
--    and neither has blocked the other.
--  * Friend requests can only be sent to players who are open to friends. Nothing is shared until accepted.
--  * Blocking removes the friendship and hides both players from each other everywhere.
--  * Live channels (Realtime) are private: party and direct-message channels can only be joined by their members.

-- ---------------------------------------------------------------- tables
create table public.public_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 20 and display_name ~ '^[A-Za-z0-9 _.-]+$'),
  look jsonb not null default '{}'::jsonb check (pg_column_size(look) < 2048),
  open_to_friends boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references auth.users(id) on delete cascade,
  addressee uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (requester <> addressee)
);
create unique index friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index on public.friendships (addressee, status);

create table public.blocks (
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

create table public.player_reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reported uuid not null references auth.users(id) on delete cascade,
  context text not null check (context in ('chamber', 'party', 'dm', 'profile')),
  reason text check (char_length(reason) <= 200),
  message text check (char_length(message) <= 300),
  created_at timestamptz not null default now()
);

create table public.parties (
  id uuid primary key default gen_random_uuid(),
  leader uuid not null references auth.users(id) on delete cascade,
  world text not null check (char_length(world) <= 40),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

create table public.party_members (
  party_id uuid not null references public.parties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (party_id, user_id)
);

create table public.party_invites (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties(id) on delete cascade,
  from_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now()
);
create index on public.party_invites (to_user, status);

-- ---------------------------------------------------------------- helpers (security definer, read-only)
create or replace function public.is_friend(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted' and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a))
  );
$$;

create or replace function public.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks k where (k.blocker = a and k.blocked = b) or (k.blocker = b and k.blocked = a));
$$;

create or replace function public.in_party(p uuid, u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.party_members m where m.party_id = p and m.user_id = u);
$$;

create or replace function public.invited_to(p uuid, u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.party_invites i where i.party_id = p and i.to_user = u and i.status in ('pending', 'accepted'));
$$;

/** Everyone the signed-in player shouldn't see: people they blocked, and people who blocked them. */
create or replace function public.hidden_users() returns setof uuid
language sql stable security definer set search_path = public as $$
  select blocked from public.blocks where blocker = auth.uid()
  union
  select blocker from public.blocks where blocked = auth.uid();
$$;

-- ---------------------------------------------------------------- row level security
alter table public.public_profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.blocks enable row level security;
alter table public.player_reports enable row level security;
alter table public.parties enable row level security;
alter table public.party_members enable row level security;
alter table public.party_invites enable row level security;

create policy "see open or friendly profiles" on public.public_profiles for select to authenticated using (
  user_id = (select auth.uid())
  or ((open_to_friends or public.is_friend((select auth.uid()), user_id)) and not public.is_blocked((select auth.uid()), user_id))
);
create policy "own public profile insert" on public.public_profiles for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own public profile update" on public.public_profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own public profile delete" on public.public_profiles for delete to authenticated using (user_id = (select auth.uid()));

create policy "see own friendships" on public.friendships for select to authenticated using ((select auth.uid()) in (requester, addressee));
create policy "ask open players" on public.friendships for insert to authenticated with check (
  requester = (select auth.uid())
  and status = 'pending'
  and not public.is_blocked(requester, addressee)
  and exists (select 1 from public.public_profiles p where p.user_id = addressee and p.open_to_friends)
);
create policy "accept requests to me" on public.friendships for update to authenticated
  using (addressee = (select auth.uid()) and status = 'pending')
  with check (addressee = (select auth.uid()) and status = 'accepted');
create policy "either side can end it" on public.friendships for delete to authenticated using ((select auth.uid()) in (requester, addressee));

create policy "see own blocks" on public.blocks for select to authenticated using (blocker = (select auth.uid()));
create policy "block as yourself" on public.blocks for insert to authenticated with check (blocker = (select auth.uid()));
create policy "unblock as yourself" on public.blocks for delete to authenticated using (blocker = (select auth.uid()));

create policy "report as yourself" on public.player_reports for insert to authenticated with check (reporter = (select auth.uid()));

create policy "see my parties" on public.parties for select to authenticated using (public.in_party(id, (select auth.uid())) or public.invited_to(id, (select auth.uid())));
create policy "start a party" on public.parties for insert to authenticated with check (leader = (select auth.uid()));
create policy "leader ends a party" on public.parties for update to authenticated using (leader = (select auth.uid())) with check (leader = (select auth.uid()));

create policy "see party members" on public.party_members for select to authenticated using (public.in_party(party_id, (select auth.uid())));
create policy "join as leader or invitee" on public.party_members for insert to authenticated with check (
  user_id = (select auth.uid())
  and (exists (select 1 from public.parties p where p.id = party_id and p.leader = user_id) or public.invited_to(party_id, user_id))
);
create policy "leave a party" on public.party_members for delete to authenticated using (user_id = (select auth.uid()));

create policy "see my invites" on public.party_invites for select to authenticated using ((select auth.uid()) in (from_user, to_user));
create policy "invite friends to my party" on public.party_invites for insert to authenticated with check (
  from_user = (select auth.uid())
  and status = 'pending'
  and public.is_friend(from_user, to_user)
  and not public.is_blocked(from_user, to_user)
  and public.in_party(party_id, from_user)
);
create policy "answer my invites" on public.party_invites for update to authenticated
  using (to_user = (select auth.uid()) and status = 'pending')
  with check (to_user = (select auth.uid()) and status in ('accepted', 'declined'));
create policy "cancel my invites" on public.party_invites for delete to authenticated using (from_user = (select auth.uid()));

-- ---------------------------------------------------------------- triggers
-- at most 20 friend requests a day, so nobody can spam the open list
create or replace function public.friend_request_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.friendships where requester = new.requester and created_at > now() - interval '1 day') >= 20 then
    raise exception 'You have sent a lot of friend requests today. Please try again tomorrow.';
  end if;
  return new;
end $$;
create trigger friend_request_limit before insert on public.friendships for each row execute function public.friend_request_limit();

create or replace function public.friendship_accepted_at() returns trigger
language plpgsql as $$
begin
  if new.status = 'accepted' and old.status <> 'accepted' then new.accepted_at = now(); end if;
  return new;
end $$;
create trigger friendship_accepted_at before update on public.friendships for each row execute function public.friendship_accepted_at();

-- a block ends the friendship and any invites between the two
create or replace function public.block_cleanup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.friendships
    where (requester = new.blocker and addressee = new.blocked) or (requester = new.blocked and addressee = new.blocker);
  delete from public.party_invites
    where (from_user = new.blocker and to_user = new.blocked) or (from_user = new.blocked and to_user = new.blocker);
  return new;
end $$;
create trigger block_cleanup after insert on public.blocks for each row execute function public.block_cleanup();

-- ---------------------------------------------------------------- realtime
-- invites and friend requests arrive live (RLS still applies to what each player receives)
alter publication supabase_realtime add table public.party_invites;
alter publication supabase_realtime add table public.friendships;

-- Private Realtime channels (clients join with { config: { private: true } }):
--   online            presence of players who are open to friends (any signed-in player)
--   chamber:<room>    the public Chamber rooms: lobby, victories, tips (any signed-in player)
--   party:<uuid>      a party's world and houses (members only)
--   dm:<uuid>:<uuid>  a private room for two friends, ids sorted (those two, while friends)
create or replace function public.can_use_topic(topic text, u uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  a uuid;
  b uuid;
begin
  if topic in ('online', 'chamber:lobby', 'chamber:victories', 'chamber:tips') then return true; end if;
  if topic like 'party:%' then
    return public.in_party(split_part(topic, ':', 2)::uuid, u);
  end if;
  if topic like 'dm:%' then
    a := split_part(topic, ':', 2)::uuid;
    b := split_part(topic, ':', 3)::uuid;
    return u in (a, b) and a < b and public.is_friend(a, b) and not public.is_blocked(a, b);
  end if;
  return false;
exception when others then
  return false;
end $$;

create policy "members read their channels" on realtime.messages for select to authenticated using (public.can_use_topic(realtime.topic(), (select auth.uid())));
create policy "members write their channels" on realtime.messages for insert to authenticated with check (public.can_use_topic(realtime.topic(), (select auth.uid())));
