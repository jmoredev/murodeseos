-- T8f · S22 — bordes del aviso «reserva retirada» (`wish_unreserved`).
--
-- Complementa `t8f_wish_unreserved.sql` con cuatro casos que el disparador tiene que resolver y
-- que no cubre: el deseo excluido de TODOS los grupos comunes (estado alcanzable: el dueño
-- excluye los grupos después de que exista la reserva), el deseo excluido solo del grupo MENOR
-- (una fila por persona en el mayor), el destinatario que tiene «Alguien reserva un regalo»
-- apagado en el grupo menor pero encendido en el mayor, y el destinatario que comparte grupo con
-- el dueño pero no con quien retira. Además lee la fila COMO DESTINATARIO (RLS) para fijar que no
-- lleva ni `actor_id` ni nada de quien la quitó.
-- Uso: `pnpm test:rls`. Todo ocurre en una transacción que termina en ROLLBACK.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values
 ('f9a00000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8fx-duena@example.test',now(),now()),
 ('f9a00000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8fx-reserva@example.test',now(),now()),
 ('f9a00000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8fx-testigo@example.test',now(),now()),
 ('f9a00000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8fx-silencio@example.test',now(),now()),
 ('f9a00000-0000-4000-8000-000000000005','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8fx-solo-duena@example.test',now(),now());
insert into public.profiles (id, display_name) values
 ('f9a00000-0000-4000-8000-000000000001','Duena T8FX'),
 ('f9a00000-0000-4000-8000-000000000002','Reserva T8FX'),
 ('f9a00000-0000-4000-8000-000000000003','Testigo T8FX'),
 ('f9a00000-0000-4000-8000-000000000004','Silencio T8FX'),
 ('f9a00000-0000-4000-8000-000000000005','SoloDuena T8FX')
on conflict (id) do update set display_name = excluded.display_name;
-- T9A1 (menor): duena, reserva, testigo, silencio. T9A2: duena, reserva, testigo, silencio.
-- T9A3: duena y solo-duena (quien reserva NO esta).
insert into public.groups (id, name, icon, creator_id) values
 ('T9A1','Grupo T8FX uno','G','f9a00000-0000-4000-8000-000000000001'),
 ('T9A2','Grupo T8FX dos','G','f9a00000-0000-4000-8000-000000000001'),
 ('T9A3','Grupo T8FX tres','G','f9a00000-0000-4000-8000-000000000001');
insert into public.group_members (group_id, user_id, role) values
 ('T9A1','f9a00000-0000-4000-8000-000000000001','admin'),
 ('T9A1','f9a00000-0000-4000-8000-000000000002','member'),
 ('T9A1','f9a00000-0000-4000-8000-000000000003','member'),
 ('T9A1','f9a00000-0000-4000-8000-000000000004','member'),
 ('T9A2','f9a00000-0000-4000-8000-000000000001','admin'),
 ('T9A2','f9a00000-0000-4000-8000-000000000002','member'),
 ('T9A2','f9a00000-0000-4000-8000-000000000003','member'),
 ('T9A2','f9a00000-0000-4000-8000-000000000004','member'),
 ('T9A3','f9a00000-0000-4000-8000-000000000001','admin'),
 ('T9A3','f9a00000-0000-4000-8000-000000000005','member');
-- Silencio apaga «Alguien reserva un regalo» en el grupo MENOR y la deja encendida en el mayor.
insert into public.group_notification_preferences (user_id, group_id, notification_type, enabled) values
 ('f9a00000-0000-4000-8000-000000000004','T9A1','wish_reserved',false);
insert into public.wishlist_items (id, user_id, title, price_numeric, priority, excluded_group_ids) values
 ('f9a00000-aaaa-4000-8000-000000000001','f9a00000-0000-4000-8000-000000000001','Excluido total T8FX',10,'medium',array['T9A1','T9A2']),
 ('f9a00000-aaaa-4000-8000-000000000002','f9a00000-0000-4000-8000-000000000001','Excluido menor T8FX',10,'medium',array['T9A1']),
 ('f9a00000-aaaa-4000-8000-000000000003','f9a00000-0000-4000-8000-000000000001','Compartido T8FX',10,'medium','{}');
-- El deseo excluido de todos los grupos comunes se reservo antes de excluirlo (sin RLS).
insert into public.wishlist_reservations (item_id, reserver_id) values
 ('f9a00000-aaaa-4000-8000-000000000001','f9a00000-0000-4000-8000-000000000002');
