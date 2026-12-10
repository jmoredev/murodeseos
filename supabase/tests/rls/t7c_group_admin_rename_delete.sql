-- S18 «Cualquier admin, con migración» · RLS de public.groups y public.group_members (T7c).
-- Uso (pila local en marcha):
--   docker exec -i supabase_db_murodeseos psql -U postgres -d postgres \
--     -v ON_ERROR_STOP=1 < supabase/tests/rls/t7c_group_admin_rename_delete.sql
-- Todo ocurre en una transacción que termina en ROLLBACK: no deja datos en la pila local.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values
 ('f0000000-1111-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t7c-creador@example.test',now(),now()),
 ('f0000000-1111-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t7c-admin@example.test',now(),now()),
 ('f0000000-1111-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t7c-miembro@example.test',now(),now()),
 ('f0000000-1111-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t7c-ajeno@example.test',now(),now());
insert into public.groups (id, name, icon, creator_id) values
 ('T7C1','Grupo T7C uno','G','f0000000-1111-4000-8000-000000000001'),
 ('T7C2','Grupo T7C dos','G','f0000000-1111-4000-8000-000000000001'),
 ('T7C3','Grupo T7C tres','G','f0000000-1111-4000-8000-000000000004');
insert into public.group_members (group_id, user_id, role) values
 ('T7C1','f0000000-1111-4000-8000-000000000001','admin'),
 ('T7C1','f0000000-1111-4000-8000-000000000002','admin'),
 ('T7C1','f0000000-1111-4000-8000-000000000003','member'),
 ('T7C2','f0000000-1111-4000-8000-000000000001','admin'),
 ('T7C2','f0000000-1111-4000-8000-000000000002','admin'),
 ('T7C3','f0000000-1111-4000-8000-000000000004','admin');
insert into public.wishlist_items (user_id, title, price_numeric, priority) values
 ('f0000000-1111-4000-8000-000000000003','Deseo del miembro', 10, 'medium');
set local role authenticated;
set local request.jwt.claims = '{"sub":"f0000000-1111-4000-8000-000000000002","role":"authenticated"}';
do $$
declare n int;
begin
  with u as (update public.groups set name='T7C renombrado por el admin' where id='T7C1' returning id) select count(*) into n from u;
  if n <> 1 then raise exception 'S18: el admin no creador no renombro (filas=%)', n; end if;
  with d as (delete from public.groups where id='T7C2' returning id) select count(*) into n from d;
  if n <> 1 then raise exception 'S18: el admin no creador no borro (filas=%)', n; end if;
  begin
    update public.groups set creator_id='f0000000-1111-4000-8000-000000000002' where id='T7C1';
    raise exception 'S18: un admin pudo cambiar creator_id';
  exception when sqlstate '42501' then
    if sqlerrm <> 'El creador de un grupo no se puede cambiar' then raise exception 'S18: mensaje inesperado: %', sqlerrm; end if;
  end;
  with u as (update public.groups set name='T7C por el ajeno' where id='T7C3' returning id) select count(*) into n from u;
  if n <> 0 then raise exception 'S18: un admin toco un grupo ajeno (filas=%)', n; end if;
  raise notice 'ok S18 admin no creador renombra, borra y no cambia creator_id';
end $$;
set local request.jwt.claims = '{"sub":"f0000000-1111-4000-8000-000000000003","role":"authenticated"}';
do $$
declare n int;
begin
  with u as (update public.groups set name='T7C por el miembro' where id='T7C1' returning id) select count(*) into n from u;
  if n <> 0 then raise exception 'S18: un miembro normal renombro (filas=%)', n; end if;
  with d as (delete from public.groups where id='T7C1' returning id) select count(*) into n from d;
  if n <> 0 then raise exception 'S18: un miembro normal borro (filas=%)', n; end if;
  begin
    update public.group_members set role='admin' where group_id='T7C1' and user_id='f0000000-1111-4000-8000-000000000003';
    raise exception 'S18: un miembro se asciende a admin';
  exception when sqlstate '42501' then
    if sqlerrm <> 'El papel de un miembro no se puede cambiar' then raise exception 'S18: mensaje inesperado: %', sqlerrm; end if;
  end;
  begin
    update public.group_members set group_id='T7C3' where group_id='T7C1' and user_id='f0000000-1111-4000-8000-000000000003';
    raise exception 'S18: una membresia se movio de grupo';
  exception when sqlstate '42501' then
    if sqlerrm <> 'Una membresía no se puede mover a otro grupo' then raise exception 'S18: mensaje inesperado: %', sqlerrm; end if;
  end;
  begin
    update public.group_members set user_id='f0000000-1111-4000-8000-000000000004' where group_id='T7C1' and user_id='f0000000-1111-4000-8000-000000000003';
    raise exception 'S18: una membresia cambio de persona';
  exception when sqlstate '42501' then
    if sqlerrm <> 'Una membresía no se puede cambiar de persona' then raise exception 'S18: mensaje inesperado: %', sqlerrm; end if;
  end;
  begin
    insert into public.group_members (group_id,user_id,role) values ('T7C3','f0000000-1111-4000-8000-000000000003','admin');
    raise exception 'S18: alguien entro como admin en un grupo que no creo';
  exception when sqlstate '42501' then null;
  end;
  raise notice 'ok S18 el miembro no renombra, no borra, no se asciende ni se mueve, y no entra como admin';
