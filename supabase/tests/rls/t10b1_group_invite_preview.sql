-- T10b1 · S26 — Vista previa de invitación: sólo nombre del grupo e invitador actual.
--
-- Qué fija esta prueba (resultado observable en `public.get_group_invite_preview`):
--   (a) código válido sin invitador -> nombre del grupo e invitador nulo; el código se
--       normaliza igual que `joinGroup` (`trim()` y mayúsculas), así que `'  t10b1  '` vale.
--   (b) código válido con la etiqueta de un miembro actual -> los dos nombres.
--   (c) etiqueta de quien no es miembro, salió o es de otro grupo, o el uuid de un miembro
--       real como etiqueta -> nulo (sin oráculo de membresía).
--   (d) código desconocido o nulo -> cero filas, sin error.
--   (e) la función se puede llamar como `anon` y como `authenticated`.
--   (f) la RLS no cambia: `anon` sigue sin ver `groups` ni `group_members`; `profiles` ya no
--       es legible por `anon` (T10d, 20261222120000_private_profiles.sql).
--   (g) la función es una sola, SECURITY DEFINER, STABLE, con `search_path` vacío, EXECUTE
--       sólo para `anon` y `authenticated` (no PUBLIC ni service_role), y devuelve exactamente
--       las columnas `group_name` e `inviter_name`, ni una más.
-- Uso: `pnpm test:rls` (o docker exec -i supabase_db_murodeseos psql ... < este fichero).
-- Todo ocurre en una transacción que termina en ROLLBACK.
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values
 ('b10b1000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t10b1-creadora@example.test',now(),now()),
 ('b10b1000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t10b1-invitadora@example.test',now(),now()),
 ('b10b1000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t10b1-antigua@example.test',now(),now()),
 ('b10b1000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t10b1-ajena@example.test',now(),now());
insert into public.profiles (id, display_name) values
 ('b10b1000-0000-4000-8000-000000000001','Creadora T10B1'),
 ('b10b1000-0000-4000-8000-000000000002','Lucía T10B1'),
 ('b10b1000-0000-4000-8000-000000000003','Antigua T10B1'),
 ('b10b1000-0000-4000-8000-000000000004','Ajena T10B1')
on conflict (id) do update set display_name = excluded.display_name;
insert into public.groups (id, name, icon, creator_id) values
 ('T10B1','Familia Martín T10B1','G','b10b1000-0000-4000-8000-000000000001'),
 ('T10B2','Cuadrilla T10B1','G','b10b1000-0000-4000-8000-000000000001'),
 ('VT10B1','Vocalía T10B1','G','b10b1000-0000-4000-8000-000000000001');
insert into public.group_members (group_id, user_id, role) values
 ('T10B1','b10b1000-0000-4000-8000-000000000001','admin'),
 ('T10B1','b10b1000-0000-4000-8000-000000000002','member'),
 ('T10B1','b10b1000-0000-4000-8000-000000000003','member'),
 ('T10B2','b10b1000-0000-4000-8000-000000000001','admin'),
 ('T10B2','b10b1000-0000-4000-8000-000000000004','member'),
 ('VT10B1','b10b1000-0000-4000-8000-000000000001','admin');
select set_config('t10b1.inviter_tag',
  (select invite_tag from public.group_members where group_id = 'T10B1'
    and user_id = 'b10b1000-0000-4000-8000-000000000002'), true),
  set_config('t10b1.left_tag',
  (select invite_tag from public.group_members where group_id = 'T10B1'
    and user_id = 'b10b1000-0000-4000-8000-000000000003'), true),
  set_config('t10b1.other_tag',
  (select invite_tag from public.group_members where group_id = 'T10B2'
    and user_id = 'b10b1000-0000-4000-8000-000000000004'), true);
-- La usuaria 3 salió del grupo antes de la vista previa: ya no es miembro actual.
delete from public.group_members
 where group_id = 'T10B1' and user_id = 'b10b1000-0000-4000-8000-000000000003';

-- (a) Código válido sin invitador: nombre del grupo, invitador nulo. También con el código
-- normalizado como lo hace `joinGroup` (trim + mayúsculas).
do $$
declare
  v_group text;
  v_inviter text;
