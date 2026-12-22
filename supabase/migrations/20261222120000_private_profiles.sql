-- T10d · S28 — Perfiles privados
--
-- Hasta ahora `anon` podía leer todos los perfiles (política «Public profiles are viewable by
-- everyone», 20260102122206). Los datos personales (cumpleaños, santo, tallas, marcas, colores)
-- deben ser legibles sólo por uno mismo y por quienes comparten grupo. Las funciones SECURITY
-- DEFINER (`get_group_invite_preview`, `generate_birthday_reminders`, `handle_new_user`,
-- `notify_wish_unreserved`, etc.) seguirán leyendo perfiles sin pasar por RLS.
--
-- Además se desnormalizan `actor_display_name` y `actor_avatar_url` en el `metadata` de los
-- avisos que genera la base, para que el nombre siga apareciendo tras salir de un grupo (S28).

-- ============================================================================
-- 1. Helper: ¿dos usuarios comparten al menos un grupo?
-- ============================================================================
-- SECURITY DEFINER porque la lectura de `group_members` está protegida por sus propias políticas
-- RLS (un usuario sólo ve los miembros de sus grupos). Si esta función fuera INVOKER, la política
-- de `profiles` llamaría a esta función para decidir si el viewer puede leer una fila, esta
-- función consultaría `group_members`, y `group_members` consultaría otra vez quién puede leer
-- qué → recursión infinita. Con DEFINER se lee sin pasar por RLS.
create or replace function private.shares_group_with(viewer_id uuid, target_id uuid)
 returns boolean
 language sql
 security definer
 stable
 set search_path = ''
as $$
  select viewer_id = target_id
      or exists (
           select 1
             from public.group_members as a
             join public.group_members as b
               on b.group_id = a.group_id
            where a.user_id = viewer_id
              and b.user_id = target_id
         );
$$;

revoke all on function private.shares_group_with(uuid, uuid) from public;
grant execute on function private.shares_group_with(uuid, uuid) to authenticated, service_role;

-- ============================================================================
-- 2. Reemplazar la política SELECT de profiles
-- ============================================================================
drop policy if exists "Public profiles are viewable by everyone." on public.profiles;

create policy "Authenticated users can view own profile and profiles of shared-group members."
  on public.profiles
  for select
  to authenticated
  using (
    id = auth.uid() or private.shares_group_with(auth.uid(), id)
  );

-- ============================================================================
-- 3. Revocar todo a anon (los caminos anon usan RPCs SECURITY DEFINER)
-- ============================================================================
revoke all on table public.profiles from anon;

-- ============================================================================
-- 4. Desnormalizar actor_display_name / actor_avatar_url en los triggers
-- ============================================================================

-- 4a. notify_wish_reserved (última versión en 20260929140000)
create or replace function private.notify_wish_reserved()
 returns trigger
 language plpgsql
 security definer
 set search_path = public
as $$
declare
  v_owner_id uuid;
  v_excluded text[];
  v_actor record;
begin
  if (select auth.uid()) is null then
    return null;
  end if;

  select i.user_id, coalesce(i.excluded_group_ids, '{}'::text[])
    into v_owner_id, v_excluded
  from public.wishlist_items as i
  where i.id = new.item_id;

  if v_owner_id is null or v_owner_id = new.reserver_id then
    return null;
  end if;

  -- Actor para desnormalizar (S28)
  select p.display_name, p.avatar_url into v_actor
  from public.profiles as p
  where p.id = new.reserver_id;

  insert into public.notifications (user_id, actor_id, group_id, wish_id, type, metadata)
  select distinct on (m.user_id)
    m.user_id,
    new.reserver_id,
    m.group_id,
    new.item_id,
    'wish_reserved',
    jsonb_build_object(
      'actor_display_name', coalesce(v_actor.display_name, ''),
      'actor_avatar_url',   coalesce(v_actor.avatar_url, '')
    )
  from public.group_members as mine
  join public.group_members as theirs
    on theirs.group_id = mine.group_id
  join public.group_members as m
    on m.group_id = mine.group_id
  where mine.user_id = new.reserver_id
    and theirs.user_id = v_owner_id
    and m.user_id <> new.reserver_id
    and m.user_id <> v_owner_id
    and not (mine.group_id = any (v_excluded))
    and private.notification_enabled(m.user_id, mine.group_id, 'wish_reserved')
  order by m.user_id, m.group_id;

  return null;
