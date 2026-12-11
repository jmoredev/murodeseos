-- S19 «Cerrojo propio para salir (Recomendado)» · T7g6: salir de un grupo ya no espera a la
-- fila de `public.groups`.
--
-- Qué fija esta prueba (orden de cerrojos, no resultados aislados):
--   A) Con la fila del grupo bloqueada por OTRA sesión (el cerrojo que toma un `UPDATE` del
--      nombre, `FOR NO KEY UPDATE`), la salida de un admin **no** espera: la comprobación
--      de clave ajena de `group_members` (`FOR KEY SHARE`) es compatible con ese cerrojo, así
--      que lo único que podía hacerla esperar era el `FOR UPDATE` sobre `groups` que
--      `private.group_keeps_admin` hacía antes de contar administradores. La prueba falla si
--      la segunda sesión se queda esperando (`lock_timeout` → 55P03).
--   B) Dos salidas de los dos últimos administradores no pueden tener éxito las dos:
--      mientras una sesión tiene el cerrojo del grupo tomado, la salida de la otra espera y
--      caduca (`lock_timeout` → 55P03). Esto es lo que sigue serializando la regla del último
--      administrador de T7d sin bloquear la fila del grupo. La prueba falla si la segunda
--      salida entra.
--   C) Con el cerrojo de salida del grupo tomado por OTRA sesión (lo que hace una salida a
--      mitad) el grupo se borra con `lock_timeout`: el borrado, con su cascada sobre varias
--      membresías (administradores incluidas), no espera. La cascada la ejecuta el dueño de
--      la tabla (`postgres`, exento en el disparador), así que no llega a
--      `private.group_keeps_admin`; el caso comprueba también el paso que sí llega ahí con el
--      grupo ya borrado —la llamada del disparador—, que es donde estaba el cerrojo
--      (R3-LOCK-ORDER). La prueba falla si algo caduca (`lock_timeout` → 55P03).
--
-- Segunda sesión: `dblink` no sirve aquí. La pila local conecta `postgres` (que en esta
-- imagen NO es superusuario) por `trust`/`peer`, y `dblink` se niega a conectar si la
-- credencial no se usó de verdad («Non-superusers may only connect using credentials they
-- provide»), así que sólo cabría meter una contraseña en el fichero. En su lugar, la segunda
-- sesión es un `psql` de verdad lanzado con sustitución de comando de psql, que corre dentro
-- del mismo contenedor (`supabase_db_<proyecto>`, donde ya vive el psql del runner), con la
-- misma autenticación local que la sesión principal. Su salida y su código de salida se
-- recogen en variables de psql.
--
-- Datos: las dos sesiones tienen que VER los datos, así que los fixtures se confirman
-- (COMMIT) antes de las pruebas y se borran al final en otro COMMIT; los borrados de la
-- segunda sesión van en una transacción que termina en ROLLBACK. Si el fichero se corta a
-- mitad (aserción, `ON_ERROR_STOP`), el paso 0 de la siguiente ejecución vuelve a borrar los
-- fixtures antes de crearlos; los ids (`T7G6A`, `T7G6B`, `T7G6C`, `f7b6…`) son sólo de este
-- fichero, así que no tocan a nadie más. Lo que la segunda sesión escribe en pantalla pasa por ficheros
-- de `/tmp` dentro del contenedor de la base, que se reescriben en cada ejecución.
--
-- Uso (pila local en marcha):
--   docker exec -i supabase_db_murodeseos psql -U postgres -d postgres \
--     -v ON_ERROR_STOP=1 < supabase/tests/rls/t7g6_leave_lock_order.sql
\set ON_ERROR_STOP on

-- Paso 0 — restos de una ejecución anterior que se cortara a mitad.
\! psql -U postgres -d postgres -q -v ON_ERROR_STOP=1 -c "delete from public.groups where id in ('T7G6A','T7G6B','T7G6C'); delete from public.profiles where id in ('f7b60000-0000-4000-8000-000000000001','f7b60000-0000-4000-8000-000000000002','f7b60000-0000-4000-8000-000000000003','f7b60000-0000-4000-8000-000000000004'); delete from auth.users where id in ('f7b60000-0000-4000-8000-000000000001','f7b60000-0000-4000-8000-000000000002','f7b60000-0000-4000-8000-000000000003','f7b60000-0000-4000-8000-000000000004');"

-- Paso 1 — fixtures, confirmados para que la segunda sesión los vea.
begin;
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values
 ('f7b60000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t7g6-admin-a1@example.test',now(),now()),
 ('f7b60000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000000','authenticated','authenticated','t7g6-admin-a2@example.test',now(),now()),
 ('f7b60000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000000','authenticated','authenticated','t7g6-admin-b1@example.test',now(),now()),
 ('f7b60000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000000','authenticated','authenticated','t7g6-admin-b2@example.test',now(),now());