begin
  select group_name, inviter_name into v_group, v_inviter
    from public.get_group_invite_preview('T10B1');
  if v_group is distinct from 'Familia Martín T10B1' then
    raise exception 'a: nombre de grupo inesperado: %', coalesce(v_group, '<null>');
  end if;
  if v_inviter is not null then
    raise exception 'a: sin invitador, inviter_name debería ser nulo y es %', v_inviter;
  end if;

  select group_name, inviter_name into v_group, v_inviter
    from public.get_group_invite_preview('T10B1', null);
  if v_group is distinct from 'Familia Martín T10B1' or v_inviter is not null then
    raise exception 'a: con p_inviter nulo explícito cambió el resultado (% / %)',
      coalesce(v_group, '<null>'), coalesce(v_inviter, '<null>');
  end if;

  select group_name, inviter_name into v_group, v_inviter
    from public.get_group_invite_preview('  t10b1  ');
  if v_group is distinct from 'Familia Martín T10B1' or v_inviter is not null then
    raise exception 'a: el código no se normaliza como joinGroup (trim + mayúsculas): % / %',
      coalesce(v_group, '<null>'), coalesce(v_inviter, '<null>');
  end if;

  select group_name, inviter_name into v_group, v_inviter
    from public.get_group_invite_preview('vt10b1');
  if v_group is distinct from 'Vocalía T10B1' or v_inviter is not null then
    raise exception 'a: la v inicial del código se recorta (% / %)',
      coalesce(v_group, '<null>'), coalesce(v_inviter, '<null>');
  end if;
  raise notice 'ok a código válido sin invitador devuelve sólo el nombre del grupo';
end $$;

-- (b) Código válido con la etiqueta de un invitador que es miembro actual: los dos nombres.
do $$
declare
  v_group text;
  v_inviter text;
begin
  select group_name, inviter_name into v_group, v_inviter
    from public.get_group_invite_preview('T10B1', p_tag => current_setting('t10b1.inviter_tag'));
  if v_group is distinct from 'Familia Martín T10B1' then
    raise exception 'b: nombre de grupo inesperado: %', coalesce(v_group, '<null>');
  end if;
  if v_inviter is distinct from 'Lucía T10B1' then
    raise exception 'b: nombre de invitador inesperado: %', coalesce(v_inviter, '<null>');
  end if;
  raise notice 'ok b invitador miembro devuelve los dos nombres';
end $$;

-- (c) Invitador que no es miembro, que salió o que sólo es miembro de otro grupo: nulo.
do $$
declare
  v_group text;
  v_inviter text;
begin
  -- Miembro de T10B2 (no de T10B1): su etiqueta no vale en T10B1.
  select group_name, inviter_name into v_group, v_inviter
    from public.get_group_invite_preview('T10B1', current_setting('t10b1.other_tag'));
  if v_group is distinct from 'Familia Martín T10B1' then
    raise exception 'c: el grupo debería seguir saliendo: %', coalesce(v_group, '<null>');
  end if;
  if v_inviter is not null then
    raise exception 'c: un no miembro apareció como invitador: %', v_inviter;
  end if;

  -- Salió del grupo.
  select group_name, inviter_name into v_group, v_inviter
    from public.get_group_invite_preview('T10B1', current_setting('t10b1.left_tag'));
  if v_group is distinct from 'Familia Martín T10B1' or v_inviter is not null then
    raise exception 'c: quien salió del grupo apareció como invitador (% / %)',
      coalesce(v_group, '<null>'), coalesce(v_inviter, '<null>');
  end if;

  -- Es miembro de T10B1, pero no de T10B2.
  select group_name, inviter_name into v_group, v_inviter
    from public.get_group_invite_preview('T10B2', current_setting('t10b1.inviter_tag'));
  if v_group is distinct from 'Cuadrilla T10B1' or v_inviter is not null then
    raise exception 'c: la membresía se miró fuera del grupo del código (% / %)',
      coalesce(v_group, '<null>'), coalesce(v_inviter, '<null>');
  end if;

  -- Y la misma persona sí es invitadora en el grupo del que sí es miembro.
  select group_name, inviter_name into v_group, v_inviter
    from public.get_group_invite_preview('T10B2', current_setting('t10b1.other_tag'));
  if v_group is distinct from 'Cuadrilla T10B1' or v_inviter is distinct from 'Ajena T10B1' then
    raise exception 'c: el invitador miembro del otro grupo no salió (% / %)',
      coalesce(v_group, '<null>'), coalesce(v_inviter, '<null>');
  end if;

  -- Código válido con el uuid de un miembro real como etiqueta: no es un oráculo.
  select group_name, inviter_name into v_group, v_inviter
    from public.get_group_invite_preview('T10B1', 'b10b1000-0000-4000-8000-000000000002');
  if v_group is distinct from 'Familia Martín T10B1' or v_inviter is not null then
    raise exception 'c: el uuid de un miembro funcionó como etiqueta (% / %)',
      coalesce(v_group, '<null>'), coalesce(v_inviter, '<null>');
  end if;

  -- Una etiqueta inexistente tampoco es miembro.
  select group_name, inviter_name into v_group, v_inviter
    from public.get_group_invite_preview('T10B1', 'etiqueta-inexistente');
  if v_group is distinct from 'Familia Martín T10B1' or v_inviter is not null then
    raise exception 'c: una etiqueta inexistente apareció como invitador (% / %)',
      coalesce(v_group, '<null>'), coalesce(v_inviter, '<null>');
  end if;
  raise notice 'ok c no miembro, baja y miembro de otro grupo dan invitador nulo';
