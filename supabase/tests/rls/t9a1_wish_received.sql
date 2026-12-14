-- T9a1 · S23/S24 — «Ya lo tengo»: `received_at` y el aviso al reservador.
--
-- Qué fija esta prueba (resultado observable en `public.wishlist_items`,
-- `public.wishlist_reservations` y `public.notifications`):
--   A) El dueño marca un deseo reservado como recibido: la reserva activa se anula, llega UN aviso
--      `wish_received` a quien reservó (actor = el dueño, `wish_id` = el deseo, `metadata` =
--      `{wish_title}`, el menor grupo común donde esa persona tiene activado
--      «Se quita un deseo que reservaste» = la preferencia `wish_deleted_by_owner`) y no aparece ni
--      `wish_unreserved` (la guarda de T8f: el borrado no lo hace el reservador) ni
--      `wish_deleted_by_owner`.
--   B) Sin reserva no hay aviso.
--   C) Si quien reservó tiene silenciado `wish_deleted_by_owner` en todos los grupos comunes, no hay
--      aviso (la reserva se anula igual).
--   D) El grupo elegido es el menor donde el aviso está ACTIVADO, no el menor a secas.
--   E) Un deseo recibido no lo ve el resto del grupo en la política SELECT ni en
--      `get_wishlist_reservation_states`, no cuenta en el «N deseos» del cliente (que cuenta filas
--      legibles), no se puede reservar, y el dueño sí lo sigue viendo.
--   F) Deshacer (recibido → pendiente) devuelve el deseo a los grupos, no restaura ninguna reserva y
--      no emite aviso; volver a marcarlo sí avisa (con el actor correcto), y un segundo
--      «recibido → recibido» no vuelve a avisar.
--   G) Quien no es dueño no puede marcar ni desmarcar `received_at`.
--   H) Sin usuario (seed, administración) marcar recibido anula la reserva pero no avisa.
-- Uso: `pnpm test:rls` (o docker exec -i supabase_db_murodeseos psql ... < este fichero).
-- Todo ocurre en una transacción que termina en ROLLBACK.
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values
 ('f9a10000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t9a1-duena@example.test',now(),now()),
 ('f9a10000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t9a1-reserva@example.test',now(),now()),
 ('f9a10000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t9a1-testigo@example.test',now(),now()),
 ('f9a10000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t9a1-silencio@example.test',now(),now()),
 ('f9a10000-0000-4000-8000-000000000005','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t9a1-preferente@example.test',now(),now()),
 ('f9a10000-0000-4000-8000-000000000006','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t9a1-ajeno@example.test',now(),now()),
 ('f9a10000-0000-4000-8000-000000000007','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t9a1-solo-dos@example.test',now(),now());
insert into public.profiles (id, display_name) values
 ('f9a10000-0000-4000-8000-000000000001','Duena T9A1'),
 ('f9a10000-0000-4000-8000-000000000002','Reserva T9A1'),
 ('f9a10000-0000-4000-8000-000000000003','Testigo T9A1'),
 ('f9a10000-0000-4000-8000-000000000004','Silencio T9A1'),
 ('f9a10000-0000-4000-8000-000000000005','Preferente T9A1'),
 ('f9a10000-0000-4000-8000-000000000006','Ajeno T9A1')
on conflict (id) do update set display_name = excluded.display_name;
-- T9A1: duena, reserva, testigo, silencio y preferente. T9A2: duena, silencio y preferente.
-- T9A2 es el grupo MAYOR donde preferente sí tiene activado el aviso de «quita un deseo que
-- reservaste»; en T9A1 lo tiene apagado. Silencio lo tiene apagado en los dos.
insert into public.groups (id, name, icon, creator_id) values
 ('T9A1','Grupo T9A1','G','f9a10000-0000-4000-8000-000000000001'),
 ('T9A2','Grupo T9A2','G','f9a10000-0000-4000-8000-000000000001');
