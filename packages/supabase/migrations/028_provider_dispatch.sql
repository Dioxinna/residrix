-- =============================================
-- MIGRATION 028: avisar al proveedor desde la incidencia
-- =============================================
-- Hasta ahora la conexión entre una incidencia y un proveedor era visual:
-- `ai_suggested_provider` guarda un *tipo* («plumber») y el detalle pintaba
-- los de ese tipo con botones de llamar y de email. Quien avisaba, y con qué
-- texto, no quedaba en ningún sitio.
--
-- Esto añade tres cosas:
--
--   1. `providers.is_default`, porque con tres fontaneros en la ficha no hay
--      a quién avisar sin preguntar. Uno por despacho y tipo, y el índice
--      parcial lo garantiza en la base en vez de confiar en la pantalla.
--
--   2. `firms.auto_dispatch_critical`, apagado por defecto. Un aviso
--      automático a un fontanero es un encargo de obra que se le factura a
--      la comunidad, y quien decide que algo es crítico es un modelo leyendo
--      el WhatsApp de un vecino: eso se enciende a mano o no se enciende.
--
--   3. `incidence_dispatches`, el registro de lo que salió. Sin él no se
--      puede contestar «¿quién llamó al fontanero?» cuando llega la factura,
--      que es la pregunta que de verdad importa.
-- =============================================

-- 1. El predeterminado por tipo -----------------------------------------

alter table providers
  add column if not exists is_default boolean not null default false;

-- Uno por despacho y tipo. Parcial: los que no son predeterminados no
-- compiten entre sí, así que puede haber cinco fontaneros y un favorito.
create unique index if not exists providers_default_per_type
  on providers (firm_id, provider_type)
  where is_default;

/**
 * Cambiar el favorito son dos escrituras —quitarle la marca al anterior y
 * ponérsela al nuevo— y tienen que ir en este orden: el índice de arriba se
 * comprueba fila a fila, así que un único UPDATE que hiciera las dos cosas
 * podría chocar consigo mismo según el orden en que Postgres toque las
 * filas. En una función van las dos en la misma transacción, y desde el
 * navegador es una sola llamada que no puede quedarse a medias.
 *
 * `security invoker`: deciden las policies de providers, igual que si el
 * update lo hubiera mandado el cliente.
 */
create or replace function public.set_default_provider(p_provider_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_firm_id uuid;
  v_type text;
begin
  select firm_id, provider_type into v_firm_id, v_type
    from providers where id = p_provider_id;

  if v_firm_id is null then
    raise exception 'Proveedor no encontrado';
  end if;

  update providers
     set is_default = false
   where firm_id = v_firm_id
     and provider_type = v_type
     and is_default
     and id <> p_provider_id;

  update providers
     set is_default = true
   where id = p_provider_id
     and not is_default;
end;
$$;

-- 2. El interruptor del aviso automático --------------------------------

alter table firms
  add column if not exists auto_dispatch_critical boolean not null default false;

-- 3. El registro ---------------------------------------------------------

create table if not exists incidence_dispatches (
  id uuid primary key default uuid_generate_v4(),
  incidence_id uuid not null references incidences(id) on delete cascade,
  firm_id uuid not null references firms(id) on delete cascade,

  -- El proveedor puede borrarse de la ficha y el parte enviado sigue
  -- habiendo salido: el nombre y el correo se copian aquí para que el
  -- histórico no se quede en blanco al limpiar el directorio.
  provider_id uuid references providers(id) on delete set null,
  provider_name text not null,
  provider_type text not null,
  provider_email text,

  channel text not null check (channel in ('email', 'whatsapp')),
  trigger text not null check (trigger in ('manual', 'auto_critical')),
  -- Nulo cuando lo mandó el automático: no hay persona detrás, y eso es
  -- precisamente lo que hay que poder distinguir.
  sent_by uuid references profiles(id) on delete set null,

  subject text not null,
  body text not null,
  sent_at timestamptz not null default now()
);

create index if not exists incidence_dispatches_incidence_idx
  on incidence_dispatches (incidence_id, sent_at desc);

create index if not exists incidence_dispatches_firm_idx
  on incidence_dispatches (firm_id, sent_at desc);

-- El automático sale una vez por incidencia y ya. Reclasificar, o marcar
-- treinta como críticas en lote, no puede convertirse en treinta
-- desplazamientos cobrados: lo garantiza el índice, no un select previo
-- que dos peticiones a la vez se saltarían.
create unique index if not exists incidence_dispatches_one_auto
  on incidence_dispatches (incidence_id)
  where trigger = 'auto_critical';

alter table incidence_dispatches enable row level security;

-- Ver, toda la firma: un president que entra a una incidencia debería poder
-- leer que ya se avisó al ascensorista. Escribir, solo el rol de servicio,
-- que se salta RLS: todo lo que escribe aquí pasa antes por una ruta que
-- comprueba sesión y rol, y una fila de auditoría que el cliente pudiera
-- inventar no auditaría nada.
drop policy if exists "incidence_dispatches_select" on incidence_dispatches;
create policy "incidence_dispatches_select" on incidence_dispatches
  for select using (firm_id = public.current_user_firm_id());
