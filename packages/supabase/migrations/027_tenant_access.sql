-- =============================================
-- MIGRATION 027: el inquilino como figura con acceso propio
-- =============================================
-- El rol `tenant` estaba en el check de profiles desde el principio y
-- ningún camino de código lo distinguía de `neighbor`. Con los alquileres
-- eso dejó de ser deuda teórica:
--
--   - Un inquilino de un piso que no está en ninguna de nuestras
--     comunidades no tiene `community_id`, así que la zona de vecino le
--     echaba a /sin-comunidad para siempre.
--   - Y aunque entrara, no podría reportar nada: la única policy de
--     inserción exige `community_id = current_user_community_id()`, que
--     con los dos lados nulos no es cierto, es nulo.
--
-- Esta migración le da la puerta que le faltaba, y solo sobre su vivienda.
-- =============================================

drop policy if exists "incidences_insert_tenant" on incidences;
create policy "incidences_insert_tenant" on incidences
  for insert with check (
    reported_by = auth.uid()
    and scope = 'rental'
    -- Solo sobre el piso que tiene alquilado, y solo mientras lo tenga.
    and property_id in (
      select l.property_id
      from leases l
      where l.tenant_profile_id = auth.uid()
        and l.status = 'active'
    )
  );

-- Para poder mirar el contrato por correo cuando el perfil aún no está
-- enlazado. Sin esto, enlazarlo exige recorrer la tabla entera.
create index if not exists leases_tenant_email_idx
  on leases(lower(tenant_email)) where tenant_email is not null;

create index if not exists leases_tenant_profile_idx
  on leases(tenant_profile_id) where tenant_profile_id is not null;

comment on column leases.tenant_profile_id is
  'Cuenta del inquilino, cuando la tiene. Se enlaza sola al entrar si su correo coincide con tenant_email.';