insert into public.group_members (group_id, user_id, role) values
 ('T9A1','f9a10000-0000-4000-8000-000000000001','admin'),
 ('T9A1','f9a10000-0000-4000-8000-000000000002','member'),
 ('T9A1','f9a10000-0000-4000-8000-000000000003','member'),
 ('T9A1','f9a10000-0000-4000-8000-000000000004','member'),
 ('T9A1','f9a10000-0000-4000-8000-000000000005','member'),
 ('T9A2','f9a10000-0000-4000-8000-000000000001','admin'),
 ('T9A2','f9a10000-0000-4000-8000-000000000004','member'),
 ('T9A2','f9a10000-0000-4000-8000-000000000005','member'),
 ('T9A2','f9a10000-0000-4000-8000-000000000007','member');
insert into public.group_notification_preferences (user_id, group_id, notification_type, enabled) values
 ('f9a10000-0000-4000-8000-000000000004','T9A1','wish_deleted_by_owner',false),
 ('f9a10000-0000-4000-8000-000000000004','T9A2','wish_deleted_by_owner',false),
 ('f9a10000-0000-4000-8000-000000000005','T9A1','wish_deleted_by_owner',false);
insert into public.wishlist_items (id, user_id, title, price_numeric, priority, excluded_group_ids) values
 ('f9a10000-aaaa-4000-8000-000000000001','f9a10000-0000-4000-8000-000000000001','Recibidor T9A1', 10, 'medium', '{}'),
 ('f9a10000-aaaa-4000-8000-000000000002','f9a10000-0000-4000-8000-000000000001','Sin reserva T9A1', 10, 'medium', '{}'),
 ('f9a10000-aaaa-4000-8000-000000000003','f9a10000-0000-4000-8000-000000000001','Silenciado T9A1', 10, 'medium', '{}'),
 ('f9a10000-aaaa-4000-8000-000000000004','f9a10000-0000-4000-8000-000000000001','Preferente T9A1', 10, 'medium', '{}'),
 ('f9a10000-aaaa-4000-8000-000000000005','f9a10000-0000-4000-8000-000000000001','Visible T9A1', 10, 'medium', '{}'),
 ('f9a10000-aaaa-4000-8000-000000000006','f9a10000-0000-4000-8000-000000000001','Pendiente T9A1', 10, 'medium', '{}'),
 ('f9a10000-aaaa-4000-8000-000000000007','f9a10000-0000-4000-8000-000000000001','Excluido T9A1', 10, 'medium', array['T9A2']);
-- Reservas del fixture, sin usuario (seed): ni aviso de reserva ni de reserva retirada.
set local request.jwt.claims = '{}';
insert into public.wishlist_reservations (item_id, reserver_id) values
 ('f9a10000-aaaa-4000-8000-000000000001','f9a10000-0000-4000-8000-000000000002'),
 ('f9a10000-aaaa-4000-8000-000000000003','f9a10000-0000-4000-8000-000000000004'),
 ('f9a10000-aaaa-4000-8000-000000000004','f9a10000-0000-4000-8000-000000000005');

-- P (lo que ya hacía la política y no cambia): un deseo pendiente se ve por los grupos que no
-- están en `excluded_group_ids`, y sólo por ellos.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000007","role":"authenticated"}';
do $$
declare n int;
begin
  select count(*) into n from public.wishlist_items where id = 'f9a10000-aaaa-4000-8000-000000000006';
  if n <> 1 then raise exception 'PRESERVE: un pendiente visible por el grupo ya no se ve (filas=%)', n; end if;
  select count(*) into n from public.wishlist_items where id = 'f9a10000-aaaa-4000-8000-000000000007';
  if n <> 0 then raise exception 'PRESERVE: se ve un pendiente excluido de su unico grupo (filas=%)', n; end if;
  raise notice 'ok PRESERVE la exclusion por grupo y la visibilidad de lo pendiente siguen igual';
end $$;
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000003","role":"authenticated"}';
do $$
declare n int;
begin
  select count(*) into n from public.wishlist_items where id = 'f9a10000-aaaa-4000-8000-000000000007';
  if n <> 1 then raise exception 'PRESERVE: la exclusion de otro grupo oculta el deseo (filas=%)', n; end if;
  raise notice 'ok PRESERVE la exclusion se evalua por grupo compartido';
