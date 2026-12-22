-- =============================================
-- MIGRATION 030: el límite se cuenta en viviendas, no en comunidades
-- =============================================
-- `check_community_limit` es de la 009, de cuando se cobraba por comunidad:
-- comparaba el número de filas de `communities` con `subscription_quantity`.
-- Desde que se cobra por vivienda, ese campo guarda **unidades facturadas**
-- y el trigger lo leía como «comunidades permitidas». Las dos lecturas se
-- contradicen:
--
--   - Un despacho con 30 viviendas en una sola comunidad tiene quantity=5
--     (30 menos las 25 gratis) y el trigger le dejaba crear 5 comunidades.
--   - Uno con 40 comunidades pequeñas chocaba con el límite aunque estuviera
--     pagando exactamente lo que le toca.
--   - Y con quantity=0 y la suscripción activa —el caso de un plan puesto a
--     mano— `allowed` salía 0 y no se podía crear **ninguna** comunidad, que
--     es peor que no tener suscripción.
--
-- Ahora cuenta lo mismo que la factura y lo mismo que enseña la pantalla de
-- comunidades: unidades declaradas contra unidades cubiertas, que son las
-- facturadas más el tramo gratis.
--
-- La primera comunidad entra siempre, tenga el tamaño que tenga. Es lo que
-- hacía el trigger viejo y hay que conservarlo: desde que el alta crea la
-- comunidad, cualquier otra cosa impediría registrarse a un despacho cuyo
-- primer edificio pase de 25 viviendas, que no podría ni llegar a la
-- pantalla de pago. Queda cubierta por el aviso de la pantalla de
-- comunidades, que ya dice cuándo se han pasado del tramo gratis.
--
-- El tramo gratis está repetido en `lib/billing/price.ts` (FREE_UNITS). Si
-- cambia allí, cambia aquí.
-- =============================================

create or replace function public.check_community_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  free_units constant int := 25;
  declared_units int;
  covered_units int;
  billed_units int;
  sub_status text;
begin
  select coalesce(sum(units_count), 0) into declared_units
    from communities where firm_id = new.firm_id;

  -- Despacho sin ninguna comunidad: pasa, sea del tamaño que sea.
  if declared_units = 0 and not exists (
    select 1 from communities where firm_id = new.firm_id
  ) then
    return new;
  end if;

  select coalesce(subscription_quantity, 0), subscription_status
    into billed_units, sub_status
    from firms where id = new.firm_id;

  if sub_status is null or sub_status not in ('active', 'trialing') then
    billed_units := 0;
  end if;

  covered_units := free_units + billed_units;

  -- La comunidad que entra cuenta con las suyas: si no cabe, no entra.
  if declared_units + coalesce(new.units_count, 0) > covered_units then
    raise exception 'COMMUNITY_LIMIT_REACHED'
      using hint = format(
        'Tienes %s unidades cubiertas y estas serían %s. Ajusta la cantidad en /billing.',
        covered_units, declared_units + coalesce(new.units_count, 0));
  end if;

  return new;
end;
$$;

-- El trigger ya existe desde la 009 y apunta a esta misma función, pero se
-- vuelve a declarar para que aplicar solo esta migración deje el sistema
-- completo.
drop trigger if exists enforce_community_limit on communities;
create trigger enforce_community_limit
  before insert on communities
  for each row execute function public.check_community_limit();
