-- T9a1 · S23/S24 — reservar y marcar recibido a la vez no deja una reserva huérfana (R3-001).
--
--   A) La reserva entra primero y se queda abierta 3 s; el dueño marca recibido a mitad de ese
--      sueño. El `for share` del disparador hace que su UPDATE espere, vea la reserva confirmada y
--      la anule: no queda reserva y quien reservó tiene UN aviso `wish_received`. Sin el cerrojo el
--      DELETE no ve la reserva sin confirmar y esta sobrevive.
--   B) El UPDATE del dueño va primero y se queda abierto 3 s; la reserva entra a mitad, espera al
--      cerrojo y falla con «Este deseo ya no está disponible.» (`P0001`). Sin el cerrojo se confirma.
-- Segunda sesión: `psql` en el contenedor por sustitución de comando (como t7g6 y t8g), con su
-- salida en `/tmp`. Fixtures confirmados y borrados al final (y en el paso 0 si hubo corte).
\set ON_ERROR_STOP on

-- Paso 0 — restos de una ejecución cortada.
\! psql -U postgres -d postgres -q -v ON_ERROR_STOP=1 -c "delete from public.notifications where group_id = 'T9A1R' or user_id in ('f9a20000-0000-4000-8000-000000000001','f9a20000-0000-4000-8000-000000000002'); delete from public.wishlist_items where id in ('f9a20000-aaaa-4000-8000-000000000001','f9a20000-aaaa-4000-8000-000000000002'); delete from public.groups where id = 'T9A1R'; delete from public.profiles where id in ('f9a20000-0000-4000-8000-000000000001','f9a20000-0000-4000-8000-000000000002'); delete from auth.users where id in ('f9a20000-0000-4000-8000-000000000001','f9a20000-0000-4000-8000-000000000002');"

-- Paso 1 — fixtures, confirmados para que las dos sesiones los vean.
begin;
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values
 ('f9a20000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t9a1r-duena@example.test',now(),now()),
 ('f9a20000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t9a1r-reserva@example.test',now(),now());
insert into public.profiles (id, display_name) values
 ('f9a20000-0000-4000-8000-000000000001','Duena T9A1R'),
 ('f9a20000-0000-4000-8000-000000000002','Reserva T9A1R')
on conflict (id) do update set display_name = excluded.display_name;
insert into public.groups (id, name, icon, creator_id) values
 ('T9A1R','Grupo T9A1R carrera','G','f9a20000-0000-4000-8000-000000000001');
insert into public.group_members (group_id, user_id, role) values
 ('T9A1R','f9a20000-0000-4000-8000-000000000001','admin'),
 ('T9A1R','f9a20000-0000-4000-8000-000000000002','member');
insert into public.wishlist_items (id, user_id, title, price_numeric, priority, excluded_group_ids) values
 ('f9a20000-aaaa-4000-8000-000000000001','f9a20000-0000-4000-8000-000000000001','Carrera A T9A1R', 10, 'medium', '{}'),
 ('f9a20000-aaaa-4000-8000-000000000002','f9a20000-0000-4000-8000-000000000001','Carrera B T9A1R', 10, 'medium', '{}');
commit;

-- Paso 2 — dónde se apunta lo observado (tabla temporal: vive toda la sesión).
create temp table t9a1r_results (caso text primary key, estado text not null, salida text not null,
  detalle text not null default '');
insert into t9a1r_results (caso, estado, salida) values
  ('A', '(sin ejecutar)', ''), ('B', '(sin ejecutar)', '');
create temp table t9a1r_failures (motivo text not null);

-- Caso A — la reserva confirma la última; el dueño espera en su UPDATE y luego la anula.
\set t9a1r_a_status `( psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 -c "begin; set local role authenticated; set local request.jwt.claims = '{\"sub\":\"f9a20000-0000-4000-8000-000000000002\",\"role\":\"authenticated\"}'; insert into public.wishlist_reservations (item_id, reserver_id) values ('f9a20000-aaaa-4000-8000-000000000001','f9a20000-0000-4000-8000-000000000002'); select 'a_reserva_ok'; select pg_sleep(3); commit;" >/tmp/t9a1r_a1.out 2>&1; echo $? >/tmp/t9a1r_a1.status ) & sleep 1; psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 -c "begin; set local role authenticated; set local request.jwt.claims = '{\"sub\":\"f9a20000-0000-4000-8000-000000000001\",\"role\":\"authenticated\"}'; update public.wishlist_items set received_at = now() where id = 'f9a20000-aaaa-4000-8000-000000000001'; commit;" >/tmp/t9a1r_a2.out 2>&1; echo $? >/tmp/t9a1r_a2.status; wait; printf 'a1=%s a2=%s' "$(cat /tmp/t9a1r_a1.status)" "$(cat /tmp/t9a1r_a2.status)"`
\set t9a1r_a_out `cat /tmp/t9a1r_a1.out /tmp/t9a1r_a2.out | sed "s/'//g" | tr '\n' ' '`
insert into t9a1r_results (caso, estado, salida, detalle)
values ('A', :'t9a1r_a_status', :'t9a1r_a_out', format('a_res=%s a_notice=%s',
  (select count(*) from public.wishlist_reservations where item_id = 'f9a20000-aaaa-4000-8000-000000000001'),
  (select count(*) from public.notifications
     where type = 'wish_received' and wish_id = 'f9a20000-aaaa-4000-8000-000000000001'
       and user_id = 'f9a20000-0000-4000-8000-000000000002'
       and actor_id = 'f9a20000-0000-4000-8000-000000000001'
       and group_id = 'T9A1R' and metadata->>'wish_title' = 'Carrera A T9A1R')))
