-- T8f · S22 — aviso «reserva retirada» (`wish_unreserved`).
--
-- Qué fija esta prueba (resultado observable en `public.notifications`):
--   A) Quitar tu reserva avisa al resto de los grupos que compartes con el dueño, una fila por
--      persona, en el menor grupo común: nunca al dueño ni a quien la quita, ni en un grupo del
--      que el deseo está excluido, ni a quien no comparte grupo con quien la quita, ni a quien
--      tiene silenciadas las reservas de ese grupo.
--   B) El aviso es anónimo: `actor_id` vacío y un `metadata` sin nada de quien la quitó
--      (sólo `wish_title`, `owner_id`, `owner_name`), para que la fila abra el deseo.
--   C) Borrar el deseo (la reserva cae en cascada) no avisa de reserva retirada; el aviso
--      `wish_deleted_by_owner` al reservador sigue llegando.
--   D) Una reserva que se borra sin usuario (seed, administración) no avisa.
--   E) Un cliente no puede insertar un aviso anónimo (`actor_id` sigue obligado a ser `auth.uid()`)
--      ni uno de reserva retirada con su propio actor: ese tipo va siempre sin actor (CHECK).
-- Uso: `pnpm test:rls` (o docker exec -i supabase_db_murodeseos psql ... < este fichero).
-- Todo ocurre en una transacción que termina en ROLLBACK.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values
 ('f8f00000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8f-duena@example.test',now(),now()),
 ('f8f00000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8f-reserva@example.test',now(),now()),
 ('f8f00000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8f-testigo@example.test',now(),now()),
 ('f8f00000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8f-silencio@example.test',now(),now()),
 ('f8f00000-0000-4000-8000-000000000005','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8f-otro-grupo@example.test',now(),now()),
 ('f8f00000-0000-4000-8000-000000000006','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8f-excluido@example.test',now(),now());
insert into public.profiles (id, display_name) values
 ('f8f00000-0000-4000-8000-000000000001','Duena T8F'),
 ('f8f00000-0000-4000-8000-000000000002','Reserva T8F'),
 ('f8f00000-0000-4000-8000-000000000003','Testigo T8F'),
 ('f8f00000-0000-4000-8000-000000000004','Silencio T8F'),
 ('f8f00000-0000-4000-8000-000000000005','Otro T8F'),
 ('f8f00000-0000-4000-8000-000000000006','Excluido T8F')
on conflict (id) do update set display_name = excluded.display_name;
-- T8F1: duena, reserva, testigo, silencio. T8F2: duena y otro (sin quien reserva).
-- T8F3: duena, reserva, testigo y excluido, y el deseo esta excluido de T8F3.
insert into public.groups (id, name, icon, creator_id) values
 ('T8F1','Grupo T8F uno','G','f8f00000-0000-4000-8000-000000000001'),
 ('T8F2','Grupo T8F dos','G','f8f00000-0000-4000-8000-000000000001'),
 ('T8F3','Grupo T8F tres','G','f8f00000-0000-4000-8000-000000000001');
insert into public.group_members (group_id, user_id, role) values
 ('T8F1','f8f00000-0000-4000-8000-000000000001','admin'),
 ('T8F1','f8f00000-0000-4000-8000-000000000002','member'),
 ('T8F1','f8f00000-0000-4000-8000-000000000003','member'),
 ('T8F1','f8f00000-0000-4000-8000-000000000004','member'),
 ('T8F2','f8f00000-0000-4000-8000-000000000001','admin'),
 ('T8F2','f8f00000-0000-4000-8000-000000000005','member'),
 ('T8F3','f8f00000-0000-4000-8000-000000000001','admin'),
 ('T8F3','f8f00000-0000-4000-8000-000000000002','member'),
 ('T8F3','f8f00000-0000-4000-8000-000000000003','member'),
 ('T8F3','f8f00000-0000-4000-8000-000000000006','member');
insert into public.group_notification_preferences (user_id, group_id, notification_type, enabled) values
 ('f8f00000-0000-4000-8000-000000000004','T8F1','wish_reserved',false);
insert into public.wishlist_items (id, user_id, title, price_numeric, priority, excluded_group_ids) values
 ('f8f00000-aaaa-4000-8000-000000000001','f8f00000-0000-4000-8000-000000000001','Cafetera T8F', 10, 'medium', array['T8F3']),
 ('f8f00000-aaaa-4000-8000-000000000002','f8f00000-0000-4000-8000-000000000001','Lampara T8F', 10, 'medium', '{}'),
 ('f8f00000-aaaa-4000-8000-000000000003','f8f00000-0000-4000-8000-000000000001','Bufanda T8F', 10, 'medium', '{}');