end $$;
set local request.jwt.claims = '{"sub":"f0000000-1111-4000-8000-000000000001","role":"authenticated"}';
do $$
declare n int;
begin
  insert into public.groups (id,name,icon,creator_id) values ('T7C4','Grupo nuevo','G','f0000000-1111-4000-8000-000000000001');
  insert into public.group_members (group_id,user_id,role) values ('T7C4','f0000000-1111-4000-8000-000000000001','admin');
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'S18: createGroup ya no puede insertar al creador como admin (filas=%)', n; end if;
  update public.group_members set group_alias='alias' where group_id='T7C4' and user_id='f0000000-1111-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'S18: group_alias dejo de escribirse (filas=%)', n; end if;
  -- T7d: el último admin ya no sale (S18); salir como miembro lo prueba t7d_last_admin_leave.sql.
  begin
    delete from public.group_members where group_id='T7C4' and user_id='f0000000-1111-4000-8000-000000000001';
    raise exception 'S18: el ultimo admin salio del grupo';
  exception when sqlstate '42501' then null;
  end;
  raise notice 'ok S18 createGroup, group_alias y el ultimo admin no sale';
end $$;
-- R3-002 de la revisión de T7c: la prueba cubría el negativo (nadie entra como `admin` en un grupo
-- que no creó) pero no el camino normal de `joinGroup`. Un usuario autenticado cualquiera —aquí el
-- «ajeno», que no es creador ni miembro de T7C1— se inserta a sí mismo con `role = 'member'`, que es
-- exactamente lo que manda el cliente, y la fila entra: 1 fila.
set local request.jwt.claims = '{"sub":"f0000000-1111-4000-8000-000000000004","role":"authenticated"}';
do $$
declare n int;
begin
  insert into public.group_members (group_id,user_id,role,joined_at)
    values ('T7C1','f0000000-1111-4000-8000-000000000004','member',now());
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'S18: un usuario no pudo unirse como miembro (filas=%)', n; end if;
  select count(*) into n from public.group_members
    where group_id='T7C1' and user_id='f0000000-1111-4000-8000-000000000004' and role='member';
  if n <> 1 then raise exception 'S18: la membresia del que se une no es de miembro (filas=%)', n; end if;
  raise notice 'ok S18 un usuario se une a un grupo existente como miembro';
end $$;
set local request.jwt.claims = '{"sub":"f0000000-1111-4000-8000-000000000002","role":"authenticated"}';
do $$
declare n int;
begin
  select count(*) into n from public.wishlist_items where user_id='f0000000-1111-4000-8000-000000000003';
  if n <> 1 then raise exception 'S18: el admin no ve el deseo del miembro antes del borrado (filas=%)', n; end if;
  with d as (delete from public.groups where id='T7C1' returning id) select count(*) into n from d;
  if n <> 1 then raise exception 'S18: el admin no borro el grupo (filas=%)', n; end if;
  select count(*) into n from public.group_members where group_id='T7C1';
  if n <> 0 then raise exception 'S18: la cascada dejo membresias (filas=%)', n; end if;
  select count(*) into n from public.wishlist_items where user_id='f0000000-1111-4000-8000-000000000003';
  if n <> 0 then raise exception 'S18: el deseo sigue visible tras borrar el grupo (filas=%)', n; end if;
  raise notice 'ok S18 la cascada borra membresias y el deseo sale de la vista';
end $$;
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $$
declare n int;
begin
  select count(*) into n from public.groups;
  if n <> 0 then raise exception 'S18: anon ve % grupos', n; end if;
  select count(*) into n from public.group_members;
  if n <> 0 then raise exception 'S18: anon ve % membresias', n; end if;
  with u as (update public.groups set name='anon' where id='T7C3' returning id) select count(*) into n from u;
  if n <> 0 then raise exception 'S18: anon renombro (filas=%)', n; end if;
  raise notice 'ok S18 anon no ve ni toca nada';
end $$;
reset role;
rollback;
