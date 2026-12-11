-- T7g6 (S19: «Cerrojo propio para salir (Recomendado)») — salir de un grupo deja de
-- bloquear la fila de `public.groups`.
--
-- Qué había: `20261210120000_group_last_admin_leave.sql` cierra la regla del último
-- administrador en la base con un disparador BEFORE DELETE en `public.group_members` que
-- llama a `private.group_keeps_admin`. Esa función hacía
--
--     perform 1 from public.groups as g where g.id = p_group_id for update;
--
-- antes de contar administradores, para que dos salidas se serializaran. El precio era el
-- orden de cerrojos: salir bloquea primero su propia fila de `group_members` (el DELETE) y
-- luego pide la fila de `groups`; borrar un grupo bloquea primero la fila de `groups` y
-- luego, con la cascada de `group_members_group_id_fkey`, las filas de membresías. Dos
-- sesiones a la vez, en ese orden cruzado (ABBA), se quedaban esperando la una a la otra.
--
-- Qué hace esta migración: el mismo `for update` pasa a ser un cerrojo de asesoramiento
-- transaccional derivado del id del grupo,
--
--     perform pg_advisory_xact_lock(hashtextextended('group_leave:' || p_group_id, 0));
--
-- que sigue serializando las salidas del mismo grupo —la regla del último administrador
-- sigue valiendo con dos salidas a la vez de los dos últimos administradores: la segunda
-- espera, cuenta con una foto posterior (READ COMMITTED) y ve el borrado de la primera— pero
-- ya no toma ningún cerrojo de fila de `groups`: borrar una membresía no pide ninguno (en
-- local, el `DELETE` de `group_members` sólo toma `RowExclusiveLock` sobre esa tabla, ningún
-- cerrojo de fila sobre `groups`), así que salir tampoco espera a un renombrado del grupo.
--
-- Orden de cerrojos de los tres caminos (corrección R3-LOCK-ORDER):
--   * Salir de un grupo vivo: «¿existe el grupo?» sin cerrojo, luego el cerrojo de salida del
--     grupo, luego otra vez «¿existe?» (READ COMMITTED: pudo borrarse y confirmar mientras
--     se esperaba) y sólo entonces la cuenta de administradores.
--   * Borrar el grupo: la cascada de `group_members` borra las membresías como dueña de la
--     tabla (`postgres`) y el disparador exime a `postgres`/`service_role`/`supabase_admin`
--     antes de llamar aquí, así que no entra en esta función ni toma el cerrojo de salida
--     (en local, durante la cascada `current_user` es `postgres`); y si el disparador
--     llegara aquí con el grupo ya borrado —papel con sesión de usuario, no el dueño—, la
--     primera comprobación devuelve `true` sin cerrojo: un grupo que se está borrando no se
--     queda el cerrojo que una salida en vuelo espera (ése era el ABBA).
--   * Dos salidas del mismo grupo: la segunda espera, vuelve a mirar el grupo y cuenta una
--     foto posterior; si sólo queda un admin, se rechaza (T7d).
--
-- Lo que cambia, y es la decisión del propietario (S19: «si el grupo se está borrando, la
-- salida puede rechazarse justo antes de que desaparezca»): si el grupo se está borrando en
-- ese instante, la salida ya no espera al borrado —puede entrar y desaparecer con la cascada,
-- o chocar con la cascada y rechazarse—; lo que no hace es quedarse bloqueada.
--
-- Todo lo demás de la función se queda como estaba: SECURITY DEFINER con `search_path` fijo,
-- mismos permisos, la misma cuenta de administradores y la misma salida temprana (`true`,
-- «sobrevive un admin») cuando el grupo ya no está —sin grupo no hay a quién dejar sin
-- administrador—, sólo que ahora va antes del cerrojo; el disparador
-- `group_members_prevent_last_admin_leave`, que no se toca y sigue con su exención para
-- `service_role`/`postgres`/`supabase_admin`.
--
-- Nota sobre la clave: `hashtextextended` es estable dentro de una instalación (y entre
-- sesiones), que es lo que necesita un cerrojo; PostgreSQL no promete que el valor sea el
-- mismo entre versiones mayores, y de ahí sólo se seguiría que dos sesiones de versiones
-- distintas no se serializarían entre sí mientras dure una actualización.
--
-- Reejecutable: `create or replace` y los mismos GRANT que la migración original.
create or replace function private.group_keeps_admin(p_group_id text, p_member_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_otros int;
begin
  -- Primero «¿existe el grupo?» y después el cerrojo (R3-LOCK-ORDER): si el grupo ya no
  -- está, esta salida no deja a nadie sin administrador y no se queda ningún cerrojo.
  perform 1 from public.groups as g where g.id = p_group_id;
  if not found then
    return true;
  end if;

  -- Cerrojo propio del grupo: serializa las salidas del mismo grupo sin tocar la fila de
  -- `public.groups` (y se suelta solo al terminar la transacción).
  perform pg_advisory_xact_lock(hashtextextended('group_leave:' || p_group_id, 0));

  -- READ COMMITTED: mientras se esperaba el cerrojo, otra transacción pudo borrar el grupo.
  perform 1 from public.groups as g where g.id = p_group_id;
  if not found then
    return true;
  end if;

  select count(*) into v_otros
  from public.group_members as gm
  where gm.group_id = p_group_id
    and gm.role = 'admin'
    and gm.id <> p_member_id;

  return v_otros > 0;
end;
$$;

revoke all on function private.group_keeps_admin(text, uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.group_keeps_admin(text, uuid) to authenticated;
grant usage on schema private to service_role;
grant execute on function private.group_keeps_admin(text, uuid) to service_role;
