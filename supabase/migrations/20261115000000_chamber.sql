-- Discussion Chamber: a moderated, real-time chat between signed-in players.
-- Messages never include pathway selections or check-ins. Reported messages auto-hide after 3 reports.

create table public.chamber_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 24),
  room text not null default 'lobby' check (room in ('lobby', 'victories', 'tips')),
  body text not null check (char_length(body) between 1 and 280),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.chamber_messages (room, created_at desc);
create index on public.chamber_messages (user_id, created_at desc);

create table public.chamber_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chamber_messages(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  unique (message_id, reporter_id)
);

alter table public.chamber_messages enable row level security;
alter table public.chamber_reports enable row level security;

create policy "read visible messages" on public.chamber_messages for select to authenticated using (not hidden);
create policy "post as yourself" on public.chamber_messages for insert to authenticated with check ((select auth.uid()) = user_id and hidden = false);
create policy "delete own messages" on public.chamber_messages for delete to authenticated using ((select auth.uid()) = user_id);
create policy "report as yourself" on public.chamber_reports for insert to authenticated with check ((select auth.uid()) = reporter_id);

-- one message every 5 seconds per player
create or replace function public.chamber_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.chamber_messages where user_id = new.user_id and created_at > now() - interval '5 seconds') then
    raise exception 'Please wait a moment before sending another message.';
  end if;
  return new;
end $$;
create trigger chamber_rate_limit before insert on public.chamber_messages for each row execute function public.chamber_rate_limit();

-- hide a message once three different players report it (moderators review hidden messages)
create or replace function public.chamber_auto_hide() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.chamber_reports where message_id = new.message_id) >= 3 then
    update public.chamber_messages set hidden = true where id = new.message_id;
  end if;
  return new;
end $$;
create trigger chamber_auto_hide after insert on public.chamber_reports for each row execute function public.chamber_auto_hide();

-- live updates
alter publication supabase_realtime add table public.chamber_messages;
