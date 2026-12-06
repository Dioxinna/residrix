-- =============================================
-- MIGRATION 029: estado de entrega de lo que sale por WhatsApp
-- =============================================
-- Hasta ahora un envío por WhatsApp se daba por bueno en cuanto Meta
-- respondía 200 al POST, y el identificador del mensaje se tiraba. Eso
-- cuenta como enviado dos cosas que no lo son:
--
--   1. El **pacing** de cartera. Meta puede retener un mensaje iniciado por
--      el negocio y entregarlo más tarde, o descartarlo directamente. Un
--      mensaje descartado no da error en el POST: aparece después, y solo
--      como webhook de estado `failed` con el código 135000. Sin guardar el
--      wamid no hay nada con lo que casar ese webhook, así que un comunicado
--      que Meta tiró se quedaba apuntado como entregado.
--
--   2. Los fallos normales de entrega: número que ya no existe, usuario que
--      bloqueó el número, teléfono apagado durante toda la validez.
--
-- Esta tabla es el libro de lo que sale por plantilla —comunicados y avisos
-- de cambio en una incidencia— y el webhook de Meta la va cerrando. No
-- registra los textos libres de dentro de la ventana de 24 h: ahí hay una
-- conversación abierta y el vecino acaba de escribir, así que ni hay pacing
-- ni hace falta auditar nada.
--
-- No se reintenta nada automáticamente. Un comunicado que Meta descartó
-- puede volver a mandarse, pero decidirlo es del administrador: reintentar
-- solo porque el estado dice `failed` es la forma más rápida de mandar el
-- mismo aviso tres veces.
-- =============================================

create table if not exists whatsapp_sends (
  id uuid primary key default uuid_generate_v4(),
  firm_id uuid not null references firms(id) on delete cascade,
  community_id uuid references communities(id) on delete set null,

  -- De qué era el mensaje. Uno de los dos va relleno, nunca los dos.
  kind text not null check (kind in ('announcement', 'incidence_update')),
  announcement_id uuid references announcements(id) on delete cascade,
  incidence_id uuid references incidences(id) on delete cascade,

  template text not null,
  -- El teléfono tal como lo manda Meta: solo dígitos.
  to_identifier text not null,

  -- El `wamid` que devuelve el POST. Es la única forma de casar el webhook
  -- de estado con el envío. Nulo si Meta rechazó el envío en el momento:
  -- entonces ya nació fallido y no habrá webhook ninguno.
  wamid text,

  --   accepted  Meta aceptó el POST y no ha dicho nada más todavía.
  --   sent      salió de Meta.
  --   delivered llegó al teléfono.
  --   read      lo abrió.
  --   failed    no llegó, y `error_code` dice por qué.
  status text not null default 'accepted'
    check (status in ('accepted', 'sent', 'delivered', 'read', 'failed')),
  error_code integer,
  error_detail text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Meta reentrega los webhooks de estado, así que el mismo wamid llega
-- varias veces. El índice lo hace casable y de paso impide duplicar la fila
-- del envío. Parcial porque los rechazados en el momento no tienen wamid y
-- no deben competir entre sí.
create unique index if not exists whatsapp_sends_wamid
  on whatsapp_sends (wamid)
  where wamid is not null;

create index if not exists whatsapp_sends_announcement_idx
  on whatsapp_sends (announcement_id)
  where announcement_id is not null;

create index if not exists whatsapp_sends_incidence_idx
  on whatsapp_sends (incidence_id)
  where incidence_id is not null;

create index if not exists whatsapp_sends_firm_idx
  on whatsapp_sends (firm_id, created_at desc);

alter table whatsapp_sends enable row level security;

-- Ver, todo el despacho: «¿le llegó el aviso del corte de agua?» es una
-- pregunta que contesta quien atiende el teléfono, no solo quien publicó.
-- Escribir, solo el rol de servicio, que se salta RLS: lo que hay aquí lo
-- dice Meta por webhook firmado, y una fila que el cliente pudiera escribir
-- no probaría nada.
drop policy if exists "whatsapp_sends_select" on whatsapp_sends;
create policy "whatsapp_sends_select" on whatsapp_sends
  for select using (firm_id = public.current_user_firm_id());
