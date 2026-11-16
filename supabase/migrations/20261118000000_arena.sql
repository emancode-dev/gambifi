-- The Training Arena: friends train together and can challenge each other to duels.
--
-- Fairness model:
--  * Only friends (who haven't blocked each other) can duel, and both must agree to the stake.
--  * The stake is small (0 to 50 diamonds; the game offers up to 25).
--  * Rows are only changed through the functions below, never directly by players.
--  * Nobody can declare themselves the winner: only the player who LOST can concede. So a cheat can
--    at worst refuse to pay, never take someone else's diamonds.
--  * Diamonds live in each player's own save. The loser's game takes the stake off when it concedes;
--    the winner's game adds it when it claims (once), even if the winner was offline at the time.

create table public.duels (
  id uuid primary key default gen_random_uuid(),
  challenger uuid not null default auth.uid() references auth.users(id) on delete cascade,
  opponent uuid not null references auth.users(id) on delete cascade,
  stake int not null default 0 check (stake between 0 and 50),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'finished', 'cancelled')),
  winner uuid references auth.users(id) on delete set null,
  claimed boolean not null default false,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  finished_at timestamptz,
  check (challenger <> opponent)
);
create index on public.duels (opponent, status);
create index on public.duels (winner, claimed);

alter table public.duels enable row level security;

create policy "see my duels" on public.duels for select to authenticated using ((select auth.uid()) in (challenger, opponent));
create policy "challenge a friend" on public.duels for insert to authenticated with check (
  challenger = (select auth.uid())
  and status = 'pending'
  and winner is null
  and claimed = false
  and stake between 0 and 25
  and public.is_friend(challenger, opponent)
  and not public.is_blocked(challenger, opponent)
);
-- no update or delete policies: everything after the challenge goes through the functions below

-- at most 30 challenges an hour, so nobody gets spammed
create or replace function public.duel_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.duels where challenger = new.challenger and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'That is a lot of duels! Take a break and try again later.';
  end if;
  return new;
end $$;
create trigger duel_limit before insert on public.duels for each row execute function public.duel_limit();

/** The opponent says yes or no to a pending challenge. */
create or replace function public.respond_duel(duel uuid, accept boolean) returns text
language plpgsql security definer set search_path = public as $$
declare d public.duels;
begin
  select * into d from public.duels where id = duel for update;
  if d.id is null or d.opponent <> auth.uid() or d.status <> 'pending' then return 'not_pending'; end if;
  if public.is_blocked(d.challenger, d.opponent) or not public.is_friend(d.challenger, d.opponent) then return 'not_friends'; end if;
  update public.duels set status = case when accept then 'accepted' else 'declined' end, accepted_at = case when accept then now() else null end where id = duel;
  return case when accept then 'accepted' else 'declined' end;
end $$;

/** The player who ran out of hearts gives the duel to the other. Returns the stake they owe. */
create or replace function public.concede_duel(duel uuid) returns int
language plpgsql security definer set search_path = public as $$
declare d public.duels;
begin
  select * into d from public.duels where id = duel for update;
  if d.id is null or d.status <> 'accepted' or auth.uid() not in (d.challenger, d.opponent) then return 0; end if;
  update public.duels
    set status = 'finished', finished_at = now(),
        winner = case when auth.uid() = d.challenger then d.opponent else d.challenger end
    where id = duel;
  return d.stake;
end $$;

/** The winner collects their prize, once. Returns the diamonds won (0 if there's nothing to claim). */
create or replace function public.claim_duel(duel uuid) returns int
language plpgsql security definer set search_path = public as $$
declare d public.duels;
begin
  select * into d from public.duels where id = duel for update;
  if d.id is null or d.status <> 'finished' or d.winner is distinct from auth.uid() or d.claimed then return 0; end if;
  update public.duels set claimed = true where id = duel;
  return d.stake;
end $$;

/**
 * Call a duel off with nobody paying: the challenger can withdraw a pending challenge, either player can
 * cancel when the other left the arena, and anything stuck for 10 minutes can be cleared.
 */
create or replace function public.cancel_duel(duel uuid) returns text
language plpgsql security definer set search_path = public as $$
declare d public.duels;
begin
  select * into d from public.duels where id = duel for update;
  if d.id is null or auth.uid() not in (d.challenger, d.opponent) then return 'not_yours'; end if;
  if d.status not in ('pending', 'accepted') then return 'not_open'; end if;
  update public.duels set status = 'cancelled', finished_at = now() where id = duel;
  return 'cancelled';
end $$;

revoke all on function public.respond_duel(uuid, boolean) from public, anon;
revoke all on function public.concede_duel(uuid) from public, anon;
revoke all on function public.claim_duel(uuid) from public, anon;
revoke all on function public.cancel_duel(uuid) from public, anon;
grant execute on function public.respond_duel(uuid, boolean) to authenticated;
grant execute on function public.concede_duel(uuid) to authenticated;
grant execute on function public.claim_duel(uuid) to authenticated;
grant execute on function public.cancel_duel(uuid) to authenticated;

-- challenges and results arrive live (RLS still applies)
alter publication supabase_realtime add table public.duels;

-- Live arena rooms: arena:<host id> can be joined by the host and the host's friends.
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
  if topic like 'arena:%' then
    a := split_part(topic, ':', 2)::uuid;
    return u = a or (public.is_friend(a, u) and not public.is_blocked(a, u));
  end if;
  return false;
exception when others then
  return false;
end $$;
