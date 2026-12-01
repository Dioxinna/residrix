-- =============================================
-- MIGRATION 020: cerrar dos huecos en las policies de incidencias
-- =============================================
-- Ninguno lo introduce la captura externa, pero abrir un canal a gente
-- de fuera los vuelve explotables, así que van antes.
--
-- 1) messages_insert solo comprobaba «sender_id = auth.uid()»: cualquier
--    usuario autenticado podía escribir en el hilo de una incidencia que
--    no puede ni leer, con solo conocer su id. Ahora el hilo tiene que
--    serle visible, resolviéndolo por la propia policy de incidences.
--
-- 2) incidences_update_admin tenía «using» sin «with check»: el estado
--    de partida se comprobaba, el de llegada no. Un administrador podía
--    mover una incidencia a una comunidad de otra firma. Mismo predicado
--    en ambos lados.
-- =============================================

drop policy if exists "messages_insert" on incidence_messages;
create policy "messages_insert" on incidence_messages
  for insert with check (
    sender_id = auth.uid()
    -- Subconsulta filtrada por incidences_select: si no la ves, no escribes.
    and incidence_id in (select id from incidences)
  );

drop policy if exists "incidences_update_admin" on incidences;
create policy "incidences_update_admin" on incidences
  for update using (
    community_id in (
      select id from communities
      where firm_id = public.current_user_firm_id()
    )
  ) with check (
    community_id in (
      select id from communities
      where firm_id = public.current_user_firm_id()
    )
  );
