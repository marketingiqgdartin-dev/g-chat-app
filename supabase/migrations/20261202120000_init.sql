-- G-Chat schema: profiles, conversations, messages, receipts, reactions,
-- 24-hour statuses, call logs, RLS, realtime, and storage buckets.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  about text not null default 'Hey there! I am using G-Chat.',
  avatar_url text,
  avatar_color text not null default '#128C7E',
  phone text,
  email text,
  public_key text,
  last_seen timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct', 'group')),
  title text,
  avatar_url text,
  avatar_color text not null default '#075E54',
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  wrapped_key text,
  wrap_nonce text,
  wrapped_by uuid references public.profiles (id),
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id),
  kind text not null default 'text' check (kind in ('text', 'image', 'audio', 'file', 'system')),
  body text not null default '',
  reply_to uuid references public.messages (id) on delete set null,
  media_path text,
  media_mime text,
  media_name text,
  media_size integer,
  duration_ms integer,
  created_at timestamptz not null default now()
);

create table public.message_receipts (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('sent', 'delivered', 'read')),
  updated_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

create table public.message_reactions (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table public.statuses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('text', 'image')),
  text text,
  bg_color text,
  media_path text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table public.status_views (
  status_id uuid not null references public.statuses (id) on delete cascade,
  viewer_id uuid not null references public.profiles (id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (status_id, viewer_id)
);

create table public.calls (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.conversations (id) on delete set null,
  caller_id uuid not null references public.profiles (id),
  callee_id uuid not null references public.profiles (id),
  media text not null check (media in ('audio', 'video')),
  status text not null check (status in ('ringing', 'active', 'ended', 'missed', 'declined')),
  started_at timestamptz not null default now(),
  answered_at timestamptz,
  ended_at timestamptz
);

create index messages_conversation_created_idx on public.messages (conversation_id, created_at);
create index conversations_updated_idx on public.conversations (updated_at desc);
create index members_user_idx on public.conversation_members (user_id);
create index statuses_expires_idx on public.statuses (expires_at);
create index calls_caller_idx on public.calls (caller_id, started_at desc);
create index calls_callee_idx on public.calls (callee_id, started_at desc);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
for each row execute function public.touch_updated_at();

create trigger conversations_touch before update on public.conversations
for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, email, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, 'user'), '@', 1), 'G-Chat user'),
    new.email,
    new.phone
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_conversation_member(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conversation_members m
    where m.conversation_id = cid
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_conversation_admin(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conversation_members m
    where m.conversation_id = cid
      and m.user_id = auth.uid()
      and m.role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_receipts enable row level security;
alter table public.message_reactions enable row level security;
alter table public.statuses enable row level security;
alter table public.status_views enable row level security;
alter table public.calls enable row level security;

create policy profiles_select on public.profiles
for select to authenticated using (true);

create policy profiles_insert on public.profiles
for insert to authenticated with check (id = auth.uid());

create policy profiles_update on public.profiles
for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy conversations_select on public.conversations
for select to authenticated using (public.is_conversation_member(id) or created_by = auth.uid());

create policy conversations_insert on public.conversations
for insert to authenticated with check (created_by = auth.uid());

create policy conversations_update on public.conversations
for update to authenticated using (public.is_conversation_admin(id) or created_by = auth.uid());

create policy members_select on public.conversation_members
for select to authenticated using (public.is_conversation_member(conversation_id) or user_id = auth.uid());

create policy members_insert on public.conversation_members
for insert to authenticated with check (
  user_id = auth.uid()
  or exists (
    select 1 from public.conversations c
    where c.id = conversation_id and c.created_by = auth.uid()
  )
  or public.is_conversation_admin(conversation_id)
);

create policy members_update on public.conversation_members
for update to authenticated using (public.is_conversation_admin(conversation_id));

create policy members_delete on public.conversation_members
for delete to authenticated using (
  user_id = auth.uid() or public.is_conversation_admin(conversation_id)
);

create policy messages_select on public.messages
for select to authenticated using (public.is_conversation_member(conversation_id));

create policy messages_insert on public.messages
for insert to authenticated with check (
  sender_id = auth.uid() and public.is_conversation_member(conversation_id)
);

create policy receipts_select on public.message_receipts
for select to authenticated using (
  exists (
    select 1 from public.messages m
    where m.id = message_id and public.is_conversation_member(m.conversation_id)
  )
);

create policy receipts_insert on public.message_receipts
for insert to authenticated with check (user_id = auth.uid());

create policy receipts_update on public.message_receipts
for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy reactions_select on public.message_reactions
for select to authenticated using (
  exists (
    select 1 from public.messages m
    where m.id = message_id and public.is_conversation_member(m.conversation_id)
  )
);

create policy reactions_insert on public.message_reactions
for insert to authenticated with check (user_id = auth.uid());

create policy reactions_delete on public.message_reactions
for delete to authenticated using (user_id = auth.uid());

create policy statuses_select on public.statuses
for select to authenticated using (expires_at > now());

create policy statuses_insert on public.statuses
for insert to authenticated with check (user_id = auth.uid());

create policy statuses_delete on public.statuses
for delete to authenticated using (user_id = auth.uid());

create policy status_views_select on public.status_views
for select to authenticated using (
  viewer_id = auth.uid()
  or exists (
    select 1 from public.statuses s
    where s.id = status_id and s.user_id = auth.uid()
  )
);

create policy status_views_insert on public.status_views
for insert to authenticated with check (viewer_id = auth.uid());

create policy calls_select on public.calls
for select to authenticated using (caller_id = auth.uid() or callee_id = auth.uid());

create policy calls_insert on public.calls
for insert to authenticated with check (caller_id = auth.uid() or callee_id = auth.uid());

create policy calls_update on public.calls
for update to authenticated using (caller_id = auth.uid() or callee_id = auth.uid());

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.is_conversation_member(uuid) to authenticated;
grant execute on function public.is_conversation_admin(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles',
    'conversations',
    'conversation_members',
    'messages',
    'message_receipts',
    'message_reactions',
    'statuses',
    'status_views',
    'calls'
  ]
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = table_name
    ) then
      execute format('alter publication supabase_realtime add table public.%I', table_name);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Storage
-- Objects are ciphertext for media. Paths are {userId}/...
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('avatars', 'avatars', true, 5242880),
  ('media', 'media', false, 26214400),
  ('status-media', 'status-media', false, 10485760)
on conflict (id) do nothing;

create policy avatar_public_read on storage.objects
for select to public using (bucket_id = 'avatars');

create policy avatar_owner_write on storage.objects
for insert to authenticated with check (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
);

create policy avatar_owner_update on storage.objects
for update to authenticated using (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
);

create policy media_authenticated_read on storage.objects
for select to authenticated using (bucket_id in ('media', 'status-media'));

create policy media_owner_write on storage.objects
for insert to authenticated with check (
  bucket_id in ('media', 'status-media')
  and (storage.foldername(name))[1] = auth.uid()::text
);
