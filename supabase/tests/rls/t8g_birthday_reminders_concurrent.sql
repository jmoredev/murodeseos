-- T8g (L76) — dos llamadas simultáneas a `generate_birthday_reminders` del mismo usuario
-- dejan de crear el aviso dos veces.
--
-- Qué fija esta prueba (resultado observable, no la forma de la función):
--   A) Dos llamadas del MISMO usuario que se solapan (la primera está a mitad de su
--      transacción, con su INSERT sin confirmar; la segunda entra mientras tanto) dejan
--      EXACTAMENTE UNA fila `birthday` por (destinatario, homenajeado, grupo, tipo, año del
--      evento). Antes de esta tarea salían DOS: el anti-join `not exists` de la segunda no
--      veía la fila sin confirmar de la primera y no hay índice único que la pare. La
--      ventana se abre con `pg_sleep` en la primera sesión, después de su INSERT y antes de
--      su COMMIT, y la segunda entra a mitad de ese sueño.
--   B) La segunda llamada del mismo usuario ESPERA al cerrojo por usuario: con el cerrojo
--      de `birthday_reminders:<usuario>` tomado por otra sesión, la llamada caduca con
--      `lock_timeout` (55P03) sin escribir nada. Esto es el mecanismo que arregla A.
--      Antes de la tarea la llamada no espera nada y entra.
--   C) Usuarios distintos no se esperan: con el cerrojo del usuario A tomado, la llamada
--      del usuario B (miembro del mismo grupo) termina sin caducar, porque la clave del
--      cerrojo lleva el id del llamador. Guarda contra un cerrojo global.
--
-- Y, como la migración es un `create or replace` del cuerpo entero, la prueba comprueba
-- también que lo que genera sigue siendo lo mismo que antes (PRESERVE): el aviso `birthday`
-- lleva `metadata.event_date`, `metadata.honoree_id`, `metadata.honoree_display_name` y
-- `wish_id` nulo, y el onomástico del tercer miembro sale como `name_day` con su
-- `event_year`. Eso sale de la misma llamada del caso A, así que no hay un caso de más.
--
-- Segunda sesión: `dblink` no sirve (la pila local conecta `postgres`, que en esta imagen no
-- es superusuario, y `dblink` se niega a usar credenciales no usadas de verdad). Como en
-- t7g6, la segunda sesión es un `psql` de verdad lanzado por sustitución de comando de
-- psql, dentro del mismo contenedor y con la misma autenticación local; su salida y su
-- código de salida se recogen en variables de psql. Los ficheros de `/tmp/t8g_*.out` viven
-- en el contenedor de la base y se reescriben en cada ejecución.
--
-- Datos: las dos sesiones tienen que VER los fixtures, así que se confirman (COMMIT) antes
-- de los casos y se borran al final en otro COMMIT; los casos B y C terminan en ROLLBACK y
-- no dejan filas. Si el fichero se corta a mitad (aserción, `ON_ERROR_STOP`), el paso 0 de
-- la siguiente ejecución vuelve a borrar los fixtures antes de crearlos; los ids (`T8G7`,
-- `f8c7…`) son sólo de este fichero. El aviso que confirma el caso A se borra en la limpieza
-- del paso 3, y la comprobación de restos del final lo verifica.
--
-- Uso (pila local en marcha):
--   docker exec -i supabase_db_murodeseos psql -U postgres -d postgres \
--     -v ON_ERROR_STOP=1 < supabase/tests/rls/t8g_birthday_reminders_concurrent.sql
\set ON_ERROR_STOP on

-- Paso 0 — restos de una ejecución anterior que se cortara a mitad.
\! psql -U postgres -d postgres -q -v ON_ERROR_STOP=1 -c "delete from public.notifications where user_id in ('f8c70000-0000-4000-8000-000000000001','f8c70000-0000-4000-8000-000000000002','f8c70000-0000-4000-8000-000000000003'); delete from public.groups where id = 'T8G7'; delete from public.profiles where id in ('f8c70000-0000-4000-8000-000000000001','f8c70000-0000-4000-8000-000000000002','f8c70000-0000-4000-8000-000000000003'); delete from auth.users where id in ('f8c70000-0000-4000-8000-000000000001','f8c70000-0000-4000-8000-000000000002','f8c70000-0000-4000-8000-000000000003');"

