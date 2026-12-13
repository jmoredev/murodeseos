-- T8f · S22 — aviso «reserva retirada» (`wish_unreserved`).
--
-- Cuando alguien quita su reserva, el resto de los grupos que comparte con el dueño se entera de
-- que el deseo vuelve a estar libre: «Alguien ha dejado libre «…».». Decisiones del propietario
-- (L79): al resto del grupo menos el dueño (y menos quien la quita), anónimo, y la fila abre ese
-- deseo.
--
-- 1. `notifications.actor_id` admite vacío: el aviso es anónimo, así que no guarda quién la quitó.
--    La política de inserción del cliente (`actor_id = auth.uid()`, 20260513180000) no cambia: un
--    `null` nunca la cumple, de modo que sólo este disparador (security definer) crea avisos
--    anónimos.
-- 2. El CHECK de `notifications.type` admite `wish_unreserved`. El de
--    `group_notification_preferences` no: el interruptor «Alguien reserva un regalo» de cada grupo
--    gobierna también este aviso (se consulta la preferencia `wish_reserved`), sin una fila nueva
--    en los ajustes.
-- 3. `private.notify_wish_unreserved`, AFTER DELETE en `wishlist_reservations`. Mismos
--    destinatarios que `notify_wish_reserved`: los grupos de quien la quita que comparte con el
--    dueño, sin los grupos de los que el deseo está excluido, una fila por persona en el menor
--    grupo donde tenga activadas las reservas. El `metadata` lleva sólo lo que la fila necesita
--    para abrir el deseo (`wish_title`, `owner_id`, `owner_name`) y nada de quien la quitó.
--    Guardas: sin usuario (seed, administración) no hay aviso; un borrado que no hace el propio
--    reservador (la cascada al borrar el deseo, que ya avisa con `wish_deleted_by_owner`) tampoco;
--    y si el deseo ya no existe, tampoco.

alter table public.notifications
  alter column actor_id drop not null;

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (type in (
    'wish_added',
    'wish_reserved',
    'wish_unreserved',
    'draw_performed',
    'wish_deleted_by_owner',
    'birthday',
    'name_day'
  ));

create or replace function private.notify_wish_unreserved()
 returns trigger
 language plpgsql
 security definer
 set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_owner_id uuid;
  v_excluded text[];
  v_title text;
  v_owner_name text;
begin
  -- Sólo la acción del propio reservador: ni el seed ni la cascada del borrado del deseo.
  if v_uid is null or v_uid <> old.reserver_id then
    return null;
  end if;

  select i.user_id, coalesce(i.excluded_group_ids, '{}'::text[]), i.title
    into v_owner_id, v_excluded, v_title
  from public.wishlist_items as i
  where i.id = old.item_id;

  if v_owner_id is null or v_owner_id = old.reserver_id then
    return null;
  end if;

  select p.display_name into v_owner_name
  from public.profiles as p
  where p.id = v_owner_id;

  insert into public.notifications (user_id, actor_id, group_id, wish_id, type, metadata)
  select distinct on (m.user_id)
    m.user_id,
    null,
    m.group_id,
    old.item_id,
    'wish_unreserved',
    jsonb_strip_nulls(jsonb_build_object(
      'wish_title', v_title,
      'owner_id', v_owner_id,
      'owner_name', v_owner_name
    ))
  from public.group_members as mine
  join public.group_members as theirs
    on theirs.group_id = mine.group_id
  join public.group_members as m
    on m.group_id = mine.group_id
  where mine.user_id = old.reserver_id
    and theirs.user_id = v_owner_id
    and m.user_id <> old.reserver_id
    and m.user_id <> v_owner_id
    and not (mine.group_id = any (v_excluded))
    and private.notification_enabled(m.user_id, mine.group_id, 'wish_reserved')
  order by m.user_id, m.group_id;

  return null;
end;
$$;

revoke all on function private.notify_wish_unreserved() from public, anon, authenticated;

drop trigger if exists tr_notify_wish_unreserved on public.wishlist_reservations;

create trigger tr_notify_wish_unreserved
  after delete on public.wishlist_reservations
  for each row
  execute function private.notify_wish_unreserved();