end $$;
reset role;

-- A: el dueño marca recibido un deseo reservado.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000001","role":"authenticated"}';
update public.wishlist_items set received_at = now() where id = 'f9a10000-aaaa-4000-8000-000000000001';
reset role;
do $$
declare
  n int;
  r record;
begin
  select count(*) into n from public.wishlist_reservations
   where item_id = 'f9a10000-aaaa-4000-8000-000000000001';
  if n <> 0 then raise exception 'S23: la reserva activa no se anulo (filas=%)', n; end if;

  select count(*) into n from public.notifications
   where type = 'wish_received' and user_id::text like 'f9a10000-%';
  if n <> 1 then raise exception 'S23: se esperaba 1 aviso wish_received (filas=%)', n; end if;

  select * into r from public.notifications
   where type = 'wish_received' and user_id::text like 'f9a10000-%';
  if r.user_id <> 'f9a10000-0000-4000-8000-000000000002' then
    raise exception 'S23: el aviso fue a % y no a quien reservo', r.user_id;
  end if;
  if r.actor_id is distinct from 'f9a10000-0000-4000-8000-000000000001' then
    raise exception 'S23: el actor del aviso es % y no el dueno', r.actor_id;
  end if;
  if r.group_id is distinct from 'T9A1' then raise exception 'S23: grupo % y no T9A1', r.group_id; end if;
  if r.wish_id is distinct from 'f9a10000-aaaa-4000-8000-000000000001' then
    raise exception 'S23: wish_id % no es el deseo', r.wish_id;
  end if;
  if r.metadata is distinct from jsonb_build_object('wish_title', 'Recibidor T9A1') then
    raise exception 'S23: metadata inesperado: %', r.metadata;
  end if;
  if r.is_read then raise exception 'S23: el aviso nace leido'; end if;

  select count(*) into n from public.notifications
   where type = 'wish_unreserved' and user_id::text like 'f9a10000-%';
  if n <> 0 then raise exception 'S23: anular la reserva emitio wish_unreserved (filas=%)', n; end if;
  select count(*) into n from public.notifications
   where type = 'wish_deleted_by_owner' and user_id::text like 'f9a10000-%';
  if n <> 0 then raise exception 'S23: marcar recibido emitio wish_deleted_by_owner (filas=%)', n; end if;
  raise notice 'ok S23 marcar recibido anula la reserva y avisa una vez, con el dueno como actor';
end $$;

-- B: sin reserva no hay aviso.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000001","role":"authenticated"}';
update public.wishlist_items set received_at = now() where id = 'f9a10000-aaaa-4000-8000-000000000002';
reset role;
do $$
declare n int;
begin
  select count(*) into n from public.notifications
   where type = 'wish_received' and wish_id = 'f9a10000-aaaa-4000-8000-000000000002';
  if n <> 0 then raise exception 'S23: un deseo sin reserva emitio aviso (filas=%)', n; end if;
  raise notice 'ok S23 marcar recibido sin reserva no avisa';
end $$;

-- C: quien reservó silenció «Se quita un deseo que reservaste» en todos los grupos comunes.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000001","role":"authenticated"}';
update public.wishlist_items set received_at = now() where id = 'f9a10000-aaaa-4000-8000-000000000003';
reset role;
do $$
declare n int;
begin
  select count(*) into n from public.wishlist_reservations
   where item_id = 'f9a10000-aaaa-4000-8000-000000000003';
  if n <> 0 then raise exception 'S23: la reserva del silenciado no se anulo (filas=%)', n; end if;
  select count(*) into n from public.notifications
   where type = 'wish_received' and wish_id = 'f9a10000-aaaa-4000-8000-000000000003';
  if n <> 0 then raise exception 'S23: aviso con la preferencia apagada (filas=%)', n; end if;
  raise notice 'ok S23 sin la preferencia activada no hay aviso (la reserva se anula igual)';
end $$;

-- D: el grupo es el menor donde el aviso está activado, no el menor a secas.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000001","role":"authenticated"}';
update public.wishlist_items set received_at = now() where id = 'f9a10000-aaaa-4000-8000-000000000004';
reset role;
do $$
declare
  n int;
  r record;
