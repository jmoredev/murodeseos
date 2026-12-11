-- S19 «Además, sin decisión de producto: el disparador del creador exime a los papeles de
-- servicio como el de miembros (R1-002)» · T7g5.
--
-- `private.prevent_group_creator_change` (20261209120000) fijaba `groups.creator_id` para
-- todo el mundo; `private.prevent_group_member_change`, en el mismo fichero, exime a
-- `service_role`/`postgres`/`supabase_admin` (semillas, e2e, arreglos a mano por SQL y una
-- futura función SECURITY DEFINER). Este fichero prueba que el disparador del creador ya
-- exime igual y que los papeles con sesión de usuario siguen sin poder cambiarlo.
--
-- Uso (pila local en marcha):
--   docker exec -i supabase_db_murodeseos psql -U postgres -d postgres \
--     -v ON_ERROR_STOP=1 < supabase/tests/rls/t7g5_group_creator_service_role.sql
-- Todo ocurre en una transacción que termina en ROLLBACK: no deja datos en la pila local.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values
 ('f7a50000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t7g5-creador@example.test',now(),now()),
 ('f7a50000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t7g5-admin@example.test',now(),now());
insert into public.groups (id, name, icon, creator_id) values
 ('T7G5','Grupo T7G5','G','f7a50000-0000-4000-8000-000000000001');
insert into public.group_members (group_id, user_id, role) values
 ('T7G5','f7a50000-0000-4000-8000-000000000001','admin'),
 ('T7G5','f7a50000-0000-4000-8000-000000000002','admin');
-- El creador tampoco se cambia desde una sesión de usuario: la exención es sólo para los
-- papeles de servicio, no para «quien manda en el grupo».
set local role authenticated;
set local request.jwt.claims = '{"sub":"f7a50000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare n int;
begin
  begin
    update public.groups set creator_id='f7a50000-0000-4000-8000-000000000002' where id='T7G5';
    raise exception 'T7g5: el creador cambio creator_id';
  exception when sqlstate '42501' then
    if sqlerrm <> 'El creador de un grupo no se puede cambiar' then raise exception 'T7g5: mensaje inesperado: %', sqlerrm; end if;
  end;
  select count(*) into n from public.groups where id='T7G5' and creator_id='f7a50000-0000-4000-8000-000000000001';
  if n <> 1 then raise exception 'T7g5: el creador cambio de todas formas (filas=%)', n; end if;
  raise notice 'ok T7g5 el creador no cambia creator_id desde una sesion de usuario';
end $$;
-- El caso que ya fijaba t7c (S18): un admin que no creó el grupo tampoco lo cambia. La
-- exención de los papeles de servicio no puede abrir esta puerta.
set local request.jwt.claims = '{"sub":"f7a50000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare n int;
begin
  begin
    update public.groups set creator_id='f7a50000-0000-4000-8000-000000000002' where id='T7G5';
    raise exception 'T7g5: un admin cambio creator_id';
  exception when sqlstate '42501' then
    if sqlerrm <> 'El creador de un grupo no se puede cambiar' then raise exception 'T7g5: mensaje inesperado: %', sqlerrm; end if;
  end;
  select count(*) into n from public.groups where id='T7G5' and creator_id='f7a50000-0000-4000-8000-000000000001';
  if n <> 1 then raise exception 'T7g5: el admin cambio creator_id de todas formas (filas=%)', n; end if;
  raise notice 'ok T7g5 un admin no creador sigue sin cambiar creator_id';
end $$;
-- R1-002: `service_role` es un papel de servicio y hace lo que haría una semilla, un e2e o
-- una función SECURITY DEFINER: el UPDATE entra (1 fila) y el valor queda escrito.
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
do $$
declare n int;
begin
  with u as (
    update public.groups set creator_id='f7a50000-0000-4000-8000-000000000002'
    where id='T7G5' returning id
  ) select count(*) into n from u;
  if n <> 1 then raise exception 'T7g5: service_role no pudo cambiar creator_id (filas=%)', n; end if;
  select count(*) into n from public.groups where id='T7G5' and creator_id='f7a50000-0000-4000-8000-000000000002';
  if n <> 1 then raise exception 'T7g5: creator_id no quedo escrito (filas=%)', n; end if;
  raise notice 'ok T7g5 service_role cambia creator_id';
end $$;
-- `postgres` es el otro papel de servicio que se puede probar desde aquí (la propia sesión
-- de la prueba corre como `postgres`; `supabase_admin` no es alcanzable sin su contraseña):
-- también exime, y el valor vuelve a su sitio para no dejar la prueba a medias.
reset role;
do $$
declare n int;
begin
  with u as (
    update public.groups set creator_id='f7a50000-0000-4000-8000-000000000001'
    where id='T7G5' returning id
  ) select count(*) into n from u;
  if n <> 1 then raise exception 'T7g5: postgres no pudo cambiar creator_id (filas=%)', n; end if;
  select count(*) into n from public.groups where id='T7G5' and creator_id='f7a50000-0000-4000-8000-000000000001';
  if n <> 1 then raise exception 'T7g5: creator_id no volvio a su sitio (filas=%)', n; end if;
  raise notice 'ok T7g5 postgres tambien cambia creator_id';
end $$;
rollback;