-- Paso 1 — fixtures, confirmados para que la segunda sesión los vea.
-- El homenajeado cumple HOY (año 2000, bisiesto, para que el 29 de febrero valga): la
-- próxima ocurrencia cae en `today`, dentro de la antelación por defecto (15 días).
begin;
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values
 ('f8c70000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8g-llamador@example.test',now(),now()),
 ('f8c70000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8g-homenajeado@example.test',now(),now()),
 ('f8c70000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8g-onomastico@example.test',now(),now());
insert into public.groups (id, name, icon, creator_id) values
 ('T8G7','Grupo T8G7 recordatorios','G','f8c70000-0000-4000-8000-000000000001');
insert into public.group_members (group_id, user_id, role) values
 ('T8G7','f8c70000-0000-4000-8000-000000000001','admin'),
 ('T8G7','f8c70000-0000-4000-8000-000000000002','member'),
 ('T8G7','f8c70000-0000-4000-8000-000000000003','member');
update public.profiles
   set birth_date = make_date(
         2000,
         extract(month from (now() at time zone 'utc')::date)::int,
         extract(day from (now() at time zone 'utc')::date)::int),
       display_name = 'Homenajeado T8G'
 where id = 'f8c70000-0000-4000-8000-000000000002';
update public.profiles
   set name_day = make_date(
         2000,
         extract(month from (now() at time zone 'utc')::date)::int,
         extract(day from (now() at time zone 'utc')::date)::int)
 where id = 'f8c70000-0000-4000-8000-000000000003';
commit;

-- Paso 2 — dónde se apuntan los resultados (tabla temporal: vive toda la sesión y no
-- necesita limpieza).
create temp table t8g_results (
  caso text primary key,
  estado text not null,
  salida text not null,
  detalle text not null default ''
);
-- Se crean ya vacías: si un caso se corta antes de apuntar nada, la aserción lo ve como
-- «sin ejecutar» y lo cuenta como fallo, en vez de no ver nada.
insert into t8g_results (caso, estado, salida) values
  ('A', '(sin ejecutar)', ''), ('B', '(sin ejecutar)', ''), ('C', '(sin ejecutar)', '');
-- Y dónde se apuntan los fallos, para no cortar la ejecución antes de limpiar.
create temp table t8g_failures (motivo text not null);

-- Caso A — dos llamadas solapadas del mismo usuario.
-- Sesión 1 (fondo): llama, y sigue con la transacción abierta 3 s antes de confirmar.
-- Sesión 2 (1 s después): llama mientras la primera duerme. Con el arreglo espera al
-- cerrojo del usuario y no escribe nada; sin él entra y escribe la fila duplicada.
\set t8g_a_status `( psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 -c "begin; set local role authenticated; set local request.jwt.claims = '{\"sub\":\"f8c70000-0000-4000-8000-000000000001\",\"role\":\"authenticated\"}'; select public.generate_birthday_reminders(); select pg_sleep(3); commit;" >/tmp/t8g_a1.out 2>&1; echo $? >/tmp/t8g_a1.status ) & sleep 1; psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 -c "begin; set local role authenticated; set local request.jwt.claims = '{\"sub\":\"f8c70000-0000-4000-8000-000000000001\",\"role\":\"authenticated\"}'; select public.generate_birthday_reminders(); commit;" >/tmp/t8g_a2.out 2>&1; t8g_a2=$?; wait; printf 'a2=%s a1=%s' "$t8g_a2" "$(cat /tmp/t8g_a1.status)"`
\set t8g_a_out `cat /tmp/t8g_a1.out /tmp/t8g_a2.out | sed "s/'//g" | tr '\n' ' '`
update t8g_results set estado = :'t8g_a_status', salida = :'t8g_a_out' where caso = 'A';
-- Las cuentas se toman aquí, antes de los casos B y C (que terminan en ROLLBACK):
-- `a_rows` es la fila del cumpleaños por su clave completa; `a_name_day` y `a_meta` son la
-- comprobación de que el cuerpo copiado sigue generando lo mismo (onomástico del tercer
-- miembro y forma del `metadata`).
do $$
declare
  v_today text := to_char((now() at time zone 'utc')::date, 'YYYY-MM-DD');
  v_rows int;
  v_name_day int;
  v_meta int;
