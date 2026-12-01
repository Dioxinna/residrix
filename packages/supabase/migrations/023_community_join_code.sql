-- =============================================
-- MIGRATION 023: código de comunidad para atribuir remitentes
-- =============================================
-- Con un único número de WhatsApp para todos los despachos, un teléfono
-- desconocido no pertenece a nadie: el mensaje no trae nada que diga de
-- qué despacho es. Hasta ahora eso lo resolvía una bandeja que, además,
-- veían todos los despachos a la vez.
--
-- Dos mecanismos, en este orden:
--
--   1. El teléfono. Si el número aparece en una sola cuenta de todo el
--      producto, se vincula solo y no pasa por ninguna bandeja.
--   2. Este código. El despacho lo reparte —cartel del portal, circular—
--      y quien escribe por primera vez lo manda. Seis caracteres en
--      hexadecimal: sin vocales que formen palabras y sin las parejas que
--      se confunden al leerlas (0/O, 1/I), porque va impreso en un papel.
-- =============================================

alter table communities
  add column if not exists join_code text;

-- A las que ya existen hay que darles uno. El bucle es por si md5 repite:
-- con 16 millones de combinaciones es improbable, pero el índice único de
-- abajo no perdona.
do $mig$
declare
  fila record;
  candidato text;
begin
  for fila in select id from communities where join_code is null loop
    loop
      candidato := upper(substr(md5(random()::text), 1, 6));
      exit when not exists (select 1 from communities where join_code = candidato);
    end loop;
    update communities set join_code = candidato where id = fila.id;
  end loop;
end
$mig$;

alter table communities
  alter column join_code set default upper(substr(md5(random()::text), 1, 6));

alter table communities
  alter column join_code set not null;

do $mig$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'communities_join_code_key'
  ) then
    alter table communities add constraint communities_join_code_key unique (join_code);
  end if;
end
$mig$;

comment on column communities.join_code is
  'Código que un vecino manda por WhatsApp para que su número quede vinculado a esta comunidad.';
