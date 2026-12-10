-- S18 «No se deja salir y se explica» · guarda del último administrador (T7d).
-- Uso (pila local en marcha):
--   docker exec -i supabase_db_murodeseos psql -U postgres -d postgres \
--     -v ON_ERROR_STOP=1 < supabase/tests/rls/t7d_last_admin_leave.sql
-- Todo ocurre en una transacción que termina en ROLLBACK: no deja datos en la pila local.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values
 ('f7d00000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t7d-admin@example.test',now(),now()),
 ('f7d00000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t7d-admin2@example.test',now(),now()),
 ('f7d00000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t7d-miembro@example.test',now(),now()),
 ('f7d00000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t7d-solo@example.test',now(),now());
insert into public.groups (id, name, icon, creator_id) values
 ('T7D1','Grupo T7D con dos admins','G','f7d00000-0000-4000-8000-000000000001'),
 ('T7D2','Grupo T7D con un admin','G','f7d00000-0000-4000-8000-000000000004'),
 ('T7D3','Grupo T7D para borrar','G','f7d00000-0000-4000-8000-000000000001');
insert into public.group_members (group_id, user_id, role) values
 ('T7D1','f7d00000-0000-4000-8000-000000000001','admin'),
 ('T7D1','f7d00000-0000-4000-8000-000000000002','admin'),
 ('T7D1','f7d00000-0000-4000-8000-000000000003','member'),
 ('T7D2','f7d00000-0000-4000-8000-000000000004','admin'),
 ('T7D3','f7d00000-0000-4000-8000-000000000001','admin');
set local role authenticated;
set local request.jwt.claims = '{"sub":"f7d00000-0000-4000-8000-000000000003","role":"authenticated"}';
do $$
declare n int;
begin
  with d as (delete from public.group_members where group_id='T7D1' and user_id='f7d00000-0000-4000-8000-000000000003' returning id) select count(*) into n from d;
  if n <> 1 then raise exception 'S18: el miembro no pudo salir (filas=%)', n; end if;
  raise notice 'ok S18 un miembro sale del grupo';
end $$;
set local request.jwt.claims = '{"sub":"f7d00000-0000-4000-8000-000000000004","role":"authenticated"}';
do $$
declare n int;
begin
  begin
    delete from public.group_members where group_id='T7D2' and user_id='f7d00000-0000-4000-8000-000000000004';
    raise exception 'S18: el ultimo admin salio del grupo';
  exception when sqlstate '42501' then
    if sqlerrm <> 'El último administrador no puede salir del grupo' then raise exception 'S18: mensaje inesperado: %', sqlerrm; end if;
  end;
  select count(*) into n from public.group_members where group_id='T7D2' and user_id='f7d00000-0000-4000-8000-000000000004';
  if n <> 1 then raise exception 'S18: la membresia del ultimo admin desaparecio (filas=%)', n; end if;
  raise notice 'ok S18 el ultimo admin no sale y su fila queda';
end $$;
set local request.jwt.claims = '{"sub":"f7d00000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare n int;
begin
  with d as (delete from public.group_members where group_id='T7D1' and user_id='f7d00000-0000-4000-8000-000000000002' returning id) select count(*) into n from d;
  if n <> 1 then raise exception 'S18: un admin no pudo salir quedando otro admin (filas=%)', n; end if;
  raise notice 'ok S18 un admin sale mientras quede otro admin';
end $$;
set local request.jwt.claims = '{"sub":"f7d00000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare n int;
begin
  with d as (delete from public.groups where id='T7D3' returning id) select count(*) into n from d;
  if n <> 1 then raise exception 'S18: el ultimo admin no pudo borrar su grupo (filas=%)', n; end if;
  raise notice 'ok S18 borrar el grupo sigue funcionando con el ultimo admin dentro';
end $$;
reset role;
do $$
declare n int;
begin
  select count(*) into n from public.groups where id='T7D3';
  if n <> 0 then raise exception 'S18: el grupo T7D3 sigue ahi (filas=%)', n; end if;
  select count(*) into n from public.group_members where group_id='T7D3';
  if n <> 0 then raise exception 'S18: la cascada dejo membresias (filas=%)', n; end if;
  raise notice 'ok S18 la cascada borra el grupo y todas sus membresias';
end $$;
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
do $$
declare n int;
begin
  with d as (delete from public.group_members where group_id='T7D2' and user_id='f7d00000-0000-4000-8000-000000000004' returning id) select count(*) into n from d;
  if n <> 1 then raise exception 'S18: service_role ya no puede borrar una membresia de admin (filas=%)', n; end if;
  raise notice 'ok S18 service_role no esta sujeto a la guarda';
end $$;
reset role;
rollback;
