-- T9a1 · S23/S24 — «Ya lo tengo»: `received_at`, lo recibido deja de verse y la reserva se anula
-- con aviso a quien reservó.
--
-- 1. `public.wishlist_items.received_at timestamptz null`: vacío = pendiente; con fecha = recibido
--    (cuándo se marcó). Es la única fuente de verdad de Recibidos: el resto de la lista sigue igual.
-- 2. La política SELECT «Veo mis deseos y los de mis grupos» gana una condición: el dueño sigue
--    viendo todos sus deseos, y el resto solo los que están pendientes (`received_at is null`).
--    Se mantienen intactas las reglas de grupo y de `excluded_group_ids`. Con la misma fecha se
--    estrechan las otras dos vías que enseñan deseos ajenos: la política de inserción de reservas
--    (antes delegaba en la visibilidad) y el RPC `get_wishlist_reservation_states`. El «N deseos» de
--    Personas y de la ficha de grupo cuenta filas de `wishlist_items` con los permisos del
--    invocador (`lib/people/load.ts`), así que cae por la misma política.
-- 3. Aviso `wish_received`: al marcar recibido un deseo con reserva activa, la reserva se borra y
--    quien reservó recibe una fila nueva. El dueño ya sabe que ese deseo era suyo y nunca aprende
--    quién lo reservó, así que el `actor_id` es el dueño y el único destinatario es quien reservó
--    («Se anula y se avisa a quien reservó», S23). Se usa el mismo destinatario y la misma regla de
--    grupo que `private.notify_wish_deleted`: el menor grupo común donde quien reservó tiene
--    activado «Se quita un deseo que reservaste» (preferencia `wish_deleted_by_owner`; el CHECK de
--    `group_notification_preferences` no cambia), y sin aviso si lo tiene apagado en todos los
--    grupos comunes. `metadata` lleva solo `wish_title`, que es lo que la fila necesita.
--    El borrado de la reserva NO emite `wish_unreserved`: la guarda de T8f
--    (`auth.uid()` = `old.reserver_id`) se cumple aquí (quien borra es el dueño) y esta migración
--    añade una prueba que lo fija. Tampoco emite `wish_deleted_by_owner`: el deseo no se borra.
-- 4. El disparador solo actúa en el paso pendiente → recibido: deshacer (recibido → pendiente) no
--    restaura nada y recibido → recibido no vuelve a avisar. Sin usuario (`auth.uid()` nulo: seed,
--    administración) la reserva se anula pero no hay aviso, como en los demás avisos.
-- 5. Marcar y desmarcar sigue siendo cosa del dueño: la política UPDATE «Propietarios pueden
--    actualizar sus deseos» y el disparador `check_wishlist_update_permissions` no cambian, y la
--    prueba lo comprueba.

-- 1. La columna.
alter table public.wishlist_items
  add column if not exists received_at timestamptz;

comment on column public.wishlist_items.received_at is
  'null = pendiente; con fecha = recibido (cuándo lo marcó el dueño). Solo lo cambia el dueño.';

-- 2a. Visibilidad: el dueño ve todo; el resto, solo lo pendiente.
drop policy if exists "Veo mis deseos y los de mis grupos" on public.wishlist_items;

create policy "Veo mis deseos y los de mis grupos"
  on public.wishlist_items
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (
      received_at is null
      and exists (
        select 1
        from public.group_members as mine
        join public.group_members as theirs on mine.group_id = theirs.group_id
        where mine.user_id = (select auth.uid())
          and theirs.user_id = wishlist_items.user_id
          and not (theirs.group_id = any (coalesce(wishlist_items.excluded_group_ids, '{}'::text[])))
      )
    )
  );

-- 2b. Reserva: además de delegar en la visibilidad de `wishlist_items`, el deseo recibido no se
-- reserva nunca (la condición explícita sobrevive aunque la política de lectura cambie).
drop policy if exists "Reservo deseos visibles que no son míos" on public.wishlist_reservations;