insert into public.groups (id, name, icon, creator_id) values
 ('T7G6A','Grupo T7G6 orden de cerrojos','G','f7b60000-0000-4000-8000-000000000001'),
 ('T7G6B','Grupo T7G6 dos ultimos admins','G','f7b60000-0000-4000-8000-000000000003'),
 ('T7G6C','Grupo T7G6 para borrar con una salida en vuelo','G','f7b60000-0000-4000-8000-000000000001');
insert into public.group_members (group_id, user_id, role) values
 ('T7G6A','f7b60000-0000-4000-8000-000000000001','admin'),
 ('T7G6A','f7b60000-0000-4000-8000-000000000002','admin'),
 ('T7G6B','f7b60000-0000-4000-8000-000000000003','admin'),
 ('T7G6B','f7b60000-0000-4000-8000-000000000004','admin'),
 ('T7G6C','f7b60000-0000-4000-8000-000000000001','admin'),
 ('T7G6C','f7b60000-0000-4000-8000-000000000003','admin'),
 ('T7G6C','f7b60000-0000-4000-8000-000000000004','member');
commit;

-- Paso 2 — dónde se apuntan los resultados (tabla temporal: vive toda la sesión y no
-- necesita limpieza).
create temp table t7g6_results (
  caso text primary key,
  estado text not null,
  salida text not null
);
-- Las filas se crean ya, vacías: si un caso se corta antes de apuntar nada, la aserción lo
-- ve como «sin ejecutar» y lo cuenta como fallo, en vez de no ver nada.
insert into t7g6_results values ('A', '(sin ejecutar)', ''), ('B', '(sin ejecutar)', ''),
  ('C', '(sin ejecutar)', '');
-- Y dónde se apuntan los fallos, para no cortar la ejecución antes de limpiar.
create temp table t7g6_failures (motivo text not null);

-- Caso A — el grupo tiene la fila bloqueada y la salida no debe esperarla.
begin;
select 1 from public.groups where id = 'T7G6A' for no key update;
\set t7g6a_status `psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 -c "begin; set local lock_timeout = '500ms'; set local role authenticated; set local request.jwt.claims = '{\"sub\":\"f7b60000-0000-4000-8000-000000000002\",\"role\":\"authenticated\"}'; with d as (delete from public.group_members where group_id = 'T7G6A' and user_id = 'f7b60000-0000-4000-8000-000000000002' returning id) select 't7g6_rows=' || count(*) from d; rollback;" >/tmp/t7g6_a.out 2>&1; echo $?`
\set t7g6a_out `cat /tmp/t7g6_a.out | sed "s/'//g"`
update t7g6_results set estado = :'t7g6a_status', salida = :'t7g6a_out' where caso = 'A';
-- COMMIT y no ROLLBACK: lo que hay que deshacer (el borrado de la membresía) lo deshace la
-- propia segunda sesión; aquí sólo se suelta el cerrojo de la fila del grupo y se guarda lo
-- observado en la tabla temporal, cuyas filas también son transaccionales.
commit;

-- Caso B — dos salidas de los dos últimos administradores no caben a la vez.
begin;
select pg_advisory_xact_lock(hashtextextended('group_leave:T7G6B', 0));
\set t7g6b_status `psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 -c "begin; set local lock_timeout = '500ms'; set local role authenticated; set local request.jwt.claims = '{\"sub\":\"f7b60000-0000-4000-8000-000000000004\",\"role\":\"authenticated\"}'; with d as (delete from public.group_members where group_id = 'T7G6B' and user_id = 'f7b60000-0000-4000-8000-000000000004' returning id) select 't7g6_rows=' || count(*) from d; rollback;" >/tmp/t7g6_b.out 2>&1; echo $?`
\set t7g6b_out `cat /tmp/t7g6_b.out | sed "s/'//g"`
update t7g6_results set estado = :'t7g6b_status', salida = :'t7g6b_out' where caso = 'B';
commit;

-- Caso C — borrar el grupo con una salida en vuelo. La otra sesión tiene el cerrojo de salida
-- del grupo; el borrado (cascada sobre dos administradores y un miembro) y la llamada del
-- disparador con el grupo ya borrado no pueden esperarlo. `gen_random_uuid()` como miembro es
-- inocuo: con el grupo fuera, la guarda responde antes de contar.
begin;
select pg_advisory_xact_lock(hashtextextended('group_leave:T7G6C', 0));
\set t7g6c_status `psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 -c "begin; set local lock_timeout = '500ms'; set local role authenticated; set local request.jwt.claims = '{\"sub\":\"f7b60000-0000-4000-8000-000000000001\",\"role\":\"authenticated\"}'; delete from public.groups where id = 'T7G6C'; select 't7g6_c_guarda=' || private.group_keeps_admin('T7G6C', gen_random_uuid()); reset role; select 't7g6_c_grupos=' || count(*) from public.groups where id = 'T7G6C'; select 't7g6_c_miembros=' || count(*) from public.group_members where group_id = 'T7G6C'; rollback;" >/tmp/t7g6_c.out 2>&1; echo $?`
\set t7g6c_out `cat /tmp/t7g6_c.out | sed "s/'//g"`
update t7g6_results set estado = :'t7g6c_status', salida = :'t7g6c_out' where caso = 'C';
commit;

