-- ============================================================
-- TEST: одноразовые инвайт-коды для тестового входа
-- Выполни в Supabase SQL Editor
-- ============================================================

create table if not exists public.test_invites (
  id bigserial primary key,
  code text not null unique,
  name text not null,
  role text not null default 'tester',
  role_title text not null default 'Тестер',
  avatar text not null default '',
  description text not null default '',
  active boolean not null default true,
  used_at timestamptz,
  created_at timestamptz default now()
);

alter table public.test_invites enable row level security;

-- Прямого доступа из браузера к таблице нет
drop policy if exists "test_invites_none" on public.test_invites;
create policy "test_invites_none" on public.test_invites for all using (false) with check (false);

-- Проверка/использование инвайта (одноразовый)
create or replace function public.redeem_test_invite(p_code text)
returns json
security definer set search_path = public
as $$
declare
  v_invite public.test_invites%rowtype;
begin
  if nullif(trim(p_code), '') is null then
    return json_build_object('error', 'Введите код');
  end if;

  select * into v_invite
  from public.test_invites
  where code = trim(p_code)
  limit 1;

  if v_invite.id is null then
    return json_build_object('error', 'Неверный код');
  end if;
  if not v_invite.active then
    return json_build_object('error', 'Код отключён');
  end if;
  if v_invite.used_at is not null then
    return json_build_object('error', 'Код уже использован');
  end if;

  update public.test_invites
  set used_at = now(), active = false
  where id = v_invite.id;

  return json_build_object(
    'ok', true,
    'name', v_invite.name,
    'role', v_invite.role,
    'roleTitle', v_invite.role_title,
    'avatar', v_invite.avatar,
    'description', v_invite.description
  );
end;
$$ language plpgsql;

-- ПРИМЕР: создать одноразовый инвайт (меняй значения и запускай)
-- insert into public.test_invites (code, name, role, role_title, avatar, description)
-- values ('INVITE-TEST-001', 'Имя', 'tester', 'Тестер', 'img/avatar.jpg', 'Тестовый аккаунт');

-- ПРИМЕР: сгенерировать случайный одноразовый код
-- insert into public.test_invites (code, name, role, role_title, avatar, description)
-- values ('TEST-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10)), 'Тестер', 'tester', 'Тестер', 'img/avatar.jpg', 'Тестовый аккаунт')
-- returning code;