on conflict (caso) do update set estado = excluded.estado, salida = excluded.salida,
  detalle = excluded.detalle;

-- Caso B — el dueño confirma el último; la reserva espera y se rechaza.
\set t9a1r_b_status `( psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 -c "begin; set local role authenticated; set local request.jwt.claims = '{\"sub\":\"f9a20000-0000-4000-8000-000000000001\",\"role\":\"authenticated\"}'; update public.wishlist_items set received_at = now() where id = 'f9a20000-aaaa-4000-8000-000000000002'; select pg_sleep(3); commit;" >/tmp/t9a1r_b1.out 2>&1; echo $? >/tmp/t9a1r_b1.status ) & sleep 1; psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 -c "begin; set local lock_timeout = '20s'; set local role authenticated; set local request.jwt.claims = '{\"sub\":\"f9a20000-0000-4000-8000-000000000002\",\"role\":\"authenticated\"}'; insert into public.wishlist_reservations (item_id, reserver_id) values ('f9a20000-aaaa-4000-8000-000000000002','f9a20000-0000-4000-8000-000000000002'); commit;" >/tmp/t9a1r_b2.out 2>&1; echo $? >/tmp/t9a1r_b2.status; wait; printf 'b1=%s b2=%s' "$(cat /tmp/t9a1r_b1.status)" "$(cat /tmp/t9a1r_b2.status)"`
\set t9a1r_b_out `cat /tmp/t9a1r_b1.out /tmp/t9a1r_b2.out | sed "s/'//g" | tr '\n' ' '`
insert into t9a1r_results (caso, estado, salida, detalle)
values ('B', :'t9a1r_b_status', :'t9a1r_b_out', format('b_res=%s b_notice=%s',
  (select count(*) from public.wishlist_reservations where item_id = 'f9a20000-aaaa-4000-8000-000000000002'),
  (select count(*) from public.notifications
     where type = 'wish_received' and wish_id = 'f9a20000-aaaa-4000-8000-000000000002')))
on conflict (caso) do update set estado = excluded.estado, salida = excluded.salida,
  detalle = excluded.detalle;

-- Paso 3 — limpieza confirmada (antes de las aserciones, para que un fallo no deje nada).
begin;
\! psql -U postgres -d postgres -q -v ON_ERROR_STOP=1 -c "delete from public.notifications where group_id = 'T9A1R' or user_id in ('f9a20000-0000-4000-8000-000000000001','f9a20000-0000-4000-8000-000000000002'); delete from public.wishlist_items where id in ('f9a20000-aaaa-4000-8000-000000000001','f9a20000-aaaa-4000-8000-000000000002'); delete from public.groups where id = 'T9A1R'; delete from public.profiles where id in ('f9a20000-0000-4000-8000-000000000001','f9a20000-0000-4000-8000-000000000002'); delete from auth.users where id in ('f9a20000-0000-4000-8000-000000000001','f9a20000-0000-4000-8000-000000000002');"
commit;

-- Paso 4 — aserciones sobre lo observado.
do $$
declare
  r record;
begin
  select * into r from t9a1r_results where caso = 'A';
  if r.estado not like '%a1=0%' or r.estado not like '%a2=0%' then
    insert into t9a1r_failures values (format(
      'T9a1R A: alguna de las dos sesiones fallo (estado=%s, salida=%s)', r.estado, r.salida));
  elsif r.detalle not like '%a_res=0 %' then
    insert into t9a1r_failures values (format(
      'T9a1R A: la reserva sobrevivio al deseo recibido (%s, salida=%s)', r.detalle, r.salida));
  elsif r.detalle not like '%a_notice=1' then
    insert into t9a1r_failures values (format(
      'T9a1R A: quien reservo no recibio exactamente un wish_received (%s)', r.detalle));
  end if;

  select * into r from t9a1r_results where caso = 'B';
  if r.estado like '%b2=0%' then
    insert into t9a1r_failures values (format(
      'T9a1R B: la reserva entro en un deseo ya recibido (estado=%s, salida=%s)', r.estado, r.salida));
  elsif r.estado not like '%b1=0%' or r.salida not like '%Este deseo ya no está disponible%' then
    insert into t9a1r_failures values (format(
      'T9a1R B: la reserva no se rechazo con el error esperado (estado=%s, salida=%s)',
      r.estado, r.salida));
  end if;
  if r.detalle not like '%b_res=0 %' or r.detalle not like '%b_notice=0' then
    insert into t9a1r_failures values (format(
      'T9a1R B: quedo una reserva o un aviso de mas (%s)', r.detalle));
  end if;

  if exists (select 1 from t9a1r_failures) then
    raise exception 'T9a1R: %', (select string_agg(motivo, ' | ') from t9a1r_failures);
  end if;

  raise notice 'ok T9a1R la reserva que gana la carrera se anula y avisa a quien reservo';
  raise notice 'ok T9a1R la reserva que llega tarde se rechaza con «Este deseo ya no está disponible.»';
end $$;

-- Y no queda nada.
do $$
begin
  if exists (select 1 from public.wishlist_items
              where id in ('f9a20000-aaaa-4000-8000-000000000001','f9a20000-aaaa-4000-8000-000000000002'))
     or exists (select 1 from public.notifications where group_id = 'T9A1R'
                 or user_id in ('f9a20000-0000-4000-8000-000000000001','f9a20000-0000-4000-8000-000000000002'))
     or exists (select 1 from auth.users where email like 't9a1r-%@example.test') then
    raise exception 'T9a1R: quedaron restos de la prueba';
  end if;
  raise notice 'ok T9a1R no queda nada en la base local';
end $$;