create policy "Reservo deseos visibles que no son míos"
  on public.wishlist_reservations
  for insert
  to authenticated
  with check (
    reserver_id = (select auth.uid())
    and exists (
      select 1
      from public.wishlist_items as i
      where i.id = item_id
        and i.user_id <> (select auth.uid())
        and i.received_at is null
    )
  );

-- 2c. Estado de reserva para el cliente: nunca el de un deseo recibido.
create or replace function public.get_wishlist_reservation_states(owner_uuid uuid)
 returns table(item_id uuid, reserved_by_me boolean)
 language sql
 security definer
 set search_path = public
 stable
as $$
  select
    r.item_id,
    (r.reserver_id = (select auth.uid())) as reserved_by_me
  from public.wishlist_reservations as r
  join public.wishlist_items as i on i.id = r.item_id
  -- Misma regla de visibilidad que la política SELECT de `wishlist_items`: el dueño queda fuera
  -- (de sus propios deseos nunca recibe estado) y un deseo recibido no tiene estado que enseñar.
  where i.user_id = owner_uuid
    and i.user_id <> (select auth.uid())
    and i.received_at is null
    and exists (
      select 1
      from public.group_members as mine
      join public.group_members as theirs on mine.group_id = theirs.group_id
      where mine.user_id = (select auth.uid())
        and theirs.user_id = i.user_id
        and not (theirs.group_id = any (coalesce(i.excluded_group_ids, '{}'::text[])))
    );
$$;

revoke all on function public.get_wishlist_reservation_states(uuid) from public, anon;
grant execute on function public.get_wishlist_reservation_states(uuid) to authenticated;

-- 3a. El tipo nuevo, con todos los que ya había. `notifications_anonymous_only_unreserved_check`
-- sigue valiendo tal cual: `wish_received` va con actor (el dueño) y solo `wish_unreserved` sin él.
alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (type in (
    'wish_added',
    'wish_reserved',
    'wish_unreserved',
    'wish_received',
    'draw_performed',
    'wish_deleted_by_owner',
    'birthday',
    'name_day'
  ));

-- 3b. El disparador: anula la reserva y avisa a quien reservó.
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
begin
  -- La reserva activa se anula siempre: el deseo ya no se puede regalar. `notify_wish_unreserved`
  -- (T8f) comprueba `auth.uid() = old.reserver_id`, y aquí quien borra es el dueño, así que no
  -- emite «reserva retirada».
  delete from public.wishlist_reservations as r
   where r.item_id = new.id
  returning r.reserver_id into v_reserver_id;

  -- Sin reserva no hay a quién avisar; sin usuario (seed, administración) tampoco hay aviso.
  if v_reserver_id is null or v_reserver_id = new.user_id or v_uid is null then
    return null;
  end if;

  -- Mismo destinatario y misma regla de grupo que `private.notify_wish_deleted`: el menor grupo
  -- común donde quien reservó tiene activado «Se quita un deseo que reservaste».
  select mine.group_id into v_group_id
  from public.group_members as mine
  join public.group_members as theirs on theirs.group_id = mine.group_id
  where mine.user_id = new.user_id
    and theirs.user_id = v_reserver_id
    and private.notification_enabled(v_reserver_id, mine.group_id, 'wish_deleted_by_owner')
  order by mine.group_id
  limit 1;

  -- Comparten algún grupo pero ninguno lo tiene activado: no se avisa.
  if v_group_id is null and exists (
    select 1
    from public.group_members as mine
    join public.group_members as theirs on theirs.group_id = mine.group_id
    where mine.user_id = new.user_id
      and theirs.user_id = v_reserver_id
  ) then
    return null;
  end if;

  insert into public.notifications (user_id, actor_id, group_id, wish_id, type, metadata)
  values (
    v_reserver_id,
    new.user_id,
    v_group_id,
    new.id,
    'wish_received',
    jsonb_build_object('wish_title', new.title)
  );

  return null;
end;
$$;

revoke all on function private.notify_wish_received() from public, anon, authenticated;

drop trigger if exists tr_notify_wish_received on public.wishlist_items;

create trigger tr_notify_wish_received
  after update on public.wishlist_items
  for each row
  when (old.received_at is null and new.received_at is not null)
  execute function private.notify_wish_received();