-- Paso 3 — limpieza confirmada (antes de las aserciones, para que un fallo no deje nada).
begin;
\! psql -U postgres -d postgres -q -v ON_ERROR_STOP=1 -c "delete from public.groups where id in ('T7G6A','T7G6B','T7G6C'); delete from public.profiles where id in ('f7b60000-0000-4000-8000-000000000001','f7b60000-0000-4000-8000-000000000002','f7b60000-0000-4000-8000-000000000003','f7b60000-0000-4000-8000-000000000004'); delete from auth.users where id in ('f7b60000-0000-4000-8000-000000000001','f7b60000-0000-4000-8000-000000000002','f7b60000-0000-4000-8000-000000000003','f7b60000-0000-4000-8000-000000000004');"
commit;

-- Paso 4 — aserciones sobre lo observado.
do $$
declare
  v_estado text;
  v_salida text;
begin
  -- Caso A: la salida entra (1 fila) y no caduca esperando la fila del grupo.
  select estado, salida into v_estado, v_salida from t7g6_results where caso = 'A';
  if v_estado is distinct from '0' then
    insert into t7g6_failures values (format(
      'T7g6 A: salir espero a la fila del grupo (estado=%s, salida=%s)', v_estado, v_salida));
  elsif v_salida not like '%t7g6_rows=1%' then
    insert into t7g6_failures values (format(
      'T7g6 A: la salida no borro su membresia (salida=%s)', v_salida));
  end if;

  -- Caso B: con el cerrojo del grupo tomado, la salida de la segunda sesión caduca.
  select estado, salida into v_estado, v_salida from t7g6_results where caso = 'B';
  if v_estado = '0' then
    insert into t7g6_failures values (format(
      'T7g6 B: la segunda salida entro mientras la otra tenia el cerrojo (salida=%s)', v_salida));
  elsif v_salida not like '%55P03%' and v_salida not like '%lock timeout%' then
    insert into t7g6_failures values (format(
      'T7g6 B: la segunda salida fallo por otra cosa (estado=%s, salida=%s)', v_estado, v_salida));
  end if;

  -- Caso C: borrar el grupo con el cerrojo de salida tomado no espera, y la guarda con el
  -- grupo ya borrado tampoco.
  select estado, salida into v_estado, v_salida from t7g6_results where caso = 'C';
  if v_estado is distinct from '0' then
    insert into t7g6_failures values (format(
      'T7g6 C: borrar el grupo espero al cerrojo de salida (estado=%s, salida=%s)', v_estado, v_salida));
  elsif v_salida not like '%t7g6_c_guarda=true%' then
    insert into t7g6_failures values (format(
      'T7g6 C: la guarda con el grupo borrado no dijo true (salida=%s)', v_salida));
  elsif v_salida not like '%t7g6_c_grupos=0%' or v_salida not like '%t7g6_c_miembros=0%' then
    insert into t7g6_failures values (format(
      'T7g6 C: el borrado dejo grupo o membresias (salida=%s)', v_salida));
  end if;

  if exists (select 1 from t7g6_failures) then
    raise exception 'T7g6: %', (select string_agg(motivo, ' | ') from t7g6_failures);
  end if;

  raise notice 'ok T7g6 salir no espera a la fila del grupo';
  raise notice 'ok T7g6 dos salidas de los dos ultimos admins no caben a la vez';
  raise notice 'ok T7g6 borrar el grupo no espera al cerrojo de salida';
end $$;

-- Y no queda nada.
do $$
declare n int;
begin
  select count(*) into n from public.groups where id in ('T7G6A','T7G6B','T7G6C');
  if n <> 0 then raise exception 'T7g6: quedaron % grupos de la prueba', n; end if;
  select count(*) into n from public.group_members
    where group_id in ('T7G6A','T7G6B','T7G6C');
  if n <> 0 then raise exception 'T7g6: quedaron % membresias de la prueba', n; end if;
  select count(*) into n from auth.users
    where email like 't7g6-%@example.test';
  if n <> 0 then raise exception 'T7g6: quedaron % usuarios de la prueba', n; end if;
  raise notice 'ok T7g6 no queda nada en la base local';
end $$;
