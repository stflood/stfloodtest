-- ============================================================
-- TEST: инвайт-коды для тестового входа (действуют 1 день)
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
  expires_at timestamptz not null default (now() + interval '1 day'),
  created_at timestamptz default now()
);

alter table public.test_invites enable row level security;

-- Прямого доступа из браузера к таблице нет
drop policy if exists "test_invites_none" on public.test_invites;
create policy "test_invites_none" on public.test_invites for all using (false) with check (false);

-- Проверка инвайта (действует до expires_at, можно отключить/удалить вручную)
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
  if v_invite.expires_at is not null and v_invite.expires_at < now() then
    return json_build_object('error', 'Срок действия кода истёк');
  end if;

  -- отмечаем первое использование, но не блокируем (код действует весь срок)
  update public.test_invites
  set used_at = coalesce(used_at, now())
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

-- ПРИМЕР: создать инвайт на 1 день (покажет код)
-- insert into public.test_invites (code, name, role, role_title, avatar, description, expires_at)
-- values (
--   'TEST-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10)),
--   'Имя тестера', 'tester', 'Тестер', 'img/avatar.jpg', 'Тестовый аккаунт',
--   now() + interval '1 day'
-- )
-- returning code, expires_at;

-- ОТКЛЮЧИТЬ код в любой момент:
-- update public.test_invites set active = false where code = 'ТВОЙ-КОД';

-- УДАЛИТЬ код в любой момент:
-- delete from public.test_invites where code = 'ТВОЙ-КОД';
