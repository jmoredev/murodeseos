-- T7d — El último administrador no sale del grupo (S18: «No se deja salir y se explica»).
--
-- La hoja «Opciones» decide con `adminCount`, la foto del momento en que se abrió: con
-- dos admins, los dos pueden abrirla, los dos confirmar y el grupo quedarse sin
-- administrador. La regla se cierra en la base, donde las dos salidas se serializan.
--
-- Mismo patrón que `20261209120000_group_admin_rename_delete.sql` (T7c): disparador y no
-- RLS (la RLS filtra filas sin decir por qué), función en `private` (PostgREST no lo
-- expone), cuenta con SECURITY DEFINER como `private.is_group_admin` (una fila no puede
-- leer el resto de `group_members` sin depender de la política de SELECT), y
-- `service_role`/`postgres`/`supabase_admin` se saltan la guarda como en
-- `group_members_prevent_change`. Reejecutable: `create or replace` y
-- `drop trigger if exists`.
create schema if not exists private;

-- ¿Sobrevive un admin al borrado de `p_member_id`? La fila del grupo se bloquea antes
-- de contar: las dos salidas se serializan y la segunda, al contar, ya ve el borrado de
-- la primera (READ COMMITTED, una foto por sentencia). Si el grupo ya no está es la
-- cascada de `public.groups`: sí sobrevive.
create or replace function private.group_keeps_admin(p_group_id text, p_member_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_otros int;
begin
  perform 1 from public.groups as g where g.id = p_group_id for update;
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

-- El disparador. Se mira `current_user` (PostgREST hace `set role` por petición), no las
-- claims del JWT, que cualquier sesión puede fijar por su cuenta.
create or replace function private.prevent_last_admin_leave()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Salir como miembro no cambia (el papel nulo también cuenta como miembro).
  if old.role is distinct from 'admin' then
    return old;
  end if;

  if current_user in ('service_role', 'postgres', 'supabase_admin') then
    return old;
  end if;

  if not private.group_keeps_admin(old.group_id, old.id) then
    raise exception 'El último administrador no puede salir del grupo'
      using errcode = '42501';
  end if;

  return old;
end;
$$;

revoke all on function private.prevent_last_admin_leave() from public;
drop trigger if exists group_members_prevent_last_admin_leave on public.group_members;

create trigger group_members_prevent_last_admin_leave
  before delete on public.group_members
  for each row
  execute function private.prevent_last_admin_leave();
