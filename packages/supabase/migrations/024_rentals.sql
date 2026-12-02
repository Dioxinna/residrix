-- =============================================
-- MIGRATION 024: viviendas, propietarios y contratos de alquiler
-- =============================================
-- El despacho gestiona arrendamientos de los propietarios de sus
-- comunidades, y las incidencias de esos pisos se tratan en el mismo
-- sistema que las de la comunidad.
--
-- Hasta ahora una vivienda no existía como entidad: `unit_number` era
-- texto suelto en `profiles` y en `invitations`. El rol `tenant` estaba en
-- el check desde el principio y ningún camino de código lo distinguía de
-- `neighbor`.
--
-- Dos decisiones que explican la forma de esto:
--
--   - El propietario NO tiene login. Se modela como entidad para que
--     dárselo después no obligue a migrar datos: ahí está `profile_id`,
--     vacío.
--   - La incidencia de un alquiler SIGUE colgando de `community_id`, con
--     las mismas policies de siempre. `scope` solo decide a quién se le
--     factura la reparación y cómo se filtra la pantalla. Es lo que evita
--     rehacer toda la captura por WhatsApp.
-- =============================================

-- ---------- Propietario ----------

create table if not exists owners (
  id uuid primary key default uuid_generate_v4(),
  firm_id uuid not null references firms(id) on delete cascade,
  full_name text not null,
  email text,
  phone text,
  -- El hueco para cuando el propietario tenga cuenta. Hoy siempre null.
  profile_id uuid references profiles(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists owners_firm_idx on owners(firm_id);

comment on table owners is
  'Propietario de una o varias viviendas. Sin cuenta: profile_id es el hueco para dársela luego.';

-- ---------- Vivienda ----------

create table if not exists properties (
  id uuid primary key default uuid_generate_v4(),
  community_id uuid not null references communities(id) on delete cascade,
  -- El mismo texto que hoy vive suelto en profiles.unit_number («2ºC»).
  unit_number text not null,
  owner_id uuid references owners(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (community_id, unit_number)
);

create index if not exists properties_community_idx on properties(community_id);
create index if not exists properties_owner_idx on properties(owner_id);

-- Backfill: una vivienda por cada unit_number distinto que ya exista. Se
-- hace aquí y no a mano para que ningún entorno se quede a medias.
-- `unit_number` se queda donde está, en desuso, hasta que esto esté
-- verificado en producción.
insert into properties (community_id, unit_number)
select distinct p.community_id, trim(p.unit_number)
from profiles p
where p.community_id is not null
  and p.unit_number is not null
  and trim(p.unit_number) <> ''
on conflict (community_id, unit_number) do nothing;

-- ---------- Contrato ----------

create table if not exists leases (
  id uuid primary key default uuid_generate_v4(),
  firm_id uuid not null references firms(id) on delete cascade,
  property_id uuid not null references properties(id) on delete cascade,
  -- El inquilino puede tener cuenta o no, igual que el propietario.
  tenant_profile_id uuid references profiles(id) on delete set null,
  tenant_name text not null,
  tenant_email text,
  tenant_phone text,
  starts_on date not null,
  ends_on date,
  rent_cents int not null default 0,
  deposit_cents int,
  status text not null default 'active'
    check (status in ('draft', 'active', 'ended')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Una vivienda no puede tener dos contratos vigentes a la vez.
  constraint leases_dates_check check (ends_on is null or ends_on >= starts_on)
);

create index if not exists leases_firm_idx on leases(firm_id);
create index if not exists leases_property_idx on leases(property_id);
create unique index if not exists leases_one_active_per_property
  on leases(property_id) where status = 'active';

comment on index leases_one_active_per_property is
  'Un piso solo puede estar alquilado a una persona a la vez. Los borradores y los terminados no cuentan.';

drop trigger if exists owners_updated_at on owners;
create trigger owners_updated_at
  before update on owners
  for each row execute function update_updated_at();

drop trigger if exists leases_updated_at on leases;
create trigger leases_updated_at
  before update on leases
  for each row execute function update_updated_at();

-- ---------- Incidencias de alquiler ----------

alter table incidences
  add column if not exists scope text not null default 'community'
    check (scope in ('community', 'rental')),
  add column if not exists property_id uuid references properties(id) on delete set null,
  add column if not exists lease_id uuid references leases(id) on delete set null;

create index if not exists incidences_scope_idx on incidences(community_id, scope);

comment on column incidences.scope is
  'community = asunto del edificio; rental = del piso alquilado. No cambia quién la ve, solo a quién se le factura.';

-- El canal de contacto puede apuntar a una vivienda concreta: así el
-- inquilino que escribe desde su móvil cae en su piso sin pasar por la
-- bandeja. Estaba previsto desde la 019 y se dejó fuera porque properties
-- no existía todavía.
alter table contact_channels
  add column if not exists property_id uuid references properties(id) on delete set null;

-- ---------- RLS ----------
-- Calcadas de providers (011): ver, toda la firma; tocar, solo admin.

alter table owners enable row level security;
alter table properties enable row level security;
alter table leases enable row level security;

drop policy if exists "owners_select" on owners;
create policy "owners_select" on owners
  for select using (firm_id = public.current_user_firm_id());

drop policy if exists "owners_admin_write" on owners;
create policy "owners_admin_write" on owners
  for all using (
    firm_id = public.current_user_firm_id()
    and public.current_user_role() = 'admin'
  ) with check (
    firm_id = public.current_user_firm_id()
    and public.current_user_role() = 'admin'
  );

-- Las viviendas se ven como las incidencias: la tuya si vives ahí, todas
-- las de la firma si la administras.
drop policy if exists "properties_select" on properties;
create policy "properties_select" on properties
  for select using (
    community_id = public.current_user_community_id()
    or community_id in (
      select id from communities where firm_id = public.current_user_firm_id()
    )
  );

drop policy if exists "properties_admin_write" on properties;
create policy "properties_admin_write" on properties
  for all using (
    public.current_user_role() = 'admin'
    and community_id in (
      select id from communities where firm_id = public.current_user_firm_id()
    )
  ) with check (
    public.current_user_role() = 'admin'
    and community_id in (
      select id from communities where firm_id = public.current_user_firm_id()
    )
  );

-- Un contrato lo ve el despacho, y el inquilino el suyo. El propietario
-- todavía no tiene cuenta, así que no hay nada que escribir para él.
drop policy if exists "leases_select" on leases;
create policy "leases_select" on leases
  for select using (
    firm_id = public.current_user_firm_id()
    or tenant_profile_id = auth.uid()
  );

drop policy if exists "leases_admin_write" on leases;
create policy "leases_admin_write" on leases
  for all using (
    firm_id = public.current_user_firm_id()
    and public.current_user_role() = 'admin'
  ) with check (
    firm_id = public.current_user_firm_id()
    and public.current_user_role() = 'admin'
  );