begin
  select count(*) into n from public.notifications
   where type = 'wish_received' and wish_id = 'f9a10000-aaaa-4000-8000-000000000004';
  if n <> 1 then raise exception 'S23: se esperaba 1 aviso en el grupo habilitado (filas=%)', n; end if;
  select * into r from public.notifications
   where type = 'wish_received' and wish_id = 'f9a10000-aaaa-4000-8000-000000000004';
  if r.user_id <> 'f9a10000-0000-4000-8000-000000000005' then
    raise exception 'S23: el aviso fue a % y no a quien reservo', r.user_id;
  end if;
  if r.group_id is distinct from 'T9A2' then
    raise exception 'S23: el grupo fue % y no T9A2 (el menor donde esta activado)', r.group_id;
  end if;
  if r.metadata is distinct from jsonb_build_object('wish_title', 'Preferente T9A1') then
    raise exception 'S23: metadata inesperado: %', r.metadata;
  end if;
  raise notice 'ok S23 el aviso va al menor grupo comun donde la preferencia esta activada';
end $$;

-- E: el resto del grupo ya no ve el deseo recibido, ni lo cuenta, ni lo reserva; el dueño sí.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000001","role":"authenticated"}';
update public.wishlist_items set received_at = now() where id = 'f9a10000-aaaa-4000-8000-000000000005';
reset role;
do $$
declare n int;
begin
  select count(*) into n from public.wishlist_items
   where id = 'f9a10000-aaaa-4000-8000-000000000005' and received_at is not null;
  if n <> 1 then raise exception 'S24: el deseo no quedo recibido para el dueno (filas=%)', n; end if;
  raise notice 'ok S24 el dueno marca recibido';
end $$;
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000003","role":"authenticated"}';
do $$
declare n int;
begin
  select count(*) into n from public.wishlist_items where id = 'f9a10000-aaaa-4000-8000-000000000005';
  if n <> 0 then raise exception 'S24: el testigo sigue viendo el deseo recibido (filas=%)', n; end if;

  -- «N deseos» de Personas cuenta las filas legibles de esta misma política.
  select count(*) into n from public.wishlist_items
   where user_id = 'f9a10000-0000-4000-8000-000000000001';
  if n <> 2 then raise exception 'S24: el testigo cuenta % deseos y solo quedan 2 pendientes', n; end if;

  select count(*) into n from public.get_wishlist_reservation_states('f9a10000-0000-4000-8000-000000000001');
  if n <> 0 then raise exception 'S24: el testigo ve % estados de reserva y no queda ninguno', n; end if;

  -- El disparador responde antes que la política; 42501 sigue siendo la red de seguridad.
  begin
    insert into public.wishlist_reservations (item_id, reserver_id)
    values ('f9a10000-aaaa-4000-8000-000000000005','f9a10000-0000-4000-8000-000000000003');
    raise exception 'S24: el testigo pudo reservar un deseo recibido';
  exception
    when sqlstate 'P0001' then
      if sqlerrm not like '%ya no está disponible%' then raise; end if;
    when sqlstate '42501' then null;
  end;
  raise notice 'ok S24 el grupo no ve, ni cuenta, ni reserva un deseo recibido';
end $$;
-- El dueño sí lo ve.
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare n int;
begin
  select count(*) into n from public.wishlist_items
   where id = 'f9a10000-aaaa-4000-8000-000000000005' and received_at is not null;
  if n <> 1 then raise exception 'S24: el dueno ya no ve su propio deseo recibido (filas=%)', n; end if;
  raise notice 'ok S24 el dueno sigue viendo su deseo recibido';
end $$;
-- Y quien no comparte grupo no lo ve (ni pendiente ni recibido).
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000006","role":"authenticated"}';
do $$
declare n int;
begin
  select count(*) into n from public.wishlist_items
   where user_id = 'f9a10000-0000-4000-8000-000000000001';
  if n <> 0 then raise exception 'S24: un usuario sin grupo ve % deseos', n; end if;
  raise notice 'ok S24 sin grupo compartido no se ve nada';