-- Los otros dos los reserva y los retira quien reserva (con RLS).
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a00000-0000-4000-8000-000000000002","role":"authenticated"}';
insert into public.wishlist_reservations (item_id, reserver_id) values
 ('f9a00000-aaaa-4000-8000-000000000002','f9a00000-0000-4000-8000-000000000002'),
 ('f9a00000-aaaa-4000-8000-000000000003','f9a00000-0000-4000-8000-000000000002');
delete from public.wishlist_reservations where item_id = 'f9a00000-aaaa-4000-8000-000000000001';
delete from public.wishlist_reservations where item_id = 'f9a00000-aaaa-4000-8000-000000000002';
delete from public.wishlist_reservations where item_id = 'f9a00000-aaaa-4000-8000-000000000003';
reset role;
do $$
declare n int; g text[];
begin
  -- (1) Excluido de TODOS los grupos comunes: nadie.
  if exists (select 1 from public.notifications
              where type='wish_unreserved' and wish_id='f9a00000-aaaa-4000-8000-000000000001') then
    raise exception 'T8FX1: un deseo excluido de todos los grupos comunes aviso';
  end if;
  -- (2) Excluido del grupo MENOR: una fila por persona, todas en el mayor.
  select count(*) into n from public.notifications
   where type='wish_unreserved' and wish_id='f9a00000-aaaa-4000-8000-000000000002';
  if n <> 2 then raise exception 'T8FX2: filas=% (esperaba 2: testigo y silencio)', n; end if;
  select array_agg(distinct group_id) into g from public.notifications
   where type='wish_unreserved' and wish_id='f9a00000-aaaa-4000-8000-000000000002';
  if g is distinct from array['T9A2'] then raise exception 'T8FX2: grupos=%', g; end if;
  -- (3) El compartido: testigo en el MENOR, silencio en el mayor, nunca al dueno ni a quien retira.
  if (select group_id from public.notifications
        where type='wish_unreserved' and wish_id='f9a00000-aaaa-4000-8000-000000000003'
          and user_id='f9a00000-0000-4000-8000-000000000003') is distinct from 'T9A1' then
    raise exception 'T8FX3: el testigo no fue al menor grupo comun';
  end if;
  if (select group_id from public.notifications
        where type='wish_unreserved' and wish_id='f9a00000-aaaa-4000-8000-000000000003'
          and user_id='f9a00000-0000-4000-8000-000000000004') is distinct from 'T9A2' then
    raise exception 'T8FX3: quien apago el aviso en el menor no fue al mayor';
  end if;
  if exists (select 1 from public.notifications
              where type='wish_unreserved' and wish_id='f9a00000-aaaa-4000-8000-000000000003'
                and user_id in ('f9a00000-0000-4000-8000-000000000001','f9a00000-0000-4000-8000-000000000002')) then
    raise exception 'T8FX3: aviso al dueno o a quien retira';
  end if;
  -- (4) Quien comparte grupo con el dueno pero no con quien retira no recibe ese aviso.
  if exists (select 1 from public.notifications
              where type='wish_unreserved' and user_id='f9a00000-0000-4000-8000-000000000005') then
    raise exception 'T8FX4: aviso a quien no comparte grupo con quien retira';
  end if;
  raise notice 'ok T8FX: exclusiones, grupo menor y preferencia por grupo del aviso de reserva retirada';
end $$;
-- (5) Lo que ve el destinatario: sin actor ni rastro de quien la quito.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9a00000-0000-4000-8000-000000000003","role":"authenticated"}';
do $$
declare r record; p text;
begin
  select * into r from public.notifications
   where type='wish_unreserved' and user_id='f9a00000-0000-4000-8000-000000000003'
     and wish_id='f9a00000-aaaa-4000-8000-000000000003';
  if r is null then raise exception 'T8FX5: el destinatario no ve su aviso'; end if;
  if r.actor_id is not null then raise exception 'T8FX5: actor_id=%', r.actor_id; end if;
  if r.metadata ? 'reserver_id' or r.metadata::text like '%f9a00000-0000-4000-8000-000000000002%' then
    raise exception 'T8FX5: el metadata lleva a quien retiro la reserva: %', r.metadata;
  end if;
  select pr.display_name into p
  from public.notifications n left join public.profiles pr on pr.id = n.actor_id
  where n.id = r.id;
  if p is not null then raise exception 'T8FX5: el embed del actor resolvio %', p; end if;
  raise notice 'ok T8FX: la fila que lee el destinatario no lleva a quien retiro la reserva';
end $$;
reset role;
rollback;
