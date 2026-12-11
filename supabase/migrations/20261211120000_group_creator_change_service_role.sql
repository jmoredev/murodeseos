-- T7g5 (S19, R1-002 de la revisión de T7c) — el disparador del creador exime a los papeles
-- de servicio, como ya hace `private.prevent_group_member_change`.
--
-- Contexto: `20261209120000_group_admin_rename_delete.sql` crea
-- `private.prevent_group_creator_change` (disparador `groups_prevent_creator_change`,
-- `before update of creator_id` en `public.groups`) y fija `creator_id` para todo el mundo.
-- En el mismo fichero, `private.prevent_group_member_change` exime a
-- `service_role`/`postgres`/`supabase_admin`: semillas, e2e, arreglos a mano por SQL y una
-- futura función SECURITY DEFINER necesitan poder escribir esas columnas. R1-002 señaló que
-- el disparador del creador no hacía lo mismo, así que cambiar `creator_id` desde
-- `service_role` fallaba con 42501.
--
-- Esta migración sustituye sólo el cuerpo de la función: mismo `search_path`, misma
-- seguridad (no es SECURITY DEFINER, igual que antes), mismos permisos y el mismo
-- disparador, que sigue apuntando a esta función. La guarda para los papeles con sesión de
-- usuario no cambia: `authenticated` (sea el creador, un admin o un miembro) sigue sin poder
-- cambiar `creator_id`.
--
-- Se mira `current_user`, que es el rol con el que corre la sentencia —PostgREST hace `set
-- role` por petición— y no las claims del JWT, que cualquier sesión puede fijar por su
-- cuenta, igual que en `prevent_group_member_change` y `prevent_last_admin_leave`.
--
-- Reejecutable: `create or replace`. El disparador ya existe (`groups_prevent_creator_change`)
-- y no se toca.
create or replace function private.prevent_group_creator_change()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.creator_id is distinct from old.creator_id then
    -- Papeles de servicio: hacen lo que haría una semilla o una función SECURITY DEFINER.
    if current_user in ('service_role', 'postgres', 'supabase_admin') then
      return new;
    end if;

    raise exception 'El creador de un grupo no se puede cambiar'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function private.prevent_group_creator_change() from public;