end $$;

-- (d) Código desconocido o nulo: cero filas, sin error.
do $$
declare n int;
begin
  select count(*) into n from public.get_group_invite_preview('NOEXIS');
  if n <> 0 then raise exception 'd: código desconocido devolvió % filas', n; end if;

  select count(*) into n from public.get_group_invite_preview('  noexis  ');
  if n <> 0 then raise exception 'd: código desconocido normalizado devolvió % filas', n; end if;

  select count(*) into n from public.get_group_invite_preview(null);
  if n <> 0 then raise exception 'd: código nulo devolvió % filas', n; end if;

  -- Un grupo borrado deja de existir para la vista previa.
  insert into public.groups (id, name, icon, creator_id)
    values ('T10BX','Grupo borrado','G','b10b1000-0000-4000-8000-000000000001');
  delete from public.groups where id = 'T10BX';
  select count(*) into n from public.get_group_invite_preview('T10BX');
  if n <> 0 then raise exception 'd: un grupo borrado devolvió % filas', n; end if;
  raise notice 'ok d código desconocido o grupo borrado dan cero filas';
end $$;

-- (e) y (f) Llamable como anon, y la RLS de las tablas sigue igual.
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $$
declare
  v_group text;
  v_inviter text;
  n int;
begin
  select group_name, inviter_name into v_group, v_inviter
    from public.get_group_invite_preview('t10b1', current_setting('t10b1.inviter_tag'));
  if v_group is distinct from 'Familia Martín T10B1' or v_inviter is distinct from 'Lucía T10B1' then
    raise exception 'e: anon no obtiene la vista previa (% / %)',
      coalesce(v_group, '<null>'), coalesce(v_inviter, '<null>');
  end if;

  select group_name, inviter_name into v_group, v_inviter
    from public.get_group_invite_preview('T10B1');
  if v_group is distinct from 'Familia Martín T10B1' or v_inviter is not null then
    raise exception 'e: anon sin invitador obtiene % / %',
      coalesce(v_group, '<null>'), coalesce(v_inviter, '<null>');
  end if;

  select count(*) into n from public.get_group_invite_preview('NOEXIS');
  if n <> 0 then raise exception 'e: anon ve % filas de un código desconocido', n; end if;

  -- (f) anon no lee groups ni group_members directamente: la RLS no cambia.
  select count(*) into n from public.groups;
  if n <> 0 then raise exception 'f: anon ve % grupos directamente', n; end if;
  select count(*) into n from public.groups where id = 'T10B1';
  if n <> 0 then raise exception 'f: anon ve el grupo T10B1 en public.groups'; end if;
  select count(*) into n from public.group_members;
  if n <> 0 then raise exception 'f: anon ve % membresías directamente', n; end if;
  select count(*) into n from public.group_members where group_id = 'T10B1';
  if n <> 0 then raise exception 'f: anon ve membresías de T10B1 en public.group_members'; end if;

  -- T10d: `anon` ya no puede leer `profiles` (20261222120000_private_profiles.sql).
  -- El `revoke all` quita incluso el grant de SELECT, así que la consulta lanza
  -- `insufficient_privilege` en vez de devolver 0 filas.
  begin
    select count(*) into n from public.profiles where id = 'b10b1000-0000-4000-8000-000000000002';
  exception when insufficient_privilege then
    n := 0;
  end;
  if n <> 0 then raise exception 'f: anon puede leer profiles (esperado 0, obtuvo %)', n; end if;
  raise notice 'ok e/f anon obtiene la vista previa y no gana acceso a groups, group_members ni profiles';