end;
$$;

revoke all on function private.notify_wish_reserved() from public, anon, authenticated;

-- 4b. notify_wish_deleted (última versión en 20260929140000)
create or replace function private.notify_wish_deleted()
 returns trigger
 language plpgsql
 security definer
 set search_path = public
as $$
declare
  v_reserver_id uuid;
  v_group_id text;
  v_actor record;
begin
  if (select auth.uid()) is null then
    return old;
  end if;

  select r.reserver_id into v_reserver_id
  from public.wishlist_reservations as r
  where r.item_id = old.id;

  if v_reserver_id is null or v_reserver_id = old.user_id then
    return old;
  end if;

  select mine.group_id into v_group_id
  from public.group_members as mine
  join public.group_members as theirs on theirs.group_id = mine.group_id
  where mine.user_id = old.user_id
    and theirs.user_id = v_reserver_id
    and private.notification_enabled(v_reserver_id, mine.group_id, 'wish_deleted_by_owner')
  order by mine.group_id
  limit 1;

  if v_group_id is null and exists (
    select 1
    from public.group_members as mine
    join public.group_members as theirs on theirs.group_id = mine.group_id
    where mine.user_id = old.user_id
      and theirs.user_id = v_reserver_id
  ) then
    return old;
  end if;

  -- Actor para desnormalizar (S28)
  select p.display_name, p.avatar_url into v_actor
  from public.profiles as p
  where p.id = old.user_id;

  insert into public.notifications (user_id, actor_id, group_id, wish_id, type, metadata)
  values (
    v_reserver_id,
    old.user_id,
    v_group_id,
    null,
    'wish_deleted_by_owner',
    jsonb_build_object(
      'wish_title',          old.title,
      'actor_display_name',  coalesce(v_actor.display_name, ''),
      'actor_avatar_url',    coalesce(v_actor.avatar_url, '')
    )
  );

  return old;
end;
$$;

revoke all on function private.notify_wish_deleted() from public, anon, authenticated;

-- 4c. notify_wish_received (última versión en 20261214120000)
create or replace function private.notify_wish_received()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $$
declare
  v_uid uuid := (select auth.uid());
  v_reserver_id uuid;
  v_group_id text;
  v_actor record;
begin
  delete from public.wishlist_reservations as r
   where r.item_id = new.id
  returning r.reserver_id into v_reserver_id;

  if v_reserver_id is null or v_reserver_id = new.user_id or v_uid is null then
    return null;
  end if;

  select mine.group_id into v_group_id
  from public.group_members as mine
  join public.group_members as theirs on theirs.group_id = mine.group_id
  where mine.user_id = new.user_id
    and theirs.user_id = v_reserver_id
    and private.notification_enabled(v_reserver_id, mine.group_id, 'wish_deleted_by_owner')
  order by mine.group_id
  limit 1;

  if v_group_id is null and exists (
    select 1
    from public.group_members as mine
    join public.group_members as theirs on theirs.group_id = mine.group_id
    where mine.user_id = new.user_id
      and theirs.user_id = v_reserver_id
  ) then
    return null;
  end if;

  -- Actor para desnormalizar (S28)
  select p.display_name, p.avatar_url into v_actor
  from public.profiles as p
  where p.id = new.user_id;

  insert into public.notifications (user_id, actor_id, group_id, wish_id, type, metadata)
  values (
    v_reserver_id,
    new.user_id,
    v_group_id,
    new.id,
    'wish_received',
    jsonb_build_object(
      'wish_title',          new.title,
      'actor_display_name',  coalesce(v_actor.display_name, ''),
      'actor_avatar_url',    coalesce(v_actor.avatar_url, '')
    )
  );

  return null;
end;
$$;

revoke all on function private.notify_wish_received() from public, anon, authenticated;
