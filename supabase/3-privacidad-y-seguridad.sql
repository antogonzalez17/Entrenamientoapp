-- BLOQUE 1 (privacidad y seguridad). Se puede ejecutar antes o después del Merge.
-- 1) «Borrar mi cuenta»: el deportista borra su cuenta y todos sus datos.
-- 2) Nadie puede cambiar desde la app el rol ni el entrenador de una cuenta.
-- 3) Borra la copia de seguridad antigua (de octubre), que guardaba juntos
--    los datos de todos los deportistas y ya no usa la app.

begin;

-- 1) Borrar mi cuenta (solo deportistas)
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  my_role text;
begin
  if uid is null then
    raise exception 'Tienes que haber iniciado sesión';
  end if;
  select role into my_role from public.profiles where id = uid;
  if my_role = 'coach' then
    raise exception 'Las cuentas de entrenador no se pueden borrar desde la app';
  end if;
  delete from public.athlete_items where athlete_id = uid;
  delete from public.profiles where id = uid;
  delete from auth.users where id = uid;
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 2) Proteger el rol y el entrenador de cada cuenta
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null
     and (new.id is distinct from old.id
          or new.role is distinct from old.role
          or new.coach_id is distinct from old.coach_id) then
    raise exception 'No se puede cambiar el rol ni el entrenador de una cuenta desde la app';
  end if;
  return new;
end;
$$;
drop trigger if exists protect_profile_fields on public.profiles;
create trigger protect_profile_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- 3) Borrar la copia de seguridad antigua
delete from public.app_data where key in ('assignments', 'questionnaire-assignments');

commit;