begin
  select count(*) into v_rows
  from public.notifications as n
  where n.user_id = 'f8c70000-0000-4000-8000-000000000001'
    and n.actor_id = 'f8c70000-0000-4000-8000-000000000002'
    and n.group_id = 'T8G7'
    and n.type = 'birthday'
    and n.metadata->>'event_year' = to_char((now() at time zone 'utc')::date, 'YYYY');

  select count(*) into v_name_day
  from public.notifications as n
  where n.user_id = 'f8c70000-0000-4000-8000-000000000001'
    and n.actor_id = 'f8c70000-0000-4000-8000-000000000003'
    and n.group_id = 'T8G7'
    and n.type = 'name_day'
    and n.metadata->>'event_year' = to_char((now() at time zone 'utc')::date, 'YYYY');

  -- El mismo aviso de cumpleaños, con lo que el cuerpo de la función estampa en `metadata`
  -- (esto es lo que no puede cambiar al copiarlo para añadir el cerrojo).
  select count(*) into v_meta
  from public.notifications as n
  where n.user_id = 'f8c70000-0000-4000-8000-000000000001'
    and n.actor_id = 'f8c70000-0000-4000-8000-000000000002'
    and n.group_id = 'T8G7'
    and n.type = 'birthday'
    and n.wish_id is null
    and n.metadata->>'event_date' = v_today
    and n.metadata->>'honoree_id' = 'f8c70000-0000-4000-8000-000000000002'
    and n.metadata->>'honoree_display_name' = 'Homenajeado T8G';

  update t8g_results
     set detalle = format('a_rows=%s a_name_day=%s a_meta=%s', v_rows, v_name_day, v_meta)
   where caso = 'A';
end $$;

-- Caso B — la llamada del mismo usuario espera al cerrojo por usuario.
begin;
select pg_advisory_xact_lock(hashtextextended('birthday_reminders:f8c70000-0000-4000-8000-000000000001', 0));
\set t8g_b_status `psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 -c "begin; set local lock_timeout = '500ms'; set local role authenticated; set local request.jwt.claims = '{\"sub\":\"f8c70000-0000-4000-8000-000000000001\",\"role\":\"authenticated\"}'; select public.generate_birthday_reminders(); rollback;" >/tmp/t8g_b.out 2>&1; echo $?`
\set t8g_b_out `cat /tmp/t8g_b.out | sed "s/'//g" | tr '\n' ' '`
update t8g_results set estado = :'t8g_b_status', salida = :'t8g_b_out' where caso = 'B';
-- Caso C — el mismo cerrojo tomado y una llamada de OTRO usuario: no espera.
-- (B y C comparten transacción: el cerrojo del usuario A se suelta en el COMMIT de abajo.)
\set t8g_c_status `psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 -c "begin; set local lock_timeout = '500ms'; set local role authenticated; set local request.jwt.claims = '{\"sub\":\"f8c70000-0000-4000-8000-000000000002\",\"role\":\"authenticated\"}'; select public.generate_birthday_reminders(); rollback;" >/tmp/t8g_c.out 2>&1; echo $?`
\set t8g_c_out `cat /tmp/t8g_c.out | sed "s/'//g" | tr '\n' ' '`
update t8g_results set estado = :'t8g_c_status', salida = :'t8g_c_out' where caso = 'C';
commit;