end $$;

-- E2: el RPC filtra el deseo recibido aunque exista una reserva. `tr_lock_wish_received`
-- (20261214130000) ya impide crear esa fila: se siembra con el disparador apagado y se reactiva.
reset role;
set local request.jwt.claims = '{}';
alter table public.wishlist_reservations disable trigger tr_lock_wish_received;
insert into public.wishlist_reservations (item_id, reserver_id) values
 ('f9a10000-aaaa-4000-8000-000000000005','f9a10000-0000-4000-8000-000000000003');
alter table public.wishlist_reservations enable trigger tr_lock_wish_received;
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000003","role":"authenticated"}';
do $$
declare n int;
begin
  select count(*) into n from public.get_wishlist_reservation_states('f9a10000-0000-4000-8000-000000000001')
   where item_id = 'f9a10000-aaaa-4000-8000-000000000005';
  if n <> 0 then raise exception 'S24: get_wishlist_reservation_states devuelve un deseo recibido'; end if;
  raise notice 'ok S24 get_wishlist_reservation_states no devuelve deseos recibidos';
end $$;
reset role;
set local request.jwt.claims = '{}';
delete from public.wishlist_reservations where item_id = 'f9a10000-aaaa-4000-8000-000000000005';

-- F: deshacer devuelve el deseo al grupo, sin reserva y sin aviso; volver a marcarlo sí avisa.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000001","role":"authenticated"}';
update public.wishlist_items set received_at = null where id = 'f9a10000-aaaa-4000-8000-000000000001';
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000003","role":"authenticated"}';
do $$
declare n int;
begin
  select count(*) into n from public.wishlist_items
   where id = 'f9a10000-aaaa-4000-8000-000000000001' and received_at is null;
  if n <> 1 then raise exception 'S24: deshacer no devolvio el deseo al grupo (filas=%)', n; end if;
end $$;
reset role;
do $$
declare n int;
begin
  select count(*) into n from public.wishlist_reservations
   where item_id = 'f9a10000-aaaa-4000-8000-000000000001';
  if n <> 0 then raise exception 'S24: deshacer restauro la reserva (filas=%)', n; end if;
  select count(*) into n from public.notifications
   where type = 'wish_received' and wish_id = 'f9a10000-aaaa-4000-8000-000000000001';
  if n <> 1 then raise exception 'S24: deshacer emitio aviso (filas=%)', n; end if;
  raise notice 'ok S24 deshacer devuelve el deseo, no restaura la reserva y no avisa';
end $$;
-- El testigo vuelve a poder reservarlo, y al marcarlo recibido otra vez avisa a quien reservó.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000003","role":"authenticated"}';
insert into public.wishlist_reservations (item_id, reserver_id)
values ('f9a10000-aaaa-4000-8000-000000000001','f9a10000-0000-4000-8000-000000000003');
do $$
declare
  n int;
  r record;
begin
  select count(*) into n from public.get_wishlist_reservation_states('f9a10000-0000-4000-8000-000000000001');
  if n <> 1 then raise exception 'PRESERVE: el RPC ya no devuelve la reserva de un pendiente (filas=%)', n; end if;
  select * into r from public.get_wishlist_reservation_states('f9a10000-0000-4000-8000-000000000001');
  if r.item_id <> 'f9a10000-aaaa-4000-8000-000000000001' or not r.reserved_by_me then
    raise exception 'PRESERVE: estado de reserva inesperado (%, %)', r.item_id, r.reserved_by_me;
  end if;
  raise notice 'ok PRESERVE reservar un pendiente y leer su estado siguen funcionando';
end $$;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000001","role":"authenticated"}';
update public.wishlist_items set received_at = now() where id = 'f9a10000-aaaa-4000-8000-000000000001';
reset role;
do $$
declare
  n int;
  r record;
