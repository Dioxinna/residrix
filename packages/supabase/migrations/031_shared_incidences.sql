-- 031: un mismo aviso, varios vecinos.
--
-- Hasta aquí una incidencia tenía un único avisador externo
-- (`incidences.external_contact_id`) y `reply.ts` respondía solo a ese. Por
-- eso el mismo problema avisado por dos vecinos acababa en dos incidencias:
-- al triar un mensaje solo se miraban las abiertas de quien escribía.
--
-- Ahora, cuando la IA cree que un mensaje habla de algo que ya está
-- abierto en la comunidad, se le pregunta al vecino y, si dice que sí, su
-- mensaje se une a ese aviso. Eso exige dos cosas que no existían: que una
-- incidencia pueda tener varios avisadores, y que se sepa cuál de ellos
-- escribió cada mensaje del hilo.

-- ---------- quiénes han avisado ----------

create table if not exists incidence_reporters (
  incidence_id uuid not null references incidences(id) on delete cascade,
  contact_channel_id uuid not null references contact_channels(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (incidence_id, contact_channel_id)
);

comment on table incidence_reporters is
  'Canales desde los que se ha avisado de esta incidencia. El primero sigue estando además en incidences.external_contact_id, que es de donde salió el aviso original.';

create index if not exists incidence_reporters_channel_idx
  on incidence_reporters(contact_channel_id);

-- El avisador original de cada incidencia que ya existe, para que el aviso
-- de novedades no dependa de dos sitios distintos.
insert into incidence_reporters (incidence_id, contact_channel_id)
select id, external_contact_id
from incidences
where external_contact_id is not null
on conflict do nothing;

-- ---------- de quién es cada mensaje del hilo ----------

-- `sender_id` apunta a `profiles` y un vecino de WhatsApp no tiene cuenta,
-- así que todo lo que entraba de fuera se guardaba sin autor y la pantalla
-- lo enseñaba como «Usuario eliminado». Con dos vecinos en el mismo hilo
-- eso pasa de molesto a inservible.
alter table incidence_messages
  add column if not exists external_contact_id uuid
    references contact_channels(id) on delete set null;

comment on column incidence_messages.external_contact_id is
  'Quién lo escribió cuando no tiene cuenta en la app. Excluyente con sender_id en la práctica: uno de los dos.';

-- ---------- RLS ----------
-- Se hereda la visibilidad de la incidencia en vez de repetirla, como en la
-- 020. Escribir solo lo hace el rol de servicio, que se salta RLS: estas
-- filas las pone el circuito de entrada, nunca un cliente.

alter table incidence_reporters enable row level security;

drop policy if exists "incidence_reporters_select" on incidence_reporters;
create policy "incidence_reporters_select" on incidence_reporters
  for select using (
    incidence_id in (select id from incidences)
  );
