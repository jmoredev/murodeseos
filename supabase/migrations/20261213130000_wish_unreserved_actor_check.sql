-- T8f · S22 — el aviso «reserva retirada» va siempre sin actor, y sólo él.
--
-- La fila de `wish_unreserved` es anónima por tipo: `lib/avisos/rows.ts` no enseña el actor
-- aunque llegue. Sin esta restricción, un cliente podía insertar (`actor_id = auth.uid()`, la
-- política de siempre) un `wish_unreserved` para otro miembro y se pintaría como «Alguien ha
-- dejado libre…»: un aviso anónimo falso. Con ella, ese tipo exige `actor_id` vacío (y el cliente
-- nunca cumple la política con un vacío) y todos los demás tipos siguen exigiendo actor, como
-- antes de 20261213120000. `notifications_actor_id_fkey` es ON DELETE CASCADE, así que borrar un
-- perfil nunca deja un actor vacío en otro tipo.
alter table public.notifications
  add constraint notifications_anonymous_only_unreserved_check
  check ((type = 'wish_unreserved') = (actor_id is null));
