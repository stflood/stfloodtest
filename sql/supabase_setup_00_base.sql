-- ============================================================
-- BASE (выполнить ПЕРВЫМ на новом Supabase-проекте)
-- Создаёт базовые таблицы, которых ждёт supabase_setup.sql
-- ============================================================

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  nick text not null unique,
  password_hash text not null,
  role text not null default 'user',
  blocked boolean not null default false,
  avatar text not null default '',
  description text not null default '',
  must_change_nick boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

alter table public.profiles enable row level security;
drop policy if exists "profiles_read" on public.profiles;
create policy "profiles_read" on public.profiles for select using (true);

create table if not exists public.requests (
  id bigserial primary key,
  status text not null default 'open',
  creator_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  closed_reason text,
  closed_at timestamptz
);

create table if not exists public.request_messages (
  id bigserial primary key,
  request_id bigint not null references public.requests(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  nick text not null default '',
  text text not null default '',
  created_at timestamptz not null default now()
);

alter table public.requests enable row level security;
alter table public.request_messages enable row level security;

drop policy if exists "requests_read" on public.requests;
create policy "requests_read" on public.requests for select using (true);
drop policy if exists "request_messages_read" on public.request_messages;
create policy "request_messages_read" on public.request_messages for select using (true);