-- Paso 3 — limpieza confirmada (antes de las aserciones, para que un fallo no deje nada).
begin;
\! psql -U postgres -d postgres -q -v ON_ERROR_STOP=1 -c "delete from public.notifications where user_id in ('f8c70000-0000-4000-8000-000000000001','f8c70000-0000-4000-8000-000000000002','f8c70000-0000-4000-8000-000000000003'); delete from public.groups where id = 'T8G7'; delete from public.profiles where id in ('f8c70000-0000-4000-8000-000000000001','f8c70000-0000-4000-8000-000000000002','f8c70000-0000-4000-8000-000000000003'); delete from auth.users where id in ('f8c70000-0000-4000-8000-000000000001','f8c70000-0000-4000-8000-000000000002','f8c70000-0000-4000-8000-000000000003');"
commit;

-- Paso 4 — aserciones sobre lo observado.
do $$
declare
  v_estado text;
  v_salida text;
  v_detalle text;
begin
  -- Caso A: las dos llamadas entran y sólo queda UNA fila.
  select estado, salida, detalle into v_estado, v_salida, v_detalle
    from t8g_results where caso = 'A';
  if v_estado not like '%a1=0%' or v_estado not like '%a2=0%' then
    insert into t8g_failures values (format(
      'T8g A: alguna de las dos llamadas fallo (estado=%s, salida=%s)', v_estado, v_salida));
  elsif v_detalle not like '%a_rows=1 %' then
    insert into t8g_failures values (format(
      'T8g A: dos llamadas solapadas del mismo usuario dejaron %s (se esperaba a_rows=1, salida=%s)',
      v_detalle, v_salida));
  elsif v_detalle not like '%a_name_day=1 %' then
    insert into t8g_failures values (format(
      'T8g A: el onomastico no salio una sola vez (%s)', v_detalle));
  elsif v_detalle not like '%a_meta=1' then
    insert into t8g_failures values (format(
      'T8g A: el aviso no lleva el metadata de siempre (%s)', v_detalle));
  end if;

  -- Caso B: con el cerrojo del usuario tomado, la llamada espera y caduca sin escribir.
  select estado, salida into v_estado, v_salida from t8g_results where caso = 'B';
  if v_estado is distinct from '0'
     and (v_salida like '%55P03%' or v_salida like '%lock timeout%') then
    null;
  else
    insert into t8g_failures values (format(
      'T8g B: la llamada no espero al cerrojo del usuario (estado=%s, salida=%s)', v_estado, v_salida));
  end if;

  -- Caso C: la llamada de otro usuario no espera al cerrojo del primero.
  select estado, salida into v_estado, v_salida from t8g_results where caso = 'C';
  if v_estado is distinct from '0' then
    insert into t8g_failures values (format(
      'T8g C: la llamada de otro usuario espero o fallo (estado=%s, salida=%s)', v_estado, v_salida));
  end if;

  if exists (select 1 from t8g_failures) then
    raise exception 'T8g: %', (select string_agg(motivo, ' | ') from t8g_failures);
  end if;

  raise notice 'ok T8g dos llamadas solapadas del mismo usuario dejan un solo aviso';
  raise notice 'ok T8g la llamada espera al cerrojo del usuario';
  raise notice 'ok T8g una llamada de otro usuario no espera';
  raise notice 'ok T8g el cuerpo copiado sigue generando el mismo aviso y su metadata';
end $$;

-- Paso 5 — y no queda nada.
do $$
declare n int;
begin
  select count(*) into n from public.notifications
    where user_id in ('f8c70000-0000-4000-8000-000000000001','f8c70000-0000-4000-8000-000000000002','f8c70000-0000-4000-8000-000000000003')
       or actor_id in ('f8c70000-0000-4000-8000-000000000002','f8c70000-0000-4000-8000-000000000003')
       or group_id = 'T8G7';
  if n <> 0 then raise exception 'T8g: quedaron % avisos de la prueba', n; end if;
  select count(*) into n from public.groups where id = 'T8G7';
  if n <> 0 then raise exception 'T8g: quedo % grupo de la prueba', n; end if;
  select count(*) into n from public.group_members where group_id = 'T8G7';
  if n <> 0 then raise exception 'T8g: quedaron % membresias de la prueba', n; end if;
  select count(*) into n from auth.users where email like 't8g-%@example.test';
  if n <> 0 then raise exception 'T8g: quedaron % usuarios de la prueba', n; end if;
  raise notice 'ok T8g no queda nada en la base local';
end $$;
