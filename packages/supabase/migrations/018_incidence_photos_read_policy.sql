-- =============================================
-- MIGRATION 018: arreglar la lectura de incidence-photos
-- =============================================
-- La policy de 014 resuelve el permiso por el firm_id de QUIEN SUBIÓ la
-- foto. Los vecinos que entran por invitación solo reciben community_id
-- y role: su firm_id queda a null (ver signup-with-invitation). Resultado:
--
--   - admin: community_id null → la primera rama nunca casa; y la segunda
--     compara contra el firm_id del vecino, que es null → no veía NINGUNA
--     foto de sus propios vecinos.
--   - president: sí funcionaba, por la primera rama (misma comunidad).
--
-- La web lo rodea firmando las URLs con el rol de servicio, autorizando
-- antes con la fila de la incidencia. Esta migración arregla la policy en
-- sí, para que el móvil (que firma con la sesión del usuario) también
-- pueda mostrarlas.
--
-- Cambio: el vínculo con el despacho se resuelve por la comunidad del que
-- subió la foto (communities.firm_id), no por su profiles.firm_id.
-- =============================================

drop policy if exists "incidence_photos_read" on storage.objects;

create policy "incidence_photos_read" on storage.objects
  for select using (
    bucket_id = 'incidence-photos'
    and (string_to_array(name, '/'))[1]::uuid in (
      select p.id
      from public.profiles p
      left join public.communities c on c.id = p.community_id
      where
        p.community_id = public.current_user_community_id()
        or (
          public.current_user_role() in ('admin', 'president')
          and public.current_user_firm_id() is not null
          and (
            p.firm_id = public.current_user_firm_id()
            or c.firm_id = public.current_user_firm_id()
          )
        )
    )
  );
