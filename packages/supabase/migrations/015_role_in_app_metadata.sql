-- 015: el rol vive también en auth.users.app_metadata
--
-- El proxy de Next necesita conocer el rol en cada request para enrutar al
-- panel de administrador o al portal de vecino. Leerlo del JWT evita una
-- consulta por request.
--
-- Va en app_metadata y no en user_metadata a propósito: user_metadata es
-- escribible por el propio usuario vía updateUser(), así que usarlo para
-- autorizar permitiría escalar privilegios. app_metadata solo lo escribe el
-- service role.
--
-- profiles.role sigue siendo la fuente de verdad; esto es una copia para
-- enrutado, y los layouts revalidan contra profiles.

-- Backfill de los usuarios existentes.
update auth.users u
set raw_app_meta_data = coalesce(u.raw_app_meta_data, '{}'::jsonb)
                        || jsonb_build_object('role', p.role)
from public.profiles p
where p.id = u.id
  and p.role is not null
  and coalesce(u.raw_app_meta_data->>'role', '') is distinct from p.role;

-- Mantener la copia sincronizada si el rol cambia en profiles (lo hace el
-- admin vía service role; el trigger anti-escalation ya impide que un
-- usuario se cambie el suyo).
create or replace function public.sync_role_to_app_metadata()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
                            || jsonb_build_object('role', new.role)
    where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists sync_role_to_app_metadata on public.profiles;
create trigger sync_role_to_app_metadata
  after update of role on public.profiles
  for each row
  execute function public.sync_role_to_app_metadata();
