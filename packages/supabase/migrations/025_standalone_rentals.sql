-- =============================================
-- MIGRATION 025: pisos de alquiler fuera de una comunidad propia
-- =============================================
-- El despacho gestiona alquileres de propietarios cuyo edificio puede
-- llevarlo otro administrador. Hasta ahora eso no cabía: `properties`
-- exigía comunidad, e `incidences` también, y TODAS las policies de
-- incidencias cuelgan de `community_id`.
--
-- Tres cambios, en este orden:
--
--   1. La vivienda sabe de qué despacho es por sí misma (`firm_id`), y
--      distingue si es de una comunidad gestionada o un alquiler suelto
--      (`kind`). Sin comunidad, lleva su propia dirección.
--   2. La incidencia también sabe de qué despacho es. Un trigger lo
--      rellena desde la comunidad cuando la hay, para que ningún camino de
--      código existente tenga que cambiar.
--   3. Las policies ganan la rama por despacho, y una por denunciante, que
--      es lo que permite al inquilino de un piso suelto ver la suya.
-- =============================================

-- ---------- Viviendas ----------

alter table properties
  add column if not exists firm_id uuid references firms(id) on delete cascade,
  add column if not exists kind text not null default 'community'
    check (kind in ('community', 'rental')),
  -- Solo para las que no están en una comunidad nuestra.
  add column if not exists address text,
  add column if not exists city text,
  add column if not exists postal_code text;

update properties p
set firm_id = c.firm_id
from communities c
where p.community_id = c.id and p.firm_id is null;

alter table properties alter column firm_id set not null;
alter table properties alter column community_id drop not null;

create index if not exists properties_firm_idx on properties(firm_id, kind);

do $mig$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'properties_located_check'
  ) then
    alter table properties add constraint properties_located_check
      check (community_id is not null or address is not null);
  end if;
end
$mig$;

comment on column properties.kind is
  'community = piso de un edificio que administramos; rental = piso en alquiler, que puede estar en un edificio ajeno.';

-- ---------- Incidencias ----------

alter table incidences
  add column if not exists firm_id uuid references firms(id) on delete cascade;

update incidences i
set firm_id = c.firm_id
from communities c
where i.community_id = c.id and i.firm_id is null;

-- El trigger va ANTES del not null: así los formularios que hoy insertan
-- sin firm_id —el del vecino en web y en móvil— siguen funcionando sin
-- tocar una línea.
create or replace function public.incidences_fill_firm()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if new.firm_id is null then
    if new.community_id is not null then
      select c.firm_id into new.firm_id from communities c where c.id = new.community_id;
    elsif new.property_id is not null then
      select p.firm_id into new.firm_id from properties p where p.id = new.property_id;
    end if;
  end if;
  return new;
end
$fn$;

drop trigger if exists incidences_fill_firm on incidences;
create trigger incidences_fill_firm
  before insert or update on incidences
  for each row execute function public.incidences_fill_firm();

alter table incidences alter column firm_id set not null;
alter table incidences alter column community_id drop not null;

create index if not exists incidences_firm_idx on incidences(firm_id, created_at desc);

do $mig$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'incidences_located_check'
  ) then
    alter table incidences add constraint incidences_located_check
      check (community_id is not null or property_id is not null);
  end if;
end
$mig$;

-- ---------- Canales de contacto ----------
-- El inquilino de un piso suelto tampoco tiene comunidad.

alter table contact_channels alter column community_id drop not null;

do $mig$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'contact_channels_located_check'
  ) then
    alter table contact_channels add constraint contact_channels_located_check
      check (community_id is not null or property_id is not null);
  end if;
end
$mig$;

-- Con community_id nullable, el índice anterior dejaría de deduplicar: en
-- SQL dos nulos no son iguales. NULLS NOT DISTINCT lo arregla.
alter table contact_channels
  drop constraint if exists contact_channels_kind_identifier_community_key;

do $mig$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'contact_channels_destino_key'
  ) then
    alter table contact_channels add constraint contact_channels_destino_key
      unique nulls not distinct (kind, identifier, community_id, property_id);
  end if;
end
$mig$;

-- ---------- Policies ----------

drop policy if exists "properties_select" on properties;
create policy "properties_select" on properties
  for select using (
    community_id = public.current_user_community_id()
    or firm_id = public.current_user_firm_id()
  );

drop policy if exists "properties_admin_write" on properties;
create policy "properties_admin_write" on properties
  for all using (
    public.current_user_role() = 'admin'
    and firm_id = public.current_user_firm_id()
  ) with check (
    public.current_user_role() = 'admin'
    and firm_id = public.current_user_firm_id()
  );

-- Las tres de incidencias ganan la rama por despacho. La de denunciante es
-- lo que deja al inquilino de un piso suelto ver la suya: sin comunidad,
-- ninguna de las otras ramas le alcanza.
drop policy if exists "incidences_select" on incidences;
create policy "incidences_select" on incidences
  for select using (
    community_id = public.current_user_community_id()
    or community_id in (
      select id from communities where firm_id = public.current_user_firm_id()
    )
    or (
      public.current_user_role() in ('admin', 'president')
      and firm_id = public.current_user_firm_id()
    )
    or reported_by = auth.uid()
  );

drop policy if exists "incidences_update_admin" on incidences;
create policy "incidences_update_admin" on incidences
  for update using (
    community_id in (
      select id from communities where firm_id = public.current_user_firm_id()
    )
    or (
      public.current_user_role() = 'admin'
      and firm_id = public.current_user_firm_id()
    )
  ) with check (
    community_id in (
      select id from communities where firm_id = public.current_user_firm_id()
    )
    or (
      public.current_user_role() = 'admin'
      and firm_id = public.current_user_firm_id()
    )
  );

comment on column incidences.firm_id is
  'Despacho dueño de la incidencia. Lo rellena un trigger desde la comunidad o la vivienda; es lo que sostiene las incidencias de pisos sin comunidad.';
