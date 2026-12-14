-- T9a1 · S23/S24 — R3-001: sin cerrojo, una reserva se confirmaba a la vez que el UPDATE que marca
-- el deseo recibido (el DELETE no ve filas sin confirmar), la reserva sobrevivía y al deshacer
-- reaparecía. `private.lock_wish_received()` (BEFORE INSERT, security definer) lee la fila con
-- `for share`: choca con el UPDATE del dueño y quien llega segundo espera; en READ COMMITTED ve la
-- fila ya confirmada (la reserva se anula, o se rechaza si el UPDATE iba primero). `P0001` a
-- propósito: `23505` es «ya reservado» en el cliente.
create or replace function private.lock_wish_received()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $$
declare
  v_received_at timestamptz;
begin
  select i.received_at into v_received_at
  from public.wishlist_items as i
  where i.id = new.item_id
  for share;

  if v_received_at is not null then
    raise exception 'Este deseo ya no está disponible.';
  end if;

  return new;
end;
$$;

revoke all on function private.lock_wish_received() from public, anon, authenticated;

drop trigger if exists tr_lock_wish_received on public.wishlist_reservations;

create trigger tr_lock_wish_received
  before insert on public.wishlist_reservations
  for each row
  execute function private.lock_wish_received();
