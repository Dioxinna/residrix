-- =============================================
-- MIGRATION 019: captura de incidencias desde fuera de la app
-- =============================================
-- Hasta ahora una incidencia solo nacía de un formulario con sesión
-- iniciada. WhatsApp y, más adelante, el correo traen mensajes de gente
-- que puede no tener cuenta, y que desde luego no trae community_id.
--
-- Dos piezas:
--   contact_channels  quién es ese teléfono o correo, y a qué comunidad
--                     pertenece. Mientras no exista la fila, no sabemos
--                     de quién nos hablan.
--   intake_messages   todo lo entrante aterriza aquí antes de ser nada.
--                     Lo que no se puede atribuir se queda «pending» y
--                     lo resuelve el despacho desde la bandeja.
-- =============================================

create table if not exists contact_channels (
  id uuid primary key default uuid_generate_v4(),
  firm_id uuid not null references firms(id) on delete cascade,
  kind text not null check (kind in ('whatsapp', 'email')),
  -- Teléfono en E.164 sin el «+», o correo en minúsculas. Lo normaliza
  -- quien escribe: aquí solo garantizamos que no se repita.
  identifier text not null,
  community_id uuid not null references communities(id) on delete cascade,
  profile_id uuid references profiles(id) on delete set null,
  display_name text,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (kind, identifier)
);

create index if not exists contact_channels_firm_idx on contact_channels(firm_id);
create index if not exists contact_channels_community_idx on contact_channels(community_id);

comment on table contact_channels is
  'Remitente externo (teléfono o correo) vinculado a una comunidad. Sin fila aquí, lo entrante va a la bandeja.';

create table if not exists intake_messages (
  id uuid primary key default uuid_generate_v4(),
  source text not null check (source in ('whatsapp', 'email')),
  -- id del proveedor. Meta y Resend entregan «al menos una vez»: el
  -- índice único de abajo es lo que impide duplicar la incidencia.
  external_id text not null,
  from_identifier text not null,
  to_identifier text,
  body text,
  raw jsonb not null,
  contact_channel_id uuid references contact_channels(id) on delete set null,
  incidence_id uuid references incidences(id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'converted', 'appended', 'discarded')),
  error text,
  received_at timestamptz not null default now(),
  unique (source, external_id)
);

create index if not exists intake_messages_pending_idx
  on intake_messages(received_at desc) where status = 'pending';
create index if not exists intake_messages_from_idx on intake_messages(from_identifier);

comment on table intake_messages is
  'Bandeja de entrada cruda. Un mensaje se convierte en incidencia, se añade a una existente, o espera a que el despacho lo vincule.';

-- ---------- incidences: de dónde vino y a quién responder ----------

alter table incidences
  add column if not exists source text not null default 'app',
  add column if not exists external_contact_id uuid
    references contact_channels(id) on delete set null;

do $mig$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'incidences_source_check'
  ) then
    alter table incidences
      add constraint incidences_source_check
      check (source in ('app', 'whatsapp', 'email'));
  end if;
end $mig$;

comment on column incidences.source is
  'Canal por el que entró: app, whatsapp o email.';
comment on column incidences.external_contact_id is
  'Si nació fuera de la app, por dónde se le responde a quien la abrió. reported_by puede ser null.';

-- ---------- RLS ----------
-- Mismo patrón que providers (011): lectura por firma, escritura solo admin.
-- Las pendientes sin vincular no tienen firma todavía, así que la bandeja
-- se sirve desde el servidor con rol de servicio, no desde el cliente.

alter table contact_channels enable row level security;
alter table intake_messages enable row level security;

drop policy if exists "contact_channels_select" on contact_channels;
create policy "contact_channels_select" on contact_channels
  for select using (firm_id = public.current_user_firm_id());

drop policy if exists "contact_channels_admin_insert" on contact_channels;
create policy "contact_channels_admin_insert" on contact_channels
  for insert with check (
    firm_id = public.current_user_firm_id()
    and public.current_user_role() = 'admin'
  );

drop policy if exists "contact_channels_admin_update" on contact_channels;
create policy "contact_channels_admin_update" on contact_channels
  for update using (
    firm_id = public.current_user_firm_id()
    and public.current_user_role() = 'admin'
  ) with check (
    firm_id = public.current_user_firm_id()
    and public.current_user_role() = 'admin'
  );

drop policy if exists "contact_channels_admin_delete" on contact_channels;
create policy "contact_channels_admin_delete" on contact_channels
  for delete using (
    firm_id = public.current_user_firm_id()
    and public.current_user_role() = 'admin'
  );

-- intake_messages: solo se leen las ya vinculadas a una firma. Las
-- pendientes son invisibles al cliente a propósito: pueden venir de
-- cualquiera y todavía no sabemos a quién pertenecen.
drop policy if exists "intake_messages_select" on intake_messages;
create policy "intake_messages_select" on intake_messages
  for select using (
    contact_channel_id in (
      select id from contact_channels
      where firm_id = public.current_user_firm_id()
    )
  );