end $$;

reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"b10b1000-0000-4000-8000-000000000004","role":"authenticated"}';
do $$
declare
  v_group text;
  v_inviter text;
begin
  select group_name, inviter_name into v_group, v_inviter
    from public.get_group_invite_preview('T10B1', current_setting('t10b1.inviter_tag'));
  if v_group is distinct from 'Familia Martín T10B1' or v_inviter is distinct from 'Lucía T10B1' then
    raise exception 'e: authenticated no obtiene la vista previa (% / %)',
      coalesce(v_group, '<null>'), coalesce(v_inviter, '<null>');
  end if;
  raise notice 'ok e authenticated también la llama';
end $$;

-- Un miembro no puede cambiar su propia etiqueta de invitación.
do $$
begin
  begin
    update public.group_members set invite_tag = 'etiqueta-elegida'
     where group_id = 'T10B2' and user_id = 'b10b1000-0000-4000-8000-000000000004';
    raise exception 'invite_tag: un miembro pudo cambiar su etiqueta';
  exception
    when insufficient_privilege then null;
  end;
end $$;

-- (g) Una sola función, SECURITY DEFINER, STABLE, search_path vacío, EXECUTE sólo para
-- anon y authenticated, y exactamente dos columnas de resultado.
reset role;
set local request.jwt.claims = '';
do $$
declare
  v_row jsonb;
  v_keys text[];
  n int;
begin
  select to_jsonb(r) into v_row
    from public.get_group_invite_preview('T10B1', current_setting('t10b1.inviter_tag')) as r;
  select array_agg(k order by k) into v_keys from jsonb_object_keys(v_row) as k;
  if v_keys is distinct from array['group_name','inviter_name'] then
    raise exception 'g: columnas inesperadas en el resultado: %', v_keys;
  end if;

  select count(*) into n
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname = 'get_group_invite_preview';
  if n <> 1 then raise exception 'g: hay % funciones get_group_invite_preview en public', n; end if;

  select count(*) into n
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname = 'get_group_invite_preview'
     and p.prosecdef
     and p.provolatile = 's'
     and p.proconfig @> array['search_path=""'];
  if n <> 1 then
    raise exception 'g: la función no es SECURITY DEFINER, STABLE o no fija search_path vacío';
  end if;

  if to_regprocedure('public.get_group_invite_preview(text, uuid)') is not null then
    raise exception 'g: sigue existiendo la firma antigua (text, uuid)';
  end if;

  if not has_function_privilege('anon', 'public.get_group_invite_preview(text, text)', 'execute') then
    raise exception 'g: anon no puede ejecutar la función';
  end if;
  if not has_function_privilege('authenticated', 'public.get_group_invite_preview(text, text)', 'execute') then
    raise exception 'g: authenticated no puede ejecutar la función';
  end if;
  if has_function_privilege('service_role', 'public.get_group_invite_preview(text, text)', 'execute') then
    raise exception 'g: service_role conserva EXECUTE';
  end if;
  select count(*) into n
    from pg_proc p
    cross join lateral aclexplode(p.proacl) as a
   where p.pronamespace = 'public'::regnamespace
     and p.proname = 'get_group_invite_preview'
     and a.grantee = 0;
  if n <> 0 then raise exception 'g: PUBLIC conserva EXECUTE'; end if;
  raise notice 'ok g función SECURITY DEFINER/STABLE, search_path vacío, permisos y columnas exactos';
end $$;

reset role;
rollback;