begin
  select count(*) into n from public.wishlist_reservations
   where item_id = 'f9a10000-aaaa-4000-8000-000000000001';
  if n <> 0 then raise exception 'S23: la segunda reserva no se anulo (filas=%)', n; end if;
  select count(*) into n from public.notifications
   where type = 'wish_received' and wish_id = 'f9a10000-aaaa-4000-8000-000000000001';
  if n < 2 then raise exception 'S23: el segundo marcado no aviso (filas=%)', n; end if;
  select * into r from public.notifications
   where type = 'wish_received' and wish_id = 'f9a10000-aaaa-4000-8000-000000000001'
     and user_id = 'f9a10000-0000-4000-8000-000000000003';
  if r.group_id is distinct from 'T9A1' then raise exception 'S23: grupo % y no T9A1', r.group_id; end if;
  if r.actor_id is distinct from 'f9a10000-0000-4000-8000-000000000001' then
    raise exception 'S23: el actor del segundo aviso no es el dueno (%)', r.actor_id;
  end if;
  select count(*) into n from public.notifications
   where type = 'wish_unreserved' and user_id::text like 'f9a10000-%';
  if n <> 0 then raise exception 'S23: anular la reserva de otro emitio wish_unreserved (filas=%)', n; end if;
  raise notice 'ok S23 la segunda vez tambien avisa al reservador y no emite wish_unreserved';
end $$;
-- Recibido → recibido (cambiar la fecha) no vuelve a avisar.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000001","role":"authenticated"}';
update public.wishlist_items set received_at = now() + interval '1 hour'
 where id = 'f9a10000-aaaa-4000-8000-000000000001';
reset role;
do $$
declare n int;
begin
  select count(*) into n from public.notifications
   where type = 'wish_received' and wish_id = 'f9a10000-aaaa-4000-8000-000000000001';
  if n <> 2 then raise exception 'S24: recibido → recibido volvio a avisar (filas=%)', n; end if;
  raise notice 'ok S24 recibido → recibido no vuelve a avisar';
end $$;

-- G: quien no es dueño no puede marcar ni desmarcar `received_at`.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000003","role":"authenticated"}';
do $$
declare n int;
begin
  update public.wishlist_items set received_at = now()
   where id = 'f9a10000-aaaa-4000-8000-000000000006';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'S24: un tercero marco recibido un deseo ajeno (filas=%)', n; end if;
  update public.wishlist_items set received_at = null
   where id = 'f9a10000-aaaa-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'S24: un tercero desmarco un deseo ajeno (filas=%)', n; end if;
  raise notice 'ok S24 un tercero no puede cambiar received_at';
end $$;
reset role;
do $$
declare n int;
begin
  select count(*) into n from public.wishlist_items
   where id = 'f9a10000-aaaa-4000-8000-000000000006' and received_at is null;
  if n <> 1 then raise exception 'S24: el intento del tercero cambio received_at'; end if;
  select count(*) into n from public.notifications
   where type = 'wish_received' and wish_id = 'f9a10000-aaaa-4000-8000-000000000006';
  if n <> 0 then raise exception 'S24: el intento del tercero emitio aviso (filas=%)', n; end if;
  raise notice 'ok S24 el intento de un tercero no deja rastro';
end $$;

-- H: sin usuario (seed, administración) la reserva se anula igual y no hay aviso.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a10000-0000-4000-8000-000000000002","role":"authenticated"}';
insert into public.wishlist_reservations (item_id, reserver_id)
values ('f9a10000-aaaa-4000-8000-000000000006','f9a10000-0000-4000-8000-000000000002');
reset role;
set local request.jwt.claims = '{}';
set local role service_role;
update public.wishlist_items set received_at = now() where id = 'f9a10000-aaaa-4000-8000-000000000006';
reset role;
do $$
declare n int;
begin
  select count(*) into n from public.wishlist_reservations
   where item_id = 'f9a10000-aaaa-4000-8000-000000000006';
  if n <> 0 then raise exception 'S23: sin usuario la reserva no se anulo (filas=%)', n; end if;
  select count(*) into n from public.notifications
   where type = 'wish_received' and wish_id = 'f9a10000-aaaa-4000-8000-000000000006';
  if n <> 0 then raise exception 'S23: sin usuario se emitio aviso (filas=%)', n; end if;
  raise notice 'ok S23 sin usuario se anula la reserva y no se avisa';
end $$;
rollback;
