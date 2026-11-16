-- Fix: a party leader could not invite anyone.
-- The "see my parties" policy only showed a party to its members and invitees, but the leader joins
-- party_members right after creating the party, and that join checks the parties table to confirm the
-- leader. RLS hid the new party from its own leader, so the join (and the whole invite) was rejected.

drop policy if exists "see my parties" on public.parties;
create policy "see my parties" on public.parties for select to authenticated using (
  leader = (select auth.uid())
  or public.in_party(id, (select auth.uid()))
  or public.invited_to(id, (select auth.uid()))
);

-- Check leadership with a security definer helper so it never depends on what the player can SELECT.
create or replace function public.leads_party(p uuid, u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.parties where id = p and leader = u);
$$;

drop policy if exists "join as leader or invitee" on public.party_members;
create policy "join as leader or invitee" on public.party_members for insert to authenticated with check (
  user_id = (select auth.uid())
  and (public.leads_party(party_id, user_id) or public.invited_to(party_id, user_id))
);
