-- T10d · S28 — Perfiles privados: sólo uno mismo y quien comparte grupo.
--
-- Qué fija esta prueba:
--   (a) un usuario autenticado puede leer su propio perfil.
--   (b) un usuario autenticado puede leer el perfil de alguien con quien comparte grupo.
--   (c) un usuario autenticado NO puede leer el perfil de alguien con quien no comparte grupo.
--   (d) `anon` NO puede leer ningún perfil (revoke + política sólo para authenticated).
--   (e) `anon` PUEDE llamar a `get_group_invite_preview` y obtener resultado (SECURITY DEFINER).
--   (f) los avisos creados por trigger llevan `actor_display_name` y `actor_avatar_url` en el
--       metadata.

\set ON_ERROR_STOP on
begin;

-- ============================================================================
-- Fixtures
-- ============================================================================

-- Cuatro usuarios: Alice, Bob y Carol comparten un grupo; Dave no.
insert into auth.users (id, instance_id, role, aud, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, is_sso_user)
values
  ('d10d0000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'alice-t10d@example.com', crypt('password123', gen_salt('bf')), now(), '{"display_name":"Alice"}', now(), now(), '', '', false),
  ('d10d0000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'bob-t10d@example.com', crypt('password123', gen_salt('bf')), now(), '{"display_name":"Bob"}', now(), now(), '', '', false),
  ('d10d0000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'carol-t10d@example.com', crypt('password123', gen_salt('bf')), now(), '{"display_name":"Carol"}', now(), now(), '', '', false),
  ('d10d0000-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'dave-t10d@example.com', crypt('password123', gen_salt('bf')), now(), '{"display_name":"Dave"}', now(), now(), '', '', false);

-- handle_new_user crea los perfiles (es SECURITY DEFINER); verificamos que están.
do $$ begin
  if (select count(*) from public.profiles where id in (
    'd10d0000-0000-4000-8000-000000000001',
    'd10d0000-0000-4000-8000-000000000002',
    'd10d0000-0000-4000-8000-000000000003',
    'd10d0000-0000-4000-8000-000000000004'
  )) <> 4 then
    raise exception 'fixture: handle_new_user no creó los 4 perfiles';
  end if;
end $$;

-- Un grupo con Alice y Bob.
insert into public.groups (id, name, icon, creator_id)
values ('T10D-GROUP', 'Grupo T10d', '🎉', 'd10d0000-0000-4000-8000-000000000001');

insert into public.group_members (group_id, user_id)
values
  ('T10D-GROUP', 'd10d0000-0000-4000-8000-000000000001'),
  ('T10D-GROUP', 'd10d0000-0000-4000-8000-000000000002'),
  -- Carol entra al grupo sólo para recibir el aviso de la reserva (f): el trigger
  -- excluye al dueño y al reservador, así que hacen falta ≥3 miembros.
  ('T10D-GROUP', 'd10d0000-0000-4000-8000-000000000003');

-- Un deseo de Alice para probar la desnormalización del trigger.
insert into public.wishlist_items (id, user_id, title, priority)
values ('d10d0000-aaaa-4000-8000-000000000001', 'd10d0000-0000-4000-8000-000000000001', 'Libro de prueba', 'medium');

-- ============================================================================
-- (a) Autenticado puede leer su propio perfil
-- ============================================================================
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"d10d0000-0000-4000-8000-000000000001","role":"authenticated"}';

do $$
declare n int;
begin
  select count(*) into n from public.profiles where id = 'd10d0000-0000-4000-8000-000000000001';
  if n <> 1 then raise exception 'a: Alice no puede leer su propio perfil (filas=%)', n; end if;
  raise notice 'ok a: Alice lee su propio perfil';
end $$;

-- ============================================================================
-- (b) Autenticado puede leer perfil de alguien del mismo grupo
-- ============================================================================
do $$
declare n int;
begin
  select count(*) into n from public.profiles where id = 'd10d0000-0000-4000-8000-000000000002';
  if n <> 1 then raise exception 'b: Alice no puede leer el perfil de Bob (filas=%)', n; end if;
  raise notice 'ok b: Alice lee el perfil de Bob (mismo grupo)';
end $$;

-- ============================================================================
-- (c) Autenticado NO puede leer perfil de alguien sin grupo compartido (Dave)
-- ============================================================================
do $$
declare n int;
begin
  select count(*) into n from public.profiles where id = 'd10d0000-0000-4000-8000-000000000004';
  if n <> 0 then raise exception 'c: Alice ve el perfil de Dave sin compartir grupo (filas=%)', n; end if;
  raise notice 'ok c: Alice no ve el perfil de Dave';
end $$;

-- Bob puede leer a Alice (simétrico).
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"d10d0000-0000-4000-8000-000000000002","role":"authenticated"}';

do $$
declare n int;
begin
  select count(*) into n from public.profiles where id = 'd10d0000-0000-4000-8000-000000000001';
  if n <> 1 then raise exception 'b2: Bob no puede leer el perfil de Alice (filas=%)', n; end if;
  raise notice 'ok b2: Bob lee el perfil de Alice';
end $$;

-- Dave no puede leer a nadie (sólo a sí mismo).
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"d10d0000-0000-4000-8000-000000000004","role":"authenticated"}';

do $$
declare n int;
begin
  select count(*) into n from public.profiles
  where id in ('d10d0000-0000-4000-8000-000000000001', 'd10d0000-0000-4000-8000-000000000002');
  if n <> 0 then raise exception 'c2: Dave ve perfiles de Alice o Bob (filas=%)', n; end if;

  select count(*) into n from public.profiles where id = 'd10d0000-0000-4000-8000-000000000004';
  if n <> 1 then raise exception 'c3: Dave no puede leer su propio perfil'; end if;
  raise notice 'ok c2/c3: Dave sólo ve su propio perfil';
end $$;

-- ============================================================================
-- (d) Anon NO puede leer ningún perfil
-- ============================================================================
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

do $$
declare n int;
begin
  -- El revoke quitó incluso el grant, así que la consulta da error de permisos
  -- o devuelve 0 filas. Capturamos ambos.
  begin
    select count(*) into n from public.profiles;
  exception when insufficient_privilege then
    n := 0;
  end;
  if n <> 0 then raise exception 'd: anon puede leer profiles (filas=%)', n; end if;
  raise notice 'ok d: anon no puede leer profiles';
end $$;

-- ============================================================================
-- (e) Anon PUEDE llamar a get_group_invite_preview (SECURITY DEFINER)
-- ============================================================================
do $$
declare
  v_group text;
begin
  select p.group_name into v_group
  from public.get_group_invite_preview('T10D-GROUP') as p;
  if v_group is null or v_group <> 'Grupo T10d' then
    raise exception 'e: anon no puede llamar a get_group_invite_preview o no devuelve el grupo';
  end if;
  raise notice 'ok e: anon obtiene la vista previa de invitación por SECURITY DEFINER';
end $$;

-- ============================================================================
-- (f) Los triggers desnormalizan actor_display_name y actor_avatar_url
-- ============================================================================
-- Reservar el deseo de Alice como Bob para disparar tr_notify_wish_reserved.
-- El trigger es SECURITY DEFINER y comprueba `auth.uid()`: hace falta el JWT puesto.
-- Se inserta como `postgres` (service_role) con el JWT de Bob para que el trigger lo vea,
-- evitando las políticas RLS de `wishlist_reservations` que podrían bloquearlo.
reset role;
set local request.jwt.claims = '{"sub":"d10d0000-0000-4000-8000-000000000002","role":"authenticated"}';

insert into public.wishlist_reservations (item_id, reserver_id)
values ('d10d0000-aaaa-4000-8000-000000000001', 'd10d0000-0000-4000-8000-000000000002');

do $$
declare
  v_meta jsonb;
begin
  select n.metadata into v_meta
  from public.notifications as n
  where n.type = 'wish_reserved'
    and n.wish_id = 'd10d0000-aaaa-4000-8000-000000000001'
  limit 1;

  if v_meta is null then
    raise exception 'f: no se creó la notificación wish_reserved';
  end if;
  if v_meta->>'actor_display_name' is null or v_meta->>'actor_display_name' = '' then
    raise exception 'f: metadata no tiene actor_display_name (meta=%)', v_meta;
  end if;
  if v_meta->>'actor_avatar_url' is null then
    raise exception 'f: metadata no tiene actor_avatar_url (meta=%)', v_meta;
  end if;
  raise notice 'ok f: metadata del aviso tiene actor_display_name=% y actor_avatar_url=%',
    v_meta->>'actor_display_name', v_meta->>'actor_avatar_url';
end $$;

-- ============================================================================
reset role;
rollback;
