-- 017: varias fotos por incidencia
--
-- `photo_url` guardaba una sola ruta. Una gotera se entiende mucho mejor con
-- la mancha del techo y el charco del suelo, así que las fotos pasan a ser una
-- lista.
--
-- La columna vieja se queda con lo que ya había en vez de migrarla: es texto
-- libre que en las filas antiguas contiene una URL pública de las que nunca
-- funcionaron, y la aplicación ya sabe sacar la ruta de ellas. Las pantallas
-- muestran la vieja y las nuevas juntas, y lo que se crea a partir de ahora
-- va solo en `photo_urls`.

alter table incidences
  add column if not exists photo_urls text[] not null default '{}';

comment on column incidences.photo_urls is
  'Rutas dentro del bucket incidence-photos. Se firman al mostrarlas: el bucket es privado.';

comment on column incidences.photo_url is
  'Obsoleta: una sola foto, y en filas antiguas una URL pública que nunca resolvió. Se sigue leyendo, no se escribe.';