-- A y B: quien reserva la quita.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f8f00000-0000-4000-8000-000000000002","role":"authenticated"}';
insert into public.wishlist_reservations (item_id, reserver_id) values
 ('f8f00000-aaaa-4000-8000-000000000001','f8f00000-0000-4000-8000-000000000002'),
 ('f8f00000-aaaa-4000-8000-000000000002','f8f00000-0000-4000-8000-000000000002'),
 ('f8f00000-aaaa-4000-8000-000000000003','f8f00000-0000-4000-8000-000000000002');
delete from public.wishlist_reservations where item_id = 'f8f00000-aaaa-4000-8000-000000000001';
reset role;
do $$
declare
  n int;
  r record;
begin
  select count(*) into n from public.notifications
   where type = 'wish_unreserved' and user_id::text like 'f8f00000-%';
  if n <> 1 then raise exception 'S22: se esperaba exactamente 1 aviso de reserva retirada (filas=%)', n; end if;
  select * into r from public.notifications
   where type = 'wish_unreserved' and user_id::text like 'f8f00000-%';
  if r.user_id <> 'f8f00000-0000-4000-8000-000000000003' then
    raise exception 'S22: el aviso fue a % y no al testigo', r.user_id;
  end if;
  if r.group_id is distinct from 'T8F1' then raise exception 'S22: grupo % y no T8F1', r.group_id; end if;
  if r.wish_id is distinct from 'f8f00000-aaaa-4000-8000-000000000001' then
    raise exception 'S22: wish_id % no es el deseo', r.wish_id;
  end if;
  if r.actor_id is not null then raise exception 'S22: el aviso no es anonimo (actor_id=%)', r.actor_id; end if;
  if r.metadata is distinct from jsonb_build_object(
       'wish_title', 'Cafetera T8F',
       'owner_id', 'f8f00000-0000-4000-8000-000000000001',
       'owner_name', 'Duena T8F') then
    raise exception 'S22: metadata inesperado: %', r.metadata;
  end if;
  if r.is_read then raise exception 'S22: el aviso nace leido'; end if;
  raise notice 'ok S22 reserva retirada: un aviso anonimo al testigo en T8F1, nadie mas';
end $$;

-- C: la duena borra un deseo reservado; la reserva cae en cascada.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f8f00000-0000-4000-8000-000000000001","role":"authenticated"}';
delete from public.wishlist_items where id = 'f8f00000-aaaa-4000-8000-000000000002';
reset role;
do $$
declare n int;
begin
  select count(*) into n from public.notifications
   where type = 'wish_unreserved' and user_id::text like 'f8f00000-%';
  if n <> 1 then raise exception 'S22: borrar el deseo aviso de reserva retirada (filas=%)', n; end if;
  select count(*) into n from public.notifications
   where type = 'wish_deleted_by_owner' and user_id = 'f8f00000-0000-4000-8000-000000000002'
     and metadata->>'wish_title' = 'Lampara T8F';
  if n <> 1 then raise exception 'S22: el reservador no recibio wish_deleted_by_owner (filas=%)', n; end if;
  raise notice 'ok S22 borrar un deseo reservado no avisa de reserva retirada';
end $$;

-- D: una reserva que se borra sin usuario no avisa.
set local request.jwt.claims = '{}';
delete from public.wishlist_reservations where item_id = 'f8f00000-aaaa-4000-8000-000000000003';
do $$
declare n int;
begin
  select count(*) into n from public.notifications
   where type = 'wish_unreserved' and user_id::text like 'f8f00000-%';
  if n <> 1 then raise exception 'S22: un borrado sin usuario aviso (filas=%)', n; end if;
  raise notice 'ok S22 un borrado sin usuario no avisa';
end $$;

-- E: un cliente no inserta un aviso anonimo.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f8f00000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
begin
  begin
    insert into public.notifications (user_id, actor_id, group_id, wish_id, type)
    values ('f8f00000-0000-4000-8000-000000000003', null, 'T8F1', null, 'wish_unreserved');
    raise exception 'S22: un cliente inserto un aviso anonimo';
  exception when sqlstate '42501' then null;
  end;
  -- Con su propio actor tampoco: la fila se pintaria como «Alguien…» (la fila ignora el actor).
  begin
    insert into public.notifications (user_id, actor_id, group_id, wish_id, type, metadata)
    values ('f8f00000-0000-4000-8000-000000000003', 'f8f00000-0000-4000-8000-000000000002', 'T8F1', null,
            'wish_unreserved', jsonb_build_object('wish_title', 'Inventado'));
    raise exception 'S22: un cliente falsifico un aviso de reserva retirada con su actor';
  exception when sqlstate '23514' then null;
  end;
  raise notice 'ok S22 un cliente no inserta avisos anonimos ni de reserva retirada';
end $$;
rollback;
