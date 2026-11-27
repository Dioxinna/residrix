-- Borrado de cuenta (RGPD art. 17 y App Store 5.1.1(v)).
--
-- Al borrar un usuario de auth.users su fila de profiles cae por cascada,
-- pero las incidencias, mensajes, comunicados y documentos que escribió
-- apuntaban a profiles(id) con NOT NULL y sin ON DELETE: el borrado fallaba
-- con violación de clave foránea.
--
-- La comunidad necesita conservar el histórico de gestión (una gotera
-- reportada hace un año sigue siendo un hecho del edificio), pero no el dato
-- personal de quién lo escribió. Así que estas referencias pasan a ser
-- anulables con ON DELETE SET NULL: el contenido se queda, la persona
-- desaparece. La interfaz muestra "Usuario eliminado" donde falta el nombre.

begin;

-- Incidencias
alter table incidences
  alter column reported_by drop not null;

alter table incidences
  drop constraint incidences_reported_by_fkey,
  add constraint incidences_reported_by_fkey
    foreign key (reported_by) references profiles(id) on delete set null;

-- Mensajes del hilo de una incidencia
alter table incidence_messages
  alter column sender_id drop not null;

alter table incidence_messages
  drop constraint incidence_messages_sender_id_fkey,
  add constraint incidence_messages_sender_id_fkey
    foreign key (sender_id) references profiles(id) on delete set null;

-- Comunicados
alter table announcements
  alter column author_id drop not null;

alter table announcements
  drop constraint announcements_author_id_fkey,
  add constraint announcements_author_id_fkey
    foreign key (author_id) references profiles(id) on delete set null;

-- Documentos
alter table documents
  alter column uploaded_by drop not null;

alter table documents
  drop constraint documents_uploaded_by_fkey,
  add constraint documents_uploaded_by_fkey
    foreign key (uploaded_by) references profiles(id) on delete set null;

-- Invitaciones: used_by ya era anulable, pero sin ON DELETE bloqueaba igual.
alter table invitations
  drop constraint invitations_used_by_fkey,
  add constraint invitations_used_by_fkey
    foreign key (used_by) references profiles(id) on delete set null;

commit;
