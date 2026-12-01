-- =============================================
-- MIGRATION 021: triaje, adjuntos y referencia legible
-- =============================================
-- Cuatro carencias que salieron al probar la captura por WhatsApp en
-- producción:
--
--   1. Todo lo que entraba se convertía en incidencia, «gracias» incluido.
--      Ahora la IA decide antes, y el veredicto vive en intake_messages
--      para que la bandeja lo enseñe.
--   2. Las fotos se tiraban. Bucket nuevo, porque la policy de
--      incidence-photos exige un UUID de usuario en el primer tramo de la
--      ruta y un remitente externo no tiene cuenta.
--   3. No se le devolvía al vecino ninguna referencia con la que volver a
--      referirse a su aviso. El UUID no sirve: nadie lo lee en voz alta.
--   4. Un segundo aviso distinto se pegaba al hilo del primero. Ahora,
--      cuando la IA cree que es algo nuevo habiendo una incidencia
--      abierta, se le pregunta al vecino con dos botones y el mensaje
--      espera en «awaiting_choice».
-- =============================================

-- ---------- Referencia legible ----------
-- Secuencia global, no por despacho: no hay contención al insertar y el
-- número es único en todo el producto, así que «el #1041» no necesita que
-- nadie diga además de qué comunidad habla.

create sequence if not exists incidences_reference_seq;

alter table incidences add column if not exists reference bigint;

-- Backfill en orden de creación, para que los números cuenten la historia
-- en el mismo orden en que ocurrió.
with ordenadas as (
  select id, row_number() over (order by created_at, id) as n
  from incidences
)
update incidences i
set reference = o.n
from ordenadas o
where i.id = o.id and i.reference is null;

select setval(
  'incidences_reference_seq',
  coalesce((select max(reference) from incidences), 0) + 1,
  false
);

alter table incidences
  alter column reference set default nextval('incidences_reference_seq');

-- Una incidencia que entre entre el backfill y el default se quedaría sin
-- número, y el `set not null` de abajo tumbaría la migración entera. Esta
-- segunda pasada cierra esa rendija.
update incidences set reference = nextval('incidences_reference_seq')
where reference is null;

alter table incidences
  alter column reference set not null;

do $mig$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'incidences_reference_key'
  ) then
    alter table incidences add constraint incidences_reference_key unique (reference);
  end if;
end
$mig$;

comment on column incidences.reference is
  'Número correlativo legible (#1041). Es lo que se le dice al vecino por WhatsApp.';

-- Rutas dentro del bucket intake-media. Separadas de photo_urls porque son
-- de otro bucket y se firman con otro helper.
alter table incidences
  add column if not exists external_photo_paths text[] not null default '{}';

-- ---------- Triaje y adjuntos del mensaje entrante ----------

alter table intake_messages
  -- null = no se llegó a evaluar (sin IA en el plan, o tope de triajes
  -- alcanzado). Distinto de false, que es un veredicto.
  add column if not exists is_incidence boolean,
  add column if not exists triage_reason text,
  add column if not exists media_paths text[] not null default '{}',
  -- La incidencia abierta sobre la que le hemos preguntado.
  add column if not exists awaiting_for uuid references incidences(id) on delete set null;

alter table intake_messages drop constraint if exists intake_messages_status_check;
alter table intake_messages add constraint intake_messages_status_check
  check (status in ('pending', 'converted', 'appended', 'discarded', 'awaiting_choice'));

comment on column intake_messages.is_incidence is
  'Veredicto de la IA. null = sin evaluar, false = no parece incidencia (se queda en la bandeja).';

-- ---------- Storage: intake-media ----------
-- Ruta: <intake_message_id>/<n>.<ext>
--
-- No lleva policy de escritura a propósito: solo sube el rol de servicio
-- desde el webhook, y ese se salta RLS. Un mensaje todavía sin vincular no
-- lo ve ningún cliente, igual que su texto: la bandeja se sirve con rol de
-- servicio y firma las URLs desde ahí.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'intake-media',
  'intake-media',
  false,
  10485760, -- 10 MB, por encima de lo que comprime WhatsApp
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do nothing;

drop policy if exists "intake_media_read" on storage.objects;
create policy "intake_media_read" on storage.objects
  for select using (
    bucket_id = 'intake-media'
    -- Se resuelve contra incidences, no contra intake_messages: la
    -- subconsulta pasa por incidences_select y hereda su visibilidad, así
    -- que el vecino ve las fotos de su propia incidencia igual que el
    -- administrador. Por intake_messages no funcionaría: su policy es por
    -- firma, y un vecino no tiene firma.
    and name in (select unnest(external_photo_paths) from incidences)
  );
