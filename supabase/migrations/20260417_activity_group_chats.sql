create extension if not exists "pgcrypto";

create table if not exists public.activity_chats (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid unique references public.activities (id),
  created_at timestamptz not null default timezone('utc'::text, now())
);

create table if not exists public.chat_participants (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id),
  user_id uuid not null references public.profiles (id),
  joined_at timestamptz not null default timezone('utc'::text, now()),
  constraint chat_participants_activity_user_key unique (activity_id, user_id)
);

alter table public.activity_chats enable row level security;
alter table public.chat_participants enable row level security;

create policy "Activity chats readable by hosts and approved participants"
on public.activity_chats
for select
to authenticated
using (
  exists (
    select 1
    from public.activities
    where activities.id = activity_chats.activity_id
      and activities.host_id = auth.uid()
  )
  or exists (
    select 1
    from public.join_requests
    where join_requests.activity_id = activity_chats.activity_id
      and join_requests.requester_id = auth.uid()
      and join_requests.status = 'approved'
  )
);

create policy "Activity chats creatable by hosts"
on public.activity_chats
for insert
to authenticated
with check (
  exists (
    select 1
    from public.activities
    where activities.id = activity_chats.activity_id
      and activities.host_id = auth.uid()
  )
);

create policy "Activity chats updatable by hosts"
on public.activity_chats
for update
to authenticated
using (
  exists (
    select 1
    from public.activities
    where activities.id = activity_chats.activity_id
      and activities.host_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.activities
    where activities.id = activity_chats.activity_id
      and activities.host_id = auth.uid()
  )
);

create policy "Chat participants readable by participant"
on public.chat_participants
for select
to authenticated
using (user_id = auth.uid());

create policy "Chat participants insertable by hosts"
on public.chat_participants
for insert
to authenticated
with check (
  exists (
    select 1
    from public.activities
    where activities.id = chat_participants.activity_id
      and activities.host_id = auth.uid()
  )
);
