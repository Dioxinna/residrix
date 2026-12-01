-- =============================================
-- MIGRATION 022: un teléfono en varias comunidades, y contador de IA
-- =============================================
-- Dos cosas que salieron al revisar el vínculo de WhatsApp:
--
--   1. `unique (kind, identifier)` era GLOBAL, no por despacho. Si el
--      despacho B vinculaba un número que ya tenía el A, el upsert de
--      /api/intake/link se lo llevaba: la fila cambiaba de comunidad y de
--      firma sin avisar a nadie. Una fuga entre inquilinos del SaaS.
--
--      Además impedía el caso legítimo: un propietario con pisos en dos
--      edificios tiene un solo teléfono. Con alquileres deja de ser raro,
--      porque el mismo número será inquilino de una vivienda y propietario
--      de otra.
--
--      La unicidad pasa a ser por comunidad. Cuando un número tenga más de
--      un destino posible, se le pregunta a él con una lista.
--
--   2. No había forma de saber cuánta IA se está gastando, y el triaje de
--      la bandeja corre sin despacho al que cobrársela.
-- =============================================

-- ---------- Un teléfono, varias comunidades ----------

alter table contact_channels drop constraint if exists contact_channels_kind_identifier_key;

do $mig$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'contact_channels_kind_identifier_community_key'
  ) then
    alter table contact_channels
      add constraint contact_channels_kind_identifier_community_key
      unique (kind, identifier, community_id);
  end if;
end
$mig$;

comment on constraint contact_channels_kind_identifier_community_key on contact_channels is
  'Por comunidad, no global: el mismo teléfono puede escribir a dos comunidades, y ningún despacho puede robarle el vínculo a otro.';

-- Qué le estamos preguntando al vecino: de qué incidencia habla, o desde
-- qué comunidad escribe.
alter table intake_messages
  add column if not exists awaiting_kind text
    check (awaiting_kind in ('thread', 'community'));

-- ---------- Contador de uso de IA ----------
-- Una fila por llamada. Sin cupo: esto informa, no corta.

create table if not exists ai_usage (
  id uuid primary key default uuid_generate_v4(),
  -- Null cuando la llamada no pertenece a ningún despacho: el triaje de un
  -- remitente que todavía no está vinculado a nada. Ese gasto lo asume el
  -- producto y conviene poder mirarlo aparte.
  firm_id uuid references firms(id) on delete cascade,
  kind text not null check (kind in ('triage', 'classify', 'transcribe', 'meeting_summary')),
  provider text not null,
  model text,
  ok boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists ai_usage_firm_idx on ai_usage(firm_id, created_at desc);
create index if not exists ai_usage_created_idx on ai_usage(created_at desc);

comment on table ai_usage is
  'Una fila por llamada a un proveedor de IA. Cuenta llamadas, no euros ni tokens.';

alter table ai_usage enable row level security;

-- Lectura para la firma propia; escribir solo lo hace el rol de servicio,
-- que se salta RLS, así que no hay policy de insert a propósito.
drop policy if exists "ai_usage_select" on ai_usage;
create policy "ai_usage_select" on ai_usage
  for select using (firm_id = public.current_user_firm_id());
