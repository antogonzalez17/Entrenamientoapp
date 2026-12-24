-- INVITACIONES DE ENTRENADOR (cierra el registro libre de entrenadores).
-- Se ejecuta en Supabase → SQL Editor, ANTES o DESPUÉS del Merge (las dos cosas valen).
--
-- ⚠ ANTES DE EJECUTAR: en el PASO 5 (casi al final) cambia TU_EMAIL_AQUI por el
--   email con el que entras en la app como entrenador. Es lo único que hay que tocar.
--
-- Qué hace:
--  1) Guarda quién es el responsable de la app (solo él puede invitar entrenadores).
--  2) Crea la tabla de invitaciones: código de un solo uso, caduca a los 7 días.
--  3) Funciones que usa la app: crear, anular y comprobar una invitación.
--  4) La base de datos solo deja crear un perfil de entrenador con una invitación
--     válida, y la marca como usada. Los deportistas no cambian.
--  5) Te marca a ti como responsable.
-- Si algo falla (por ejemplo, el email no está bien escrito), no se cambia nada.
-- Las cuentas que ya existen (la tuya, la de cualquier otro entrenador y las de los
-- deportistas) no se tocan.

begin;

-- 1) Responsable de la app
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;

-- 2) Invitaciones de entrenador
create table if not exists public.coach_invites (
  code        text primary key,
  created_by  uuid not null references auth.users(id) on delete cascade,
  note        text,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_by     uuid references auth.users(id) on delete set null,
  used_at     timestamptz,
  revoked_at  timestamptz
);
alter table public.coach_invites enable row level security;
revoke all on public.coach_invites from anon, authenticated;
grant select on public.coach_invites to authenticated;
drop policy if exists "El responsable ve sus invitaciones" on public.coach_invites;
create policy "El responsable ve sus invitaciones" on public.coach_invites
  for select to authenticated
  using (created_by = auth.uid());
-- (crear, anular y usar invitaciones solo se puede con las funciones de abajo)

-- 3) Funciones
create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (select 1 from public.app_admins where user_id = auth.uid());
$$;
revoke all on function public.is_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated;

create or replace function public.create_coach_invite(p_note text default null)
returns table (code text, expires_at timestamptz)
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_code text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_exp  timestamptz := now() + interval '7 days';
begin
  if not public.is_app_admin() then
    raise exception 'Solo el responsable de la app puede invitar entrenadores';
  end if;
  insert into public.coach_invites (code, created_by, note, expires_at)
  values (v_code, auth.uid(), nullif(left(trim(coalesce(p_note, '')), 80), ''), v_exp);
  return query select v_code, v_exp;
end;
$$;
revoke all on function public.create_coach_invite(text) from public, anon;
grant execute on function public.create_coach_invite(text) to authenticated;

create or replace function public.revoke_coach_invite(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  update public.coach_invites
     set revoked_at = now()
   where code = p_code and created_by = auth.uid()
     and used_by is null and revoked_at is null;
  return found;
end;
$$;
revoke all on function public.revoke_coach_invite(text) from public, anon;
grant execute on function public.revoke_coach_invite(text) to authenticated;

-- Para la pantalla de registro (antes de crear la cuenta). Solo dice si el código vale:
-- 'ok' | 'usada' | 'caducada' | 'anulada' | 'no_valida'
create or replace function public.check_coach_invite(p_code text)
returns text
language sql
stable
security definer
set search_path = public, auth
as $$
  select coalesce((
    select case
      when used_by is not null or used_at is not null then 'usada'
      when revoked_at is not null then 'anulada'
      when expires_at <= now() then 'caducada'
      else 'ok' end
    from public.coach_invites where code = p_code
  ), 'no_valida');
$$;
revoke all on function public.check_coach_invite(text) from public;
grant execute on function public.check_coach_invite(text) to anon, authenticated;

-- 4) Un perfil de entrenador nuevo necesita una invitación válida
-- (la app manda el código al crear la cuenta, en los datos de la cuenta: coach_invite)
create or replace function public.require_coach_invite()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_code text;
begin
  if new.role is distinct from 'coach' then
    return new;
  end if;
  -- Desde el propio SQL Editor de Supabase (sin usuario de la app) se permite, para arreglos a mano
  if coalesce(current_setting('request.jwt.claims', true), '') = '' then
    return new;
  end if;
  if auth.uid() is null or new.id is distinct from auth.uid() then
    raise exception 'Invitación de entrenador no válida';
  end if;
  select raw_user_meta_data ->> 'coach_invite' into v_code from auth.users where id = new.id;
  update public.coach_invites
     set used_by = new.id, used_at = now()
   where code = v_code and used_by is null and used_at is null
     and revoked_at is null and expires_at > now();
  if not found then
    raise exception 'Invitación de entrenador no válida, ya usada o caducada';
  end if;
  new.coach_id := null;
  return new;
end;
$$;
drop trigger if exists require_coach_invite on public.profiles;
create trigger require_coach_invite
  before insert on public.profiles
  for each row execute function public.require_coach_invite();

-- 5) Tú eres el responsable  ← CAMBIA TU_EMAIL_AQUI POR TU EMAIL (déjalo entre comillas)
insert into public.app_admins (user_id)
select id from auth.users where lower(email) = lower(trim('TU_EMAIL_AQUI'))
on conflict do nothing;

do $$
begin
  if not exists (select 1 from public.app_admins) then
    raise exception 'No encuentro ese email entre las cuentas. Revisa el PASO 5 (TU_EMAIL_AQUI) y vuelve a ejecutarlo: no se ha cambiado nada.';
  end if;
end;
$$;

commit;

-- Comprobación (opcional): debe salir 1 fila con tu email.
-- select u.email from public.app_admins a join auth.users u on u.id = a.user_id;
