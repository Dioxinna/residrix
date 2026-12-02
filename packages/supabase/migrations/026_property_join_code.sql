-- =============================================
-- MIGRATION 026: código de alta por vivienda
-- =============================================
-- El código vivía solo en `communities`, y un piso que gestionamos en
-- alquiler fuera de nuestras comunidades no tiene ninguna. A su inquilino
-- solo se le podía atribuir por el teléfono del contrato: si no estaba, o
-- escribía desde otro número, se le pedía un código que no existía y su
-- mensaje quedaba pendiente sin que lo viera nadie.
--
-- Un código por vivienda lo arregla, y de paso ata el canal a la vivienda
-- concreta en vez de al edificio: la incidencia nace ya como de alquiler,
-- con su piso y su contrato, sin preguntar nada.
--
-- Los dos códigos comparten espacio de nombres —quien escribe manda seis
-- caracteres y no dice de qué son—, así que la generación comprueba las
-- dos tablas.
-- =============================================

alter table properties
  add column if not exists join_code text;

-- Reparte códigos a las viviendas que ya existen, evitando los que ya
-- están en uso en cualquiera de las dos tablas.
do $mig$
declare
  fila record;
  candidato text;
begin
  for fila in select id from properties where join_code is null loop
    loop
      candidato := upper(substr(md5(random()::text), 1, 6));
      exit when not exists (select 1 from properties where join_code = candidato)
            and not exists (select 1 from communities where join_code = candidato);
    end loop;
    update properties set join_code = candidato where id = fila.id;
  end loop;
end
$mig$;

alter table properties
  alter column join_code set default upper(substr(md5(random()::text), 1, 6));

alter table properties
  alter column join_code set not null;

do $mig$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'properties_join_code_key'
  ) then
    alter table properties add constraint properties_join_code_key unique (join_code);
  end if;
end
$mig$;

-- El default aleatorio puede chocar con un código de la otra tabla, y el
-- índice único de cada una no lo vería. Pasa una vez entre dieciséis
-- millones, pero el síntoma sería pésimo: dos sitios distintos con el
-- mismo código y la atribución eligiendo mal, en silencio.
create or replace function public.join_code_unique()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  intentos int := 0;
begin
  while intentos < 20 loop
    if tg_table_name = 'properties' then
      exit when not exists (select 1 from communities where join_code = new.join_code);
    else
      exit when not exists (select 1 from properties where join_code = new.join_code);
    end if;
    new.join_code := upper(substr(md5(random()::text), 1, 6));
    intentos := intentos + 1;
  end loop;
  return new;
end
$fn$;

drop trigger if exists properties_join_code_unique on properties;
create trigger properties_join_code_unique
  before insert on properties
  for each row execute function public.join_code_unique();

drop trigger if exists communities_join_code_unique on communities;
create trigger communities_join_code_unique
  before insert on communities
  for each row execute function public.join_code_unique();

comment on column properties.join_code is
  'Código que el inquilino manda por WhatsApp para quedar vinculado a esta vivienda. Comparte espacio de nombres con communities.join_code.';
